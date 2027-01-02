"""A match waits until our own cameras can score, and the board is really empty.
Runs the real detection loop with made-up cameras.
Run: python3 tests/test_cameras_ready.py"""
import contextlib
import io
import os
import pathlib
import sys
import tempfile
import threading
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "src"))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
os.chdir(tempfile.mkdtemp())            # the line-up and the empty board are saved here

import numpy as np

import ai
import dartboard
import detect
import empty_board
import fake_board as fb
import lineup

passed = failed = 0


def check(name, cond):
    global passed, failed
    print(f"  {'OK ' if cond else 'FAIL'} {name}")
    passed, failed = passed + bool(cond), failed + (not cond)


rng = np.random.default_rng(3)
eyes = [fb.camera(c, above=a, away=d, bend=(b, .1)) for c, a, d, b in ((6, 40, 450, -.30), (2, 46, 465, -.25), (10, 37, 440, -.33))]
bare = [fb.picture(c, fb.texture(), rng, noise=0) for c in eyes]
speckle = [rng.normal(0, 2, bare[0].shape) for _ in range(4)]


def bed(r, number):
    a = np.radians(18 * dartboard.SEGMENTS.index(number))
    return np.array([r * np.sin(a), r * np.cos(a)])


def views(*tips):
    """The four pictures each camera goes round, with darts in the board."""
    out = []
    for cam, img in zip(eyes, bare):
        img = img.copy()
        for tip in tips:
            fb.dart(img, cam, tip, (.05, .1))
        out.append([np.clip(img + s, 0, 255).astype(np.uint8) for s in speckle])
    return out


scene, dead = views(), set()


class Camera:
    """Stands in for CameraReader."""
    cap = type("Cap", (), {"isOpened": lambda self: True})()

    def __init__(self, index):
        self.index = index

    def start(self):
        return self

    def stop(self):
        pass

    def get_frame(self):
        return None if self.index in dead else scene[self.index][int(time.time() * 30) % 4]


detect.CameraReader = Camera
detect.say = lambda *a: None
state = lambda: (detect.STATUS.get("cameras") or {}).get("state")


def wait(want, seconds=25):
    end = time.time() + seconds
    while time.time() < end and state() not in want:
        time.sleep(.02)
    return state() in want


def start(**k):
    detect.new_game(players=["Ann", "Bob"], start_score=501, **k)
    detect.start_detection()


labels = lambda: [t["hit"].label for t in detect.GAME.throws]
with contextlib.redirect_stdout(io.StringIO()):
    lineup.save({i: lineup.from_camera(c) for i, c in enumerate(eyes)})
    began = time.time()
    start()
first = detect.game_state()["cameras"]
check("not ready from the first moment", first["state"] == "starting" and detect.cameras_busy() and ai._must_wait())
quiet = io.StringIO()
with contextlib.redirect_stdout(quiet):
    ok = wait(("ready",))
    took = time.time() - began
check(f"ready after {took:.1f} s", ok and not detect.cameras_busy() and not ai._must_wait())
check("the empty board is kept", os.path.exists(empty_board.FILE))
with contextlib.redirect_stdout(quiet):
    time.sleep(.8)
    scene = views(bed(103, 20))
    time.sleep(2.5)
check("then a dart scores", labels() == ["Triple 20"])

with contextlib.redirect_stdout(quiet):
    detect.stop_detection()
check("nothing to wait for once detection stops", detect.STATUS["cameras"] is None and not detect.cameras_busy())

print("Darts in the board as the cameras start")
with contextlib.redirect_stdout(quiet):
    start()
    ok = wait(("darts", "ready"))
check("they are noticed", ok and state() == "darts")
with contextlib.redirect_stdout(quiet):
    scene = views()
    ok = wait(("ready",))
check("taken out, it starts by itself", ok)
with contextlib.redirect_stdout(quiet):
    time.sleep(.8)
    scene = views(bed(140, 6))
    time.sleep(2.5)
check("and the first dart scores", labels() == ["6"])
with contextlib.redirect_stdout(quiet):
    detect.stop_detection()
    start()
    wait(("darts",))
    detect.answer_cameras("go_on")
    ok = wait(("ready",))
check("somebody can say that the board is empty", ok)
with contextlib.redirect_stdout(quiet):
    detect.stop_detection()

print("A dart thrown too early")
scene = views()
os.remove(empty_board.FILE)             # nothing to compare with yet
seen = []
with contextlib.redirect_stdout(quiet):
    real = detect.capture_background

    def early(*a, **k):
        global scene
        out = real(*a, **k)
        if not seen:
            scene = views(bed(103, 20))   # lands while the board is photographed
        seen.append(state())
        return out

    detect.capture_background = early
    start()
    ok = wait(("moving",))
    detect.capture_background = real
check("isn't taken for part of the empty board", ok)
with contextlib.redirect_stdout(quiet):
    detect.stop_detection()

print("A camera that gives no picture")
scene, dead = views(), {1}
with contextlib.redirect_stdout(quiet):
    start()
    ok = wait(("failed",), 30)
c = detect.STATUS["cameras"]
check("is named, and nobody throws meanwhile", ok and c["missing"] == ["Darts Cam 1"] and c["working"] == 2 and detect.cameras_busy())
with contextlib.redirect_stdout(quiet):
    dead = set()
    ok = wait(("ready",))
check("once it is back, the match starts by itself", ok and detect.STATUS["cameras"]["missing"] == [])
with contextlib.redirect_stdout(quiet):
    detect.stop_detection()
    dead = {2}
    start()
    wait(("failed",), 30)
    detect.answer_cameras("go_on")
    ok = wait(("ready",))
    time.sleep(.8)
    scene = views(bed(103, 19))
    time.sleep(2.5)
check("or it goes on with the other two, which score", ok and labels() == ["Triple 19"])
with contextlib.redirect_stdout(quiet):
    detect.stop_detection()
    dead = {0, 1, 2}
    start()
    wait(("failed",), 30)
    detect.answer_cameras("go_on")
    ok = wait(("none",))
check("without any, the board can be clicked instead", ok and not detect.cameras_busy())
with contextlib.redirect_stdout(quiet):
    t = time.time()
    detect.stop_detection()
check("and the cameras are let go at once", time.time() - t < 2 and detect._cameras_free.is_set())

if failed:
    print(quiet.getvalue()[-6000:])
print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
