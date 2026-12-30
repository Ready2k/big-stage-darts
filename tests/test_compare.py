"""Our cameras next to Autodarts: which readings are of one dart, and the count.
Run: python3 tests/test_compare.py"""
import json
import os
import pathlib
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "src"))
import compare
import dartboard
import mock_autodarts as mock

passed = failed = 0


def check(name, cond):
    global passed, failed
    print(f"  {'OK ' if cond else 'FAIL'} {name}")
    passed, failed = passed + bool(cond), failed + (not cond)


class Board:
    """Somebody throwing at a board that both watch."""
    def __init__(self):
        self.c = compare.Comparison(tempfile.mkdtemp())
        self.c.connected, self.t, self.list = True, 1000.0, []

    def wait(self, s):
        for _ in range(int(s * 4)):
            self.t += .25
            self.c.tick(self.t)

    def say(self, event):
        self.c.message(mock.state(event, "Throw", self.list), self.t)

    def dart(self, ours, theirs, gap=2, first="ours"):
        def us():
            if ours:
                x, y = (170 * v for v in mock._coords(ours))
                self.c.our_dart(dartboard.score_detail(x, y).label, x, y, self.t)

        def them():
            if theirs:
                self.list = self.list + [mock.throw(theirs)]
                self.say("Throw detected")
        (us if first == "ours" else them)()
        self.wait(.5)
        (them if first == "ours" else us)()
        self.wait(gap)

    def out(self, ours=True, theirs=True):
        if theirs:
            self.say("Takeout started")
        self.wait(1)
        if ours:
            self.c.our_clear(self.t)
        self.wait(1)
        if theirs:
            self.list = []
            self.say("Takeout finished")
        self.wait(1)

    def lines(self):
        with open(os.path.join(self.c.folder, "visits.jsonl")) as f:
            return [json.loads(x) for x in f]


b = Board()
for d in ("T20", "S5", "S1"):
    b.dart(d, d)
check("nothing to ask when both say the same", b.c.state(b.t)["ask"] == [] and b.c.state(b.t)["trouble"] is None)
b.out()
check("three darts, the same", b.c.counts["darts"] == 3 and b.c.counts["same"] == 3)

b.dart("T20", "S20"); b.dart("S5", "S5"); b.dart("S1", "S1", gap=3)
ask = b.c.state(b.t)["ask"]
check("a difference is asked about, while the darts are in", ask == [{"n": 0, "ours": "Triple 20", "autodarts": "20"}])
check("no answer for a dart they agree on, or nonsense", not b.c.answer(1, "ours") and not b.c.answer(0, "me") and not b.c.answer(7, "ours"))
check("an answer ends the question", b.c.answer(0, "ours") and b.c.state(b.t)["ask"] == [])
b.out()
check("and is counted", b.c.counts["ours"] == 1 and b.c.counts["darts"] == 6)

b.dart("S20", "S20"); b.dart(None, "S20", gap=3); b.dart("S1", "S1", gap=3)
ask = b.c.state(b.t)["ask"]
check("a dart we missed is the right one of the three", ask == [{"n": 1, "ours": None, "autodarts": "20"}])
b.out()
check("the visit waits for an answer after the take-out", b.c.counts["darts"] == 6)
b.c.answer(1, "autodarts"); b.wait(3)
check("then it is done", b.c.counts["autodarts"] == 1 and b.c.counts["darts"] == 9)

b.dart("S20", "S20"); b.dart("S5", None, gap=3); b.out()
b.dart("T19", "T19", gap=3)
check("nobody says: it stays open once the next visit starts", b.c.counts["open"] == 1 and b.c.counts["darts"] == 11)
b.out()

b.dart("S3", "S3", first="autodarts"); b.dart("S17", "S17", first="autodarts"); b.out()
check("Autodarts may be first", b.c.counts["same"] == 3 + 2 + 2 + 1 + 1 + 2)

n = b.c.counts["darts"]
b.dart("S3", "S3"); b.dart("S17", "S17"); b.out(theirs=False); b.wait(10)
check("Autodarts doesn't see the take-out: the visit still ends", b.c.counts["darts"] == n + 2)
b.dart("S9", "S9"); b.out()
check("and its old darts don't come back", b.c.counts["darts"] == n + 3 and b.c.counts["open"] == 1)

n = b.c.counts["darts"]
b.dart("S3", "S3"); b.out(ours=False); b.wait(10); b.dart("S12", "S12"); b.out()
check("we don't see it: the same", b.c.counts["darts"] == n + 2 and b.c.counts["open"] == 1)

# Autodarts changes its mind (somebody corrected it there, or it looked again)
b.dart("S3", "S17"); b.list = [mock.throw("S3")]; b.say("Throw detected"); b.out()
check("only its last word counts", b.c.counts["darts"] == n + 3 and b.c.counts["open"] == 1)

blind = Board()
blind.dart("S1", None); blind.dart("S1", None, gap=3)
check("Autodarts sees nothing at all: it says so", blind.c.state(blind.t)["trouble"] == "blind" and not blind.c.state(blind.t)["ask"])
blind.out(theirs=False); blind.wait(10)
check("and nothing is counted against it", blind.c.counts["darts"] == 0)

lines = b.lines()
check("every visit is written down", sum(len(l["darts"]) for l in lines) == b.c.counts["darts"])
root = tempfile.mkdtemp(); os.makedirs(root + "/a")
os.replace(os.path.join(b.c.folder, "visits.jsonl"), root + "/a/visits.jsonl")
counts, words = compare.report(root)
check("the result adds up", sum(counts.values()) == b.c.counts["darts"] and counts["ours"] == 1 and counts["autodarts"] == 1)
check("300 darts without an error on either side leave 1 in 100", abs(compare.bound(0, 0, 300) - 1) < 1e-9)
check("a few errors each still do", 1 < compare.bound(2, 2, 300) < 1.5)
check("clearly worse shows", compare.bound(12, 2, 300) > 4)

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
