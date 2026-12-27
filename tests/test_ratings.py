"""Friendly ratings between people. Run: python3 tests/test_ratings.py"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"))
os.chdir(tempfile.mkdtemp())

import detect
import history
import leaderboard
import ratings
import throws
from autodarts_adapter import notation_to_hit as H

passed = failed = 0


def check(name, got, want=True):
    global passed, failed
    ok = got == want
    print(f"  {'OK ' if ok else 'FAIL'} {name}" + ("" if ok else f": got {got!r}, want {want!r}"))
    passed, failed = passed + ok, failed + (not ok)


def match(winner, *others, computer=(), mode="X01", finished=True):
    return {"mode": mode, "finished": finished, "winner": winner if finished else None,
            "players": [{"name": n, "is_ai": n in computer} for n in (winner, *others)]}


def scores(*records):
    return {p["name"]: p["rating"] for p in ratings.table(records)}


print("what counts")
check("nobody yet", ratings.table([]), [])
check("equals swap 16 points", scores(match("Ann", "Bob")), {"Ann": 1016, "Bob": 984})
check("every game counts", scores(match("Ann", "Bob", mode="Cricket")), {"Ann": 1016, "Bob": 984})
for name, record in {"the computer": match("Ann", "Bot", computer=("Bot",)), "a drill": match("Ann", mode="Practice"), "alone": match("Ann"),
                     "unfinished": match("Ann", "Bob", finished=False), "a computer winning": match("Bot", "Ann", "Bob", computer=("Bot",)),
                     "two players by one name": match("Ann", "ann")}.items():
    check(f"not {name}", scores(record), {})
with_start = match("Ann", "Bob")
with_start["players"][1]["start"] = 301
check("not a match with a handicap", scores(with_start), {})
check("a computer among them is left out", scores(match("Ann", "Bob", "Bot", computer=("Bot",))), {"Ann": 1016, "Bob": 984})

print("how far")
many = [match("Ann", "Bob")] * 10
before = scores(*many)
check("a favourite gains less each time", before["Ann"] - scores(*many[:9])["Ann"] < 12)
check("an upset moves more", scores(*many, match("Bob", "Ann"))["Bob"] - before["Bob"] > 20)
three = scores(match("Ann", "Bob", "Cat"))
check("three players: the winner takes a share from each", three, {"Ann": 1016, "Bob": 992, "Cat": 992})
check("nothing is made or lost", abs(sum(scores(*many, match("Cat", "Ann", "Bob")).values()) - 3000) <= 2)
row = ratings.table([match("Ann", "Bob"), match("bob", "Ann")])
check("names ignore capitals", [(p["name"], p["won"], p["lost"]) for p in row], [("Bob", 1, 1), ("Ann", 1, 1)])
check("and the last match shows", [p["last"] for p in row], [17, -17])

print("on the result screen")
game = detect.new_game(players=["Ann", "Bob"], mode="X01", start_score=501, double_out=True, legs_to_win=1, sets_to_win=1)
for hit in ["T20"] * 3 + ["S1"] * 3 + ["T20"] * 3 + ["S1"] * 3 + ["T20", "T19"]:
    game.record_hit(H(hit), None)
check("nothing during a match", ratings.change(), None)
game.record_hit(H("D12"), None)
throws.save(game)
ratings.note(game)
check("the change", ratings.change(), {"Ann": [1016, 16], "Bob": [984, -16]})
game.undo()
throws.save(game)
check("gone once the last dart is undone", (ratings.change(), ratings.table()), (None, []))

game = detect.new_game(players=["Ann", {"name": "Bob", "start": 301, "double_out": False}], mode="X01", start_score=501,
                       double_out=True, legs_to_win=1, sets_to_win=1)
for hit in ["S1"] * 3 + ["T20"] * 3 + ["S1"] * 3 + ["T20", "T20", "S1"]:
    game.record_hit(H(hit), None)
throws.save(game)
ratings.note(game)
check("a real match with a head start changes nothing", (game.over, game.winner and game.winner.name, ratings.change(), ratings.table()),
      (True, "Bob", None, []))

game = detect.new_game(players=["Ann", "Bob"], mode="X01", start_score=501, double_out=True, legs_to_win=1, sets_to_win=1)
for hit in ["S1"] * 120:
    game.record_hit(H(hit), None)
game.settle("draw")
throws.save(game)
ratings.note(game)
check("nor does a draw", (game.drawn, ratings.change(), ratings.table()), (True, None, []))
history.save_match(game)
check("which the leaderboard counts as one", [(p["won"], p["lost"], p["drawn"]) for p in leaderboard.get_leaderboard()], [(0, 0, 1)] * 2)
check("a match that needs a winner has no limit", detect.new_game(players=["Ann", "Bob"], limit=False).visit_limit, None)

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
