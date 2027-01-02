"""Our own cameras next to Autodarts, on the same throws (./start.sh --compare).

James wants to do without Autodarts "when we know for sure ours is as good as it"
(2026-12-30). Here our cameras score as usual while Autodarts watches the same
board. Its answers never touch the game; they are only written down beside ours.
When the two differ, the screen asks which was right, while the darts are still in
the board. A look at the board is the only truth there is.

Everything goes to comparison/<start>/: visits.jsonl, a line per visit, and the
three cameras' pictures of each visit, for darts that both got wrong.

    python3 src/compare.py            the result so far, over every session

It says how the two did against each other, so what counts is the darts that only
one of them had wrong.
"""

import glob
import json
import math
import os
import sys
import threading
import time

from autodarts_adapter import throw_to_hit

ON = os.environ.get("DARTS_COMPARE") == "1"
FOLDER = "comparison"

APART = 4.0       # s: two readings of one dart are never further apart than this
SETTLED = 2.0     # s after the last reading, both have had their say
LAG = 8.0         # s one of them may take longer to see that the darts are out
FAR = 60.0        # mm: two readings further apart than this are of different darts

_lock = threading.Lock()


def pair(ours, theirs):
    """Which reading of ours belongs to which of theirs: [(ours or None, theirs or
    None)], in the order thrown."""
    def cost(a, b):
        if abs(a["t"] - b["t"]) > APART:
            return None
        far = 0.0
        if None not in (a.get("x"), b.get("x")):
            far = math.dist((a["x"], a["y"]), (b["x"], b["y"]))
        # The same field is the same dart, wherever its place was put
        return min(far, 5.0 if a["label"] == b["label"] else far) + 5 * abs(a["t"] - b["t"])

    def best(i, left):
        if i == len(ours):
            return len(left) * FAR, []
        total, rest = best(i + 1, left)
        out = (total + FAR, [(i, None)] + rest)
        for j in left:
            c = cost(ours[i], theirs[j])
            if c is not None and c < 2 * FAR:
                total, rest = best(i + 1, left - {j})
                if total + c < out[0]:
                    out = (total + c, [(i, j)] + rest)
        return out

    found = best(0, frozenset(range(len(theirs))))[1]
    alone = set(range(len(theirs))) - {j for _, j in found}
    pairs = [(ours[i], None if j is None else theirs[j]) for i, j in found] + [(None, theirs[j]) for j in alone]
    return sorted(pairs, key=lambda p: min(d["t"] for d in p if d))


def same(a, b):
    return bool(a and b and a["label"] == b["label"])


class Comparison:
    """One session. The clock is an argument everywhere, for the tests."""

    def __init__(self, folder=None):
        self.folder = folder
        self.connected = False
        self.running = None         # what Autodarts says about itself
        self.frames = {}            # the newest picture of each camera
        self.counts = {"darts": 0, "same": 0, "ours": 0, "autodarts": 0, "neither": 0, "open": 0}
        self.visit_no = 0
        self.theirs_seen = 0        # darts of Autodarts' list that belong to earlier visits
        self.theirs_ever = False
        self._new()

    def _new(self):
        self.ours, self.theirs, self.answers = [], [], {}
        self.ours_out = self.theirs_out = None      # when each saw the darts taken out
        self.pictured = 0

    # ── what the two of them see ──────────────────────────────────────────
    def our_dart(self, label, x, y, now=None):
        with _lock:
            now = now or time.time()
            if self.ours_out:
                self._finish()      # Autodarts never saw the last ones go
            self.ours.append({"label": label, "x": round(x, 1), "y": round(y, 1), "t": now})

    def our_clear(self, now=None):
        with _lock:
            if self.ours or self.theirs:
                self.ours_out = now or time.time()

    def message(self, msg, now=None):
        """A message from Autodarts' board manager. It always lists the whole visit."""
        if not isinstance(msg, dict) or msg.get("type") != "state":
            return
        now = now or time.time()
        data = msg.get("data") or {}
        throws, event = data.get("throws") or [], str(data.get("event") or "")
        with _lock:
            if "running" in data:
                self.running = bool(data["running"])
            if len(throws) < self.theirs_seen + len(self.theirs) or event == "Takeout finished":
                if self.theirs and not self.theirs_out:
                    self.theirs_out = now
                if len(throws) < self.theirs_seen + len(self.theirs):
                    self.theirs_seen = 0
                if event == "Takeout finished":
                    self.theirs_seen = len(throws)
                    return
            fresh = throws[self.theirs_seen:]
            if not fresh:
                return
            if self.theirs_out:
                if len(fresh) and self.ours_out is None and self.ours and now - self.ours[-1]["t"] > APART:
                    self.ours_out = now     # we never saw the last ones go
                if self.ours_out:
                    self._finish()
                    fresh = throws[self.theirs_seen:]
            for n, t in enumerate(fresh):
                hit, pos = throw_to_hit(t)
                if hit is None:
                    continue
                read = {"label": hit.label, "x": pos and round(pos[0], 1), "y": pos and round(pos[1], 1)}
                if n < len(self.theirs):
                    self.theirs[n].update(read)     # it changed its mind
                else:
                    self.theirs.append({**read, "t": now})
                    self.theirs_ever = True

    # ── the visit ─────────────────────────────────────────────────────────
    def pairs(self):
        return pair(self.ours, self.theirs)

    def answer(self, n, who):
        """What somebody saw in the board: who had dart `n` of the visit right."""
        with _lock:
            pairs = self.pairs()
            if who not in ("ours", "autodarts", "neither") or not 0 <= n < len(pairs) or same(*pairs[n]):
                return False
            self.answers[n] = who
            return True

    def tick(self, now=None):
        """Every now and then: finish the visit once both saw the darts go."""
        with _lock:
            now = now or time.time()
            if not self.ours and not self.theirs:
                return
            last = max(d["t"] for d in self.ours + self.theirs)
            total = len(self.ours) + len(self.theirs)
            if total > self.pictured and not self.ours_out and now - last > 0.5:
                self.pictured = total
                self._picture(total)
            outs = [o for o in (self.ours_out, self.theirs_out) if o]
            waits = any(n not in self.answers for n in self._differ())
            if outs and now - last > SETTLED:
                late = now - min(outs) > LAG
                if (len(outs) == 2 or late) and (not waits or now - max(outs) > 60):
                    self._finish()

    def _differ(self):
        return [n for n, p in enumerate(self.pairs()) if not same(*p)] if self.theirs_ever else []

    def _finish(self):
        """Write the visit down and start the next one. Called with the lock held."""
        pairs = self.pairs()
        if self.theirs and not self.theirs_out:
            self.theirs_seen += len(self.theirs)    # still in its list
        if pairs and self.connected and self.running is not False and self.theirs_ever:
            self.visit_no += 1
            darts = []
            for n, (a, b) in enumerate(pairs):
                right = "both" if same(a, b) else self.answers.get(n, "open")
                self.counts["darts"] += 1
                self.counts["same" if right == "both" else right] += 1
                darts.append({"ours": a, "autodarts": b, "right": right})
            self._write({"visit": self.visit_no, "darts": darts})
            say = " / ".join(f"{(d['ours'] or {}).get('label', 'nothing')}" + (
                "" if d["right"] == "both" else f" (Autodarts: {(d['autodarts'] or {}).get('label', 'nothing')}; right: {d['right']})")
                for d in darts)
            print(f"[compare] {say}")
        self._new()

    def _write(self, line):
        if self.folder:
            os.makedirs(self.folder, exist_ok=True)
            with open(os.path.join(self.folder, "visits.jsonl"), "a", encoding="utf-8") as f:
                f.write(json.dumps(line) + "\n")

    def _picture(self, total):
        if not self.folder or not self.frames:
            return
        frames, folder, name = dict(self.frames), self.folder, f"{self.visit_no + 1:03d}_{total}"

        def save():
            import cv2
            os.makedirs(folder, exist_ok=True)
            for cam, frame in frames.items():
                cv2.imwrite(os.path.join(folder, f"{name}_cam{cam}.jpg"), frame, [cv2.IMWRITE_JPEG_QUALITY, 92])
        threading.Thread(target=save, daemon=True).start()

    def state(self, now=None):
        """For the screen. `trouble` is why nothing can be compared just now."""
        with _lock:
            now = now or time.time()
            pairs, trouble = self.pairs(), None
            quiet = bool(self.ours) and now - self.ours[-1]["t"] > SETTLED
            if not self.connected:
                trouble = "offline"
            elif self.running is False:
                trouble = "stopped"
            elif len(self.ours) >= 2 and quiet and not self.theirs_ever:
                trouble = "blind"       # most likely it can't use the cameras beside us
            ask = []
            last = max((d["t"] for d in self.ours + self.theirs), default=now)
            if not trouble and now - last > SETTLED:
                ask = [{"n": n, "ours": (pairs[n][0] or {}).get("label"), "autodarts": (pairs[n][1] or {}).get("label")}
                       for n in self._differ() if n not in self.answers]
            return {"counts": dict(self.counts), "trouble": trouble, "ask": ask,
                    "thrown": len(pairs), "visit": self.visit_no + 1}


session = Comparison(os.path.join(FOLDER, time.strftime("%Y%m%d_%H%M%S"))) if ON else None


async def listen(url):
    """Follow Autodarts' board manager, and keep the session going."""
    import asyncio
    import websockets

    async def ticking():
        while True:
            await asyncio.sleep(0.25)
            session.tick()

    ticker = asyncio.create_task(ticking())
    told = False
    try:
        while True:
            try:
                async with websockets.connect(url, max_size=None) as ws:
                    print(f"[compare] listening to Autodarts at {url}")
                    session.connected, told = True, False
                    async for raw in ws:
                        try:
                            session.message(json.loads(raw))
                        except ValueError:
                            continue
            except Exception as e:
                if not told:
                    print(f"[compare] Autodarts isn't there ({type(e).__name__}), trying again")
                    told = True
            session.connected = False
            await asyncio.sleep(3)
    finally:
        ticker.cancel()


# ── the result ────────────────────────────────────────────────────────────────

def bound(ours_wrong, theirs_wrong, n):
    """How many more darts per hundred ours may still get wrong than Autodarts, with
    95% confidence. With no dart on either side it is the rule of three."""
    if not n:
        return None
    gap = (ours_wrong - theirs_wrong) / n
    if ours_wrong + theirs_wrong == 0:
        return 300 / n
    spread = math.sqrt((ours_wrong + theirs_wrong + 1) / n - gap * gap) / math.sqrt(n)
    return 100 * max(gap + 1.645 * spread, 0)


def report(folder=FOLDER):
    counts = {"both": 0, "ours": 0, "autodarts": 0, "neither": 0, "open": 0}
    for path in sorted(glob.glob(os.path.join(folder, "*", "visits.jsonl"))):
        with open(path, encoding="utf-8") as f:
            for line in f:
                for d in json.loads(line)["darts"]:
                    counts[d["right"]] += 1
    n = sum(counts.values())
    judged = n - counts["open"]
    lines = [f"{n} darts read by both, {counts['both']} the same",
             f"only ours right: {counts['ours']}",
             f"only Autodarts right: {counts['autodarts']}",
             f"neither right: {counts['neither']}"]
    if counts["open"]:
        lines.append(f"nobody said: {counts['open']} (look at the pictures)")
    if judged:
        lines.append("With 95% confidence, ours gets at most "
                     f"{bound(counts['autodarts'], counts['ours'], judged):.1f} more darts in a hundred wrong than Autodarts")
    return counts, "\n".join(lines)


if __name__ == "__main__":
    print(report(sys.argv[1] if len(sys.argv) > 1 else FOLDER)[1])
