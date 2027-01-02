"""How each camera's picture maps onto the board, as saved in alignment.json.

A camera is either lined up by hand (`"0": [[..],[..],[..]]`, a plain 3x3) or
from the board's wires (`"0": {"matrix": 3x3, "lens": [f, cx, cy, k1, k2],
"error_mm": .., "method": "wires"}`). In the second case the matrix is for
*flattened* pixels, so nothing may use it on a raw pixel: go through to_board(),
to_picture(), warp() and shafts(), which do the right thing for both.
"""

import json
import math
from pathlib import Path

import cv2
import numpy as np

import board_wires
import dartboard

SIZE   = 500          # the canonical board picture, see detect.py
CENTRE = 250
SCALE  = 220 / dartboard.DOUBLE_OUT      # canonical px per mm
MM_TO_CANONICAL = np.array([[SCALE, 0, CENTRE], [0, -SCALE, CENTRE], [0, 0, 1]])


class LineUp(np.ndarray):
    """The 3x3, with the lens that goes with it (None for a hand line-up)."""

    def __new__(cls, matrix, lens=None, error_mm=None):
        obj = np.asarray(matrix, dtype=np.float64).view(cls)
        obj.lens = [float(v) for v in lens] if lens else None
        obj.error_mm = error_mm
        return obj

    def __array_finalize__(self, obj):
        self.lens = getattr(obj, "lens", None)
        self.error_mm = getattr(obj, "error_mm", None)


def from_camera(cam):
    """A LineUp from a board_wires.Camera."""
    return LineUp(MM_TO_CANONICAL @ cam.flat_to_board(), cam.lens, cam.error)


def find(frames, H=None):
    """The line-up from the board's wires (and whether its numbers could be read),
    or (None, False). `frames` are averaged to take the noise out; H is an earlier
    line-up, for when the board can't be found or read without one."""
    picture = np.mean([f.astype(np.float32) for f in frames], axis=0).round().astype(np.uint8)

    def hint(mm):
        return to_picture(cv2.perspectiveTransform(mm.reshape(-1, 1, 2), MM_TO_CANONICAL), H)

    cam = board_wires.line_up(picture, None if H is None else hint)
    return (None, False) if cam is None else (from_camera(cam), cam.read)


def apart(A, B):
    """How far two line-ups of one camera disagree, in mm, at worst on the board."""
    a = np.radians(np.arange(0, 360, 30))
    pts = CENTRE + SCALE * np.concatenate([r * np.c_[np.cos(a), np.sin(a)] for r in (50, 103, 166)])
    return float(np.linalg.norm(to_board(to_picture(pts, A), B) - pts, axis=1).max() / SCALE)


def save(line_ups, path="alignment.json"):
    Path(path).write_text(json.dumps({str(k): dump(H) for k, H in line_ups.items()}, indent=2))


def parse(data):
    """{camera: LineUp} from alignment.json's contents."""
    out = {}
    for cam, v in data.items():
        if isinstance(v, dict):
            out[int(cam)] = LineUp(v["matrix"], v.get("lens"), v.get("error_mm"))
        else:
            out[int(cam)] = LineUp(v)
    return out


def dump(H):
    """What alignment.json keeps for one camera."""
    if lens_of(H) is None:
        return np.asarray(H).tolist()
    return {"matrix": np.asarray(H).tolist(), "lens": H.lens,
            "error_mm": None if H.error_mm is None else round(H.error_mm, 3), "method": "wires"}


def load(path="alignment.json"):
    p = Path(path)
    return parse(json.loads(p.read_text())) if p.exists() else {}


def lens_of(H):
    return getattr(H, "lens", None)


def flat(px, H):
    """Pixels with the lens bend taken out, which is what the 3x3 is for."""
    px = np.asarray(px, float).reshape(-1, 2)
    return px if lens_of(H) is None else board_wires.flatten(px, H.lens)


def to_board(px, H):
    """Pixels to the canonical board picture."""
    return cv2.perspectiveTransform(flat(px, H).reshape(-1, 1, 2), np.asarray(H)).reshape(-1, 2)


def to_picture(pts, H):
    """The canonical board picture to pixels."""
    pts = np.asarray(pts, float).reshape(-1, 1, 2)
    px = cv2.perspectiveTransform(pts, np.linalg.inv(np.asarray(H))).reshape(-1, 2)
    if lens_of(H) is None:
        return px
    K, d = board_wires.lens_matrices(H.lens)
    rays = np.c_[(px - K[:2, 2]) / [K[0, 0], K[1, 1]], np.ones(len(px))]
    return cv2.projectPoints(rays.reshape(-1, 1, 3), np.zeros(3), np.zeros(3), K, d)[0].reshape(-1, 2)


def warp(frame, H):
    """The camera's picture as seen from straight ahead, canonical size."""
    if lens_of(H) is not None:
        K, d = board_wires.lens_matrices(H.lens)
        frame = cv2.undistort(frame, K, d)
    return cv2.warpPerspective(frame, np.asarray(H), (SIZE, SIZE))


def shafts(darts, H):
    """[(end, end)] in the pixels the 3x3 is for, from detect_all_darts(). With a
    lens the outline is flattened first and the line fitted again: a bent picture
    of a straight dart gives a line that misses the tip."""
    if lens_of(H) is None:
        return [(p1, p2) for p1, p2, _c in darts]
    return [ends(flat(c, H).astype(np.float32)) for _p1, _p2, c in darts]


def ends(pts):
    """Both ends of the line through an outline (float32, n x 2), sub-pixel."""
    vx, vy, x0, y0 = cv2.fitLine(pts, cv2.DIST_L2, 0, 0.01, 0.01).flatten()
    t = (pts[:, 0] - x0) * vx + (pts[:, 1] - y0) * vy
    lo, hi = t.min(), t.max()
    return ((float(x0 + lo * vx), float(y0 + lo * vy)), (float(x0 + hi * vx), float(y0 + hi * vy)))


def turned(H, numbers):
    """The same line-up with the board turned clockwise by `numbers` numbers."""
    a = math.radians(18 * numbers)
    c, s = math.cos(a), math.sin(a)
    T = np.array([[1, 0, CENTRE], [0, 1, CENTRE], [0, 0, 1]], float)
    R = T @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]) @ np.linalg.inv(T)
    return LineUp(R @ np.asarray(H), lens_of(H), H.error_mm)
