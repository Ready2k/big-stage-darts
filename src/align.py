#!/usr/bin/env python3
"""
Line up the cameras.

For each camera the board's wires are found by themselves (board_wires.py) and
the dartboard mesh is drawn over the picture. A person checks that the numbers
are right, turns the mesh if they aren't, and confirms. If the board can't be
found, the four handles can still be dragged onto it, which is much less exact.

Run from the web UI: Settings, Line up the cameras (this module has no standalone
window). Then detect.py uses the saved alignment for scoring.

Controls (per camera):
  A          — find the board again
  T          — turn the mesh by two numbers (the colours rule out one)
  Left-drag  — move the nearest handle (by hand from then on)
  Enter      — confirm this camera
  R          — reset the handles to the middle
"""

import math
import json
import time
import threading
from collections import deque
from pathlib import Path

import cv2
import numpy as np

import dartboard
import board_wires
import lineup

CAMERAS  = [0, 1, 2]
LABELS   = {0: "Darts Cam 0", 1: "Darts Cam 1", 2: "Darts Cam 2"}
OUT_FILE = Path("alignment.json")

CANONICAL_SIZE   = 500
CANONICAL_CENTRE = CANONICAL_SIZE // 2   # 250 px
CANONICAL_RADIUS = 220                   # px = DOUBLE_OUT ring

# Diamond control points in canonical board space.
# Using a diamond (top/right/bottom/left) instead of a cross (bull/top/right/left)
# ensures only 2 of 4 points share the same canonical y-coordinate.
# A cross (old design) put 3 points at y=250, which made the perspective transform
# degenerate: canonical y always collapsed to 250 regardless of camera position.
CTRL_CANONICAL_DEFAULT = np.array([
    [CANONICAL_CENTRE,                    CANONICAL_CENTRE - CANONICAL_RADIUS],  # 0 top    (Seg 20)
    [CANONICAL_CENTRE + CANONICAL_RADIUS, CANONICAL_CENTRE],                     # 1 right  (Seg  6)
    [CANONICAL_CENTRE,                    CANONICAL_CENTRE + CANONICAL_RADIUS],  # 2 bottom (Seg  3)
    [CANONICAL_CENTRE - CANONICAL_RADIUS, CANONICAL_CENTRE],                     # 3 left   (Seg 11)
], dtype=np.float32)

CTRL_LABELS_DEFAULT  = ["Seg 20", "Seg 6", "Seg 3", "Seg 11"]
CTRL_COLOURS_DEFAULT = [
    (0,   255,   0),   # green   — outer double of 20 (12 o'clock)
    (255, 100,   0),   # blue    — outer double of  6 ( 3 o'clock)
    (0,   200, 200),   # cyan    — outer double of  3 ( 6 o'clock)
    (255,   0, 255),   # magenta — outer double of 11 ( 9 o'clock)
]

def _cam_ctrl(cam_idx):
    return (CTRL_CANONICAL_DEFAULT, CTRL_LABELS_DEFAULT, CTRL_COLOURS_DEFAULT)
HANDLE_R = 14   # hit-test radius in display pixels

DISP_W = 960
DISP_H = 540


# ── Camera reader ─────────────────────────────────────────────────────────────

class CameraReader:
    def __init__(self, index):
        self.index   = index
        self.cap     = cv2.VideoCapture(index)
        self._frame  = None
        self._lock   = threading.Lock()
        self._stop   = threading.Event()
        self._thread = threading.Thread(target=self._run, daemon=True)

    def start(self):
        self._thread.start()
        return self

    def stop(self):
        self._stop.set()
        self._thread.join(timeout=2)
        self.cap.release()

    def _run(self):
        while not self._stop.is_set():
            ret, frame = self.cap.read()
            if ret:
                with self._lock:
                    self._frame = frame

    def get_frame(self):
        with self._lock:
            return self._frame.copy() if self._frame is not None else None


# ── Mesh drawing ──────────────────────────────────────────────────────────────

def _to_display(pts, H, sx, sy):
    """Canonical points to whole display pixels, through line-up H."""
    return np.round(lineup.to_picture(pts, H) * [sx, sy]).astype(np.int32)


def _on_board(r_mm, degrees):
    """Canonical points r_mm from the bull, `degrees` clockwise from the 20."""
    a = np.radians(degrees)
    r = r_mm * CANONICAL_RADIUS / dartboard.DOUBLE_OUT
    return np.stack(np.broadcast_arrays(CANONICAL_CENTRE + r * np.sin(a),
                                        CANONICAL_CENTRE - r * np.cos(a)), -1)


def draw_mesh(img, H, sx, sy):
    """Overlay the dartboard mesh on img through line-up H (camera → canonical)."""
    for r_mm, col, thick in [
        (dartboard.DOUBLE_OUT, (80,  80, 220), 2),
        (dartboard.DOUBLE_IN,  (60,  60, 160), 1),
        (dartboard.TREBLE_OUT, (80,  80, 220), 2),
        (dartboard.TREBLE_IN,  (60,  60, 160), 1),
        (dartboard.BULLS_R,    (0,  200, 200), 2),
        (dartboard.BULL_R,     (0,  200, 200), 2),
    ]:
        cv2.polylines(img, [_to_display(_on_board(r_mm, np.arange(0, 360, 5)), H, sx, sy)], True, col, thick)

    # Wires between the numbers, in short pieces because a lens bends them
    for i in range(20):
        wire = _on_board(np.linspace(dartboard.BULLS_R, dartboard.DOUBLE_OUT, 12), 18 * i + 9)
        cv2.polylines(img, [_to_display(wire, H, sx, sy)], False, (55, 55, 110), 1)

    # Each number in the middle of its segment
    for i, seg in enumerate(dartboard.SEGMENTS):
        dx, dy = map(int, _to_display([_on_board(133, 18 * i)], H, sx, sy)[0])
        if 0 <= dx < img.shape[1] and 0 <= dy < img.shape[0]:
            for colour, thick in (((0, 0, 0), 3), ((0, 255, 255), 1)):
                cv2.putText(img, str(seg), (dx - 8, dy + 5),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, colour, thick, cv2.LINE_AA)


def draw_handles(img, ctrl_cam, sx, sy, drag_idx=None, labels=None, colours=None):
    """Draw draggable control point handles in display space."""
    labels  = labels  or CTRL_LABELS_DEFAULT
    colours = colours or CTRL_COLOURS_DEFAULT
    for i, (ox, oy) in enumerate(ctrl_cam):
        dx, dy = int(ox * sx), int(oy * sy)
        col    = colours[i]
        size   = HANDLE_R + 5 if i == drag_idx else HANDLE_R
        cv2.circle(img, (dx, dy), size, col, 2)
        cv2.circle(img, (dx, dy), 3,    col, -1)
        cv2.putText(img, labels[i], (dx + size + 4, dy + 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.42, col, 1)


# ── Auto-detect board for initial handle placement ────────────────────────────

def center_handles(frame):
    """Place handles in a diamond pattern matching the canonical layout order:
    index 0=top, 1=right, 2=bottom, 3=left."""
    h, w = frame.shape[:2]
    cx, cy = w / 2, h / 2
    r = min(w, h) * 0.25
    return np.array([
        [cx,     cy - r],   # 0 Top    (Seg 20) — Green
        [cx + r, cy    ],   # 1 Right  (Seg  6) — Blue
        [cx,     cy + r],   # 2 Bottom (Seg  3) — Cyan
        [cx - r, cy    ],   # 3 Left   (Seg 11) — Magenta
    ], dtype=np.float32)


def auto_place_handles(frame):
    """Try HoughCircles for initial placement; fall back to diamond cross."""
    gray    = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (9, 9), 2)
    h, w    = gray.shape
    circles = cv2.HoughCircles(
        blurred, cv2.HOUGH_GRADIENT, dp=1.2,
        minDist=min(h, w) // 2,
        param1=80, param2=35,
        minRadius=int(min(h, w) * 0.15),
        maxRadius=int(min(h, w) * 0.65),
    )
    if circles is not None:
        cx, cy, r = np.round(circles[0][0]).astype(float)
        pts = np.array([
            [cx,     cy - r],   # 0 Top    (Seg 20)
            [cx + r, cy    ],   # 1 Right  (Seg  6)
            [cx,     cy + r],   # 2 Bottom (Seg  3)
            [cx - r, cy    ],   # 3 Left   (Seg 11)
        ], dtype=np.float32)
        margin = 20
        if (pts[:, 0].min() >= margin and pts[:, 0].max() <= w - margin and
                pts[:, 1].min() >= margin and pts[:, 1].max() <= h - margin):
            print(f"    Board circle found at ({cx:.0f},{cy:.0f}) r={r:.0f}px")
            return pts
    print("    Using centre cross — drag handles onto the board")
    return center_handles(frame)


def by_hand(ctrl_cam, ctrl_canonical):
    """The line-up four handles make, or None if they can't be a board."""
    try:
        H = cv2.getPerspectiveTransform(np.float32(ctrl_cam), np.float32(ctrl_canonical))
    except (cv2.error, np.linalg.LinAlgError):
        return None
    ok = np.isfinite(H).all() and abs(np.linalg.det(H)) > 1e-9
    return lineup.LineUp(H) if ok else None


def find_board(frames, H=None):
    """The line-up from the board's wires, or None. `frames` are averaged to take
    the noise out; H is an earlier line-up, for which number is on top."""
    picture = np.mean([f.astype(np.float32) for f in frames], axis=0).round().astype(np.uint8)

    def hint(mm):
        return lineup.to_picture(cv2.perspectiveTransform(
            mm.reshape(-1, 1, 2), lineup.MM_TO_CANONICAL), H)

    cam = board_wires.line_up(picture, None if H is None else hint)
    return None if cam is None else lineup.from_camera(cam)


# ── Per-camera alignment session ──────────────────────────────────────────────

def _status(H, failed):
    if failed:
        return "Board not found. Is it empty, lit and whole in the picture? Or drag the handles.", (60, 160, 255)
    if H is None:
        return "These handles can't be a board", (60, 160, 255)
    if lineup.lens_of(H) is None:
        return "Lined up by hand: Find the board is far more exact", (60, 160, 255)
    good = H.error_mm <= board_wires.GOOD
    word = "good" if good else "fair" if H.error_mm <= board_wires.FAIR else "poor, try again with more even light"
    return f"Found the wires, {H.error_mm:.1f} mm off: {word}. Are the numbers right?", (120, 255, 120) if good else (60, 220, 255)


def stream_frames(event_queue):
    print("Darts mesh alignment starting in Web UI...")
    try:
        existing = lineup.load(OUT_FILE)
    except (ValueError, KeyError, TypeError, AttributeError) as e:
        print(f"    alignment.json can't be read ({e}): starting afresh")
        existing = {}
    saved = {str(k): lineup.dump(H) for k, H in existing.items()}

    readers = [CameraReader(i).start() for i in CAMERAS]
    try:
        time.sleep(1.0)
        for reader in readers:
            yield from _one_camera(reader, existing.get(reader.index), saved, event_queue)
    finally:
        for r in readers:
            r.stop()

    # Finished alignment, yield a completion message
    final_frame = np.zeros((DISP_H, DISP_W, 3), dtype=np.uint8)
    cv2.putText(final_frame, "Alignment Complete! Saved to alignment.json", (50, DISP_H//2), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
    yield _mjpeg(final_frame)


def _mjpeg(img):
    _, buffer = cv2.imencode('.jpg', img, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
    return (b'--frame\r\n'
            b'Content-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')


def _one_camera(reader, H, saved, event_queue):
    cam_idx = reader.index
    ctrl_canonical, ctrl_labels, ctrl_colours = _cam_ctrl(cam_idx)
    frame = None
    for _ in range(60):
        frame = reader.get_frame()
        if frame is not None:
            break
        time.sleep(0.05)
    if frame is None:
        return

    h, w = frame.shape[:2]
    if H is not None:       # an old line-up from some other camera is no help
        pts = lineup.to_picture(ctrl_canonical, H)
        if not (np.isfinite(pts).all() and (pts > [-w * 0.3, -h * 0.3]).all() and (pts < [w * 1.3, h * 1.3]).all()):
            H = None
    if H is None:
        handles = auto_place_handles(frame)
        H, known = by_hand(handles, ctrl_canonical), None
    else:
        handles, known = pts.astype(np.float32), H
    label = LABELS.get(cam_idx, f"Camera {cam_idx}")
    recent = deque(maxlen=12)
    drag, failed, look = None, False, True      # look for the wires straight away

    while True:
        frame = reader.get_frame()
        if frame is None:
            time.sleep(0.03)
            continue
        recent.append(frame)
        sx, sy = DISP_W / frame.shape[1], DISP_H / frame.shape[0]

        if look and len(recent) == recent.maxlen:
            look = False
            found = find_board(recent, known)
            failed = found is None
            if found is not None:
                H = known = found
                handles = lineup.to_picture(ctrl_canonical, H).astype(np.float32)
                print(f"    {label}: wires found, {H.error_mm:.2f} mm off")
            else:
                print(f"    {label}: board not found")

        display = cv2.resize(frame, (DISP_W, DISP_H))
        if H is not None:
            draw_mesh(display, H, sx, sy)
        draw_handles(display, handles, sx, sy, drag, labels=ctrl_labels, colours=ctrl_colours)
        ov = display.copy()
        cv2.rectangle(ov, (0, 0), (DISP_W, 58), (0, 0, 0), -1)
        cv2.addWeighted(ov, 0.6, display, 0.4, 0, display)
        cv2.putText(display, label, (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 255, 0), 2)
        text, colour = ("Looking for the board...", (255, 255, 255)) if look else _status(H, failed)
        cv2.putText(display, text, (8, 47), cv2.FONT_HERSHEY_SIMPLEX, 0.55, colour, 1, cv2.LINE_AA)

        # Process Web Events
        while event_queue:
            ev = event_queue.pop(0)
            kind = ev.get('type')
            if kind == 'keydown':
                kind = {'r': 'reset', 'a': 'auto', 't': 'turn', 'enter': 'confirm'}.get(ev.get('key', '').lower())
            if kind == 'mousedown':
                ox, oy = ev['x'] / sx, ev['y'] / sy
                dists = [math.hypot(ox - p[0], oy - p[1]) for p in handles]
                idx = int(np.argmin(dists))
                if dists[idx] < HANDLE_R / min(sx, sy) * 2.5:
                    drag = idx
            elif kind == 'mousemove' and drag is not None:
                handles[drag] = [ev['x'] / sx, ev['y'] / sy]
                H, failed = by_hand(handles, ctrl_canonical), False
                known = H if H is not None else known
            elif kind == 'mouseup':
                drag = None
            elif kind == 'auto':
                look = True
                recent.clear()
            elif kind == 'turn' and H is not None:
                H = known = lineup.turned(H, 2)
                handles = lineup.to_picture(ctrl_canonical, H).astype(np.float32)
            elif kind == 'reset':
                handles, failed = center_handles(frame), False
                H = known = by_hand(handles, ctrl_canonical)
            elif kind == 'confirm' and H is not None and not look:
                saved[str(cam_idx)] = lineup.dump(H)
                OUT_FILE.write_text(json.dumps(saved, indent=2))
                return

        yield _mjpeg(display)
        time.sleep(0.03)


def main():
    pass

if __name__ == "__main__":
    main()
