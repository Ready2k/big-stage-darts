"""The whole game on an iPhone or iPad, with no other computer.

The app runs the real server from src/ in Pyodide, which is Python built for a web
page (frontend/src/ios/engine.worker.js starts it). There are two sets of pages, and
this file answers both by calling the routes they ask for directly:

- the main screen, on an iPad and on an iPhone held sideways (src/server.py);
- the pages phones get in a party, on an iPhone held upright (src/party.py), for the
  one person holding it. Nothing else shows the introductions then, so this file
  does that job of the main screen.

So a new game, or a new route, works here by itself. What the device doesn't have
(cameras, a web server) is in stand_ins/, which has to be on sys.path first.
"""

import asyncio
import inspect
import json
import os
import time
import traceback
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

os.environ["DARTS_DEMO"] = "1"      # before anything imports arcade, which reads it

import ai
import coach
import detect

detect._LOGGING_INSTALLED = True    # server.py would start a log file, which nobody could read

import party as party_module
import server
import tour
import tournament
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

    async def json(self):
        return json.loads(self._body)


async def _call(fn, request, query=()):
    """Run a route or a dependency, giving it what its parameters ask for."""
    given, query = {}, dict(query)
    for name, p in inspect.signature(fn).parameters.items():
        if isinstance(p.default, Depends):
            given[name] = await _call(p.default.fn, request)
        elif p.annotation in (int, str):        # from the address: ?limit=20
            if name in query:
                given[name] = p.annotation(query[name])
        else:
            given[name] = request
    answer = fn(**given)
    return await answer if inspect.isawaitable(answer) else answer


async def _join(body):
    """There is no code to type: whoever holds the phone is in."""
    for phone in list(party.phones):
        await party.remove(phone)
    phone = await party.join(json.loads(body).get("name"))
    phone.sockets.add(SEEN)
    return {"name": phone.name}


# No address is in both lists: test_party.py sees to that.
ROUTES = {**server.app.routes, **party_module.app.routes}


async def ask(path, body=None):
    """What the pages ask of /api/<path>, answered as JSON: {"data"} or {"error"}."""
    try:
        url = urlsplit(path)
        if path == "join":
            data = await _join(body)
        else:
            fn, needs = ROUTES["GET" if body is None else "POST", f"/api/{url.path}"]
            request = Request(body or "", party.phones[0].token if party.phones else None)
            for need in needs:
                await _call(need.fn, request)
            data = await _call(fn, request, parse_qsl(url.query))
        return json.dumps({"data": data})
    except HTTPException as e:
        return json.dumps({"error": e.detail})
    except Exception:
        traceback.print_exc()
        return json.dumps({"error": "That didn’t work. Try again."})


# ── Keeping the pages up to date ────────────────────────────────────────────

class MainScreen:
    """Stands for the main screen's socket."""

    def __init__(self, tell):
        self.tell = tell

    async def accept(self):
        pass

    async def send_text(self, text):
        self.tell(text)


def show(which):
    """Which pages are on the screen: "main" or "phone"."""
    phone_pages.alone = which == "phone"


class PhonePages:
    def __init__(self, tell, keep):
        self.tell, self.keep = tell, keep
        self.alone = True           # there is no main screen
        self.told = None
        self.game = self.last_start = None
        self.files = _files()

    def begin(self, game):
        """A new game is on the board. The rules come first, unless they have just
        been read, and Killer's numbers are always drawn."""
        rematch = party.last_start is not None and party.last_start is self.last_start
        self.last_start = party.last_start
        if not self.alone:
            return                  # the main screen has its own introductions
        if game is None or coach.practising() or tour.tag() or getattr(game, "warm_up", False):
            party.set_intro(None)
        elif rematch:
            party.set_intro("spin" if getattr(game, "mode", None) == "Killer" else None)
        else:
            party.set_intro("cards")

    def look(self):
        game = detect.GAME
        if game is not self.game:
            self.game = game
            self.begin(game)
        if self.alone and party.intro_stage() == "spin":
            for p in game.players:
                if p.is_ai:
                    game.spin_number(p.name)

        state = party.phone_state()
        state["party"]["alone"] = True
        state["opened"] = list(tour.opened() or [])
        text = json.dumps(state)
        if text != self.told:
            self.told = text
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
phone_pages = None


async def start(tell_phone, tell_main, keep):
    """Play. Each `tell(text)` gets the state for its pages whenever it changes, and
    `keep(name, text)` every file to save."""
    global phone_pages
    phone_pages = PhonePages(tell_phone, keep)
    party.rules["jibes"] = "off"    # there is nobody to send them to
    tournament.load()
    await server.hub.register(MainScreen(tell_main))

    async def watch():
        saved = time.monotonic()
        while True:
            try:
                phone_pages.look()
                if time.monotonic() - saved > 0.5:
                    phone_pages.save()
                    saved = time.monotonic()
            except Exception:
                traceback.print_exc()
            await asyncio.sleep(TICK)

    _running[:] = [asyncio.ensure_future(run()) for run in (server._watch_game, watch, ai.ai_loop)]
