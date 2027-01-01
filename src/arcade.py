"""Arcade mode (`./start.sh --demo`): the darts are thrown on the screen.

For playing away from the oche. Nothing watches a board: no cameras and no
Autodarts. The hand, and where a dart lands, are in frontend/src/arcade; a throw
arrives here as a place on the board and is scored like any other dart.

It must never touch real matches, so everything is saved in a folder of its own.
Saved files are found relative to the working directory, so moving there is all it
takes. Import this before anything that opens one.
"""

import os
import time
from pathlib import Path

import dartboard

ON = os.environ.get("DARTS_DEMO") == "1"
HOME = Path.cwd()
FOLDER = "arcade"
REACH = 400             # mm from the bull: anything further off is not a throw
FETCH = 1.6             # seconds a finished visit stays in the board
FETCH_RUSHED = 0.7      # and the computer's, when somebody was in a hurry

_rushed = None          # whose turn a tap is finishing: a computer player, until it's over
_rushed_visit = None    # (game, its last dart) of a visit that was finished that way

if ON:
    (HOME / FOLDER).mkdir(exist_ok=True)
    os.chdir(HOME / FOLDER)
    print(f"[arcade] on: darts are thrown on the screen, and results are kept in {FOLDER}/")


def shared(name):
    """A file that arcade mode and real matches both use."""
    return HOME / name


def state(game):
    """What the screens need to know during a game. `pulled` is when the last
    visit's darts are out of the board and the next can be thrown."""
    fetch = FETCH_RUSHED if _rushed_visit == (id(game), game.dart_seq) else FETCH
    pulled = not game.turn and (not game.throws or time.time() - game.throws[-1]["at"] >= fetch)
    return {"pulled": pulled}


def throw(game, x, y, seq, name=None):
    """Score a dart thrown on a screen, for whoever's turn it is. `seq` is how many
    darts that screen had seen, so two screens can't both throw the same one.
    `name` is whose phone it came from. Call with detect.GAME_LOCK held.
    Returns whether it counted."""
    if (not ON or game is None or game.over or getattr(game, "asking", False) or getattr(game, "review", None)
            or game.player.is_ai or game.dart_seq != seq
            or name is not None and game.player.name != name):
        return False
    game.record_hit(dartboard.score_detail(x, y), (x, y))
    return True


def hurry(game):
    """Somebody doesn't want to wait for the computer: it throws the rest of this
    visit at once. Call with detect.GAME_LOCK held. Returns whether there was one."""
    global _rushed
    if (not ON or game is None or game.over or not game.player.is_ai
            or getattr(game, "asking", False) or getattr(game, "pub", False)):
        return False
    _rushed = game.player
    return True


def rushed(player):
    return _rushed is not None and _rushed is player


def thrown(game, player):
    """The computer `player` has thrown a dart. A tap only finishes one visit."""
    global _rushed, _rushed_visit
    if rushed(player) and not game.turn:
        _rushed, _rushed_visit = None, (id(game), game.dart_seq)


def place(data):
    """(x, y, seq) from what a screen sent, or None."""
    x, y, seq = data.get("x_mm"), data.get("y_mm"), data.get("seq")
    if type(seq) is int and all(type(v) in (int, float) and abs(v) <= REACH for v in (x, y)):
        return round(float(x), 2), round(float(y), 2), seq
    return None
