"""Lining a camera up from the board's wires, on made-up pictures.
Run: python3 tests/test_board_wires.py"""

import json
import os
import pathlib
import sys
import tempfile
sys.path[:0] = [str(pathlib.Path(__file__).resolve().parent), str(pathlib.Path(__file__).resolve().parent.parent / "src")]

import cv2
import numpy as np

import align
import board_wires as bw
import dartboard
import detect
import fake_board as fb
import line_tips
import lineup

passed = failed = 0
def check(name, cond):
    global passed, failed
    passed, failed = passed + bool(cond), failed + (not cond)
    print(f"  {'OK' if cond else 'XX'}  {name}")

rng = np.random.default_rng(2)
tex = fb.texture()
spots = np.vstack([bw.polar(r, np.arange(0, 360, 9)) for r in (10, 50, 103, 140, 166)])
def off(cam, true):
    return np.linalg.norm(cam.to_board(true.project(spots)) - spots, axis=1).max()

print("Finding the camera")
true = [fb.camera(c, above=a, away=d, focal=f, bend=(b, 0.1), middle=m)
        for c, a, d, f, b, m in ((2, 40, 450, 700, -.30, (640, 360)),
                                 (6, 48, 470, 735, -.25, (655, 350)),
                                 (10, 36, 440, 680, -.34, (622, 371)))]
pictures = [fb.picture(t, tex, rng) for t in true]
found = [bw.line_up(p, t.project) for p, t in zip(pictures, true)]
check("all three found", all(found))
check("within half a millimetre everywhere", all(off(c, t) < 0.5 for c, t in zip(found, true)))
check("and says so", all(c.quality == "good" for c in found))
check("the numbers say which is the 20, without any earlier line-up",
      all(c.read and off(c, t) < 0.5 for c, t in zip(map(bw.line_up, pictures), true)))
check("and win from an earlier line-up of another camera", off(bw.line_up(pictures[0], true[2].project), true[0]) < 0.5)
blank = fb.picture(true[1], fb.texture(numbers=[]), rng)
alone = bw.line_up(blank)
check("a board without numbers: right but for a turn of whole pairs, and says so",
      not alone.read and min(off(alone.turned(2 * k), true[1]) for k in range(10)) < 0.5)
rough = lambda mm: true[1].project(mm + [6, -5])
check("then a rough earlier line-up is enough to know the 20", off(bw.line_up(blank, rough), true[1]) < 0.5)
odd = bw.line_up(fb.picture(true[1], fb.texture(numbers=rng.permutation(20) + 1), rng))
check("numbers in some other order aren't believed", not odd.read)

print("Harder pictures")
warm = np.clip(fb.picture(true[0], tex, rng) * np.array([.6, .9, 1.15]) * .6, 0, 255).astype(np.uint8)
check("warm and dark", off(bw.line_up(warm, true[0].project), true[0]) < 0.6)
green = fb.picture(true[2], fb.texture(surround=(60, 130, 40)), rng)
check("a green surround, with an earlier line-up", off(bw.line_up(green, true[2].project), true[2]) < 0.6)
hand = pictures[0].copy()
cv2.rectangle(hand, (560, 470), (760, 720), (40, 40, 40), -1)
check("something over the edge", off(bw.line_up(hand, true[0].project), true[0]) < 0.6)

print("No board, no line-up")
check("grey", bw.line_up(np.full((720, 1280, 3), 60, np.uint8)) is None)
check("noise", bw.line_up(rng.integers(0, 255, (720, 1280, 3), dtype=np.uint8)) is None)

print("Lining up again when detection starts")
class Reader:
    def __init__(self, i, img): self.index, self.img = i, img
    def get_frame(self): return self.img.copy()
os.chdir(tempfile.mkdtemp())
right = {i: lineup.from_camera(t) for i, t in enumerate(true)}
swapped = {0: right[2], 1: right[1], 2: right[0]}
now = detect.renew_alignment([Reader(i, p) for i, p in enumerate(pictures)], swapped)
check("cameras that swapped places are put right, and saved",
      all(lineup.apart(H, right[i]) < 0.5 for h in (now, lineup.load()) for i, H in h.items()))
check("a good line-up is left alone", now[1] is right[1])
kept = detect.renew_alignment([Reader(1, blank), Reader(0, np.full((720, 1280, 3), 60, np.uint8))], swapped)
check("so is any other when the board can't be read", all(kept[i] is swapped[i] for i in swapped))

print("Saved line-ups")
H = {i: lineup.from_camera(c) for i, c in enumerate(found)}
back = lineup.parse(json.loads(json.dumps({str(i): lineup.dump(h) for i, h in H.items()})))
px = true[0].project(spots)
check("the same after saving", np.allclose(lineup.to_board(px, H[0]), lineup.to_board(px, back[0])))
check("there and back", np.allclose(lineup.to_picture(lineup.to_board(px, back[0]), back[0]), px, atol=0.05))
turned = lineup.turned(back[0], 2)
check("turning two numbers puts the 18 where the 20 was",
      np.allclose(np.array(detect.canonical_to_mm(lineup.to_board(true[0].project([[0, 100]]), turned)[0])), bw.polar(100, 36), atol=0.5))
hand_made = lineup.parse({"0": np.eye(3).tolist()})[0]
check("a line-up by hand still works", lineup.lens_of(hand_made) is None and np.allclose(lineup.to_board([[7, 9]], hand_made), [[7, 9]]))
check("the board area has the bull and not the corner",
      (lambda m: m[tuple(np.round(true[0].project([[0, 0]])[0]).astype(int)[::-1])] == 255 and m[0, 0] == 0)(detect.roi_from_homography(back[0], (720, 1280))))
seen = []
put, align.cv2.putText = cv2.putText, lambda img, text, at, *a: seen.append((text, at)) or img
align.draw_mesh(np.zeros((500, 500, 3), np.uint8), lineup.LineUp(np.eye(3)), 1, 1)
align.cv2.putText = put
check("the mesh writes each number inside its own segment",
      len(seen) == 40 and all(dartboard.score_detail(*detect.canonical_to_mm((x + 8, y - 5))).segment == int(t) for t, (x, y) in seen))

print("Whole darts, through our own dart finder")
def throw(tip, lean):
    """A dart drawn into all three pictures: (tip in mm, score found)."""
    d = np.array([*lean, 1.0]) / np.linalg.norm([*lean, 1.0])
    shafts = {}
    for i, t in enumerate(true):
        K, dist = bw.lens_matrices(t.lens)
        p = np.array([[*tip, 0]]) + np.linspace(0, 150, 60)[:, None] * d
        line = cv2.projectPoints(p.reshape(-1, 1, 3), t.p[:3], t.p[3:6], K, dist)[0].reshape(-1, 2)
        now = pictures[i].copy()
        for a, b, s in zip(line, line[1:], np.linspace(0, 150, 60)):
            cv2.line(now, *(tuple(int(v * 16) for v in q) for q in (a, b)), (200, 60, 200), 3 if s < 30 else 9, cv2.LINE_AA, 4)
        found_darts, _ = detect.detect_all_darts(now, cv2.cvtColor(pictures[i], cv2.COLOR_BGR2GRAY), detect.roi_from_homography(back[i], (720, 1280)))
        shafts[i] = lineup.shafts(found_darts, back[i])
    tips = line_tips.find_tips_by_lines(shafts, back, tight_2cam=detect.CLUSTER_TIGHT, tight_3cam=detect.CLUSTER_TIGHT_3CAM)
    return np.array(detect.canonical_to_mm(tips[0][0])) if tips else np.array([999, 999])
errors = []
for name, tip in (("Triple 20", (0, 103)), ("Double 3", (0, -166)), ("Bullseye", (0, 0)), ("Double 11", (-166, 0)), ("Triple 6", (103, 0))):
    at = throw(tip, rng.normal(0, .1, 2))
    errors.append(np.linalg.norm(at - tip))
    check(f"{name}, {errors[-1]:.1f} mm off", dartboard.score_detail(*at).label == name)

print(f"\n{passed} passed, {failed} failed")
raise SystemExit(1 if failed else 0)
