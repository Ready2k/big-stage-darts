"""Hot streaks: how many darts in a row a player has made count.

The screens set a player alight after a few of them. It is only for show and never
changes a score. Works for X01 and every mode in games.py, and because it reads
`game.throws`, undo and corrections need nothing extra.
"""

BIG = 40                                    # points that make a dart count where every dart scores
_EVERY_DART_SCORES = ("X01", "Count Up", "Gotcha")
_SHOWN = 9


def note(game, before, points):
    """Mark the dart just scored, before `dart_seq` goes up. `before` is the undo snapshot
    from just before it, and `points` what it added. Only for show, so a dart that isn't
    in the list is left alone rather than stopping the game."""
    if game.dart_seq >= len(game.throws):
        return
    if getattr(game, "mode", "X01") in _EVERY_DART_SCORES:
        did = points >= BIG
    else:
        did = (any(p.score != was["score"] or p.state != was["state"] for p, was in zip(game.players, before["players"]))
               or len(getattr(game, "killed", ())) > len(before.get("scram", {}).get("killed", ())))
    game.throws[game.dart_seq]["did"] = did


def of(game):
    """The streak each player is on, in the order of `players`."""
    streaks, over = [0] * len(game.players), set()
    for dart in reversed(game.throws[:game.dart_seq]):
        who = dart["p"]
        if who in over or dart.get("bull"):
            continue
        if dart.get("did") and streaks[who] < _SHOWN:
            streaks[who] += 1
        else:
            over.add(who)
        if len(over) == len(streaks):
            break
    return streaks
