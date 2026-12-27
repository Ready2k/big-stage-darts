"""The whole game on an iPhone, with no other computer.

The app runs the real rules from src/ in Pyodide, which is Python built for a web
page (frontend/src/ios/engine.worker.js starts it). It shows the pages that phones
get in a party, and this file is the server they think they are talking to: it
calls the routes of src/party.py directly, for the one person holding the phone,
and does the jobs of server.py and the main screen that a phone needs.

So a new game, or a new phone route, works here by itself. What the phone doesn't
have (cameras, a web server) is in stand_ins/, which has to be on sys.path first.
"""

import asyncio
import inspect
import json
import os
import time
import traceback
from pathlib import Path

os.environ["DARTS_DEMO"] = "1"      # before anything imports arcade, which reads it

import ai
import coach
import detect
import history
import party as party_module
import ratings
import throws
import tour
from fastapi import Depends, HTTPException
from party import party

HOME = Path.cwd().parent            # arcade has just moved into its own folder
TICK = 0.1                          # seconds, like server._watch_game()
SEEN = object()                     # stands for this phone's socket: it is always here


# ── Asking for things ───────────────────────────────────────────────────────

class Request:
    def __init__(self, body, token):
        self._body = body
        self.headers = {"x-phone-token": token}

    async def body(self):
        return self._body.encode()


async def _call(fn, request):
    """Run a route or a dependency, giving it what its parameters ask for."""
    given = {}
    for name, p in inspect.signature(fn).parameters.items():
        given[name] = await _call(p.default.fn, request) if isinstance(p.default, Depends) else request
    answer = fn(**given)
    return await answer if inspect.isawaitable(answer) else answer


async def _join(body):
    """There is no code to type: whoever holds the phone is in."""
    for phone in list(party.phones):
        await party.remove(phone)
    phone = await party.join(json.loads(body).get("name"))
    phone.sockets.add(SEEN)
    return {"name": phone.name}


async def ask(path, body=None):
    """What the pages ask of /api/<path>, answered as JSON: {"data"} or {"error"}."""
    try:
        if path == "join":
            data = await _join(body)
        else:
            fn, needs = party_module.app.routes["GET" if body is None else "POST", f"/api/{path}"]
            request = Request(body or "", party.phones[0].token if party.phones else None)
            for need in needs:
                await _call(need.fn, request)
            data = await _call(fn, request)
        return json.dumps({"data": data})
    except HTTPException as e:
        return json.dumps({"error": e.detail})
    except Exception:
        traceback.print_exc()
        return json.dumps({"error": "That didn’t work. Try again."})


# ── What the main screen and server.py do elsewhere ─────────────────────────

class Watcher:
    def __init__(self, tell, keep):
        self.tell, self.keep = tell, keep
        self.told = None
        self.game = self.last_start = None
        self.was_over = False
        self.files = _files()

    def begin(self, game):
        """A new game is on the board. The rules come first, unless they have just
        been read, and Killer's numbers are always drawn."""
        rematch = party.last_start is not None and party.last_start is self.last_start
        self.last_start = party.last_start
        self.was_over = False
        if game is None or coach.practising() or tour.tag():
            party.set_intro(None)
        elif rematch:
            party.set_intro("spin" if getattr(game, "mode", None) == "Killer" else None)
        else:
            party.set_intro("cards")

    def finish(self, game):
        """Count a finished match, as server._watch_game() does. There are no cups here."""
        if coach.practising() or getattr(game, "pub", False):
            return
        history.save_match(game)
        if game.winner and ai.ramps(game.winner):
            ai.nemesis_record_win()
        tour.match_over(game)

    def look(self):
        game = detect.GAME
        if game is not self.game:
            self.game = game
            self.begin(game)
        if party.intro_stage() == "spin":
            for p in game.players:
                if p.is_ai:
                    game.spin_number(p.name)
        over = bool(game and game.over)
        if over and not self.was_over:
            self.finish(game)
        self.was_over = over

        state = party.phone_state()
        state["party"]["alone"] = True
        state["opened"] = list(tour.opened() or [])
        text = json.dumps(state)
        if text == self.told:
            return
        self.told = text
        throws.save(game)
        if over and not coach.practising():
            ratings.note(game)      # shown a tick later
        self.tell(text)

    def save(self):
        """Hand over the files that changed, to be kept outside this page."""
        files = _files()
        for name, stamp in files.items():
            if self.files.get(name) != stamp:
                self.keep(name, (HOME / name).read_text(encoding="utf-8"))
        self.files = files


def _files():
    """The saved files, by name: (when written, size)."""
    return {str(p.relative_to(HOME)): (p.stat().st_mtime_ns, p.stat().st_size)
            for p in HOME.rglob("*.json")}


_running = []


def start(tell, keep):
    """Play. `tell(text)` gets the state for the pages whenever it changes, and
    `keep(name, text)` every file to save."""
    watcher = Watcher(tell, keep)
    party.rules["jibes"] = "off"    # there is nobody to send them to

    async def watch():
        saved = time.monotonic()
        while True:
            try:
                watcher.look()
                if time.monotonic() - saved > 0.5:
                    watcher.save()
                    saved = time.monotonic()
            except Exception:
                traceback.print_exc()
            await asyncio.sleep(TICK)

    _running[:] = [asyncio.ensure_future(watch()), asyncio.ensure_future(ai.ai_loop())]
