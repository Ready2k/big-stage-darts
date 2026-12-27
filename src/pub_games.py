"""Our own party games: Crazy Golf, The Cellar Job, Barrel Hunt and Woolly
Jumpers. They run on the same machinery as every other mode (games.BaseGame), so
both detection engines, undo and corrections work unchanged. What is different:

- The board is something else (a golf hole, a safe, a cellar, a field), and
  `to_dict()["table"]` is all of it that everybody may see. What only one player
  may know is in `secret_for(name)`, which goes to that player's phone and
  nowhere else, so never put a secret in `table` or in a message.
- `moment` is what the newest dart (or move) did, for the screens to act out.
- Players can do things between darts, from their phones: `do(name, action, data)`.
  Each one is kept with the darts, so a correction plays it again.
- Chance comes from `_chance(what)`, which depends only on the game's seed and
  how far the game is. Undoing a dart and throwing the same one again gives the
  same game, which corrections rely on.
- They are always one game, and are for fun: their darts and results are not
  saved (server._watch_game() and throws.save() leave out anything with `pub`).

Places are in mm from the bull, right and up being positive.
"""

import copy
import math
import random
import secrets

import dartboard
from games import BaseGame

SEGMENTS = dartboard.SEGMENTS
EDGE = dartboard.DOUBLE_OUT


# ── the board ────────────────────────────────────────────────────────────────

def bay(place):
    """The number `place` steps clockwise from 20."""
    return SEGMENTS[place % 20]


def turns(a, b):
    """Steps round the board from number a to b, clockwise positive: -9 to 10."""
    d = (SEGMENTS.index(b) - SEGMENTS.index(a)) % 20
    return d - 20 if d > 10 else d


def bed(number, r=134.5):
    a = math.radians(SEGMENTS.index(number) * 18)
    return r * math.sin(a), r * math.cos(a)


def spot_of(hit, position):
    """Where a dart is, or None off the board. A dart put right on a phone has
    no position, so it goes in the middle of what it hit."""
    if hit.ring == "MISS":
        return None
    if position:
        return float(position[0]), float(position[1])
    if hit.segment == 25:
        return (0.0, 0.0) if hit.ring == "INNER_BULL" else (11.0, 0.0)
    return bed(hit.segment, {"DOUBLE": 166, "TRIPLE": 103}.get(hit.ring, 134.5))


def _listed(names):
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


class PubGame(BaseGame):
    pub = True
    _undo_also = ("moves", "moment")
    fewest = 1          # players needed
    settling_in = 0     # seconds the computer gives people before the first dart

    def __init__(self, player_names, seed=None, phones=()):
        self.seed = secrets.randbelow(10 ** 9) if seed is None else seed
        self.moves = []
        self.moment = {}
        self._landed = None
        super().__init__(player_names)
        here = {n.casefold() for n in phones}
        self.phones = [p.name for p in self.players if not p.is_ai and p.name.casefold() in here]
        self._deal()

    def _deal(self):
        """Hide, hand out or lay out what the game starts with."""

    def index_of(self, name):
        key = str(name or "").casefold()
        return next((i for i, p in enumerate(self.players) if p.name.casefold() == key), None)

    def _chance(self, what):
        return random.Random(f"{self.seed}/{self.dart_seq}/{len(self.moves)}/{what}")

    # ── darts ──

    def record_hit(self, hit, position=None, confidence=None):
        self._landed = spot_of(hit, position)
        return super().record_hit(hit, position, confidence)

    # ── what players do between darts ──

    def do(self, name, action, data=None):
        """`name` does something from their phone. Returns whether it was allowed."""
        move = {"who": self.index_of(name), "do": action, "data": data}
        if move["who"] is None or self.over or not self._allowed(move):
            return False
        self._play(move)
        return True

    def _play(self, move):
        self._push_undo(choice=move)
        self.moves = self.moves + [move]
        self._move(move)

    def settle(self, choice):
        """A move played again after a correction. One that no longer makes sense
        is left out, which is no reason to drop the darts after it."""
        if isinstance(choice, dict) and not self.over and self._allowed(choice):
            self._play(choice)
        return True

    def _allowed(self, move):
        return False

    def _move(self, move):
        pass

    def undo(self):
        """Take back the newest dart, and whatever players did since."""
        if not any(s["action"] or not s["choice"] for s in self._undo_stack):
            return False
        while self._undo_stack[-1]["choice"]:
            super().undo()
        return super().undo()

    # ── what the screens get ──

    def secret_for(self, name):
        """What only this player may see, or None."""
        return None

    def _table(self):
        return {}

    def computer_move(self):
        """Something the computer does instead of throwing yet. True when it did."""
        return False

    def aim_at(self, spread):
        """Where a computer player who misses by `spread` mm throws."""
        return 0.0, 0.0

    def to_dict(self):
        return {**super().to_dict(), "pub": True, "table": self._table(), "moment": self.moment,
                "phones": self.phones, "choices": len(self.moves), "rules": self.rules()}

    def rules(self):
        """What create() needs for the same game again."""
        return {}


# ── Crazy Golf ───────────────────────────────────────────────────────────────

# How close the ball has to pass to drop, and the beer mat round the cup, from
# which it is tapped in.
CUPS = {"bucket": (30, 64), "pint": (20, 45), "thimble": (12, 28)}
FIRM = 60           # a ball with more roll than this left jumps the cup
MOST_STROKES = 6    # then you pick up
DOG = 20
# Walls are (x1, y1, x2, y2), beer (x, y, radius).
HOLES = [
    {"name": "The Front Door", "par": 2, "tee": (0, -140), "cup": (0, 95), "walls": [(-85, 0, -30, 0), (30, 0, 85, 0)], "beer": [], "dog": (75, 95)},
    {"name": "Mind the Pint", "par": 3, "tee": (-120, -70), "cup": (105, 70), "walls": [(20, 150, 20, 70)], "beer": [(0, 0, 36)], "dog": (40, -100)},
    {"name": "Round the Bar", "par": 3, "tee": (-110, 80), "cup": (110, 80), "walls": [(0, 165, 0, 45)], "beer": [(-70, -70, 28)], "dog": (45, -45)},
    {"name": "The Snug", "par": 2, "tee": (120, -90), "cup": (-70, 60), "walls": [(-130, 5, -45, 5)], "beer": [(40, 75, 28)], "dog": (-60, -60)},
    {"name": "Two Bar Stools", "par": 2, "tee": (0, 145), "cup": (0, -105), "walls": [(-95, 20, -28, 20), (28, 20, 95, 20)], "beer": [(-90, -80, 26), (90, -80, 26)], "dog": (75, -20)},
    {"name": "Past the Jukebox", "par": 3, "tee": (-130, -60), "cup": (90, -90), "walls": [(-20, -165, -20, -40)], "beer": [(70, 30, 30)], "dog": (20, 60)},
    {"name": "The Fruit Machine", "par": 3, "tee": (100, 110), "cup": (-105, -80), "walls": [(-60, 60, 40, -40)], "beer": [(-110, 60, 26)], "dog": (40, -110)},
    {"name": "The Long Corridor", "par": 4, "tee": (-60, -145), "cup": (60, 125), "walls": [(-25, -165, -25, -20), (25, 20, 25, 165)], "beer": [], "dog": (100, -80)},
    {"name": "Last Orders", "par": 3, "tee": (0, -150), "cup": (0, 0), "walls": [(-45, -45, 45, -45), (-45, -45, -45, 45)], "beer": [(95, 95, 30)], "dog": (110, 20)},
]


BAR = 14            # the ball's middle stays this far from the line of a bar: half of each


def bump(wall, x, y, vx, vy):
    """How far a ball at (x, y) going (vx, vy) rolls until it touches a bar, and
    which way that pushes it back, or None. A ball that lies against one can only
    leave it, never go through."""
    x1, y1, x2, y2 = wall
    long = math.hypot(x2 - x1, y2 - y1)
    ux, uy = (x2 - x1) / long, (y2 - y1) / long

    def push(px, py):       # away from the nearest place on the bar, and how far off that is
        k = max(0.0, min(long, (px - x1) * ux + (py - y1) * uy))
        dx, dy = px - x1 - ux * k, py - y1 - uy * k
        d = math.hypot(dx, dy)
        return (dx / d, dy / d, d) if d > 1e-9 else (-uy, ux, 0.0)

    nx, ny, d = push(x, y)
    if d <= BAR + 1e-6:
        return (0.0, nx, ny) if vx * nx + vy * ny < -1e-9 else None
    hits = []
    across = vx * -uy + vy * ux
    if abs(across) > 1e-9:          # the long sides
        off = (x - x1) * -uy + (y - y1) * ux
        t = (math.copysign(BAR, off) - off) / across
        if t > 0 and 0 <= (x + vx * t - x1) * ux + (y + vy * t - y1) * uy <= long:
            hits.append(t)
    for ex, ey in ((x1, y1), (x2, y2)):     # the round ends
        along = (ex - x) * vx + (ey - y) * vy
        miss = math.hypot(ex - x - vx * along, ey - y - vy * along)
        if along > 0 and miss < BAR:
            hits.append(along - math.sqrt(BAR * BAR - miss * miss))
    if not hits:
        return None
    t = min(hits)
    return (t, *push(x + vx * t, y + vy * t)[:2])


def in_the_way(hole, x, y):
    """Whether there is a bar between a ball and the cup."""
    cx, cy = hole["cup"]
    far = math.hypot(cx - x, cy - y)
    if far < 1e-6:
        return False
    hits = [bump(w, x, y, (cx - x) / far, (cy - y) / far) for w in hole["walls"]]
    return any(h and h[0] < far for h in hits)


def roll(hole, dog, start, to, size="pint"):
    """Roll the ball from `start` towards `to`. Returns (path, how it ended):
    in, mat, rest, beer or dog."""
    cup, mat = CUPS[size]
    (x, y), (cx, cy), path = start, hole["cup"], [start]
    left = math.hypot(to[0] - x, to[1] - y)
    if left < 0.5:
        return path, "rest"
    vx, vy = (to[0] - x) / left, (to[1] - y) / left
    for _ in range(6):
        if left <= 0.5:
            break
        far, what, wall = left, "rest", None
        for bar in hole["walls"]:
            hit = bump(bar, x, y, vx, vy)
            if hit and hit[0] < far:
                far, what, wall = hit[0], "wall", hit[1:]
        for ox, oy, r, name in [(*b, "beer") for b in hole["beer"]] + ([(*dog, DOG, "dog")] if dog else []):
            along = (ox - x) * vx + (oy - y) * vy
            off = math.hypot(ox - x - vx * along, oy - y - vy * along)
            if off < r and along >= 0:
                t = max(0.0, along - math.sqrt(r * r - off * off))
                if t < far:
                    far, what, wall = t, name, None
        near = max(0.0, min((cx - x) * vx + (cy - y) * vy, far))
        if math.hypot(cx - x - vx * near, cy - y - vy * near) < cup and left - near < FIRM:
            # By way of where it passes the cup: straight there could cut a corner.
            return path + ([(x + vx * near, y + vy * near)] if near > 0.5 else []) + [hole["cup"]], "in"
        x, y, left = x + vx * far, y + vy * far, left - far
        path.append((x, y))
        if what in ("beer", "dog"):
            return path, what
        if wall is None:
            break
        nx, ny = wall
        dot = vx * nx + vy * ny
        vx, vy, left = vx - 2 * dot * nx, vy - 2 * dot * ny, left * 0.6
        out = math.hypot(x + vx * left, y + vy * left) - 164
        if out > 0:
            left = max(0.0, left - out * 1.5)
    on_mat = math.hypot(x - cx, y - cy) < mat and not in_the_way(hole, x, y)
    return path, "mat" if on_mat else "rest"


def stroke(hole, dog, ball, dart, size):
    """One dart: (where the ball lies, strokes it cost, holed, path, how it ended)."""
    if dart is None or math.hypot(*dart) > EDGE:
        return ball, 1, False, [ball], "miss"
    path, end = roll(hole, dog, ball, dart, size)
    if end == "in":
        return hole["cup"], 1, True, path, end
    if end == "mat":
        return hole["cup"], 2, True, path + [hole["cup"]], end
    return {"beer": ball, "dog": hole["tee"]}.get(end, path[-1]), 1, False, path, end


def golf_words(strokes, par):
    if strokes == 1:
        return "Hole in one"
    return {-2: "Eagle", -1: "Birdie", 0: "Par", 1: "Bogey"}.get(strokes - par, f"{abs(strokes - par)} {'over' if strokes > par else 'under'}")


class GolfGame(PubGame):
    """The ball rolls in a straight line from where it lies to where the dart
    lands. Fewest strokes wins; a tie is played off on the last hole."""

    mode = "Crazy Golf"
    _undo_also = PubGame._undo_also + ("hole_no", "dog", "dog_moved", "play_off")

    def __init__(self, player_names, rounds=9, cups=None, **kw):
        self.rounds = max(1, min(len(HOLES), rounds or len(HOLES)))
        self.cups = {k: v for k, v in (cups or {}).items() if v in CUPS}
        super().__init__(player_names, **kw)

    def rules(self):
        return {"rounds": self.rounds, "cups": {p.name: p.state["cup"] for p in self.players}}

    @property
    def hole(self):
        return HOLES[min(self.hole_no, self.rounds - 1)]

    def _init_players(self):
        self.hole_no, self.play_off = 0, None
        for p in self.players:
            level = {"Beginner": "bucket", "Pro": "thimble"}.get(p.ai_level, "pint") if p.is_ai else "pint"
            p.state = {"cup": self.cups.get(p.name, level), "card": []}

    def _deal(self):
        self._tee_off()

    def _tee_off(self):
        for i, p in enumerate(self.players):
            p.state.update(ball=list(self.hole["tee"]), strokes=0,
                           done=self.play_off is not None and i not in self.play_off)
        self.dog, self.dog_moved, self.round_no = self.hole["dog"], [], self.hole_no + 1
        if self.hole_no:
            order = [(self.hole_no + i) % len(self.players) for i in range(len(self.players))]
            self.current = next(i for i in order if not self.players[i].state["done"])

    # ── the dog ──

    def _room_for_dog(self, x, y):
        balls = [p.state["ball"] for p in self.players if not p.state["done"]]
        return (math.hypot(x, y) <= 145 and math.dist((x, y), self.hole["cup"]) > 62
                and all(math.dist((x, y), b) > 38 for b in balls))

    def movers(self):
        """Who may still move the dog on this hole: not whoever is throwing."""
        return [i for i, p in enumerate(self.players)
                if p.name in self.phones and i != self.current and i not in self.dog_moved]

    def _allowed(self, move):
        d = move["data"]
        return move["do"] == "dog" and move["who"] in self.movers() and self._room_for_dog(d["x"], d["y"])

    def _move(self, move):
        self.dog = (move["data"]["x"], move["data"]["y"])
        self.dog_moved = self.dog_moved + [move["who"]]
        self.message = f"{self.players[move['who']].name} moved the dog!"
        self.moment = {"end": "dog-moved", "who": move["who"]}

    # ── darts ──

    def _apply(self, p, hit):
        s, hole = p.state, self.hole
        ball, cost, holed, path, end = stroke(hole, self.dog, tuple(s["ball"]), self._landed, s["cup"])
        s["strokes"] = min(MOST_STROKES, s["strokes"] + cost)
        s["ball"], s["done"] = list(ball), holed or s["strokes"] >= MOST_STROKES
        if s["done"] and self.play_off is None:
            s["card"] = s["card"] + [s["strokes"]]
            p.score += s["strokes"]
        words = golf_words(s["strokes"], hole["par"])
        self.moment = {"end": end, "who": self.current, "path": [[round(v, 1) for v in q] for q in path], "hole": self.hole_no,
                       "strokes": s["strokes"], "done": s["done"], "holed": holed, "under": s["strokes"] - hole["par"]}
        if end == "dog":        # it has a run with the ball, and lies down somewhere else
            was, self.dog = self.dog, self._new_place("woken") or self.dog
            self.moment.update(dog_from=was, dog_to=self.dog)
        return 0, {
            "in": f"{words} for {p.name}!",
            "mat": f"On the beer mat, so {p.name} taps in. {words}.",
            "dog": f"{p.name} woke the dog! It ran off with the ball, and dropped it on the tee.",
            "beer": f"Straight into somebody’s pint. {p.name} goes again from the same spot.",
            "miss": "Off the table! That’s a stroke, and the ball stays put.",
        }.get(end, f"{p.name} rolls it to {round(math.dist(ball, hole['cup']) / 10)} cm from the cup.") + (
            f" {p.name} picks up after {MOST_STROKES}." if s["done"] and not holed else "")

    def _visit_should_end(self, p):
        return p.state["done"]

    def _advance_player(self):
        self._close_visit()
        n = len(self.players)
        waiting = [i % n for i in range(self.current + 1, self.current + 1 + n) if not self.players[i % n].state["done"]]
        if waiting:
            if not self.phones and waiting[0] <= self.current and n > 1 and not self.dog_moved and self.moment["end"] != "dog":
                self._wander()
            self.current = waiting[0]
            return
        self.moment = {**self.moment, "hole_over": [p.state["strokes"] for p in self.players]}
        if self.play_off is None and self.hole_no + 1 < self.rounds:
            self.hole_no += 1
            self._tee_off()
            self.message += f" Hole {self.hole_no + 1} next: {self.hole['name']}, par {self.hole['par']}."
            return
        among = list(range(n)) if self.play_off is None else self.play_off
        key = (lambda i: self.players[i].score) if self.play_off is None else (lambda i: self.players[i].state["strokes"])
        low = min(map(key, among))
        best = [i for i in among if key(i) == low]
        if len(best) == 1:
            self.winner = self.players[best[0]]
            return
        self.play_off = best
        self.hole_no += 1       # `hole` stays the last one; this only counts
        self._tee_off()
        self.message += f" All square, so {_listed([self.players[i].name for i in best])} play the last hole again."

    def _wander(self):
        """With no phones to move it, the dog gets up by itself once a hole."""
        place = self._new_place("dog")
        if place:
            self.dog, self.dog_moved = place, [-1]
            self.message += " The dog finds a new spot."

    def _new_place(self, what):
        r = self._chance(what)
        places = ((round(r.uniform(-140, 140)), round(r.uniform(-140, 140))) for _ in range(40))
        return next((q for q in places if math.dist(q, self.dog) > 60 and self._room_for_dog(*q)), None)

    def mode_label(self):
        return "Crazy Golf"

    def _table(self):
        return {"holes": self.rounds, "hole_no": self.hole_no, "hole": self.hole, "cups": CUPS, "dog": self.dog,
                "pars": [h["par"] for h in HOLES[:self.rounds]], "movers": self.movers(), "play_off": self.play_off}

    def aim_at(self, spread, tries=60, throws=10):
        hole, s = self.hole, self.player.state
        ball, best, spot = tuple(s["ball"]), -1e9, hole["cup"]
        for i in range(tries):
            a, r = random.uniform(0, 2 * math.pi), math.sqrt(random.random()) * 155
            at, total = (r * math.cos(a), r * math.sin(a)) if i else hole["cup"], 0
            for _ in range(throws):
                lie, _cost, _done, _path, end = stroke(hole, self.dog, ball, (random.gauss(at[0], spread), random.gauss(at[1], spread)), s["cup"])
                if end == "rest":
                    clear = roll(hole, self.dog, lie, hole["cup"], s["cup"])[1] == "in"
                    total += clear - math.dist(lie, hole["cup"]) / 900
                else:
                    total += {"in": 3, "mat": 2.2}.get(end, -0.4)
            if total > best:
                best, spot = total, at
        return spot


# ── The Cellar Job ───────────────────────────────────────────────────────────

CODE = 4                                                    # numbers in the code
SLEEPERS = {"heavy": 40, "snoring": 24, "light": 17}        # noise that wakes the landlord
CLANG = 3                                                   # noise of a dart off the board
NTH = ("first", "second", "third", "last")


def heat(n, want):
    d = abs(turns(n, want))
    return "open" if d == 0 else "hot" if d <= 2 else "warm" if d <= 5 else "cold"


def still_possible(tries):
    """The numbers it can be after what the room has heard."""
    return [n for n in SEGMENTS if all(
        heat(t["n"], n) == t["heat"] and (not t["turn"] or (turns(t["n"], n) > 0) == (t["turn"] > 0)) for t in tries)]


class CellarGame(PubGame):
    """Crack the landlord's safe together: four different numbers, one at a time.
    With three or more phones, one player works for the landlord."""

    mode = "The Cellar Job"
    _undo_also = PubGame._undo_also + ("found", "noise", "tries", "outcome", "votes", "verdict")

    def __init__(self, player_names, sleeper="snoring", inside=True, **kw):
        self.sleeper = sleeper if sleeper in SLEEPERS else "snoring"
        self.inside = inside is not False
        super().__init__(player_names, **kw)

    def _init_players(self):
        self.found, self.noise, self.tries = 0, 0, []
        self.outcome, self.votes, self.verdict = None, {}, None

    def rules(self):
        return {"sleeper": self.sleeper, "inside": self.inside}

    def _deal(self):
        # Drawn again for every game, a rematch too: who starts, the code, who works
        # for the landlord and the tips. Anybody can be bent twice running, or the
        # others could rule them out.
        self.current = self.leg_starter = random.Random(f"{self.seed}/starter").randrange(len(self.players))
        r = random.Random(f"{self.seed}/code")
        self.code = r.sample(SEGMENTS, CODE)
        crew = [i for i, p in enumerate(self.players) if p.name in self.phones]
        self.bent = r.choice(crew) if self.inside and len(crew) >= 3 else None
        which = r.sample(range(CODE), CODE)
        self.tips = {i: self._tip(which[k % CODE], r) for k, i in enumerate(crew)}

    def _tip(self, i, r):
        n = self.code[i]
        place = SEGMENTS.index(n)
        side = ("is right at the top or right at the bottom" if place % 10 == 0 else
                f"is on the {'right' if place < 10 else 'left'} half of the board")
        return f"The {NTH[i]} number " + r.choice([
            f"is {'odd' if n % 2 else 'even'}", f"is {'higher than 10' if n > 10 else '10 or lower'}", side]) + "."

    @property
    def wakes(self):
        return SLEEPERS[self.sleeper]

    @property
    def voting(self):
        """The landlord is up, and the crew has to say who let them down."""
        return self.outcome == "woken" and self.bent is not None and self.verdict is None

    asking = voting         # nobody throws while it is

    @property
    def over(self):
        return self.outcome is not None and not self.voting

    def record_hit(self, hit, position=None, confidence=None):
        if self.voting:
            return self._event(hit, turn_over=False, message=self.message)
        return super().record_hit(hit, position, confidence)

    def _finish_leg(self):
        """Nobody wins this alone, so there is no winner to give a leg to."""

    def _apply(self, p, hit):
        n = hit.segment
        self.moment = {"who": self.current, "n": n}
        if n == 25:
            quiet = 5 if hit.ring == "INNER_BULL" else 3
            self.noise = max(0, self.noise - quiet)
            self.moment["end"] = "hush"
            return 0, f"{p.name} hits the bull and hums a lullaby. The landlord settles down."
        self.noise += 1 if n else CLANG
        if not n:
            self.moment["end"] = "clang"
            words = f"CLANG! {p.name} hits the wall. That’s {CLANG} lots of noise."
        else:
            want = self.code[self.found]
            end, turn = heat(n, want), 0
            if end == "open":
                self.found += 1
                self.tries = []
                words = f"Click! {n} is the {NTH[self.found - 1]} number."
                if self.found == CODE:
                    self.outcome, end = "open", "safe"
                    words = f"{n}! The safe swings open!"
            else:
                if hit.multiplier > 1:
                    turn = 1 if turns(n, want) > 0 else -1
                self.tries = [t for t in self.tries if t["n"] != n or t["turn"]] + [{"n": n, "heat": end, "turn": turn}]
                words = f"{hit.label}: " + {"hot": "hot! Within two of it.", "warm": "warm. Three to five away.",
                                            "cold": "cold. Nowhere near."}[end]
                if turn:
                    words += f" Turn it {'clockwise' if turn > 0 else 'anticlockwise'}."
            self.moment.update(end=end, turn=turn)
        if self.outcome is None and self.noise >= self.wakes:
            self.outcome = "woken"
            self.moment["end"] = "woken"
            words = "“WHO’S DOWN THERE?” The landlord is up!"
        return 0, words

    # ── the vote ──

    def _voters(self):
        return [i for i, p in enumerate(self.players) if p.name in self.phones]

    def _allowed(self, move):
        return (move["do"] == "vote" and self.voting and move["who"] in self._voters()
                and move["data"] in self._voters() and move["data"] != move["who"])

    def _move(self, move):
        self.votes = {**self.votes, move["who"]: move["data"]}
        if len(self.votes) == len(self._voters()):
            self.count_votes()

    def settle(self, choice):
        if choice == "reveal":      # somebody's phone has gone: count what there is
            if not self.voting:
                return False
            self.count_votes()
            return True
        return super().settle(choice)

    def count_votes(self):
        """The most votes names somebody; a tie lets the inside man slip away."""
        count = sorted(((list(self.votes.values()).count(i), i) for i in set(self.votes.values())), reverse=True)
        named = count[0][1] if count and (len(count) == 1 or count[0][0] > count[1][0]) else None
        self.verdict = {"named": named, "caught": named == self.bent}
        name = self.players[self.bent].name
        self.message = f"Got them! {name} was the inside man." if named == self.bent else f"{name} was the inside man, and gets away with it!"
        self.moment = {"end": "verdict", "who": self.bent}

    # ── what the screens get ──

    def won_by(self):
        """`crew`, `inside` or `landlord`, once it is over."""
        if not self.over:
            return None
        if self.outcome == "open" or (self.verdict and self.verdict["caught"]):
            return "crew"
        return "inside" if self.bent is not None else "landlord"

    def secret_for(self, name):
        i = self.index_of(name)
        if i not in self.tips:
            return None
        return {"tip": self.tips[i], "bent": i == self.bent, "watch": self.bent is not None,
                "code": self.code if i == self.bent else None, "vote": self.votes.get(i)}

    def _table(self):
        return {"found": self.found, "length": CODE, "noise": self.noise, "wakes": self.wakes, "sleeper": self.sleeper,
                "tries": self.tries, "can": still_possible(self.tries), "outcome": self.outcome, "voting": self.voting,
                "voters": self._voters() if self.voting else [], "voted": sorted(self.votes),
                "code": self.code if self.over else self.code[:self.found], "watch": self.bent is not None,
                "won_by": self.won_by(), "bent": self.bent if self.over else None,
                "named": self.verdict["named"] if self.verdict else None}

    def aim_at(self, spread):
        """The number that would tell the most, whatever the answer is."""
        can = still_possible(self.tries) or SEGMENTS

        def left(n):
            told = [heat(n, c) for c in can]
            return sum(told.count(h) ** 2 for h in set(told))
        # Late on, a lullaby buys time if the bull is within reach.
        if self.noise >= self.wakes - 2 and len(can) > 2 and spread < 20:
            return 0.0, 0.0
        return bed(min(random.sample(can, len(can)), key=left))


# ── Barrel Hunt ──────────────────────────────────────────────────────────────

def barrel_sizes(players):
    return [3, 2] if players <= 2 else [2, 1] if players <= 4 else [1, 1]


HIDE_SECS = 25      # how long the computer waits while people hide theirs


class BarrelGame(PubGame):
    """Everybody's barrels are hidden behind the numbers. A single cracks one, a
    double or treble smashes it, and your own number mends yours. The last player
    with beer wins."""

    mode = "Barrel Hunt"
    fewest = 2
    _undo_also = PubGame._undo_also + ("tapped",)

    def _init_players(self):
        self.tapped = {}

    def _deal(self):
        for i, p in enumerate(self.players):
            r, barrels = random.Random(f"{self.seed}/{i}"), []
            for size in barrel_sizes(len(self.players)):
                b = {"size": size, "start": 0, "state": ["whole"] * size, "seen": [False] * size}
                b["start"] = r.choice([s for s in range(20) if self._fits(barrels, b, s)])
                barrels.append(b)
            p.hidden = barrels      # not in `state`, which everyone is sent
            p.state = {"out": False, "rolls": 0, "all": sum(b["size"] for b in barrels)}
            p.score = self._left(p)

    @staticmethod
    def _bays(b, start=None):
        return [bay((b["start"] if start is None else start) + i) for i in range(b["size"])]

    def _fits(self, barrels, b, start):
        """Whether a barrel can go there without lying on another of the same player's."""
        taken = {n for o in barrels if o is not b for n in self._bays(o)}
        return not taken & set(self._bays(b, start))

    @staticmethod
    def _left(p):
        return sum(s != "smashed" for b in p.hidden for s in b["state"])

    @property
    def settling_in(self):
        return HIDE_SECS if self.phones and not self.dart_seq else 0

    # ── moving barrels ──

    def may_move(self, i):
        p = self.players[i]
        return p.name in self.phones and not p.state["out"] and (not self.dart_seq or p.state["rolls"] > 0)

    def _allowed(self, move):
        d, i = move["data"], move["who"]
        if move["do"] != "barrel" or not self.may_move(i):
            return False
        barrels = self.players[i].hidden
        if not (0 <= d["barrel"] < len(barrels) and d["n"] in SEGMENTS):
            return False
        b, start = barrels[d["barrel"]], SEGMENTS.index(d["n"])
        return any(s != "smashed" for s in b["state"]) and start != b["start"] and self._fits(barrels, b, start)

    def _move(self, move):
        p, d = self.players[move["who"]], move["data"]
        self._put(p.hidden[d["barrel"]], SEGMENTS.index(d["n"]))
        if self.dart_seq:
            p.state["rolls"] -= 1
            self.message = f"{p.name} has rolled a barrel away. Anyone’s guess where."
            self.moment = {"end": "rolled", "who": move["who"]}

    @staticmethod
    def _put(b, start):
        b["start"], b["seen"] = start, [False] * b["size"]

    def _roll_by_itself(self, p):
        """For a player without a phone: whichever barrel is best known moves."""
        b = max((b for b in p.hidden if any(s != "smashed" for s in b["state"])), key=lambda b: sum(b["seen"]))
        spots = [s for s in range(20) if s != b["start"] and self._fits(p.hidden, b, s)]
        self._put(b, self._chance("roll").choice(spots))

    # ── darts ──

    def _apply(self, p, hit):
        n, me = hit.segment, self.current
        self.moment = {"who": me, "n": n}
        if not n:
            self.moment["end"] = "miss"
            return 0, "Off the board. The cellar rats have a laugh."
        if n == 25:
            self.moment["end"] = "bull"
            if p.name in self.phones:
                p.state["rolls"] += 1
                return 0, f"Bull! {p.name} can roll a barrel somewhere else, on their phone."
            self._roll_by_itself(p)
            return 0, f"Bull! {p.name} is quietly rolling a barrel somewhere else."
        did, out = {"cracked": [], "smashed": [], "patched": [], "own": []}, []
        for i, q in enumerate(self.players):
            for b in q.hidden:
                if n not in self._bays(b):
                    continue
                k = self._bays(b).index(n)
                was = b["state"][k]
                if was == "smashed":
                    continue
                b["seen"][k] = True
                if i == me:
                    b["state"][k] = "whole"
                    did["patched" if was == "cracked" else "own"].append(q.name)
                    continue
                b["state"][k] = now = "smashed" if hit.multiplier > 1 or was == "cracked" else "cracked"
                did[now].append(q.name)
                q.score = self._left(q)
                if not q.score:
                    q.state["out"] = True
                    out.append(q.name)
        hits = [name for names in did.values() for name in names]
        drip = False
        if not hits:
            place = SEGMENTS.index(n)
            beside = {bay(place - 1), bay(place + 1)}
            drip = any(s != "smashed" and m in beside for i, q in enumerate(self.players) if i != me
                       for b in q.hidden for m, s in zip(self._bays(b), b["state"]))
        self.tapped = {**self.tapped, str(n): "hit" if hits else "drip" if drip else "dry"}
        end = next((k for k in ("smashed", "cracked", "patched", "own") if did[k]), "drip" if drip else "dry")
        self.moment.update(end=end, out=out)
        words = {
            "smashed": f"{hit.label}! Beer everywhere. That was {_listed(did['smashed'] or ['?'])}’s.",
            "cracked": f"Knock, knock… {n} sounds full! {_listed(did['cracked'] or ['?'])}’s {'barrels are' if len(did['cracked']) > 1 else 'barrel is'} leaking.",
            "patched": f"{p.name} finds the leak in {n} and patches it up.",
            "own": f"{n} is {p.name}’s own barrel. No harm done, but now everyone knows where it is.",
            "drip": f"Nothing in {n}, but listen… something’s dripping next door.",
            "dry": f"{n} is empty, and so are the bays either side.",
        }[end]
        if out:
            words += f" {_listed(out)} {'is' if len(out) == 1 else 'are'} out of beer!"
        alive = [q for q in self.players if not q.state["out"]]
        if len(alive) == 1:
            self.winner = alive[0]
            words += f" {alive[0].name} has the last of the beer!"
        return 0, words

    def _advance_player(self):
        self._close_visit()
        n = len(self.players)
        after = next(i % n for i in range(self.current + 1, self.current + 1 + n) if not self.players[i % n].state["out"])
        if after <= self.current:
            self.round_no += 1
        self.current = after

    # ── what the screens get ──

    def _pieces(self, p):
        return [{"n": n, "state": s, "seen": seen} for b in p.hidden for n, s, seen in zip(self._bays(b), b["state"], b["seen"])]

    def secret_for(self, name):
        i = self.index_of(name)
        if i is None:
            return None
        return {"barrels": [{k: b[k] for k in ("size", "start", "state")} for b in self.players[i].hidden],
                "may_move": not self.over and self.may_move(i)}

    def _table(self):
        return {"tapped": self.tapped, "hiding": not self.dart_seq, "movers": [i for i in range(len(self.players)) if self.may_move(i)],
                "found": [{"who": i, "n": s["n"], "state": s["state"]} for i, p in enumerate(self.players)
                          for s in self._pieces(p) if s["seen"] or self.over]}

    def aim_at(self, spread):
        """Only what everybody knows, and where their own barrels are."""
        me, mine = self.current, {s["n"]: s["state"] for s in self._pieces(self.player)}
        found = {s["n"]: s["state"] for i, p in enumerate(self.players) if i != me for s in self._pieces(p) if s["seen"]}
        leaking = [n for n, s in found.items() if s == "cracked"]
        if leaking:
            return bed(random.choice(leaking))
        hurt = [n for n, s in mine.items() if s == "cracked"]
        if hurt and random.random() < 0.25:
            return bed(hurt[0])
        whole = [n for n, s in found.items() if s == "whole"]
        if whole:
            return bed(random.choice(whole))

        def promise(n):
            if str(n) in self.tapped or mine.get(n, "smashed") != "smashed":
                return -9 + random.random()
            place = SEGMENTS.index(n)
            return random.random() + sum({"drip": 3, "hit": 2, "dry": -2}.get(self.tapped.get(str(m)), 0)
                                         for m in (bay(place - 1), bay(place + 1)))
        best = max(SEGMENTS, key=promise)
        # Everything has been knocked on, so somebody has moved: start again.
        return bed(best if promise(best) > -8 else random.choice(SEGMENTS))


# ── Woolly Jumpers ───────────────────────────────────────────────────────────

FLOCK = ["white"] * 10 + ["black"] * 2 + ["ram"]
WORTH = {"white": 1, "black": 3, "ram": 0}
SCARE = 60              # sheep nearer than this run from a post going in
FIELD = 158             # how far from the bull they go
# The shorter the fence, the more each sheep is worth: (up to this many mm of it, times).
PENS = ((230, 3), (380, 2), (10 ** 6, 1))


def fence_length(posts):
    return sum(math.dist(posts[i], posts[(i + 1) % len(posts)]) for i in range(len(posts)))


def times_for(posts):
    return next(t for limit, t in PENS if fence_length(posts) <= limit)


def inside(posts, x, y):
    side = [(bx - ax) * (y - ay) - (by - ay) * (x - ax)
            for (ax, ay), (bx, by) in zip(posts, posts[1:] + posts[:1])]
    return all(s > 0 for s in side) or all(s < 0 for s in side)


def _keep_in(x, y):
    r = math.hypot(x, y)
    return (x * FIELD / r, y * FIELD / r) if r > FIELD else (x, y)


def frighten(sheep, post):
    """The flock after a post goes in: whoever is near runs straight away from it."""
    after = []
    for s in sheep:
        d = math.dist((s["x"], s["y"]), post)
        if d < SCARE:
            dx, dy = ((s["x"] - post[0]) / d, (s["y"] - post[1]) / d) if d > 0.1 else (0.0, 1.0)
            far = (SCARE - d) * 0.7
            x, y = _keep_in(s["x"] + dx * far, s["y"] + dy * far)
            s = {**s, "x": round(x, 1), "y": round(y, 1)}
        after.append(s)
    return after


REACHES = (11, 6, 0)    # numbers the sheepdog can run past: easy, hard, no dog
HERD_FROM = 60          # sheep nearer the bull than this stay where they are


def run_of(first, last):
    """The numbers the dog runs past, in order: the short way round, and
    clockwise when both ways are as long."""
    d = turns(first, last)
    start = SEGMENTS.index(first)
    return [bay(start + (i if d > 0 else -i)) for i in range(abs(d) + 1)]


def herd(sheep, first, last):
    """The flock after the dog has run round the edge: whoever is outside, by one
    of the numbers it passed, comes in towards the middle and a little along with it."""
    passed, way = set(run_of(first, last)), 1 if turns(first, last) > 0 else -1
    after = []
    for s in sheep:
        d, a = math.hypot(s["x"], s["y"]), math.atan2(s["x"], s["y"])
        if d > HERD_FROM and bay(round(math.degrees(a) / 18)) in passed:
            d, a = HERD_FROM + (d - HERD_FROM) * 0.3, a + way * math.radians(9)
            s = {**s, "x": round(d * math.sin(a), 1), "y": round(d * math.cos(a), 1)}
        after.append(s)
    return after


def penned(sheep, posts):
    """(who is in the pen, what it scores). A ram inside knocks it all down."""
    caught = [s for s in sheep if inside(posts, s["x"], s["y"])]
    if any(s["kind"] == "ram" for s in caught):
        return caught, 0
    return caught, sum(WORTH[s["kind"]] for s in caught) * times_for(posts)


class FlockGame(PubGame):
    """Three darts are three fence posts. The first two send sheep running, the
    third closes the pen, and what is inside scores. Before their first dart a
    player can send the sheepdog round the edge, once a turn."""

    mode = "Woolly Jumpers"
    _undo_also = PubGame._undo_also + ("sheep", "posts", "next_id", "rounds", "whistled")

    def __init__(self, player_names, rounds=8, reach=11, **kw):
        self.rounds = self.asked = rounds or 8
        self.reach = reach if reach in REACHES else 11
        super().__init__(player_names, **kw)

    def _init_players(self):
        self.sheep, self.posts, self.next_id, self.whistled = [], [], 0, False
        for p in self.players:
            p.state = {"best": 0, "penned": 0}

    def rules(self):
        return {"rounds": self.asked, "reach": self.reach}      # a tie adds rounds

    def _deal(self):
        self._let_in(FLOCK)

    def _let_in(self, kinds):
        """New sheep, in little groups: they don't like to be alone."""
        r = self._chance("sheep")
        for kind in kinds:
            friends = [s for s in self.sheep if s["kind"] != "ram"]
            if friends and kind != "ram" and r.random() < 0.7:
                f = r.choice(friends)
                x, y = _keep_in(r.gauss(f["x"], 26), r.gauss(f["y"], 26))
            else:
                a, d = r.uniform(0, 2 * math.pi), math.sqrt(r.random()) * 140
                x, y = d * math.cos(a), d * math.sin(a)
            self.sheep = self.sheep + [{"id": self.next_id, "kind": kind, "x": round(x, 1), "y": round(y, 1)}]
            self.next_id += 1

    def _graze(self):
        r = self._chance("graze")
        moved = []
        for s in self.sheep:
            step = 34 if s["kind"] == "ram" else 9
            x, y = _keep_in(r.gauss(s["x"], step), r.gauss(s["y"], step))
            moved.append({**s, "x": round(x, 1), "y": round(y, 1)})
        self.sheep = moved

    # ── the sheepdog ──

    def may_whistle(self):
        return self.reach > 0 and not self.whistled and not self.posts and not self.over

    def _allowed(self, move):
        d = move["data"]
        return (move["do"] == "herd" and move["who"] == self.current and self.may_whistle()
                and d["first"] in SEGMENTS and d["last"] in SEGMENTS and d["first"] != d["last"]
                and len(run_of(d["first"], d["last"])) <= self.reach)

    def _move(self, move):
        first, last = move["data"]["first"], move["data"]["last"]
        before, self.sheep = self.sheep, herd(self.sheep, first, last)
        came = sum(a != b for a, b in zip(before, self.sheep))
        self.whistled = True
        self.moment = {"end": "herded", "who": move["who"], "run": run_of(first, last), "came": came}
        self.message = (f"{self.players[move['who']].name} whistles! The dog runs from {first} to {last}, and "
                        + (f"{came} {'sheep comes' if came == 1 else 'sheep come'} in." if came else "no sheep takes any notice."))

    def computer_move(self):
        """Send the dog where it brings in the most, if that is worth it."""
        if not self.may_whistle():
            return False
        def worth(k):
            after = herd(self.sheep, bay(k), bay(k + self.reach - 1))
            return sum(WORTH[a["kind"]] for a, b in zip(self.sheep, after) if a != b)
        k = max(range(20), key=worth)
        return worth(k) >= 4 and self.do(self.player.name, "herd", {"first": bay(k), "last": bay(k + self.reach - 1)})

    # ── darts ──

    def _apply(self, p, hit):
        post = self._landed
        self.posts = self.posts + [post and [round(v, 1) for v in post]]
        n = len(self.posts)
        self.moment = {"who": self.current, "end": "post", "posts": self.posts}
        if post is None:
            self.moment["end"] = "gone"
            return 0, "Over the hedge! No post, so there’s a gap in the fence."
        if n < 3 or None in self.posts:
            if n < 3:
                before, self.sheep = self.sheep, frighten(self.sheep, post)
                ran = sum(a != b for a, b in zip(before, self.sheep))
                self.moment["ran"] = ran
                return 0, f"Post {n} is in. " + (f"{ran} {'sheep runs' if ran == 1 else 'sheep run'} for it." if ran else "Not a sheep stirs.")
            self.moment["end"] = "gap"
            return 0, "There’s a gap in the fence, and they all stroll out."
        caught, points = penned(self.sheep, self.posts)
        ram, times = any(s["kind"] == "ram" for s in caught), times_for(self.posts)
        self.moment.update(end="ram" if ram else "pen" if caught else "empty", caught=[s["id"] for s in caught],
                           points=points, times=times, black=sum(s["kind"] == "black" for s in caught))
        if ram:
            return 0, "The ram’s in the pen! Down goes the fence, and off they all go."
        if not caught:
            return 0, f"A lovely fence, {p.name}. Shame there’s nobody in it."
        p.score += points
        p.state["best"], p.state["penned"] = max(p.state["best"], points), p.state["penned"] + len(caught)
        size = {3: "a tight pen, three times", 2: "a snug pen, twice", 1: None}[times]
        return points, (f"{len(caught)} in the pen" + (f", and it’s {size} the points" if size else "")
                        + f": {points} to {p.name}!")

    def _close_visit(self):
        super()._close_visit()
        gone = set(self.moment.get("caught", ())) if self.moment.get("end") == "pen" else ()
        kinds = [s["kind"] for s in self.sheep if s["id"] in gone]
        self.sheep = [s for s in self.sheep if s["id"] not in gone]
        self.posts, self.whistled = [], False
        self._graze()
        self._let_in(kinds)

    def _on_round_end(self):
        if self.round_no <= self.rounds:
            return
        top = max(p.score for p in self.players)
        best = [p for p in self.players if p.score == top]
        if len(best) > 1:
            self.rounds += 1
            self.message += " All square, so one more round."
        else:
            self.winner = best[0]

    def _table(self):
        return {"sheep": self.sheep, "posts": self.posts, "rounds": self.rounds, "pens": PENS[:2],
                "reach": self.reach, "may_whistle": self.may_whistle()}

    def aim_at(self, spread):
        """Imagine pens round little groups of sheep, and go for the best one."""
        posts = [tuple(p) for p in self.posts if p]
        if len(posts) < len(self.posts):
            return 0.0, 0.0             # nothing to win any more
        best, spot, left = -1, (0.0, 0.0), 3 - len(posts)
        for _ in range(70):
            if left == 1:
                a, d = random.uniform(0, 2 * math.pi), math.sqrt(random.random()) * 160
                plan = [(d * math.cos(a), d * math.sin(a))]
            else:
                middle = random.choice(self.sheep)
                near = sorted(self.sheep, key=lambda s: math.dist((s["x"], s["y"]), (middle["x"], middle["y"])))[:random.randint(2, 7)]
                cx, cy = sum(s["x"] for s in near) / len(near), sum(s["y"] for s in near) / len(near)
                size, turn = random.uniform(40, 150), random.uniform(0, 2 * math.pi)
                plan = [_keep_in(cx + size * math.cos(turn + k * 2.094), cy + size * math.sin(turn + k * 2.094)) for k in range(left)]
            total = 0
            for _ in range(8):
                sheep, pen = self.sheep, list(posts)
                for x, y in plan:
                    pen.append((random.gauss(x, spread), random.gauss(y, spread)))
                    if math.hypot(*pen[-1]) > EDGE:
                        break
                    if len(pen) == 3:
                        total += penned(sheep, pen)[1]
                    else:
                        sheep = frighten(sheep, pen[-1])
            if total > best:
                best, spot = total, plan[0]
        return spot


GAMES = {g.mode: g for g in (GolfGame, CellarGame, BarrelGame, FlockGame)}


def create(mode, players, seed=None, phones=(), rounds=None, cups=None, sleeper=None, inside=None, reach=None):
    """One of these games, by any spelling of its name, or None."""
    game = next((g for name, g in GAMES.items() if name.lower() == (mode or "").strip().lower()), None)
    if game is None:
        return None
    rules = {GolfGame: {"rounds": rounds, "cups": cups}, FlockGame: {"rounds": rounds, "reach": reach},
             CellarGame: {"sleeper": sleeper, "inside": inside}}.get(game, {})
    return game(players, seed=seed, phones=phones or (), **copy.deepcopy(rules))
