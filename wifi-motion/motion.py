"""Turn a movement-score history into motion events and save them in SQLite.
Usage: python motion.py history.csv [threshold]
Reads Home Assistant's history export (entity_id,state,last_changed)."""
import csv, sqlite3, sys
from datetime import datetime

def read(lines):
    rows = []
    for r in csv.DictReader(lines):
        try:
            rows.append((datetime.fromisoformat(r["last_changed"].replace("Z", "+00:00")), float(r["state"])))
        except (KeyError, ValueError, AttributeError, TypeError):
            continue  # "unavailable" and other non-numbers
    return sorted(rows)

def events(rows, threshold=0.5, quiet=10):
    """Readings above the threshold, merged when less than `quiet` seconds apart."""
    out = []
    for when, score in rows:
        if score < threshold:
            continue
        if out and (when - out[-1][1]).total_seconds() <= quiet:
            out[-1][1], out[-1][2] = when, max(out[-1][2], score)
        else:
            out.append([when, when, score])
    return out

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    with open(sys.argv[1], newline="", encoding="utf-8-sig") as f:
        found = events(read(f), float(sys.argv[2]) if len(sys.argv) > 2 else 0.5)
    db = sqlite3.connect("motion.db")
    db.execute("CREATE TABLE IF NOT EXISTS events(start TEXT PRIMARY KEY, stop TEXT, peak REAL)")
    with db:
        db.executemany("INSERT OR REPLACE INTO events VALUES(?,?,?)", [(a.isoformat(), b.isoformat(), p) for a, b, p in found])
    for a, b, p in found:
        print(f"{a:%d %b %H:%M:%S}  lasted {int((b - a).total_seconds())}s  peak {p:.2f}")
    print(f"{len(found)} motion events saved to motion.db")
