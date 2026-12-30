"""Finding whole darts in 3D, and scoring once the board is still, on made-up pictures.
Run: python3 tests/test_dart_fit.py"""

import concurrent.futures
import contextlib
import io
import pathlib
import sys
import threading
sys.path[:0] = [str(pathlib.Path(__file__).resolve().parent), str(pathlib.Path(__file__).resolve().parent.parent / "src")]

import cv2
import numpy as np

import dart_fit
import dartboard
import detect
import fake_board as fb
import game
import lineup
import still_board

passed = failed = 0
def check(name, cond):
    global passed, failed
    passed, failed = passed + bool(cond), failed + (not cond)
    print(f"  {'OK' if cond else 'XX'}  {name}")

rng = np.random.default_rng(3)
cams = [fb.camera(c, above=a, away=d, bend=(b, .1)) for c, a, d, b in ((6, 40, 450, -.30), (2, 46, 465, -.25), (10, 37, 440, -.33))]
L = {i: lineup.from_camera(c) for i, c in enumerate(cams)}
board = {i: fb.picture(c, fb.texture(), rng, noise=0) for i, c in enumerate(cams)}

def look(darts=(), hand=None, light=1.0):
    """What the cameras see: darts [(tip, lean)], a hand, the exposure changed."""
    out = {}
    for i, cam in enumerate(cams):
        img = board[i].copy()
        # the far ones first, so near ones hide them
        far = lambda d: -np.linalg.norm(cam.p[3:6] + cv2.Rodrigues(cam.p[:3])[0] @ [*d[0], 60])
        for tip, lean in sorted(darts, key=far):
            fb.dart(img, cam, tip, lean)
        if hand is not None:
            x, y = cam.project([hand])[0].astype(int)
            cv2.ellipse(img, (int(x), int(y) - 60), (70, 120), 15, 0, 360, (120, 150, 205), -1)
        img = 255 * (img / 255.0) ** (1 / light) + rng.normal(0, 2.5, img.shape)
        out[i] = np.clip(img, 0, 255).astype(np.uint8)
    return out

def bed(r, number, off=0):
    a = np.radians(18 * dartboard.SEGMENTS.index(number) + off)
    return np.array([r * np.sin(a), r * np.cos(a)])

label = lambda d: dartboard.score_detail(*d.tip).label
empty = look()

print("One look at the board")
sets = [[bed(103, 20), bed(166, 3), bed(1, 20)], [bed(166, 11), bed(103, 6), bed(166, 14)],
        [bed(140, 20), bed(130, 1), bed(60, 18)], [bed(103, 19), bed(166, 16), bed(166, 8)],
        [bed(103, 20, -4), bed(103, 20, 4), bed(103, 5)], [bed(11, 6), bed(166, 20), bed(140, 13)]]
def hidden(i, darts, seen):
    """Whether the other darts leave fewer than two cameras that can see dart i."""
    eyes = [dart_fit.Eye(L[c], seen[c].shape) for c in L]
    evs = [dart_fit.evidence(seen[c], empty[c], e) for c, e in zip(L, eyes)]
    for j, (tip, lean) in enumerate(darts):
        if j != i:
            dart_fit._take_out(eyes, evs, dart_fit.Dart(tip, lean, {}, set()))
    return dart_fit._judge(eyes, evs, darts[i][0][None], darts[i][1][None])[2].sum() < 2

missed = extra = behind = 0
errors = []
for tips in sets:
    darts = [(t, rng.normal(0, .1, 2)) for t in tips]
    seen = look(darts, light=rng.uniform(.9, 1.12))
    found, left = dart_fit.find(seen, empty, L)
    dart_fit.polish(found, range(len(found)), seen, empty, L)
    near = [min((np.linalg.norm(f.tip - t) for f in found), default=99) for t in tips]
    lost = [i for i, n in enumerate(near) if n > 6]
    behind += sum(hidden(i, darts, seen) for i in lost)     # nobody could: it never guesses
    missed += sum(not hidden(i, darts, seen) for i in lost)
    extra += sum(min(np.linalg.norm(f.tip - t) for t in tips) > 6 for f in found)
    errors += [n for n in near if n <= 6]
check(f"18 dark darts, three at once: {missed} missed, {behind} hidden, {extra} that aren't there",
      missed == 0 and extra == 0 and behind <= 2)
check(f"half within {np.median(errors):.1f} mm, all within {max(errors):.1f}", np.median(errors) < .8 and max(errors) < 2.5)
found, left = dart_fit.find(look(light=1.12), empty, L)
check("an empty board in other light: nothing", not found and left < still_board.LEFT)
hands = [dart_fit.find(look(hand=h), empty, L) for h in ((40, 60), (20, 30), (0, 0), (-100, 20), (-60, -60))]
check("a hand isn't a dart, and doesn't pass for an empty board",
      all(not found and left > still_board.HAND for found, left in hands))
one = look([(bed(103, 20), (0, 0))])
one[0], one[1] = empty[0], empty[1]
check("what only one camera sees isn't a dart", not dart_fit.find(one, empty, L)[0])

print("A few visits, as the cameras see them")
class Table:
    """Plays pictures to the finder and the game, 20 a second."""
    def __init__(self, **rules):
        self.now, self.still = 0.0, still_board.StillBoard(L, empty)
        self.game = game.X01Game(["Ann", "Bob"], start_score=501, **rules)
        self.st, self.events, self.darts = detect.TrackerState(3), [], []
    def show(self, seconds, **k):
        frames = [look(self.darts, **k) for _ in range(2)]
        for n in range(round(seconds * 20)):
            self.now += .05
            seen = self.still.step(frames[n % 2], self.now)
            self.events += [kind for kind, _ in seen]
            with contextlib.redirect_stdout(io.StringIO()):
                detect.score_still(self.st, seen, self.game, threading.Lock())
    def throw(self, *tip):
        self.darts.append((np.array(tip), rng.normal(0, .1, 2)))
        self.show(.7)
    def pull(self):
        self.show(.2, hand=(30, 40))
        self.show(.2, hand=(-40, 10))
        self.darts = []
        self.show(.2, hand=(60, -80))
        self.show(.8)
    def labels(self):
        return [t["hit"].label for t in self.game.throws]

t = Table()
t.show(.4)
t.darts = [(bed(103, 20), np.array([-.07, .16]))]
t.show(.7)
t.darts.append((bed(103, 20, 4), np.array([-.16, -.03])))
t.show(.7)
check("two darts whose shafts cross are two, not one that moved", t.labels() == ["Triple 20", "Triple 20"])

t = Table()
t.show(.6)
for tip in (bed(103, 20), bed(103, 20, 4), bed(166, 3)):
    t.throw(*tip)
check("three darts, two of them side by side", t.labels() == ["Triple 20", "Triple 20", "Double 3"])
check("then it waits for the darts to come out", t.st.dart_state == "all_done" and t.game.player.name == "Bob")
t.show(1.0)
check("and counts nothing twice", len(t.labels()) == 3)
t.pull()
check("out they come: ready for Bob", t.st.dart_state == "watching" and t.events[-1] == "clear")
t.throw(*bed(140, 19))
t.show(1.0, hand=(20, 30))
check("a hand held still in front of the board scores nothing", len(t.labels()) == 4 and "unsure" in t.events)
t.show(.8)
t.throw(*bed(190, 7))
check("a dart outside the doubles is a miss, and counts as thrown", t.labels()[-1] == "Miss" and len(t.game.turn) == 2)
t.pull()
check("taken out after two: Ann's turn", t.game.player.name == "Ann" and t.st.dart_state == "watching")
t.darts = [(bed(103, 18), (0, 0)), (bed(103, 12), (.05, 0))]
t.show(.8)
check("two darts in at once both count", sorted(t.labels()[-2:]) == ["Triple 12", "Triple 18"])
t.darts[0] = (t.darts[0][0] + [1.5, 0], (.05, .02))
t.show(.8)
check("a dart nudged a little isn't a new one", len(t.labels()) == 7)
del t.darts[0]
t.show(.8)
t.throw(*bed(140, 6))
check("one falls out: the next dart still counts, the others only once", t.labels()[-1] == "6" and len(t.labels()) == 8)
t.game.undo()
check("and undo works as ever", t.game.dart_seq == 7)
for tips in sets[2], sets[4]:
    t = Table()
    t.show(.4)
    for tip in tips:
        t.throw(*tip)
    check("one behind the others counts when they come one by one",
          t.labels() == [dartboard.score_detail(*tip).label for tip in tips])
t = Table()
t.show(.4)
t.throw(*bed(86, 7))
t.throw(*bed(103, 7, 3))
before, there, near = len(t.labels()), t.still._there, t.still.darts[1]
t.still._there = lambda dart, *a: dart is not near and there(dart, *a)
t.throw(*bed(166, 7))
t.still._there = there
check("a dart hidden by its neighbours is found again, not counted again", t.labels()[before:] == ["Double 7"])

# The third dart of James's second match that was taken for its neighbour, nudged
t = Table()
t.show(.4)
for tip, lean in (((12, 112), (-.03, .32)), ((26.6, 124.3), (-.03, .15)), ((10.5, 107), (.2, .05))):
    t.darts.append((np.array(tip, float), np.array(lean)))
    t.show(.7)
check("three in a bunch are three", len(t.labels()) == 3 and t.labels().count("20") == 2)
t.darts = [(tip + rng.normal(0, 1, 2), np.array(lean) + rng.normal(0, .03, 2)) for tip, lean in t.darts]
t.show(.8)
check("and still three when all of them move a little", len(t.labels()) == 3)

# People move in the room behind the board, which a camera also sees
busy = still_board.StillBoard(L, empty)
off = {c: cv2.dilate((dart_fit.Eye(L[c], empty[c].shape).board() > 0).astype(np.uint8), np.ones((25, 25))) == 0 for c in L}
person = [cv2.resize(rng.integers(0, 256, (24, 3, 3), np.uint8), (90, 720)) for _ in range(2)]
seen, darts = [], [(bed(103, 20), (.05, .1))]
for n in range(30):
    frames = look(darts if n > 8 else ())
    for c in frames:
        frames[c] = frames[c].copy()
        frames[c][:, :90][off[c][:, :90]] = person[n % 2][off[c][:, :90]]
    seen += busy.step(frames, n * .05)
check("somebody moving beside the board holds nothing up", [k for k, _ in seen] == ["dart"])

# As the app runs it: a dart that lands while another is being worked out
beside = still_board.StillBoard(L, empty, threaded=True)
one, two = (bed(103, 20), (-.05, .1)), (bed(103, 20, 9), (.1, .1))
real, at_work, go_on = beside._look, threading.Event(), threading.Event()


def slow(*a):
    at_work.set()
    go_on.wait(20)
    return real(*a)


beside._look = slow
seen, now = [], 0.0
for darts in ((), (one,), (one, two)):
    frames = [look(darts) for _ in range(2)]
    for n in range(14):
        now += .05
        seen += beside.step(frames[n % 2], now)
check("the watching goes on while a dart is worked out", at_work.is_set() and not seen and len(beside.jobs) == 3)
go_on.set()
concurrent.futures.wait(beside.jobs)
seen += beside.step(frames[0], now + .05)
check("and the one that landed meanwhile counts as well", [k for k, _ in seen] == ["dart", "dart"])

print(f"\n{passed} passed, {failed} failed")
raise SystemExit(1 if failed else 0)
