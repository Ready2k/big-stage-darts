"""Arcade mode: who may throw and when, and that real matches are never touched.
Needs `httpx` (TestClient). Run: python3 tests/test_arcade.py"""
import asyncio
import json
import os
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))
HOME = tempfile.mkdtemp()
os.chdir(HOME)
os.environ["DARTS_DEMO"] = "1"
os.environ["DARTS_PHONE_HOST"] = "192.168.1.20"

from fastapi.testclient import TestClient

import ai
import arcade
import dartboard
import detect
import party as party_module
import server
from party import app, party

passed = failed = 0


def check(name, cond):
    global passed, failed
    print(f"  {'OK ' if cond else 'FAIL'} {name}")
    passed, failed = passed + bool(cond), failed + (not cond)


main = TestClient(server.app, base_url="http://localhost:8000", client=("127.0.0.1", 50000))
phones = TestClient(app, base_url="http://192.168.1.20:8765", client=("192.168.1.31", 50000))


def throw(x, y, seq, **more):
    return main.post("/api/arcade/throw", json={"x_mm": x, "y_mm": y, "seq": seq, **more}).status_code


def phone_throw(token, seq, x=0, y=103):
    return phones.post("/api/throw", json={"x_mm": x, "y_mm": y, "seq": seq}, headers={"x-phone-token": token}).status_code


def new(players, **rules):
    detect.new_game(players=players, **{"mode": "X01", "start_score": 301, "double_out": True, "legs_to_win": 1, **rules})


PAIR = [{"name": "Sam"}, {"name": "Robin"}]

check("it saves in a folder of its own", os.path.realpath(os.getcwd()) == os.path.realpath(os.path.join(HOME, "arcade")))
check("characters made on phones are shared", party_module.PROFILES_FILE.parent == arcade.HOME)
config = main.get("/api/config").json()
check("nothing watches a board", config["source"] == "arcade" and config["cameras_present"] is False)
check("and it can't be told to", main.post("/api/config", json={"source": "autodarts"}).status_code == 409)
check("screens know without a game", server.current_state()["arcade"] == {})

check("no throw without a game", throw(0, 103, 0) == 409)
new(PAIR)
check("ready at the start", detect.game_state()["arcade"]["pulled"])
check("a throw scores", throw(0, 103, 0) == 200 and detect.GAME.player.score == 241)
check("where it landed is kept", detect.GAME.throws[0]["position"] == (0, 103) and detect.GAME.throws[0]["by"] is None)
check("the same dart can't be thrown twice", throw(0, 103, 0) == 409 and detect.GAME.dart_seq == 1)
for name, body in (("no place", {"seq": 1}), ("text", {"x_mm": "1", "y_mm": 2, "seq": 1}), ("far away", {"x_mm": 900, "y_mm": 0, "seq": 1}),
                   ("no count", {"x_mm": 1, "y_mm": 2}), ("a yes for a number", {"x_mm": True, "y_mm": 2, "seq": 1})):
    check(f"refused: {name}", main.post("/api/arcade/throw", json=body).status_code == 400)
check("refused: not a number", main.post("/api/arcade/throw", content='{"x_mm": NaN, "y_mm": 0, "seq": 1}').status_code == 400)
detect.STATUS["paused"] = True
check("not while paused", throw(0, 0, 1) == 409)
detect.STATUS["paused"] = False
throw(0, 103, 1), throw(0, 103, 2)
check("darts stay in for a moment", not detect.game_state()["arcade"]["pulled"])
detect.GAME.throws[-1]["at"] = time.time() - arcade.FETCH
check("then they are out", detect.game_state()["arcade"]["pulled"])

# ── phones ──
party.code = "ABC234"
token = {n: phones.post("/api/join", json={"code": "ABC234", "name": n}).json()["token"] for n in ("Sam", "Robin")}
check("a phone needs its turn", phone_throw(token["Sam"], 3) == 409)
check("and may then throw", phone_throw(token["Robin"], 3) == 200 and detect.GAME.dart_seq == 4)
check("not without joining", phone_throw("nobody", 4) == 401)
check("phones know it is arcade mode", party.phone_state()["party"]["arcade"] is True and "arcade" in party.phone_state()["game"])
check("the main screen's throw is closed to phones", phones.post("/api/arcade/throw", json={}).status_code in (404, 405))

new([{"name": "Bot", "is_ai": True, "ai_level": "Pro"}, {"name": "Sam"}])
check("nobody throws for the computer", throw(0, 0, 0) == 409)

# ── nobody rewrites a throw ──
new(PAIR)
throw(0, 0, 0)
check("a throw can't be undone", main.post("/api/game/undo").status_code == 409)
check("or corrected", main.post("/api/game/correct", json={"x_mm": 0, "y_mm": 103}).status_code == 409)
check("or taken away", main.post("/api/game/correct", json={"remove": True}).status_code == 409)
check("or fixed from a phone", phones.post("/api/fix", json={"dart": "T20"}, headers={"x-phone-token": token["Sam"]}).status_code == 409)
check("so it stands", detect.GAME.dart_seq == 1 and detect.GAME.player.score == 251)

# ── the computer doesn't keep anybody waiting ──
hurry = lambda: main.post("/api/arcade/hurry").json()["ok"]
check("no hurrying a person", not hurry())


async def visit(tap=False):
    """Seconds the computer takes for a visit."""
    new([{"name": "Bot", "is_ai": True, "ai_level": "Pro"}, {"name": "Sam"}], start_score=501)
    loop, start, asked = asyncio.ensure_future(ai.ai_loop()), time.monotonic(), None
    while detect.GAME.player.is_ai and time.monotonic() - start < 15:
        if tap and asked is None and detect.GAME.dart_seq == 1:
            asked = arcade.hurry(detect.GAME)
            start = time.monotonic()
        await asyncio.sleep(0.02)
    loop.cancel()
    return time.monotonic() - start

usual, tapped = asyncio.run(visit()), asyncio.run(visit(tap=True))
print(f"  a visit takes {usual:.1f} s, and {tapped:.1f} s more after a tap")
check("three darts in five seconds or so: not a wait, but not a blur", 4 < usual < 6)
check("a tap gets the rest over with", tapped < 1)
check("only that visit", not arcade.rushed(detect.GAME.players[0]))
detect.GAME.throws[-1]["at"] = time.time() - arcade.FETCH_RUSHED
check("and its darts are out sooner", detect.game_state()["arcade"]["pulled"])
new([{"name": "Bot", "is_ai": True}, {"name": "Sam"}], start_score=301, legs_to_win=2)
bot = detect.GAME.player
bot.score = 40
check("a dart for the leg isn't one for the match", not ai.could_win(detect.GAME))
bot.legs = 1
check("a dart for the match takes longer", ai.could_win(detect.GAME))
bot.score = 41
check("not before it can win", not ai.could_win(detect.GAME))
phone_hurry = lambda t: phones.post("/api/hurry", json={}, headers={"x-phone-token": t})
check("a phone can hurry it too", phone_hurry(token["Sam"]).json() == {"ok": True} and phone_hurry("nobody").status_code == 401)
new([{"name": "Bot", "is_ai": True}, {"name": "Sam"}], mode="Woolly Jumpers")
check("party games have a story to show", not hurry() and not ai.is_brisk(detect.GAME))
new(PAIR, mode="Crazy Golf", course="pub")
move = lambda x, y: main.post("/api/game/dog", json={"x": x, "y": y}).status_code
check("the dog is moved on the main screen, for whoever waits, once a hole", (move(*detect.GAME.hole["cup"]), move(0, -20), detect.GAME.dog_moved, move(0, 20)) == (409, 200, [1], 409))
check("only to a real place", main.post("/api/game/dog", json={"x": "a", "y": 0}).status_code == 400)
new(PAIR)
check("and only in golf", move(0, 0) == 409)
check("phones have their own way to do it", phones.post("/api/game/dog", json={"x": 0, "y": 0}).status_code in (404, 405))

# ── a whole game, with the server's own watcher saving it ──
with main:
    new(PAIR, start_score=101)
    for spot in ((0, 103), (0, 0), (0, -166), (0, 103), (0, 0), (0, 0)):
        if not detect.GAME.over:
            throw(*spot, detect.GAME.dart_seq)
    for _ in range(9):
        if detect.GAME.over:
            break
        g = detect.GAME
        throw(*((0, 0) if g.player.score == 50 else (134.5, 0) if g.player.score > 56 else (0, 400)), g.dart_seq)
    detect.GAME.over or detect.GAME.settle("draw")
    time.sleep(0.5)
real = [n for n in os.listdir(HOME) if n != "arcade"]
check("every dart is kept, in arcade", len(os.listdir("throws")) >= 1)
check(f"nothing was written next to it {real}", not set(real) - {"phone_players.json"})

# ── somebody's first game, and their tour ──
import throws
import tour
kept = len(throws.load_all())
new([{"name": "You"}, {"name": "Dave Next Door", "is_ai": True, "ai_level": 17}], start_score=101, double_out=False, warm_up=True)
throw(0, 103, 0)
throws.save(detect.GAME)
check("a warm-up's darts aren't kept", len(detect.GAME.throws) == 1 and len(throws.load_all()) == kept)
check("the main screen can ask for one", main.post("/api/game/new", json={"players": ["You"], "warm_up": True}).status_code == 200 and detect.GAME.warm_up)
check("and the next game is an ordinary one", main.post("/api/game/new", json={"players": ["You"]}).status_code == 200 and not detect.GAME.warm_up)
v = tour.view("Newcomer")
check("the tour is open without a dart", "needs" not in v and v["venues"][0]["open"] and v["average"] == tour.NEWCOMER)
check("and doesn't claim to know them", "average" not in v["text"])
tour.play("Newcomer", 0)
check("against somebody they can beat", detect.GAME.players[1].name == "Dave Next Door" and detect.GAME.players[1].ai_level < tour.NEWCOMER)
real = tour.form
tour.form = lambda name, records=None: (90.0, 30)
check("their own darts count as they come", tour.standing("Newcomer") == ((90 + tour.NEWCOMER) / 2, tour.ENOUGH_DARTS))
tour.form = real
detect.end_game()

# ── and without it ──
arcade.ON = False
check("a real board's tour still asks for a leg first", tour.view("Stranger")["needs"] == tour.ENOUGH_DARTS)
new(PAIR)
check("outside arcade mode nothing can be thrown", throw(0, 103, 0) == 409 and phone_throw(token["Sam"], 0) == 409)
check("nor is the computer hurried", not hurry() and not ai.is_brisk(detect.GAME))
detect.GAME.record_hit(dartboard.score_detail(0, 0), (0, 0))
check("and a misread dart can be put right", main.post("/api/game/correct", json={"x_mm": 0, "y_mm": 103}).json()["ok"] and main.post("/api/game/undo").json()["ok"])
check("or is said about it", "arcade" not in detect.game_state() and "arcade" not in server.current_state())

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
