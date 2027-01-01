"""Arcade mode: who may throw and when, and that real matches are never touched.
Needs `httpx` (TestClient). Run: python3 tests/test_arcade.py"""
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

import arcade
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

# ── and without it ──
arcade.ON = False
new(PAIR)
check("outside arcade mode nothing can be thrown", throw(0, 103, 0) == 409 and phone_throw(token["Sam"], 0) == 409)
check("or is said about it", "arcade" not in detect.game_state() and "arcade" not in server.current_state())

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
