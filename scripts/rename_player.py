#!/usr/bin/env python3
"""Give a player another name, everywhere the app keeps it.

    python scripts/rename_player.py DATABASE "Old name" "New name"            # says what it would change
    python scripts/rename_player.py DATABASE "Old name" "New name" --apply    # changes it

A player is known by name: on the card, in the scores, in what has been learned, in the
catches that were called. This moves all of it to the new name in one step, after keeping a
copy of the database beside it.

Do it with the app stopped. Then change the name in SKYDEX_FAMILY (the .env file) the same way,
and start the app: a name that is in the database but not in SKYDEX_FAMILY is not shown, and
one that is in SKYDEX_FAMILY but not in the database starts with an empty card.
"""
import sqlite3
import sys
import time

# every place a player's name is kept: (table, column)
PLACES = (
    ("profiles", "name"),
    ("kid_scores", "name"),
    ("game_plays", "name"),
    ("skill_marks", "name"),
    ("spotter_credits", "name"),
    ("wx_guesses", "name"),
)


def rename(path: str, old: str, new: str, apply: bool = False) -> dict:
    """Rows that carry the old name, by table. With ``apply`` they are moved to the new name.
    Refuses (ValueError) when the new name is taken, or nobody has the old one."""
    old, new = old.strip(), new.strip()
    if not old or not new or old == new:
        raise ValueError("two different names are needed")
    db = sqlite3.connect(path)
    try:
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        places = [(t, c) for t, c in PLACES if t in tables]
        found = {t: db.execute(f'SELECT count(*) FROM "{t}" WHERE "{c}" = ?', (old,)).fetchone()[0] for t, c in places}
        taken = {t: db.execute(f'SELECT count(*) FROM "{t}" WHERE "{c}" = ?', (new,)).fetchone()[0] for t, c in places}
        if not sum(found.values()):
            raise ValueError("nobody here has the old name")
        if sum(taken.values()):
            raise ValueError("the new name is already somebody's: " + ", ".join(t for t, n in taken.items() if n))
        if apply:
            copy = "%s.before-rename-%s" % (path, time.strftime("%Y%m%d-%H%M%S"))
            kept = sqlite3.connect(copy)
            with kept:
                db.backup(kept)
            kept.close()
            with db:                                   # all of it, or none
                for t, c in places:
                    db.execute(f'UPDATE "{t}" SET "{c}" = ? WHERE "{c}" = ?', (new, old))
            found["copy kept at"] = copy
        return found
    finally:
        db.close()


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--apply"]
    if len(args) != 3:
        sys.exit(__doc__)
    try:
        result = rename(args[0], args[1], args[2], apply="--apply" in sys.argv)
    except ValueError as problem:
        sys.exit("Not changed: %s." % problem)
    for where, rows in result.items():
        print("%-16s %s" % (where, rows))
    print("Changed. Now change the name in SKYDEX_FAMILY too." if "--apply" in sys.argv else "Nothing changed yet: add --apply.")
