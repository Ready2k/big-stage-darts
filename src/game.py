"""
X01 darts game engine (501 / 301 / 701 …).

Pure game logic — no cameras, no I/O. Feed it `dartboard.Hit` objects (or use
`record_score` with raw points for testing) and it tracks remaining scores,
busts, double-in / double-out, turns of three darts, multiple players, legs and
sets, per-player averages, and undo.

Designed to be driven by detect.py and serialised to JSON for the web UI.
"""

import copy
import time

import checkout as checkout_mod
import heat
from corrections import Corrections
from dartboard import Hit, is_double, is_master


# A house rule: after 60 darts each without a finish, the players are asked how to
# settle the leg. Not in cups and the tour (see detect.new_game).
VISIT_LIMIT = 20
MORE_VISITS = 3       # what carrying on adds: 9 darts each
CHOICES = ("bull", "lowest", "more", "draw")


def from_bull(hit, position):
    """How far a dart is from the middle of the bull, in whole mm. Without a
    position, going by what it hit."""
    if position:
        return round((position[0] ** 2 + position[1] ** 2) ** 0.5)
    return {"INNER_BULL": 0, "OUTER_BULL": 11, "MISS": 999}.get(hit.ring, 100)


class Player:
    def __init__(self, name, start_score, is_ai=False, ai_level=None, double_out=True):
        self.name = name
        self.start = start_score          # what they begin every leg on
        self.double_out = double_out      # whether they must finish on a double
        self.score = start_score          # remaining in the current leg
        self.legs = 0
        self.sets = 0
        self.opened = False               # has met double-in requirement this leg
        self.total_points = 0             # match totals, for averages
        self.total_darts = 0
        self.is_ai = is_ai
        self.ai_level = ai_level
        # Richer stats (X01)
        self.maxima = 0                   # count of 180 visits
        self.checkout_attempts = 0        # darts thrown at a double-out finish
        self.checkout_hits = 0            # successful finishes
        self.leg_darts = 0                # darts thrown in the CURRENT leg

    @property
    def three_dart_avg(self):
        if self.total_darts == 0:
            return 0.0
        return self.total_points / self.total_darts * 3

    @property
    def checkout_pct(self):
        if self.checkout_attempts == 0:
            return 0.0
        return self.checkout_hits / self.checkout_attempts * 100

    def to_dict(self):
        return {
            "name": self.name,
            "start": self.start,
            "double_out": self.double_out,
            "score": self.score,
            "legs": self.legs,
            "sets": self.sets,
            "opened": self.opened,
            "avg": round(self.three_dart_avg, 1),
            "darts": self.total_darts,
            "is_ai": self.is_ai,
            "ai_level": self.ai_level,
            "maxima": self.maxima,
            "checkout_pct": round(self.checkout_pct, 1),
            "checkout_attempts": self.checkout_attempts,
            "checkout_hits": self.checkout_hits,
            "leg_darts": self.leg_darts,
        }


class X01Game(Corrections):
    def __init__(self, player_names, start_score=501,
                 double_in=False, double_out=True,
                 legs_to_win=1, sets_to_win=1, check_in=None, visit_limit=None):
        if not player_names:
            raise ValueError("need at least one player")
        self.start_score = start_score
        # check_in: "straight" | "double" | "master". Back-compat: an explicit
        # double_in=True with no check_in means double-in.
        if check_in is None:
            check_in = "double" if double_in else "straight"
        self.check_in    = check_in
        self.double_in   = (check_in != "straight")
        self.double_out  = double_out
        self.legs_to_win = legs_to_win
        self.sets_to_win = sets_to_win
        # A player on their own has nobody to settle it with.
        self.visit_limit = visit_limit if len(player_names) > 1 else None

        self.players = []
        for p in player_names:
            p = p if isinstance(p, dict) else {"name": p}
            # A handicap: a lower start, or any finish (see handicap.py).
            start = p.get("start")
            if type(start) is not int or not 2 <= start <= start_score:
                start = start_score
            self.players.append(Player(p["name"], start, is_ai=p.get("is_ai", False), ai_level=p.get("ai_level"),
                                       double_out=double_out and p.get("double_out") is not False))
        self.current = 0
        self.leg_starter = 0          # who throws first this leg (rotates)
        self.turn = []                # Hits thrown in the current visit
        self.turn_pos = []            # board (x_mm, y_mm) per dart, or None
        self.turn_conf = []           # detection confidence per dart (confirmed/provisional/...)
        self.turn_start_score = self.players[0].score
        self.winner = None            # Player who won the match, or None
        self.drawn = False            # the match ended with no winner
        self.legs_drawn = 0           # legs of this set that nobody won
        self.leg_visits = 0           # visits finished in the current leg, by everyone
        self.more_visits = 0          # added to the limit in this leg
        self.asking = False           # the limit is reached: waiting for settle()
        self.bull = None              # the throw for the bull: {"order": [...], "darts": [...]}
        self.choices = []             # every answer: {"after": darts thrown, "visit", "choice"}
        self.decided = None           # how the leg just ended without a finish: {"by", "winner"}
        self.message = ""             # last human-readable event
        self.last_finish = None       # feat data for the most recent leg won

        # Monotonic counter incremented on every dart — lets the frontend
        # reliably detect the 3rd dart of a visit even though self.turn resets
        # to [] synchronously in _advance_player.
        self.dart_seq = 0
        self.visit_no = 0             # goes up when a visit ends
        self.last_dart_label = None
        self.last_dart_pos = None
        # Keeps the just-completed visit's darts until the next visit starts
        # so display_turn in to_dict() can show all 3 darts.
        self._last_visit_turn = []
        self._last_visit_pos = []
        self._last_visit_conf = []

        # Set when a visit ends short (missing dart) — the engine pauses for the
        # user to add the dart or confirm. See enter_review().
        self.review = None

        self._undo_stack = []
        self.throws = []              # every dart of the match (see corrections.py)

    # ── helpers ────────────────────────────────────────────────────────────

    @property
    def player(self):
        return self.players[self.current]

    @property
    def handicap(self):
        """Whether anyone has a head start or an easier finish."""
        return any(p.start != self.start_score or p.double_out != self.double_out for p in self.players)

    def handicap_of(self, player):
        """What the saved records keep about it: nothing in a level match."""
        return {"start": player.start, "double_out": player.double_out} if self.handicap else {}

    @property
    def over(self):
        return self.winner is not None or self.drawn

    @property
    def visits_left(self):
        """Visits the active player still has in this leg, this one included,
        before the limit. None without a limit, or once it is reached."""
        if not self.visit_limit or self.over or self.asking or self.bull:
            return None
        return self._limit() - self.leg_visits // len(self.players)

    def _limit(self):
        return self.visit_limit + self.more_visits

    def lowest(self):
        """Index of the player with the least left, or None when it's shared."""
        scores = [p.score for p in self.players]
        return scores.index(min(scores)) if scores.count(min(scores)) == 1 else None

    @property
    def darts_left(self):
        return 3 - len(self.turn)

    def checkout_hint(self):
        """Suggested finish for the active player, or None."""
        if self.over or self.asking or self.bull:
            return None
        return checkout_mod.suggest(
            self.player.score, self.darts_left, self.player.double_out)

    # ── recording darts ────────────────────────────────────────────────────

    def record_score(self, points, ring="SINGLE", segment=0, multiplier=1, label=None,
                     position=None, confidence=None):
        """Convenience entry point (mainly for tests) — builds a Hit and records it."""
        hit = Hit(points, label or str(points), ring, segment, multiplier)
        return self.record_hit(hit, position, confidence=confidence)

    def record_hit(self, hit, position=None, confidence=None):
        """
        Apply one dart. `position` is an optional (x_mm, y_mm) board coordinate
        kept for display / correction. Returns an event dict describing what
        happened:
            { dart, label, points, remaining, bust,
              leg_won, set_won, match_won, turn_over, message }
        """
        if self.over:
            return self._event(hit, bust=False, turn_over=False,
                               message="Game over")
        if self.asking:
            return self._event(hit, bust=False, turn_over=False,
                               message="Choose how to settle the leg first")

        self._push_undo(hit, position, confidence)
        self.decided = None
        if self.bull:
            return self._bull_dart(hit, position, confidence)
        p = self.player

        # Check-in: darts before the required opening hit score nothing.
        if self.double_in and not p.opened:
            if self._opens(hit):
                p.opened = True
            else:
                need = "treble/double" if self.check_in == "master" else "double"
                return self._finish_dart(hit, position, bust=False, scored=False,
                                         message=f"{hit.label} (needs {need} to start)",
                                         confidence=confidence)

        # Checkout-attempt tracking (double-out only): a dart thrown while the
        # remaining score is a single-dart finish (an even number ≤ 40, 50, or
        # bull-out) is counted as an attempt at the double. The matching hit on
        # the finishing path records a hit. Mirrors PDC "doubles attempted".
        if p.double_out and self._is_checkout_attempt(p.score):
            p.checkout_attempts += 1

        new_remaining = p.score - hit.points
        bust = self._is_bust(new_remaining, hit)

        if bust:
            return self._finish_dart(hit, position, bust=True, scored=False,
                                     message=f"{hit.label} — BUST", confidence=confidence)

        p.score = new_remaining
        if new_remaining == 0:
            return self._win_leg(hit, position, confidence=confidence)

        return self._finish_dart(hit, position, bust=False, scored=True,
                                 message=f"{hit.label} ({hit.points})",
                                 confidence=confidence)

    # ── visit review (missing-dart prompt) ─────────────────────────────────
    # When a visit ends with fewer than 3 darts — a dart was missed by the
    # cameras, then the board was collected — the engine does NOT silently
    # advance (which would also misattribute the next visit's darts to this
    # player). Instead it PAUSES in a review state so the user can add the
    # missing dart (manual entry) or confirm the visit as thrown.

    def enter_review(self, reason="incomplete"):
        """Pause for the user after a short visit (1-2 darts). Does NOT advance.
        No-op (returns None) for a full/empty visit, when over, or already in
        review. Returns the review dict."""
        if self.over or self.review is not None:
            return self.review
        n = len(self.turn)
        if n <= 0 or n >= 3:
            return None
        self.review = {
            "reason": reason,
            "player": self.player.name,
            "thrown": n,
            "missing": 3 - n,
            "darts": [h.label for h in self.turn],
            "remaining": self.player.score,
        }
        self.message = (f"{self.player.name}: only {n} dart"
                        f"{'s' if n != 1 else ''} detected — add the missing "
                        f"dart or confirm")
        return self.review

    def in_review(self):
        return self.review is not None

    def add_review_dart(self, hit, position=None, confidence="confirmed"):
        """Add a manually-entered missing dart during review. If it completes the
        visit (3 darts / bust / win) the review ends and the player advances;
        otherwise the review counts update and the pause continues."""
        if self.review is None:
            return None
        ev = self.record_hit(hit, position, confidence=confidence)
        self.mark_by_hand("clicked")
        if ev["turn_over"] or len(self.turn) >= 3:
            self.review = None
        else:
            self.review.update(
                thrown=len(self.turn), missing=3 - len(self.turn),
                darts=[h.label for h in self.turn], remaining=self.player.score)
        return ev

    def confirm_review(self):
        """User confirms the short visit as thrown (the missing dart(s) left the
        board). Finalize the visit and advance. Returns a turn-over event."""
        if self.review is None:
            return None
        self.review = None
        if self.turn:
            self._push_undo()
            self.message = "Visit confirmed"
            self._end_turn(bust=False)
        return self._event(self.last_hit_placeholder(), bust=False, turn_over=True,
                           message=self.message)

    def last_hit_placeholder(self):
        """A minimal Hit for confirm_review's event (no new dart was thrown)."""
        return Hit(0, self.last_dart_label or "-", "MISS", 0, 1)

    def _opens(self, hit):
        """Does this hit satisfy the check-in (opening) requirement?"""
        if self.check_in == "master":
            return is_master(hit)
        return is_double(hit)   # "double"

    def _is_checkout_attempt(self, score):
        """True if `score` is a one-dart finish under double-out (a dart thrown
        now is an attempt at the checkout double)."""
        if score == 50:
            return True
        return 2 <= score <= 40 and score % 2 == 0

    def _is_bust(self, new_remaining, hit):
        if self.player.double_out:
            if new_remaining < 0 or new_remaining == 1:
                return True
            if new_remaining == 0 and not is_double(hit):
                return True
            return False
        return new_remaining < 0

    # ── turn / leg bookkeeping ─────────────────────────────────────────────

    def _finish_dart(self, hit, position, bust, scored, message, confidence=None):
        heat.note(self, None, hit.points if scored else 0)
        self.dart_seq += 1
        self.player.leg_darts += 1
        self.last_dart_label = hit.label
        self.last_dart_pos = list(position) if position else None
        self.turn.append(hit)
        self.turn_pos.append(position)
        self.turn_conf.append(confidence)
        self.message = message
        turn_over = bust or len(self.turn) >= 3
        if turn_over:
            self._end_turn(bust)
        return self._event(hit, bust=bust, turn_over=turn_over, message=self.message)

    def _end_turn(self, bust=False):
        p = self.player
        if bust:
            p.score = self.turn_start_score      # revert this visit
        scored = self.turn_start_score - p.score
        # A maximum: a full 3-dart visit worth 180 (busts revert, so never count).
        if not bust and len(self.turn) == 3 and scored == 180:
            p.maxima += 1
        p.total_points += scored
        p.total_darts  += len(self.turn)
        self.leg_visits += 1
        self._advance_player()
        if self.visit_limit and self.leg_visits >= self._limit() * len(self.players):
            self.asking = True
            self.message = ("BUST. " if bust else "") + f"Nobody has finished in {self._limit() * 3} darts each"
            if all(q.is_ai for q in self.players):     # nobody to ask
                self._settle("draw")

    # ── the limit: nobody has finished ─────────────────────────────────────

    def settle(self, choice):
        """The players' answer when the limit is reached, one of CHOICES: throw for
        the bull, the lowest score wins, three more visits each, or a draw. Returns
        whether it could be done."""
        if not self.asking or choice not in CHOICES or (choice == "lowest" and self.lowest() is None):
            return False
        self._push_undo(choice=choice)
        self.choices.append({"after": self.dart_seq, "visit": self.visit_no, "choice": choice})
        self._settle(choice)
        return True

    def _settle(self, choice):
        self.asking = False
        self.decided = None
        if choice == "more":
            self.more_visits += MORE_VISITS
            self.message = f"{MORE_VISITS * 3} more darts each"
        elif choice == "bull":
            n = len(self.players)
            self._throw_for_bull([(self.current + i) % n for i in range(n)])
            self.message = "Nearest the bull wins"
        elif choice == "lowest":
            self._decide(self.lowest(), "lowest")
        else:
            self._draw_leg()

    def _throw_for_bull(self, order):
        self.bull = {"order": order, "darts": []}
        self.current = order[0]

    def _bull_dart(self, hit, position, confidence):
        """One dart each and the nearest wins; whoever is level throws again. These
        darts all belong to one visit, so they can stay in the board, and they
        count for nobody's average."""
        self.throws[-1]["bull"] = True
        p, order, darts = self.player, self.bull["order"], self.bull["darts"]
        self.dart_seq += 1
        self.last_dart_label = hit.label
        self.last_dart_pos = list(position) if position else None
        self._last_visit_turn, self._last_visit_pos, self._last_visit_conf = [hit], [position], [confidence]
        darts.append({"player": self.current, "mm": from_bull(hit, position), "label": hit.label,
                      "points": hit.points, "pos": self.last_dart_pos})
        self.message = f"{p.name}: {hit.label}"
        if len(darts) < len(order):
            self.current = order[len(darts)]
            return self._event(hit, bust=False, turn_over=False, message=self.message)
        best = min(d["mm"] for d in darts)
        nearest = [d["player"] for d in darts if d["mm"] == best]
        if len(nearest) > 1:
            self._throw_for_bull(nearest)
            self.message = "Level! Throw again"
            return self._event(hit, bust=False, turn_over=False, message=self.message)
        set_won, match_won = self._decide(nearest[0], "bull")
        return self._event(hit, bust=False, turn_over=True, leg_won=True, set_won=set_won,
                           match_won=match_won, message=self.message)

    def _decide(self, winner, by):
        """Give the leg to a player who didn't finish it."""
        self.bull = None
        self.decided = {"by": by, "winner": winner}
        return self._award_leg(self.players[winner])

    def _draw_leg(self):
        """In a longer match the leg counts for nobody and the next one starts."""
        self.drawn = self.legs_to_win == 1 and self.sets_to_win == 1
        self.message = f"The {'game' if self.drawn else 'leg'} is a draw"
        if not self.drawn:
            self.legs_drawn += 1
            self.leg_won_at = time.monotonic()
            self._start_new_leg()

    def _advance_player(self):
        self.visit_no += 1
        self._last_visit_turn = list(self.turn)
        self._last_visit_pos = list(self.turn_pos)
        self._last_visit_conf = list(self.turn_conf)
        self.current = (self.current + 1) % len(self.players)
        self.turn = []
        self.turn_pos = []
        self.turn_conf = []
        self.turn_start_score = self.player.score

    def _win_leg(self, hit, position, confidence=None):
        p = self.player
        p.total_points += self.turn_start_score      # whole leg's worth scored
        p.total_darts  += len(self.turn) + 1
        p.leg_darts += 1                             # the winning dart
        if p.double_out:
            p.checkout_hits += 1                    # this dart finished the leg
        # Snapshot the finishing leg's feat data BEFORE _start_new_leg resets
        # leg_darts. checkout = the score the player started the winning visit
        # on (so a 170 finish reads 170). Drives the feat stingers in the UI.
        self.last_finish = {
            "player": p.name,
            "leg_darts": p.leg_darts,
            "checkout": self.turn_start_score,
            "seq": self.dart_seq + 1,
        }
        heat.note(self, None, heat.BIG)              # a finish always counts
        self.dart_seq += 1
        self.last_dart_label = hit.label
        self.last_dart_pos = list(position) if position else None
        self.turn.append(hit)
        self.turn_pos.append(position)
        self.turn_conf.append(confidence)
        set_won, match_won = self._award_leg(p)
        return self._event(hit, bust=False, turn_over=True,
                           leg_won=True, set_won=set_won, match_won=match_won,
                           message=self.message)

    def _award_leg(self, p):
        """Count a leg for `p` and start the next one, unless that was the match.
        Returns (set_won, match_won)."""
        p.legs += 1
        set_won = match_won = False
        if p.legs >= self.legs_to_win:
            p.sets += 1
            set_won = True
            if p.sets >= self.sets_to_win:
                # The legs stay as they are, for the result.
                self.winner = p
                match_won = True
                self.message = f"{p.name} wins the match!"
                return set_won, match_won
            self.legs_drawn = 0
            for q in self.players:
                q.legs = 0
            self.message = f"{p.name} wins the set"
        else:
            self.message = f"{p.name} wins the leg"
        self.leg_won_at = time.monotonic()

        self._start_new_leg()
        return set_won, match_won

    def _start_new_leg(self):
        self.visit_no += 1
        if self.turn:         # not after settle(): the last visit is there already
            self._last_visit_turn = list(self.turn)
            self._last_visit_pos = list(self.turn_pos)
            self._last_visit_conf = list(self.turn_conf)
        for q in self.players:
            q.score = q.start
            q.opened = False
            q.leg_darts = 0
        self.leg_visits = self.more_visits = 0
        self.leg_starter = (self.leg_starter + 1) % len(self.players)
        self.current = self.leg_starter
        self.turn = []
        self.turn_pos = []
        self.turn_conf = []
        self.turn_start_score = self.player.score

    # ── undo ───────────────────────────────────────────────────────────────

    def _snapshot(self):
        return {
            "players": [p.__dict__.copy() for p in self.players],
            "current": self.current,
            "leg_starter": self.leg_starter,
            "turn": list(self.turn),
            "turn_pos": list(self.turn_pos),
            "turn_conf": list(self.turn_conf),
            "turn_start_score": self.turn_start_score,
            "winner": self.winner.name if self.winner else None,
            "drawn": self.drawn,
            "legs_drawn": self.legs_drawn,
            "leg_visits": self.leg_visits,
            "more_visits": self.more_visits,
            "asking": self.asking,
            "bull": copy.deepcopy(self.bull),
            "choices": list(self.choices),
            "decided": self.decided,
            "message": self.message,
            "dart_seq": self.dart_seq,
            "visit_no": self.visit_no,
            "last_dart_label": self.last_dart_label,
            "last_dart_pos": self.last_dart_pos,
            "last_finish": copy.deepcopy(self.last_finish),
            "_last_visit_turn": list(self._last_visit_turn),
            "_last_visit_pos": list(self._last_visit_pos),
            "_last_visit_conf": list(self._last_visit_conf),
            "review": copy.deepcopy(self.review),
        }

    def undo(self):
        """Revert the last recorded dart. Returns True if something was undone."""
        if not self._undo_stack:
            return False
        snap = self._undo_stack.pop()
        for player, data in zip(self.players, snap["players"]):
            player.__dict__.update(data)
        self.current = snap["current"]
        self.leg_starter = snap["leg_starter"]
        self.turn = list(snap["turn"])
        self.turn_pos = list(snap["turn_pos"])
        self.turn_conf = list(snap.get("turn_conf", [None] * len(snap["turn"])))
        self.turn_start_score = snap["turn_start_score"]
        self.winner = next((p for p in self.players if p.name == snap["winner"]), None)
        self.drawn = snap["drawn"]
        self.legs_drawn = snap["legs_drawn"]
        self.leg_visits = snap["leg_visits"]
        self.more_visits = snap["more_visits"]
        self.asking = snap["asking"]
        self.bull = copy.deepcopy(snap["bull"])
        self.choices = list(snap["choices"])
        self.decided = snap["decided"]
        self.message = snap["message"]
        self.dart_seq = snap.get("dart_seq", self.dart_seq)
        self.visit_no = snap["visit_no"]
        self.last_dart_label = snap.get("last_dart_label")
        self.last_dart_pos = snap.get("last_dart_pos")
        self.last_finish = copy.deepcopy(snap.get("last_finish"))
        self._last_visit_turn = list(snap.get("_last_visit_turn", []))
        self._last_visit_pos = list(snap.get("_last_visit_pos", []))
        self._last_visit_conf = list(snap.get("_last_visit_conf", []))
        self.review = copy.deepcopy(snap.get("review"))
        return True

    # ── serialisation ──────────────────────────────────────────────────────

    def _event(self, hit, bust, turn_over, message,
               leg_won=False, set_won=False, match_won=False):
        return {
            "dart": len(self.turn),
            "label": hit.label,
            "points": hit.points,
            "remaining": self.players[self.current].score if not turn_over else None,
            "bust": bust,
            "leg_won": leg_won,
            "set_won": set_won,
            "match_won": match_won,
            "turn_over": turn_over,
            "message": message,
        }

    def to_dict(self):
        # display_turn shows the current visit OR the just-completed visit when
        # self.turn has already been reset (3rd dart case). This lets the
        # frontend animate the 3rd dart even though self.turn is [].
        disp_turn = self.turn if self.turn else self._last_visit_turn
        disp_pos  = self.turn_pos if self.turn else self._last_visit_pos
        disp_conf = self.turn_conf if self.turn else self._last_visit_conf
        # pad confidence lists so a short/legacy list never truncates the zip
        t_conf = list(self.turn_conf) + [None] * (len(self.turn) - len(self.turn_conf))
        d_conf = list(disp_conf) + [None] * (len(disp_turn) - len(disp_conf))
        return {
            "mode": "X01",
            "mode_label": f"{self.start_score} · " + {
                "straight": "Straight in", "double": "Double in",
                "master": "Master in"}.get(self.check_in, "Straight in")
                + (" · Double out" if self.double_out else " · Straight out"),
            "start_score": self.start_score,
            "double_in": self.double_in,
            "check_in": self.check_in,
            "double_out": self.double_out,
            "handicap": self.handicap,
            "legs_to_win": self.legs_to_win,
            "sets_to_win": self.sets_to_win,
            "current": self.current,
            "darts_left": self.darts_left,
            "heat": heat.of(self),
            "dart_seq": self.dart_seq,
            "turn": [
                {"label": h.label, "points": h.points,
                 "pos": list(pos) if pos else None, "confidence": conf}
                for h, pos, conf in zip(self.turn, self.turn_pos, t_conf)
            ],
            "display_turn": [
                {"label": h.label, "points": h.points,
                 "pos": list(pos) if pos else None, "confidence": conf}
                for h, pos, conf in zip(disp_turn, disp_pos, d_conf)
            ],
            "visits": self.recent_visits(),
            "last_thrower": self.last_thrower(),
            "turn_points": sum(h.points for h in self.turn),
            "checkout": self.checkout_hint(),
            "message": self.message,
            "over": self.over,
            "winner": self.winner.name if self.winner else None,
            "drawn": self.drawn,
            "legs_drawn": self.legs_drawn,
            "darts_limit": self._limit() * 3 if self.visit_limit else None,
            "visits_left": self.visits_left,
            "asking": {"lowest": self.lowest()} if self.asking else None,
            "bull": self.bull,
            "choices": len(self.choices),
            "decided": self.decided,
            "players": [p.to_dict() for p in self.players],
            "review": self.review,
            "last_finish": self.last_finish,
        }
