"""Used by test_play.mjs: plays random darts in every classic game with the real rules
and prints what the screens get, one game to a line: [state, state, ...]."""
import json
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "src"))

import game as x01
import games
from ai import decide_target
from dartboard import score_detail

MODES = ["Cricket", "Around the Clock", "Shanghai", "Count Up", "Killer", "Halve It", "Gotcha", "Baseball", "Bob's 27", "Scram"]


def play(game, miss):
    states = [json.dumps(game.to_dict())]      # as text at once: a state is changed later
    while not game.over and len(states) < 400:
        x, y = decide_target(game)
        spot = (x + random.gauss(0, miss), y + random.gauss(0, miss))
        game.record_hit(score_detail(*spot), spot)
        states.append(json.dumps(game.to_dict()))
    print(f"[{', '.join(states)}]")


random.seed(5)
for turn in range(3):
    names = ["A", "B"] if turn == 1 else ["A", "B", "C"]
    for miss in (6, 25, 45):
        play(x01.X01Game(names, start_score=301, double_in=turn == 2, legs_to_win=1 + (turn == 1)), miss)
        for mode in MODES:
            play(games.create_game(mode, names[:2] if mode == "Scram" else names, legs_to_win=1 + (turn == 1),
                                   killer_in="double" if turn == 2 else "marks"), miss)
