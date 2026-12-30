"""Find darts by fitting whole darts, in 3D, to all the cameras' pictures at once.

The older way (line_tips.py) looks for a dart's outline in each picture and
crosses the outlines' lines. A dark dart on a black bed has no outline to speak
of, and two lines always cross somewhere, dart or no dart. With the cameras
lined up from the wires (board_wires.py) we know where each one stands, so we
can ask the question the other way round: if a dart stuck here, leaning so,
where would every camera see it, and does something new show exactly there?

  1. `evidence()`: how sure a pixel is that something new is in front of it,
     from all three colours, 0 to 1.
  2. `_marks()`: for each dart that might be: how much of its shaft shows, less
     what shows beside it and before its tip. A camera that sees something big
     and even there (another dart's flight) can't tell, and doesn't count.
  3. `find()`: tries tips all over the board, sharpens the best, takes that dart
     out of the pictures and looks for the next.
  4. `polish()`: places the darts to a fraction of a mm, neighbours together.

A camera that can see the spot and sees nothing there speaks against the dart.
Board mm: x right, y up towards the 20, z out of the board.
"""

import math
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

import cv2
import numpy as np

import board_wires
import lineup

REACH = 225                                  # mm from the bull where a tip may be
SHAFT = np.array([2, 5, 9, 14, 20, 27, 35, 44, 53, 62], float)      # mm along a dart
BEFORE = np.array([-5, -8, -12], float)      # and past its tip: nothing should show
SIDE = 7.5                                   # mm beside the middle: nothing either
FLIGHT = (62, 165, 24)                       # mm along the dart, and half its width
LEANS = np.array([-.36, -.18, 0, .18, .36])  # how far darts lean, sideways and up

BARREL = 5.5                                 # mm: the middles of two barrels are at least this far apart

SEEN = 0.42        # marks from which a camera sees the dart (0 to 1)
FAR = (30.0, 21)   # mm out of the board, and pixels around: where else to look for a dart
AGAINST = 0.15     # below this, a camera that could see it says there's none


@dataclass
class Dart:
    tip: np.ndarray           # board mm
    lean: np.ndarray          # mm sideways and up, per mm out of the board
    marks: dict               # camera: 0 to 1, or None when it can't tell
    cams: set                 # that see it

    @property
    def score(self):
        known = [m for m in self.marks.values() if m is not None]
        return sum(known) / len(known) if known else 0.0


class Eye:
    """One camera: board mm in 3D to pixels, for any number of points at once."""

    def __init__(self, H, shape):
        f, cx, cy, k1, k2 = H.lens
        K, _ = board_wires.lens_matrices(H.lens)
        P = np.linalg.inv(K) @ np.linalg.inv(np.asarray(H)) @ lineup.MM_TO_CANONICAL
        P /= math.sqrt(np.linalg.norm(P[:, 0]) * np.linalg.norm(P[:, 1]))
        if P[2, 2] < 0:                      # the board is in front of the camera
            P = -P
        self.P = np.c_[P[:, 0], P[:, 1], np.cross(P[:, 0], P[:, 1]), P[:, 2]].astype(np.float32)
        self.f, self.c, self.k, self.shape = f, (cx, cy), (k1, k2), shape

    def board(self):
        """1 where the board is in the picture (as far as tips are looked for)."""
        a = np.radians(np.arange(0, 360, 5))
        u, v, _ = self.see(REACH * np.sin(a), REACH * np.cos(a), np.zeros(len(a)))
        mask = np.zeros(self.shape[:2], np.float32)
        cv2.fillPoly(mask, [np.round(np.c_[u, v]).astype(np.int32)], 1)
        return mask

    def see(self, x, y, z):
        P = self.P
        X, Y, Z = (P[i, 0] * x + P[i, 1] * y + P[i, 2] * z + P[i, 3] for i in range(3))
        X, Y = X / Z, Y / Z
        r = X * X + Y * Y
        bend = self.f * (1 + r * (self.k[0] + r * self.k[1]))
        return X * bend + self.c[0], Y * bend + self.c[1], self.f / Z


_side_by_side = ThreadPoolExecutor(3)
_made = []            # the last few: one look asks for the same ones many times


def evidence(now, empty, eye):
    for a, b, ev in list(_made):
        if a is now and b is empty:
            return ev.copy()
    ev = _evidence(now, empty, eye.board() > 0)
    _made.append((now, empty, ev))
    del _made[:-12]
    return ev.copy()


def prepare(line_ups, *pairs):
    """evidence() for several (now, empty) pictures by camera, side by side."""
    todo = [(now[c], empty[c], Eye(line_ups[c], now[c].shape)) for now, empty in pairs for c in now if c in empty]
    list(_side_by_side.map(lambda p: evidence(*p), todo))


def _evidence(now, empty, board):
    """How sure each pixel is that something is in front of the empty board."""
    a = cv2.GaussianBlur(now, (3, 3), 0).astype(np.float32)
    b = cv2.GaussianBlur(empty, (3, 3), 0).astype(np.float32)
    # The camera changes its exposure and colours as it likes. Most of the board
    # hasn't changed otherwise, so that gives the curve from one to the other.
    # Not the room beside it: somebody in a bright shirt there would bend it.
    few = board[::4, ::4]
    curves = []
    for c in range(3):
        x, y = a[::4, ::4, c][few], b[::4, ::4, c][few]
        order = np.argsort(x)
        x, y = x[order], y[order]
        steps = np.array_split(np.arange(len(x)), 24)
        px = np.array([np.median(x[k]) for k in steps])
        curve = np.array([np.median(y[k] - x[k]) for k in steps])
        # It is smooth: a hand in front of the board bends only a part of it
        curve = np.array([np.median(curve[max(0, i - 3):i + 4]) for i in range(len(curve))])
        px, first = np.unique(px, return_index=True)
        curves.append(np.interp(np.arange(256), px, curve[first]).astype(np.float32))
    cv2.add(a, cv2.LUT(now, np.stack(curves, -1)[None]), a)
    d = cv2.absdiff(a, b)
    # A camera that shook, or bends a little with heat, makes every edge flicker
    edge = cv2.morphologyEx(b, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8))
    noise = max(3.0, 1.5 * float(np.median(d[::4, ::4][few].max(1))))
    one, two, three = cv2.split(cv2.addWeighted(d, 1, edge, -0.35, 0))
    d = cv2.max(cv2.max(one, two), three)
    return np.clip((d - noise) / (2.5 * noise), 0, 1)


def _at(img, u, v):
    # remap() takes no more than 32,000 in a row, so fold them into a sheet
    n, wide = u.size, 1024
    sheet = np.full((2, -(-n // wide) * wide), -9, np.float32)
    sheet[0, :n], sheet[1, :n] = u.ravel(), v.ravel()
    x, y = sheet.reshape(2, -1, wide)
    return cv2.remap(img, x, y, cv2.INTER_LINEAR, borderValue=-1).ravel()[:n].reshape(u.shape)


def _marks(eye, ev, tip, lean):
    """(marks, whether it can tell) of one camera for n darts."""
    along = np.r_[BEFORE, SHAFT].astype(np.float32)
    u, v, big = eye.see(tip[:, :1] + lean[:, :1] * along, tip[:, 1:] + lean[:, 1:] * along, along[None])
    du, dv = u[:, -1:] - u[:, 3:4], v[:, -1:] - v[:, 3:4]
    long = np.hypot(du, dv) + 1e-6
    nu, nv = -dv / long * SIDE * big, du / long * SIDE * big
    # The best of three across, as a picture is never exactly where it should be
    mid = np.maximum.reduce([_at(ev, u + s * nu, v + s * nv) for s in (-.13, 0, .13)])
    left, right = _at(ev, u - nu, v - nv), _at(ev, u + nu, v + nv)
    inside = mid >= 0
    side = np.clip(np.maximum(left, right), 0, 1)
    n = len(BEFORE)
    # Inside something bigger than a dart, or along its edge: a hand's edge is
    # as straight as a dart
    good = inside & ~(np.minimum(side, mid) > .6)
    w = good[:, n:]
    count = w.sum(1)
    shaft = ((np.clip(mid, 0, 1) - .7 * side)[:, n:] * w).sum(1) / np.maximum(count, 1)
    past = (np.clip(mid, 0, 1)[:, :n] * good[:, :n]).sum(1) / n
    tells = (count >= 5) & (long[:, 0] > 12) & good[:, n:n + 3].any(1)
    return shaft - .6 * past, tells


def _judge(eyes, evs, tip, lean):
    """The marks of all cameras together, and each one's."""
    all_marks = [_marks(e, ev, tip, lean) for e, ev in zip(eyes, evs)]
    m = np.array([a for a, _ in all_marks])
    t = np.array([b for _, b in all_marks])
    known = np.maximum(t.sum(0), 1)
    mean = np.where(t, m, 0).sum(0) / known
    seen = (t & (m > SEEN)).sum(0)
    # Two cameras that see it beat one, and three beat two
    return mean * np.array([0, .3, .85, 1])[np.minimum(t.sum(0), 3)] + .05 * seen, m, t


def _start(eyes, evs, up=4.0, wide=7):
    """Tips worth a closer look: something new shows there for two cameras,
    `up` mm out of the board."""
    g = np.arange(-REACH, REACH + 1, 4.0)
    tip = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2)
    tip = tip[np.hypot(*tip.T) <= REACH]
    votes = np.zeros(len(tip))
    for e, ev in zip(eyes, evs):
        near = cv2.dilate(ev, np.ones((wide, wide), np.uint8))
        u, v, _ = e.see(tip[:, 0], tip[:, 1], np.full(len(tip), up))
        votes += _at(near, u, v) > .5
    return tip[votes >= 2]


def _sharpen(eyes, evs, tip, lean):
    step, stride = 3.0, .09
    best = _judge(eyes, evs, tip[None], lean[None])[0][0]
    grid = np.stack(np.meshgrid(*[[-1, 0, 1]] * 4), -1).reshape(-1, 4)
    for _ in range(16):
        t, n = tip + grid[:, :2] * step, lean + grid[:, 2:] * stride
        m = _judge(eyes, evs, t, n)[0]
        i = int(m.argmax())
        if m[i] > best + 1e-6:
            best, tip, lean = m[i], t[i], n[i]
        else:
            step, stride = step / 2, stride / 2
            if step < .15:
                break
    return tip, lean


def _take_out(eyes, evs, dart, below=None):
    """Blank a dart (-1): what is behind it can't be known. With `below`, only
    where less than that shows, so that a new dart in front of it still counts."""
    for e, whole in zip(eyes, evs):
        ev = whole if below is None else np.zeros_like(whole)
        a, b, half = FLIGHT
        for lo, hi, r in ((-3, a, 5.5), (a, b, half)):
            z = np.linspace(lo, hi, 12)
            u, v, big = e.see(dart.tip[0] + dart.lean[0] * z, dart.tip[1] + dart.lean[1] * z, z)
            pts = np.round(np.c_[u, v]).astype(int)
            for p, q in zip(pts[:-1], pts[1:]):
                cv2.line(ev, tuple(map(int, p)), tuple(map(int, q)), -1.0, max(1, int(2 * r * big.mean())))
        if below is not None:
            whole[(ev < 0) & (whole < below)] = -1


ENDS = np.array([0, 9, 9.01, 62], np.float32)       # mm: the point, then barrel and shaft


def _axis(eye, tips, leans):
    """Both parts of n darts, point and barrel, as lines in the picture."""
    u, v, big = eye.see(tips[:, :1] + leans[:, :1] * ENDS, tips[:, 1:] + leans[:, 1:] * ENDS, ENDS[None])
    return np.stack([u, v], -1), big


def _cover(line, big, px, thick):
    """0 to 1: how far n darts cover the pixels px (m, 2): (n, m)."""
    best = np.zeros((len(line), len(px)), np.float32)
    line, big = line.astype(np.float32), big.astype(np.float32)
    x, y = px[:, 0].astype(np.float32), px[:, 1].astype(np.float32)
    for k, half in ((0, 1.2), (2, thick)):
        dx, dy = (line[:, k + 1] - line[:, k]).T[..., None]
        ax, ay = x - line[:, k, :1], y - line[:, k, 1:]
        t = np.clip((ax * dx + ay * dy) / np.maximum(dx * dx + dy * dy, 1e-6), 0, 1)
        ax -= t * dx
        ay -= t * dy
        off = np.sqrt(ax * ax + ay * ay) / big[:, k, None]
        np.maximum(best, (half - off) / .8 + .5, out=best)
    return np.minimum(best, 1, out=best)


def _inside(tips, leans, others):
    """mm by which n darts' barrels are inside others', which can't be."""
    z = np.arange(12, 56, 4.0)
    out = np.zeros(len(tips))
    for o in others:
        at = (tips - o.tip)[:, None] + (leans - o.lean)[:, None] * z[:, None]
        out += np.maximum(BARREL - np.hypot(at[..., 0], at[..., 1]).min(1), 0)
    return out


def grown(dart, was, now, before, empty, line_ups):
    """How much more is covered around `dart` than was before, as a part of a whole
    dart, for the second best camera. For telling a new dart from its neighbour
    `was`, nudged: that uncovers about as much as it covers."""
    out = []
    for c in now:
        if c not in empty or lineup.lens_of(line_ups.get(c)) is None:
            continue
        eye, mask = Eye(line_ups[c], now[c].shape), np.zeros(now[c].shape[:2], np.uint8)
        for d in (was, dart):
            alone = np.zeros_like(mask)
            for lo, hi, half in ((0, 62, 3.5), (62, 115, 20)):
                z = np.linspace(lo, hi, 8)
                u, v, big = eye.see(d.tip[0] + d.lean[0] * z, d.tip[1] + d.lean[1] * z, z)
                cv2.polylines(alone, [np.c_[u, v].round().astype(np.int32)], False, 1, max(1, int(2 * half * big.mean())))
            mask |= alone
        size = int(alone.sum())
        if size > 300:                       # else it is outside this picture
            more = (evidence(now[c], empty[c], eye) - evidence(before[c], empty[c], eye))[mask > 0].sum()
            out.append(float(more / size))
    return sorted(out)[-2] if len(out) > 1 else 0.0


def misfit(darts, around, now, empty, line_ups):
    """How badly `darts` explain what shows near the darts `around`: the mean
    difference, 0 to 1. For choosing between two explanations of one picture."""
    out, count = 0.0, 0
    for c in now:
        eye = Eye(line_ups[c], now[c].shape)
        ev = evidence(now[c], empty[c], eye)
        u, v = np.concatenate([np.stack(eye.see(d.tip[0] + d.lean[0] * z, d.tip[1] + d.lean[1] * z, z)[:2])
                               for d in around for z in [np.linspace(0, 58, 9)]], 1)
        lo, hi = np.floor([u.min() - 8, v.min() - 8]), np.ceil([u.max() + 8, v.max() + 8])
        px = np.stack(np.meshgrid(np.arange(lo[0], hi[0], 2), np.arange(lo[1], hi[1], 2)), -1).reshape(-1, 2)
        near = np.max([_cover(*_axis(eye, d.tip[None], d.lean[None]), px, 7)[0] for d in around], 0) > .5
        px = px[near].astype(np.float32)
        seen = _at(ev, px[:, 0], px[:, 1])
        drawn = np.max([_cover(*_axis(eye, d.tip[None], d.lean[None]), px, 3.2)[0] for d in darts], 0)
        ok = seen >= 0
        out, count = out + np.abs(seen - drawn)[ok].sum(), count + int(ok.sum())
    return float(out / max(count, 1))


def polish(darts, which, now, empty, line_ups):
    """Place the darts `which` (indexes) exactly, given all the darts in the board:
    move each until its outline, together with its neighbours', covers what shows.
    `empty` must be the board without any darts."""
    cams = [c for c in now if c in empty and lineup.lens_of(line_ups.get(c)) is not None]
    eyes = [Eye(line_ups[c], now[c].shape) for c in cams]
    evs = [evidence(now[c], empty[c], e) for c, e in zip(cams, eyes)]
    z = np.r_[1.5, 4, 7, np.linspace(11, 60, 14)].astype(np.float32)
    across = np.arange(-11, 11.1, .7, np.float32)
    steps = np.stack(np.meshgrid(*[[-1, 0, 1]] * 4), -1).reshape(-1, 4)
    for again in range(2 if len(darts) > 1 else 1):
        for i in which:
            dart = darts[i]
            looks = []
            for e, ev in zip(eyes, evs):
                u, v, big = e.see(dart.tip[0] + dart.lean[0] * z, dart.tip[1] + dart.lean[1] * z, z)
                du, dv = u[-1] - u[0], v[-1] - v[0]
                long = math.hypot(du, dv)
                if long < 12:
                    continue
                px = np.stack([u[:, None] - dv / long * across * big[:, None],
                               v[:, None] + du / long * across * big[:, None]], -1).reshape(-1, 2)
                px = np.r_[px, np.c_[u[0] - du / long * big[0] * np.arange(3, 9), v[0] - dv / long * big[0] * np.arange(3, 9)]]
                seen = _at(ev, px[:, 0], px[:, 1])
                ok = seen >= 0
                others = np.zeros(len(px), np.float32)
                for j, o in enumerate(darts):
                    if j == i:
                        continue
                    line, near = _axis(e, o.tip[None], o.lean[None])
                    others = np.maximum(others, _cover(line, near, px, 3.4)[0])
                    a, b, half = FLIGHT                  # its flight hides whatever is there
                    fz = np.linspace(a, b, 9)
                    fu, fv, fb = e.see(o.tip[0] + o.lean[0] * fz, o.tip[1] + o.lean[1] * fz, fz)
                    ok &= (np.hypot(px[:, :1] - fu, px[:, 1:] - fv) / fb).min(1) > half
                if ok.sum() > 60:
                    looks.append((e, px[ok], seen[ok], others[ok]))
            if len(looks) < 2:
                continue

            def miss(tips, leans, thick):
                total = 0
                for e, px, seen, others in looks:
                    line, big = _axis(e, tips, leans)
                    total = total + np.abs(np.maximum(_cover(line, big, px, thick), others) - seen).mean(1)
                return total + .02 * np.abs(leans).sum(1) + .05 * _inside(tips, leans, rest)

            rest = darts[:i] + darts[i + 1:]
            tip, lean, thick, step, stride = dart.tip, dart.lean, 3.2, 2.0, .06
            best = miss(tip[None], lean[None], thick)[0]
            for _ in range(24):
                t, n = tip + steps[:, :2] * step, lean + steps[:, 2:] * stride
                m = miss(t, n, thick)
                k = int(m.argmin())
                if m[k] < best - 1e-6:
                    best, tip, lean = m[k], t[k], n[k]
                    continue
                for other in (thick - .4, thick + .4):          # other players' barrels
                    if 1.6 < other < 4.6:
                        m = miss(tip[None], lean[None], other)[0]
                        if m < best:
                            best, thick = m, other
                step, stride = step * .6, stride * .6
                if step < .1:
                    break
            if np.hypot(*(tip - dart.tip)) < 10:
                darts[i] = Dart(tip, lean, dart.marks, dart.cams)
    return darts


def usable(line_ups, cams):
    """Whether these cameras are lined up well enough for find(): from the wires."""
    return len(cams) >= 2 and all(lineup.lens_of(line_ups.get(c)) is not None for c in cams)


def showing(dart, now, empty, line_ups):
    """0 to 1: how much of a dart found before still shows. What shows beside it
    doesn't matter here, unlike in _marks(): neighbours may crowd it."""
    cover = []
    for c in now:
        if c not in empty or lineup.lens_of(line_ups.get(c)) is None:
            continue
        eye = Eye(line_ups[c], now[c].shape)
        ev = evidence(now[c], empty[c], eye)
        u, v, big = eye.see(dart.tip[0] + dart.lean[0] * SHAFT, dart.tip[1] + dart.lean[1] * SHAFT, SHAFT)
        du, dv = u[-1] - u[0], v[-1] - v[0]
        long = math.hypot(du, dv) + 1e-6
        at = np.max([_at(ev, u - s * dv / long * big, v + s * du / long * big) for s in (-1, 0, 1)], 0)
        if (at >= 0).sum() >= 5:
            cover.append(float(at[at >= 0].mean()))
    # The second best: a hand may spoil one camera's view, but not two alike
    cover.sort(reverse=True)
    return cover[min(1, len(cover) - 1)] if cover else 0.0


def find(now, empty, line_ups, most=6, known=()):
    """The darts in the board, best first. `now` and `empty` are colour pictures
    by camera, `line_ups` those from the wires (others are left out). `empty` may
    also hold darts, `known`: then only what came since is found.
    Returns (darts, left): `left` is how much shows, for the second most seeing
    camera, that no dart explains, in pixels. A hand, or a dart it couldn't place.
    The places are rough, a few mm: polish() them."""
    cams = [c for c in now if c in empty and lineup.lens_of(line_ups.get(c)) is not None]
    if len(cams) < 2:
        return [], 0
    eyes = [Eye(line_ups[c], now[c].shape) for c in cams]
    evs = [evidence(now[c], empty[c], e) for c, e in zip(cams, eyes)]
    for d in known:
        _take_out(eyes, evs, d, below=.3)
    lean = np.stack(np.meshgrid(LEANS, LEANS), -1).reshape(-1, 2)
    darts, far = [], ()
    while len(darts) < most:
        start = _start(eyes, evs, *far)
        if not len(start):
            if darts or far:
                break
            far = FAR
            continue
        tips, leans = np.repeat(start, len(lean), 0), np.tile(lean, (len(start), 1))
        m = _judge(eyes, evs, tips, leans)[0]
        best = None
        tried = []
        for i in np.argsort(-m)[:400]:
            if any(np.hypot(*(tips[i] - t)) < 12 for t in tried):
                continue
            tried.append(tips[i])
            t, n = _sharpen(eyes, evs, tips[i], leans[i])
            total, each, tells = _judge(eyes, evs, t[None], n[None])
            if best is None or total[0] > best[0]:
                best = total[0], t, n, each[:, 0], tells[:, 0]
            if len(tried) == 5:
                break
        _, t, n, each, tells = best
        marks = {c: float(v) if ok else None for c, v, ok in zip(cams, each, tells)}
        seen = {c for c, v in marks.items() if v is not None and v >= SEEN}
        if len(seen) < 2 or any(v is not None and v < AGAINST for v in marks.values()):
            if darts or far:
                break
            far = FAR                        # the point may be dark on black, or behind a flight
            continue
        darts.append(Dart(t, n, marks, seen))
        _take_out(eyes, evs, darts[-1])
    solid = [int((cv2.erode(np.clip(ev, 0, 1), np.ones((5, 5), np.uint8)) * e.board())[::2, ::2].sum() * 4)
             for e, ev in zip(eyes, evs)]
    return darts, sorted(solid)[-2]
