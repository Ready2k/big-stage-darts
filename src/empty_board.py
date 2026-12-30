"""Is the board really empty? Our own cameras compare everything with the empty
board, photographed as they start. A dart that is in it by then belongs to the
"empty" board from there on, and is never seen (James's first two darts,
2026-12-30). So each empty board is kept, and the next one compared with it.
"""

import json

import cv2
import numpy as np

import dart_fit
import lineup

FILE = "empty_board.npz"


def remember(pictures, line_ups):
    """Keep `pictures` ({camera: colour picture of the empty board})."""
    keep = {c: p for c, p in pictures.items() if lineup.lens_of(line_ups.get(c)) is not None}
    with open(FILE, "wb") as f:
        np.savez(f, line_ups=json.dumps({c: lineup.dump(line_ups[c]) for c in keep}),
                 **{f"cam{c}": np.clip(np.round(p), 0, 255).astype(np.uint8) for c, p in keep.items()})


def _moved_to(picture, was, now):
    """The old picture as a camera sees it from where it is now."""
    h, w = picture.shape[:2]
    x, y = np.meshgrid(np.arange(0, w + 8, 8), np.arange(0, h + 8, 8))
    old = lineup.to_picture(lineup.to_board(np.c_[x.ravel(), y.ravel()].astype(np.float64), now), was)
    old = np.asarray(old, np.float32).reshape(*x.shape, 2)
    size = (x.shape[1] * 8, x.shape[0] * 8)
    grid = [cv2.warpAffine(old[..., k], np.float32([[8, 0, 0], [0, 8, 0]]), size)[:h, :w] for k in (0, 1)]
    return cv2.remap(picture, grid[0], grid[1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def darts_in(pictures, line_ups):
    """How many darts seem to be in the board, or came out since the last time:
    a picture can't tell those apart. None when there is nothing to compare with."""
    try:
        with np.load(FILE) as kept:
            was = lineup.parse(json.loads(str(kept["line_ups"])))
            old = {c: kept[f"cam{c}"] for c in was}
    except (OSError, ValueError, KeyError, TypeError, AttributeError, EOFError):
        return None
    now = {c: np.clip(np.round(p), 0, 255).astype(np.uint8) for c, p in pictures.items()
           if c in old and old[c].shape == p.shape and lineup.lens_of(line_ups.get(c)) is not None}
    if len(now) < 2:
        return None
    moved = {c: _moved_to(old[c], was[c], line_ups[c]) for c in now}
    return len(dart_fit.find(now, moved, line_ups, most=3)[0])
