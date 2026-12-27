"""Hot streaks (heat.py): which darts count, through visits, undo and corrections."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "src"))

import game as x01
import games
from dartboard import Hit

failed = 0


def check(name, ok):
    global failed
    print(f"  {'OK ' if ok else 'FAIL'} {name}")
    failed += not ok


def hit(text):
    if text == "miss":
        return Hit(0, "Miss", "MISS", 0, 1)
    if text == "bull":
        return Hit(50, "Bullseye", "INNER_BULL", 25, 2)
    mult = {"T": 3, "D": 2}.get(text[0], 1)
    n = int(text.lstrip("TD"))
    return Hit(n * mult, text, ["SINGLE", "DOUBLE", "TRIPLE"][mult - 1], n, mult)


def play(g, darts):
    for d in darts.split():
        g.record_hit(hit(d))
    return g.to_dict()["heat"]


def new(mode, names=("A", "B"), **rules):
    return games.create_game(mode, list(names), **rules)


check("nobody is hot at the start", play(x01.X01Game(["A", "B"]), "") == [0, 0])
check("501: 40 or more counts, and a visit in between by somebody else doesn't end it",
      play(x01.X01Game(["A", "B"]), "20 T20 T20 1 1 1 D20") == [3, 0])
check("501: a bust ends it", play(x01.X01Game(["A", "B"], start_score=101), "T20 T20") == [0, 0])
check("501: a finish counts, whatever it scored", play(x01.X01Game(["A", "B"], start_score=62), "T20 D1") == [2, 0])
check("501: darts before the double that opens don't", play(x01.X01Game(["A", "B"], double_in=True), "T20 T20 D20") == [1, 0])
check("clock: hits count", play(new("Around the Clock"), "1 2 3") == [3, 0])
check("clock: a miss ends it", play(new("Around the Clock"), "1 2 5") == [0, 0])
check("Cricket: a closed number still pays", play(new("Cricket"), "T20 20 19") == [3, 0])
check("Cricket: a dart that marks nothing", play(new("Cricket"), "T20 20 5") == [0, 0])
check("Killer: arming counts, a hit on nobody doesn't", play(new("Killer"), "20 20 20") == [3, 0] and play(new("Killer"), "20 20 3") == [0, 0])
check("Scram: a kill counts, the same number again doesn't",
      play(new("Scram"), "20 19 18") == [3, 0] and play(new("Scram"), "20 19 19") == [0, 0])
check("Bob's 27: only the double", play(new("Bob's 27"), "D1 D1 1") == [0, 0])
g = new("Around the Clock")
play(g, "1 2 3")
g.undo()
check("undo takes it back", g.to_dict()["heat"] == [2, 0])
g.correct_dart(1, hit("miss"))
check("a correction works it out again", g.to_dict()["heat"] == [0, 0])
check("the streak shown stops at 9", play(new("Count Up", ["A"]), "T20 " * 14) == [9])
print(f"\n{failed} failed" if failed else "\nall good")
sys.exit(bool(failed))
