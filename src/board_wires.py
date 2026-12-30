"""Line a camera up from the board itself: find the wires, work out the camera.

Dragging four handles leaves the line-up 3 mm out even when done perfectly,
because the lens bends the picture (see CLAUDE.md, "What DartPilot does better").
The empty board has everything needed instead: twenty straight wires and six
rings of known size. So:

  1. `first_guess()` looks for the green beds of the double ring, fits an ellipse
     round them and works out which slanted circle would look like that. Two
     tilts and ten turns fit equally well by shape; the colours leave only the
     turn (a turn of two numbers looks the same), which is read off the number
     ring (board_numbers.py), or else comes from an earlier line-up or a person.
  2. `measure()` samples the picture across every edge it expects and notes
     where the colour really changes, to a fraction of a pixel.
  3. `fit()` moves the camera (place, direction, zoom, lens bend) until the edges
     fall where the board has them. 2 and 3 repeat, looking ever closer.
  4. `check()` leaves out a quarter of the wires at a time and predicts them from
     the rest. That error is the honest one, and it is what people are shown.

A point is in board mm: x right, y up towards the 20, z out of the board.
The approach was learned from DartPilot's documentation; the code is our own.
"""

import math
from dataclasses import dataclass

import cv2
import numpy as np

import board_numbers
import dartboard

# A fit is told apart by the error on wires it was not shown, in mm.
GOOD, FAIR = 0.7, 1.5

FOCAL_GUESS = 0.55          # of the picture's width: 700 px at 1280, a 100 degree lens
BEND_GUESS = -0.30          # how much such a lens bends (k1)
MIN_EDGES = 250             # of 1100 looked for

# Where each radial wire is sampled (mm from the bull), and in which picture
SINGLES = [*range(28, 95, 5), *range(113, 159, 5)]
BEDS = [101.5, 103, 104.5, 164.5, 166, 167.5]
RINGS = [dartboard.BULLS_R, dartboard.TREBLE_IN, dartboard.TREBLE_OUT,
         dartboard.DOUBLE_IN, dartboard.DOUBLE_OUT]


@dataclass
class Camera:
    """Place and lens of one camera. `p`: rotation (3), translation (3), focal
    length, k1, k2, centre x, centre y."""
    p: np.ndarray
    size: tuple                       # width, height of its pictures
    error: float = None               # mm, on wires left out of the fit
    edges: int = 0
    worst: float = None               # mm, the 95th percentile of the same
    read: bool = False                # the 20 is where the board's numbers say

    @property
    def lens(self):
        return [float(v) for v in (self.p[6], self.p[9], self.p[10], self.p[7], self.p[8])]

    @property
    def quality(self):
        if self.error is None:
            return None
        return "good" if self.error <= GOOD else "fair" if self.error <= FAIR else "poor"

    def project(self, xy):
        """Board mm to pixels."""
        xy = np.asarray(xy, float).reshape(-1, 2)
        K, d = lens_matrices(self.lens)
        return cv2.projectPoints(np.c_[xy, np.zeros(len(xy))].reshape(-1, 1, 3),
                                 self.p[:3], self.p[3:6], K, d)[0].reshape(-1, 2)

    def flat_to_board(self):
        """3x3 from flattened pixels (see flatten()) to board mm."""
        R = cv2.Rodrigues(self.p[:3])[0]
        K, _ = lens_matrices(self.lens)
        H = np.linalg.inv(K @ np.c_[R[:, 0], R[:, 1], self.p[3:6]])
        return H / H[2, 2]

    def to_board(self, px):
        """Pixels to board mm."""
        q = np.c_[flatten(px, self.lens), np.ones(len(px))] @ self.flat_to_board().T
        return q[:, :2] / q[:, 2:]

    def turned(self, numbers):
        """The same camera on a board turned clockwise by `numbers` numbers."""
        a = math.radians(-18 * numbers)
        turn = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
        p = self.p.copy()
        p[:3] = cv2.Rodrigues(cv2.Rodrigues(p[:3])[0] @ turn)[0].ravel()
        return Camera(p, self.size, self.error, self.edges, self.worst, self.read)


def lens_matrices(lens):
    f, cx, cy, k1, k2 = lens
    return (np.array([[f, 0, cx], [0, f, cy], [0, 0, 1.0]]),
            np.array([k1, k2, 0, 0, 0], float))


def flatten(px, lens):
    """Pixels as a lens without any bend would have shown them."""
    K, d = lens_matrices(lens)
    return cv2.undistortPoints(np.asarray(px, float).reshape(-1, 1, 2), K, d, P=K).reshape(-1, 2)


def polar(r, degrees):
    """Board mm at radius r, `degrees` clockwise from the middle of the 20."""
    a = np.radians(degrees)
    return np.stack([r * np.sin(a), r * np.cos(a)], -1)


# ── The picture ───────────────────────────────────────────────────────────────

def channels(bgr):
    """Lightness, red against green, and how colourful, as floats."""
    lab = cv2.cvtColor(cv2.GaussianBlur(bgr, (3, 3), 0).astype(np.float32) / 255, cv2.COLOR_BGR2Lab)
    # The board's own black and cream are what "no colour" means in this light.
    a = lab[..., 1] - np.median(lab[..., 1])
    b = lab[..., 2] - np.median(lab[..., 2])
    return lab[..., 0], a, np.hypot(a, b)


def _sample(channel, px):
    px = np.asarray(px, np.float32)
    return cv2.remap(channel, px[..., 0], px[..., 1], cv2.INTER_LINEAR, borderValue=float("nan"))


def _black(i):
    """Whether number i (0 is the 20, clockwise) has black singles and red beds."""
    return i % 2 == 0


# ── 1. First guess ────────────────────────────────────────────────────────────

def _green_outline(a, chroma, rng):
    """An ellipse round the outside of the green doubles, or None."""
    h, w = a.shape
    for level in (22, 16, 11, 8):
        mask = ((a < -level) & (chroma > level)).astype(np.uint8)
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        n, _, stats, _ = cv2.connectedComponentsWithStats(mask)
        beds = [i for i in range(1, n) if stats[i][4] >= 40]
        if len(beds) < 8:
            continue
        ys, xs = np.nonzero(mask)
        cx, cy = np.median(xs), np.median(ys)
        # The outermost green in each direction: doubles, with trebles in between
        angle = np.degrees(np.arctan2(ys - cy, xs - cx)).astype(int) // 2
        far = np.hypot(xs - cx, ys - cy)
        rim = []
        for s in np.unique(angle):
            here = np.nonzero(angle == s)[0]
            k = here[np.argmax(far[here])]
            rim.append((xs[k], ys[k]))
        rim = np.array(rim, np.float32)
        best, most = None, 0
        for _ in range(400):
            if len(rim) < 12:
                break
            e = cv2.fitEllipseDirect(rim[rng.choice(len(rim), 6, replace=False)])
            (_, _), axes, _ = e
            if not all(map(math.isfinite, axes)) or min(axes) < 0.2 * h or max(axes) > 1.3 * w:
                continue
            on = np.abs(_ellipse_radius(rim, e) - 1) < 0.02
            if on.sum() > most:
                best, most = on, on.sum()
        if most >= 20:
            return cv2.fitEllipseDirect(rim[best])
    return None


def _ellipse_radius(pts, e):
    """1 on the ellipse, less inside, more outside."""
    (cx, cy), (d1, d2), deg = e
    t = math.radians(deg)
    x, y = pts[:, 0] - cx, pts[:, 1] - cy
    return np.hypot((x * math.cos(t) + y * math.sin(t)) / (d1 / 2),
                    (-x * math.sin(t) + y * math.cos(t)) / (d2 / 2))


def _circle_poses(e, r, K):
    """The (normal, centre) of every circle of radius r that looks like ellipse e."""
    (cx, cy), (d1, d2), deg = e
    t = math.radians(deg)
    T = np.array([[math.cos(t), math.sin(t), -cx * math.cos(t) - cy * math.sin(t)],
                  [-math.sin(t), math.cos(t), cx * math.sin(t) - cy * math.cos(t)],
                  [0, 0, 1]])
    Q = K.T @ T.T @ np.diag([4 / d1 ** 2, 4 / d2 ** 2, -1]) @ T @ K
    value, vector = np.linalg.eigh(Q)
    l3, l2, l1 = value                      # one negative, two positive
    if not (l3 < 0 < l2):
        return []
    v1, v3 = vector[:, 2], vector[:, 0]
    s, c = math.sqrt((l1 - l2) / (l1 - l3)), math.sqrt((l2 - l3) / (l1 - l3))
    out = []
    for sign in (1, -1):
        n = sign * s * v1 + c * v3
        m = l2 * r / math.sqrt(-l1 * l3) * (sign * l3 / l2 * s * v1 + l1 / l2 * c * v3)
        if m[2] < 0:
            m, n = -m, -n
        if n[2] > 0:                        # the board faces the camera
            n = -n
        out.append((n, m))
    return out


def _colour_score(cam, L, a):
    """How well the board's pattern fits, 0 to about 1. Tells the tilts and turns
    apart, except a turn of two numbers."""
    mid = np.arange(20) * 18
    sign = np.array([1 if _black(i) else -1 for i in range(20)])
    score = 0
    for channel, radii, s in ((a, (103, 166), 1), (L, (50, 70, 85, 125, 145), -1)):
        for r in radii:
            v = _sample(channel, cam.project(polar(r, mid))[None])[0]
            if np.isnan(v).any():
                return -1
            v = v - v.mean()
            score += s * float(v @ sign) / (np.linalg.norm(v) * math.sqrt(20) + 1e-6)
    return score / 7


def first_guess(L, a, chroma, hint=None):
    """A Camera near enough for measure() to start from, or None."""
    h, w = L.shape
    e = _green_outline(a, chroma, np.random.default_rng(0))
    if e is None:
        return None
    lens = [FOCAL_GUESS * w, w / 2, h / 2, BEND_GUESS, 0.1]
    rim = cv2.ellipse2Poly((0, 0), (1000, 1000), 0, 0, 359, 5) / 1000
    (cx, cy), (d1, d2), deg = e
    t = math.radians(deg)
    x, y = rim[:, 0] * d1 / 2, rim[:, 1] * d2 / 2
    rim = np.c_[cx + x * math.cos(t) - y * math.sin(t), cy + x * math.sin(t) + y * math.cos(t)]
    e = cv2.fitEllipseDirect(flatten(rim, lens).astype(np.float32))
    best, top = None, -1
    for n, m in _circle_poses(e, dartboard.DOUBLE_OUT, lens_matrices(lens)[0]):
        x = np.cross([0, 1, 0], n)
        x /= np.linalg.norm(x)
        base = np.c_[x, np.cross(n, x), n]
        for turn in np.arange(0, 36, 1.5):
            q = math.radians(turn)
            R = base @ np.array([[math.cos(q), -math.sin(q), 0], [math.sin(q), math.cos(q), 0], [0, 0, 1]])
            cam = Camera(np.r_[cv2.Rodrigues(R)[0].ravel(), m, lens[0], lens[3], lens[4], lens[1], lens[2]], (w, h))
            s = _colour_score(cam, L, a)
            if s > top:
                best, top = cam, s
    return best if top > 0.5 else None


def _from_hint(hint, w, h):
    """A Camera that agrees with an earlier line-up, or None."""
    spots = np.vstack([polar(r, np.arange(0, 360, 30)) for r in (60, 120, 170)])
    lens = [FOCAL_GUESS * w, w / 2, h / 2, BEND_GUESS, 0.1]
    K, d = lens_matrices(lens)
    ok, r, t = cv2.solvePnP(np.c_[spots, np.zeros(len(spots))], np.asarray(hint(spots), float), K, d)
    if not ok or not np.isfinite(np.r_[r, t]).all():
        return None
    return Camera(np.r_[r.ravel(), t.ravel(), lens[0], lens[3], lens[4], lens[1], lens[2]], (w, h))


# ── 2. Measure ────────────────────────────────────────────────────────────────

def measure(cam, L, a, chroma, reach):
    """Look `reach` mm either side of every edge. Returns the edges found as
    (pixel, kind, where, sign): kind 0 is radial wire `where` (0..19, the one
    clockwise of number `where`), otherwise the ring RINGS[kind - 1] beside
    number `where`."""
    step = min(0.25, reach / 12)
    off = np.arange(-reach - 1, reach + 1 + step / 2, step)
    lines, kinds, wheres, signs, chans = [], [], [], [], []
    for i in range(20):
        up = 1 if _black(i) else -1              # black to cream going clockwise
        wire = 18 * i + 9
        along, across = polar(1, wire), polar(1, wire + 90)
        for radii, chan, s in ((SINGLES, 0, up), (BEDS, 1, -up)):
            for r in radii:
                lines.append(r * along + off[:, None] * across)
                kinds.append(0); wheres.append(i); signs.append(s); chans.append(chan)
        for k, r in enumerate(RINGS):
            for turn in (-5, -2.5, 0, 2.5, 5):
                d = polar(1, 18 * i + turn)
                lines.append((r + off[:, None]) * d)
                kinds.append(k + 1); wheres.append(i)
                signs.append(1 if k in (1, 3) else -1); chans.append(2)
    kinds, wheres, signs, chans = map(np.array, (kinds, wheres, signs, chans))
    lines = np.array(lines)
    px = cam.project(lines.reshape(-1, 2)).reshape(*lines.shape[:2], 2)
    v = np.stack([_sample(c, px) for c in (L, a, chroma)])[chans, np.arange(len(lines))]
    # The change across about 1.5 mm, wide enough to step over a bright wire
    k = max(1, round(0.75 / step))
    slope = np.full_like(v, np.nan)
    smooth = cv2.blur(v, (max(1, k), 1), borderType=cv2.BORDER_REPLICATE)
    slope[:, k:-k] = (smooth[:, 2 * k:] - smooth[:, :-2 * k]) * signs[:, None]
    slope[:, np.abs(off) > reach] = np.nan
    ok = ~np.isnan(slope).all(1) & ~np.isnan(v).any(1)
    slope = np.where(np.isnan(slope), -1e9, slope)
    top = slope.argmax(1)
    peak = slope.max(1)
    floor = np.array([8, 8, 6])[chans]
    ok &= (peak > floor) & (top > 0) & (top < len(off) - 1)
    # Clearly the strongest: nothing of the same size more than 2 mm away
    rows = np.arange(len(top))
    other = np.where(np.abs(off[None] - off[top][:, None]) > 2, slope, -1e9).max(1)
    ok &= other < 0.7 * peak
    # The middle of the hill, which a flat top does not upset
    hill = np.clip(slope - 0.5 * peak[:, None], 0, None) * (np.abs(off[None] - off[top][:, None]) <= 2)
    at = (hill * off).sum(1) / np.maximum(hill.sum(1), 1e-9)
    f = (at - off[0]) / step
    lo = np.clip(f.astype(int), 0, len(off) - 2)
    t = (f - lo)[:, None]
    found = px[rows, lo] * (1 - t) + px[rows, lo + 1] * t
    return found[ok], kinds[ok], wheres[ok], signs[ok]


# ── 3. Fit ────────────────────────────────────────────────────────────────────

def residuals(cam, looks, edges):
    """How far each edge is from where the board has it, in mm. `looks`: how much
    the colour change lies beside a radial wire's middle, how much wider the
    coloured rings look, and how far this board's treble and bull are off."""
    px, kinds, wheres, signs = edges
    q = cam.to_board(px)
    r = np.hypot(q[:, 0], q[:, 1])
    beside, wider, treble, bull = looks
    turn = np.radians(18 * wheres + 9)
    wire = q[:, 0] * np.cos(turn) - q[:, 1] * np.sin(turn) - beside * signs
    ring = r - np.array([0, *RINGS])[kinds]
    ring += np.array([0, -wider - bull, wider - treble, -wider - treble, wider, -wider])[kinds]
    return np.where(kinds == 0, wire, ring)


def fit(cam, edges, looks=(0, 0, 0, 0), rounds=25, close=None):
    """Move the camera until the edges fit. Odd ones out count for little."""
    w, h = cam.size
    x = np.r_[cam.p, looks]
    # What is known beforehand, and how surely. One flat board can't tell the
    # lens's middle from a small turn of the camera, so that is held loosely.
    prior = np.r_[np.zeros(6), FOCAL_GUESS * w, BEND_GUESS, 0.1, w / 2, h / 2, 0, 0, 0, 0]
    sure = np.r_[np.full(6, np.inf), 0.15 * w, 0.15, 0.15, 0.025 * w, 0.025 * w, 0.5, 0.5, 1, 1]
    step = np.r_[np.full(3, 1e-5), np.full(3, 1e-2), 0.05, 1e-4, 1e-4, 0.05, 0.05, np.full(4, 1e-3)]

    def cost(v):
        return residuals(Camera(v[:11], cam.size), v[11:], edges)

    damp, e = 1e-3, cost(x)
    for _ in range(rounds):
        scale = close or max(0.3, 1.5 * 1.4826 * float(np.median(np.abs(e))))
        weight = 1 / (1 + (e / scale) ** 2) ** 2
        J = np.stack([(cost(x + step * (np.arange(len(x)) == i)) - e) / step[i] for i in range(len(x))], 1)
        A = J.T @ (weight[:, None] * J) + np.diag(1 / sure ** 2)
        g = J.T @ (weight * e) + (x - prior) / np.where(np.isinf(sure), np.inf, sure) ** 2
        total = _robust(e, scale) + float((((x - prior) / sure) ** 2).sum())
        for _ in range(8):
            move = np.linalg.solve(A + damp * np.diag(np.diag(A)), -g)
            e2 = cost(x + move)
            if np.isfinite(e2).all() and _robust(e2, scale) + float((((x + move - prior) / sure) ** 2).sum()) < total:
                x, e, damp = x + move, e2, damp / 5
                break
            damp *= 5
        else:
            break
        if np.abs(move / step).max() < 0.5:
            break
    return Camera(x[:11], cam.size), x[11:]


def _robust(e, scale):
    q = (e / scale) ** 2
    return float((scale ** 2 * q / (1 + q)).sum())


# ── 4. Check ──────────────────────────────────────────────────────────────────

def check(cam, looks, edges):
    """(typical, 95th percentile) error in mm on edges left out of the fit."""
    fold = edges[2] % 4
    left_out = []
    for k in range(4):
        rest = tuple(v[fold != k] for v in edges)
        c, l = fit(cam, rest, looks, rounds=8)
        left_out.append(np.abs(residuals(c, l, tuple(v[fold == k] for v in edges))))
    e = np.concatenate(left_out)
    return float(np.sqrt(np.median(e ** 2)) * 1.4826), float(np.percentile(e, 95))


# ── All of it ─────────────────────────────────────────────────────────────────

def line_up(bgr, hint=None):
    """Find the camera from a picture of the empty board. `hint(points in mm) ->
    pixels` is an earlier line-up: it says roughly where to look if the board can't
    be found without, and which number is on top if they can't be read. Returns a Camera, or None
    when the board can't be made out."""
    L, a, chroma = channels(bgr)
    cam = first_guess(L, a, chroma)
    if cam is None and hint is not None:
        cam = _from_hint(hint, L.shape[1], L.shape[0])
    if cam is None:
        return None
    looks = np.zeros(4)
    for reach in (9, 6, 4, 2.5, 2.5):
        edges = measure(cam, L, a, chroma, reach)
        if len(edges[0]) < MIN_EDGES or len(np.unique(edges[2])) < 16:
            return None
        cam, looks = fit(cam, edges, looks)
    cam.edges = len(edges[0])
    cam.error, cam.worst = check(cam, looks, edges)
    if cam.error > 3 or _colour_score(cam, L, a) < 0.5:
        return None
    turn = board_numbers.read(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY), cam.project)
    if turn is not None:
        cam = cam.turned(-turn)
        cam.read = True
    elif hint is not None:
        spots = polar(120, np.arange(0, 360, 30))
        want = np.asarray(hint(spots), float)
        cam = min((cam.turned(2 * k) for k in range(10)),
                  key=lambda c: float(np.linalg.norm(c.project(spots) - want, axis=1).mean()))
    return cam
