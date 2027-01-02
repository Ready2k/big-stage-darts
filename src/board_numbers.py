"""Which number is on top? Read off the board's number ring.

The colours leave ten ways to turn a board (see board_wires.py). An earlier
line-up can't settle it either: when the cameras change places on the USB hub,
as James's did, it belongs to another camera and says something wrong. The
numbers printed on the board always know.

This isn't reading each number well, which is hard at a low angle. The ring is
unrolled into a strip, and each spot is compared with a drawing of all twenty
numbers. For each way to turn the board the twenty likenesses are added up, and
only one turn gets good marks nearly everywhere.
"""

import functools

import cv2
import numpy as np

import dartboard

# The strip: one number is CELL wide, and MM_TALL mm of the board is TALL high.
CELL, TALL, MM_TALL = 48, 72, 56
INNER = 172                 # mm from the bull, just outside the doubles
FONTS = [(cv2.FONT_HERSHEY_SIMPLEX, 3), (cv2.FONT_HERSHEY_SIMPLEX, 5)]
HEIGHTS = [20, 25]          # of the numbers, on the strip
WIDTHS = [10, 13]           # of one figure
# How much better the best turn must be than the next. James's board gives 0.095
# or more on all 12 pictures; numbers in a jumbled order gave at most 0.071.
SURE = 0.08


def strip(gray, project):
    """The number ring unrolled: the 20 in the middle of the first cell, outside up."""
    r = INNER + MM_TALL * (np.arange(TALL)[::-1] + 0.5) / TALL
    a = np.radians((np.arange(20 * CELL) + 0.5) * 18 / CELL - 9)
    mm = np.stack([r[:, None] * np.sin(a), r[:, None] * np.cos(a)], -1).reshape(-1, 2)
    px = np.asarray(project(mm), np.float32).reshape(TALL, 20 * CELL, 2)
    return cv2.remap(gray, px[..., 0], px[..., 1], cv2.INTER_LINEAR)


def _drawn(text, font, thick, tall, wide, flipped):
    """A number drawn white on black, `tall` high and `wide` for each figure."""
    big = np.zeros((160, 260), np.uint8)
    cv2.putText(big, text, (20, 120), font, 3, 255, thick * 3, cv2.LINE_AA)
    x, y, w, h = cv2.boundingRect(big)
    # A 1 is narrower than other figures, so keep the drawing's own proportions
    scale = wide / 60
    ink = cv2.resize(big[y:y + h, x:x + w], (max(3, round(w * scale)), tall), interpolation=cv2.INTER_AREA)
    out = cv2.copyMakeBorder(ink, 3, 3, 0, 0, cv2.BORDER_CONSTANT)
    side = CELL * 3 // 4 - out.shape[1]             # empty space beside it counts too
    out = cv2.copyMakeBorder(out, 0, 0, max(0, side // 2), max(0, side - side // 2), cv2.BORDER_CONSTANT)
    out = cv2.GaussianBlur(out, (0, 0), 1.2)
    return out[::-1, ::-1].astype(np.float32) if flipped else out.astype(np.float32)


@functools.cache
def _drawings():
    """[(both ways up for each number)] for every style tried."""
    return [[[_drawn(str(n), font, thick, tall, wide, f) for f in (False, True)] for n in dartboard.SEGMENTS]
            for font, thick in FONTS for tall in HEIGHTS for wide in WIDTHS]


def likeness(gray, project):
    """20x20: how much spot i looks like number k (0 is the 20, clockwise)."""
    s = strip(gray, project).astype(np.float32)
    s -= cv2.GaussianBlur(s, (0, 0), 14)                     # even out the light
    s /= np.sqrt(cv2.GaussianBlur(s * s, (0, 0), 20)) + 2
    s = np.clip(s, -1, 3)
    s = np.hstack([s[:, -CELL // 2:], s, s[:, :CELL // 2]])
    best = np.full((20, 20), -1.0)
    for style in _drawings():
        for k, ways in enumerate(style):
            for t in ways:
                m = cv2.matchTemplate(s, t, cv2.TM_CCOEFF_NORMED)
                for i in range(20):
                    mid = CELL // 2 + i * CELL + CELL // 2 - t.shape[1] // 2
                    best[i, k] = max(best[i, k], m[:, max(0, mid - 5):mid + 6].max())
    return best


def read(gray, project):
    """How many numbers the board is turned: spot 0 shows number `turn`, always an
    even one, because the colours rule out the rest. None when that isn't clear."""
    like = likeness(gray, project)
    like = like - like.mean(1, keepdims=True) - like.mean(0, keepdims=True)
    i = np.arange(20)
    marks = np.array([like[i, (i + t) % 20].mean() for t in range(0, 20, 2)])
    order = np.argsort(-marks)
    return int(order[0]) * 2 if marks[order[0]] - marks[order[1]] >= SURE else None
