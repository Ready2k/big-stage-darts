"""Friendly ratings between people, worked out from the saved darts (throws/).

As in chess: everyone starts on 1000, and beating somebody rated above you moves
you further than beating somebody below. Every finished match with two people or
more counts, whatever the game, unless it was a draw. Computer players never do,
and nor does a match with a handicap: its head start is there to make it even.
Nothing is stored, so a corrected or undone match corrects the ratings as well.
"""

import detect
import throws

START = 1000
MOST = 32          # points that change hands when the outsider is sure to lose, and wins

_noted = {"key": None, "game": None, "change": None}


def rated(record):
    """(winner, [losers]) by name if the match counts, otherwise None. When a
    computer player won, the people haven't settled anything between them."""
    if not record["finished"] or record["mode"] == "Practice" or any("start" in p for p in record["players"]):
        return None
    people = [p["name"] for p in record["players"] if not p.get("is_ai")]
    losers = [n for n in people if n != record["winner"]]
    if len({n.casefold() for n in people}) < max(2, len(people)) or record["winner"] not in people:
        return None
    return record["winner"], losers


def swing(winner, loser):
    return MOST / (1 + 10 ** ((winner - loser) / 400))


def table(records=None):
    """Everyone rated, best first: [{name, rating, won, lost, last}]. `last` is
    what their latest match did."""
    people = {}
    for record in throws.load_all() if records is None else records:
        result = rated(record)
        if not result:
            continue
        winner, *losers = [people.setdefault(n.casefold(), {"name": n, "rating": START, "won": 0, "lost": 0, "last": 0})
                           for n in (result[0], *result[1])]
        # With more than two, the winner beat each of them, for a share.
        moves = [swing(winner["rating"], p["rating"]) / len(losers) for p in losers]
        for p, by in zip(losers, moves):
            p.update(rating=p["rating"] - by, lost=p["lost"] + 1, last=-by)
        winner.update(rating=winner["rating"] + sum(moves), won=winner["won"] + 1, last=sum(moves))
    rows = sorted(people.values(), key=lambda p: -p["rating"])
    return [{**p, "rating": round(p["rating"]), "last": round(p["last"])} for p in rows]


def note(game):
    """Work out what a match that has just been saved did, for the result screen."""
    key = (id(game), game.dart_seq)
    if _noted["key"] == key:
        return
    change = None
    if game.throws and not getattr(game, "warm_up", False) and rated(throws.record_of(game)):
        here = {p.name.casefold() for p in game.players if not p.is_ai}
        change = {p["name"]: [p["rating"], p["last"]] for p in table() if p["name"].casefold() in here}
    _noted.update(key=key, game=game, change=change)


def change():
    """{name: [rating, change]} for the finished match on the board, or None."""
    game = detect.GAME
    return _noted["change"] if game is not None and game is _noted["game"] and game.over else None
