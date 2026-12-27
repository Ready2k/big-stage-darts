"""What the big screen shows again after a match. Run: python3 tests/test_highlights.py"""
import os
import random
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))
os.chdir(tempfile.mkdtemp())

import ai
import games
import highlights
from autodarts_adapter import notation_to_hit as H
from game import X01Game

passed = failed = 0


def check(name, got, want=True):
    global passed, failed
    ok = got == want
    print(f"  {'OK ' if ok else 'FAIL'} {name}" + ("" if ok else f": got {got!r}, want {want!r}"))
    passed, failed = passed + ok, failed + (not ok)


def play(game, *visits):
    for visit in visits:
        for name in visit.split():
            game.record_hit(H(name), None)
    return game


def titles(game):
    return [m["title"] for m in highlights.pick(game)]


print("501 and friends")
g = play(X01Game(["Ann", "Bo"]), "T20 T20 T20", "S20 S20 S20", "T20 S20 S20", "S5 S1 S20", "T20 T20 S20")
check("nothing before the end", highlights.pick(g), [])
check("nor without a game", highlights.pick(None), [])
play(g, "T20 S5 S5", "T19 D12")
top = highlights.pick(g)
check("in the order they happened", [m["title"] for m in top], ["180", "100", "140", "70", "81 checkout"])
check("whose", [m["player"] for m in top], [0, 0, 0, 1, 0])
check("only the last one wins the match", [m["win"] for m in top], [False] * 4 + [True])
check("what the score did", [m["note"] for m in top],
      ["From 501 down to 321", "From 321 down to 221", "From 221 down to 81", "From 415 down to 345", "To win the match"])
check("a dart without a position lands in its bed", top[0]["darts"][0], {"label": "Triple 20", "points": 60, "pos": [0.0, 103.0]})
g.undo()
g.record_hit(H("S12"), None)
check("undoing the winner ends the show", highlights.pick(g), [])

g = play(X01Game(["Ann", "Bo"]), "T20 T20 T20", "S1 S1 S1", "T20 T20 T20", "S1 S1 S1", "T20 T19 D12")
check("nine darts", titles(g), ["180", "180", "Nine darter"])
g = play(X01Game([{"name": "Ann", "start": 501}, "Bo"], start_score=701), "T20 T20 T20", "S1 S1 S1", "T20 T20 T20", "S1 S1 S1", "T20 T19 D12")
check("nine darts with a head start are no nine darter", titles(g), ["180", "180", "141 checkout"])
g = play(X01Game(["Ann", {"name": "Bo", "start": 301, "double_out": False}]), "T20 T20 T20", "T20 T20 T20", "S20 S20 S20", "T20 S20 S1", "S1 S1 S1", "S20 S20")
check("a head start and any finish", (titles(g), highlights.pick(g)[1]["note"]), (["180", "180", "20 to finish"], "From 301 down to 121"))
g = X01Game(["Ann", "Bo"], start_score=101, legs_to_win=2, sets_to_win=2)
while not g.over:
    play(g, "T20 S1 D20" if g.current == 0 else "S5 S1 S1")
top = highlights.pick(g)
check("every leg won", len(top), 4)
check("sets and legs", (top[0]["note"], top[-1]["note"]), ("Set 1, leg 1. To win the leg", "Set 2, leg 2. To win the match"))
g = play(X01Game(["Ann", "Bo"], start_score=301), "T20 T20 T20", "S20 S20 S20", "S1 S20 S20", "S20 S20 S5", "S20 T20 D20")
check("a bust is worth nothing", titles(g), [])
play(g, "S1 S1 S1", "S20 S1 S19", "S20 S1 S1", "D20")
check("a low finish is named by its double", g.over, False)
g = play(X01Game(["Ann", "Bo"], start_score=101), "S20 S20 S5", "S1 S1 S1", "S20 S20", )
g.enter_review(); g.confirm_review()
play(g, "S5 S5 S5", "S8 D4")
check("a short visit counts", (g.over, titles(g)), (True, ["45", "Double 4 to finish"]))
g = play(X01Game(["Ann", "Bo"], start_score=40), "D20")
check("only the winning dart: nothing to add", titles(g), [])
g = play(X01Game(["Ann", "Bo"], start_score=301), "T20 T20 T20", "S1 S1 S1")
g.correct_dart(2, H("S20"), (0, 130))
play(g, "T20 T19 S4", "S1 S1 S1", "D20")
check("a corrected dart is the one shown", (titles(g), highlights.pick(g)[0]["darts"][1]["pos"]), (["140", "121", "Double 20 to finish"], [0.0, 130.0]))
g = play(X01Game(["Ann", "Bo"]), *["T20 T20 T20", "S1 S1 S1"] * 2, "T20 S20 S20", "S1 S1 S1", "S1 D20")
check("the best come first when there are many", titles(g), ["180", "180", "100", "41 checkout"])

print("other modes")
killer = games.create_game("Killer", ["Ann", "Bo", "Cy"], lives=3)
killer.assign_numbers([20, 19, 18])
play(killer, "T20 T19 T18")
check("Killer: the last one standing", (killer.over, titles(killer)), (True, []))
killer = games.create_game("Killer", ["Ann", "Bo", "Cy"], lives=3)
killer.assign_numbers([20, 19, 18])
play(killer, "T20 S19 D19", "S1 S1 S1", "D18 S18 S18", "S1 T18")
check("Killer: a knock-out", titles(killer), ["Bo out!", "Last one standing"])
g = games.create_game("Gotcha", ["Ann", "Bo"], target=100)
play(g, "S20 S20 S1", "S20 S20 S1", "S20 S20 S10", "S19 S20 S20")
check("Gotcha: a catch, and who won", titles(g), ["Gotcha, Ann!", "50", "The winning dart"])
g = games.create_game("Shanghai", ["Ann", "Bo"], rounds=7)
play(g, "S1 S1 T1", "S1 S5 S5", "S2 D2 T2")
check("Shanghai", titles(g), ["5 points", "1 point", "Shanghai!"])
g = games.create_game("Count Up", ["Ann", "Bo"], rounds=2)
play(g, "T20 T20 S20", "S20 S20 S20", "T20 S20 S20", "S1 S1 S1")
top = highlights.pick(g)
check("Count Up is won by a round, not a dart", ([m["title"] for m in top], [m["win"] for m in top]), (["140 points", "60 points", "100 points"], [False] * 3))
g = games.create_game("Cricket", ["Ann", "Bo"])
play(g, "T20 T19 T18", "T20 S19 S5", "T17 T16 T15", "S1 S1 S1", "BULL OUTER")
check("Cricket counts marks, and the same again is left out", titles(g), ["9 marks", "4 marks", "The winning dart"])
g = games.create_game("Around the Clock", ["Ann", "Bo"])
n = 1
while not g.over:
    play(g, " ".join(f"S{k}" if k <= 20 else "BULL" for k in range(n, n + 3)))
    n += 3
    play(g, "" if g.over else "MISS MISS MISS")
check("Around the Clock", (titles(g)[0], highlights.pick(g)[-1]["win"]), ("3 in a row", True))

print("whole matches between computer players")
random.seed(3)
for mode in ("X01", "Cricket", "Around the Clock", "Shanghai", "Count Up", "Killer", "Halve It", "Gotcha", "Baseball", "Bob's 27", "Scram"):
    ok = True
    for legs in (1, 2):
        names = ["Ann", "Bo"] + (["Cy"] if mode != "Scram" else [])
        g = X01Game(names, 301, legs_to_win=legs) if mode == "X01" else games.create_game(mode, names, legs_to_win=legs)
        while not g.over:
            ai.execute_ai_throw(g, 60)
        top = highlights.pick(g)
        ok &= len(top) != 1 and len(top) <= highlights.MOST and not any(m["win"] for m in top[:-1])
        ok &= all(m["title"] and 1 <= len(m["darts"]) <= 3 for m in top)
        ok &= all(m["player"] == g.players.index(g.winner) for m in top if m["win"])
        print("     ", [f"{names[m['player']]}: {m['title']} ({m['note']})" for m in top])
    check(mode, ok)

print("a draw")
g = X01Game(["Ann", "Bo"], visit_limit=2)
play(g, "T20 T20 T20", "S20 S20 S20", "S1 S1 S1", "S5 S5 S5").settle("draw")
check("shown without a winning visit", (titles(g), [m["win"] for m in highlights.pick(g)]), (["180", "60"], [False, False]))
g = play(X01Game(["Ann", "Bo"], start_score=121, legs_to_win=2, visit_limit=1), "T20 S1 S1", "S20 S20 S5")
g.settle("draw")
play(g, "T20 T19 D2")
check("a drawn leg has no winner either", [v["won"] for v in highlights._visits(g)][:2], [False, False])
g = play(X01Game(["Ann", "Bo"], visit_limit=2), "T20 T20 T20", "S20 S20 S20", "S1 S1 S1", "S5 S5 S5")
g.settle("bull")
play(g, "OUTER BULL")
check("nor has a throw for the bull", (g.winner.name, titles(g), [m["win"] for m in highlights.pick(g)]), ("Bo", ["180", "60"], [False, False]))

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
