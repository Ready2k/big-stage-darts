"""Pictures of a made-up dartboard, as a slanted camera with a bent lens sees it."""

import math

import cv2
import numpy as np

import board_wires as bw
import dartboard

PX = 6          # texture pixels per mm


def texture(surround=(30, 28, 26), wire=1.0, numbers=dartboard.SEGMENTS):
    """The board from straight ahead, 520 mm wide, BGR."""
    n = 520 * PX
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    x, y = (x - n / 2) / PX, (n / 2 - y) / PX
    r, deg = np.hypot(x, y), np.degrees(np.arctan2(x, y)) % 360
    seg = ((deg + 9) // 18).astype(int) % 20
    black = seg % 2 == 0
    img = np.where(black[..., None], (38, 36, 36), (150, 190, 205)).astype(np.float32)
    bed = np.where(black[..., None], (45, 40, 185), (70, 120, 30))
    for lo, hi in ((99, 107), (162, 170)):
        img = np.where(((r > lo) & (r < hi))[..., None], bed, img)
    img = np.where((r < 15.9)[..., None], (70, 120, 30), img)
    img = np.where((r < 6.35)[..., None], (45, 40, 185), img)
    img = np.where((r > 170)[..., None], (30, 30, 30), img)
    img = np.where((r > 226)[..., None], surround, img)
    if wire:
        off = np.abs((deg % 18) - 9) * np.pi / 180 * r
        on = (off < wire / 2) & (r > 15.9) & (r < 172)
        for ring in (6.35, 15.9, 99, 107, 162, 170):
            on |= np.abs(r - ring) < wire / 2
        img = np.where(on[..., None], (175, 175, 175), img)
    img = np.ascontiguousarray(img.astype(np.uint8))
    for i, number in enumerate(numbers):
        # Printed to follow the ring, those at the bottom turned to stand upright
        flip = 6 <= i <= 14
        (w, h), _ = cv2.getTextSize(str(number), cv2.FONT_HERSHEY_DUPLEX, 5, 16)
        ink = np.zeros((n // 8, n // 8), np.uint8)
        cv2.putText(ink, str(number), ((n // 8 - w) // 2, (n // 8 + h) // 2), cv2.FONT_HERSHEY_DUPLEX, 5, 255, 16)
        a = math.radians(18 * i)
        M = cv2.getRotationMatrix2D((n / 16, n / 16), -18 * i + 180 * flip, 1)
        M[:, 2] += [n / 2 + 200 * PX * math.sin(a) - n / 16, n / 2 - 200 * PX * math.cos(a) - n / 16]
        img[cv2.warpAffine(ink, M, (n, n)) > 128] = 215
    return img


def camera(o_clock, above=40, away=450, focal=700, bend=(-0.30, 0.10), middle=(640, 360), size=(1280, 720), aim=(0, 0)):
    """A camera at `o_clock`, `above` degrees over the board, `away` mm from what
    it looks at (`aim`, mm)."""
    a, e = math.radians(30 * o_clock), math.radians(above)
    C = np.r_[aim, 0] + away * np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])
    z = (np.r_[aim, 0] - C) / away
    x = np.cross(z, [0, 0, 1])
    x /= np.linalg.norm(x)
    R = np.array([x, np.cross(z, x), z])
    return bw.Camera(np.r_[cv2.Rodrigues(R)[0].ravel(), -R @ C, focal, *bend, *middle], size)


def picture(cam, tex, rng, noise=3, light=0.25, blur=0.8, quality=85):
    """What `cam` sees: the light falls off to one side, with noise and JPEG."""
    w, h = cam.size
    px = np.stack(np.meshgrid(np.arange(w), np.arange(h)), -1).reshape(-1, 2).astype(float)
    mm = cam.to_board(px).reshape(h, w, 2).astype(np.float32)
    n = tex.shape[0]
    # shrink the fine drawing first, or thin wires sparkle
    img = cv2.remap(cv2.GaussianBlur(tex, (0, 0), 2), n / 2 + mm[..., 0] * PX, n / 2 - mm[..., 1] * PX,
                    cv2.INTER_LINEAR, borderValue=(60, 62, 66)).astype(np.float32)
    img *= (1 - light * np.linspace(0, 1, w))[None, :, None]
    img = cv2.GaussianBlur(img, (0, 0), blur) + rng.normal(0, noise, img.shape)
    return cv2.imdecode(cv2.imencode(".jpg", np.clip(img, 0, 255).astype(np.uint8),
                                     [cv2.IMWRITE_JPEG_QUALITY, quality])[1], 1)
