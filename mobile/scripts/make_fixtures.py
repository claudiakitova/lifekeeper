#!/usr/bin/env python3
"""Writes the answers the Python toolkit gives, for the phone app's tests to check against.

    python3 mobile/scripts/make_fixtures.py

The phone app's places, dates, timeline and export readers are a port of toolkit/lifekeeper. These fixtures are what
the original says for thousands of locations, made-up years of travel, every format its own tests check, and the demo
person's exports, so a test fails the moment the two disagree. Run it again after changing places.py or lifekeeper.py,
and commit the result.
"""
import base64
import csv
import io
import json
import random
import sys
import zipfile
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "toolkit" / "lifekeeper"))
import lifekeeper  # noqa: E402
import places  # noqa: E402

OUT = ROOT / "mobile" / "tests" / "fixtures"
RNG = random.Random(20261130)


def towns():
    """Locations everywhere: random points, points near real towns (where the "near" and "best explains" rules
    decide), the poles, the date line, (0, 0), and exact ties that Python rounds to even."""
    places.load()
    points = [(52.52, 13.40), (38.72, -9.14), (41.01, 28.98), (35.68, 139.69), (50.06, 19.94), (0.0, 0.0), (0.005, -0.004),
              (89.9, 10.0), (-85.0, 45.0), (60.0, 25.0), (59.99, 25.0), (-60.0, -70.0), (64.1, -21.9), (78.2, 15.6),
              (12.25, -33.75), (-12.25, 33.75), (0.25, -150.75), (-45.75, -120.25), (65.0, 179.9), (-17.7, -179.95),
              (51.5, -0.12), (40.7, -74.0), (-33.9, 151.2), (55.75, 37.62), (48.85, 2.35), (45.46, 9.19), (52.37, 4.9)]
    points += [(RNG.uniform(-90, 90), RNG.uniform(-180, 180)) for _ in range(1200)]
    for _ in range(1600):
        name, lat, lon, _, _ = RNG.choice(places._towns)
        reach = RNG.choice([0.05, 0.3, 0.8, 1.6])
        points.append((max(-90.0, min(90.0, lat + RNG.uniform(-reach, reach))), lon + RNG.uniform(-reach, reach)))
    cases = []
    for lat, lon in points:
        lat, lon = round(lat, 5), round(lon, 5)
        found = places.town_at(lat, lon)
        cases.append({"lat": lat, "lon": lon, "found": None if found is None else {"name": found[0], "country": found[1], "km": found[2]},
                      "label": places.place_label(lat, lon), "name": lifekeeper.place_name(lat, lon)})
    return cases


TOWNS = ["Berlin", "Lisbon", "Porto", "Krakow", "Istanbul", "Tokyo", "Kyoto", "Sintra", "Cascais", "Potsdam", "Leipzig",
         "Hamburg", "Vienna", "Prague", "Barcelona", "Rome", "Naples", "Athens", "Oslo", "Reykjavík"]


def scenario(seed):
    """A made-up life: homes that change now and then, everyday days at home, trips, and some days in two towns."""
    rng = random.Random(seed)
    start = date(rng.randint(2008, 2018), rng.randint(1, 12), 1)
    home = rng.choice(TOWNS)
    by_place = defaultdict(dict)
    day = start
    end = start + timedelta(days=rng.randint(150, 700))
    while day < end:
        if rng.random() < 0.004:
            home = rng.choice(TOWNS)  # a move
        if rng.random() < 0.02:  # a trip, maybe to a few towns
            for _ in range(rng.randint(1, 3)):
                town = rng.choice(TOWNS)
                for _ in range(rng.randint(1, 12)):
                    by_place[town][day.isoformat()] = by_place[town].get(day.isoformat(), 0) + rng.randint(0, 9)
                    day += timedelta(days=1)
                if rng.random() < 0.5:
                    day += timedelta(days=rng.randint(0, 6))
            continue
        if rng.random() < 0.35:
            by_place[home][day.isoformat()] = by_place[home].get(day.isoformat(), 0) + rng.randint(0, 6)
            if rng.random() < 0.05:
                other = rng.choice(TOWNS)
                by_place[other][day.isoformat()] = by_place[other].get(day.isoformat(), 0) + rng.randint(1, 3)
        day += timedelta(days=rng.randint(1, 9) if rng.random() < 0.2 else 1)
    told = []
    if rng.random() < 0.6:
        year = start.year + rng.randint(0, 3)
        told.append((rng.choice(TOWNS), str(year) if rng.random() < 0.3 else f"{year}-{rng.randint(1, 12):02d}",
                     rng.choice(["", str(year + 1), f"{year + 2}-{rng.randint(1, 12):02d}", f"{year + 1}-03-15"])))
    notes = sorted((date.fromordinal(rng.randint(start.toordinal(), end.toordinal())).isoformat()[:rng.choice([4, 7, 10, 10])],
                    f"note {n}") for n in range(rng.randint(0, 12)))
    return by_place, told, notes


def journeys():
    cases = []
    for seed in range(30):
        by_place, told, notes = scenario(seed)
        if not by_place:
            continue
        cases.append({
            "daysByPlace": [[place, list(days.items())] for place, days in by_place.items()],
            "told": [{"place": p, "from": f, "until": u} for p, f, u in told],
            "notes": [list(note) for note in notes],
            "visits": places.visits(by_place),
            "homes": list(places.homes(by_place, told).items()),
            "trips": places.trips(by_place, told, notes),
        })
    return cases


def dates():
    days = ["2019-03-14", "2021-08-13", "2021-08-21", "2021-08-28", "2021-09-03", "2021-12-30", "2022-01-02", "2000-02-29", "1987-07-04"]
    return {"when": {value: lifekeeper.when(value) for value in days + ["2019-03", "2019", "1999-12"]},
            "span": [[a, b, lifekeeper.span(a, b)] for a in days for b in days if a <= b]}


def demo_photos():
    """The demo person's photos (Google Takeout, with .json next to each) as the phone would see them: a day and a place.
    What the page makes of them: photos and places by month, and trips with her own notes."""
    exports = ROOT / "demo" / "exports"
    photos, life = [], lifekeeper.Life([])
    with zipfile.ZipFile(exports / "takeout-20250901T000000Z-001.zip") as archive:
        names = set(archive.namelist())
        for name in sorted(names):
            if not name.endswith(".jpg") or name + ".json" not in names:
                continue
            sidecar = json.loads(archive.read(name + ".json"))
            day, lat, lon = lifekeeper.photo_info(name, None, sidecar)
            photos.append({"id": name.rsplit("/", 1)[1], "day": day, "lat": lat, "lon": lon})
            life.photo(day, lat, lon)
    notes = []
    for row in csv.DictReader(io.StringIO((exports / "my_events.csv").read_text(encoding="utf-8"))):
        notes.append({"date": row["date"], "title": row["title"], "note": row["note"]})
    trips = places.trips(life.located, [], sorted((note["date"], note["title"]) for note in notes))
    return {"photos": photos, "notes": notes,
            "months": {month: {"photos": life.photos[month], "places": list(life.places[month].items())} for month in sorted(life.photos)},
            "trips": trips, "homes": list(places.homes(life.located).items())}


def dump(life):
    """What the files said, every list and count in its order (dicts become lists of pairs, so order survives JSON)."""
    pairs = lambda d: [[k, v] for k, v in d.items()]  # noqa: E731
    nested = lambda d: [[k, pairs(v)] for k, v in d.items()]  # noqa: E731
    lists = lambda d: [[k, [list(x) if isinstance(x, tuple) else x for x in v]] for k, v in d.items()]  # noqa: E731
    return {"me": sorted(life.me), "visits": nested(life.visits), "sent": pairs(life.sent), "talk": nested(life.talk),
            "people": pairs(life.people), "posts": lists(life.posts), "notes": lists(life.notes), "work": lists(life.work),
            "music": nested(life.music), "watched": nested(life.watched), "books": lists(life.books),
            "calendar": lists(life.calendar), "kept": lists(life.kept), "searches": nested(life.searches),
            "asked": lists(life.asked), "hours": nested(life.hours), "moods": lists(life.moods), "diary": lists(life.diary),
            "stories": lists(life.stories), "comments": lists(life.comments), "periods": lists(life.periods),
            "read": pairs(life.read), "skipped": pairs(life.skipped), "located": nested(life.located),
            "told_homes": [list(home) for home in life.told_homes]}


def formats():
    """Every case the toolkit's own format tests check (tests/test_page.py): the files each test writes, and what the
    toolkit read from them. The tests are run with lifekeeper.build watched, so new tests are picked up by themselves."""
    import unittest
    sys.path.insert(0, str(ROOT / "tests"))
    import test_page
    cases, current, real_build = [], [None], lifekeeper.build

    def watched(root, me):
        life = real_build(root, me)
        files = {str(path.relative_to(root)).replace("\\", "/"): base64.b64encode(path.read_bytes()).decode()
                 for path in sorted(Path(root).rglob("*")) if path.is_file()}
        cases.append({"test": current[0], "me": list(me), "files": files, "life": dump(life)})
        return life

    lifekeeper.build = watched
    try:
        for test in unittest.defaultTestLoader.loadTestsFromTestCase(test_page.Formats):
            current[0] = test.id().rsplit(".", 1)[-1]
            result = unittest.TestResult()
            test.run(result)
            if result.errors or result.failures:
                raise SystemExit(f"{current[0]} failed: {(result.errors or result.failures)[0][1]}")
    finally:
        lifekeeper.build = real_build
    return cases


def demo_life():
    """The demo person's whole folder of exports, as the toolkit reads it: everything the files say, and her trips."""
    life = lifekeeper.build(ROOT / "demo" / "exports", [])
    return {"life": dump(life), "trips": life.trips,
            "months": {month: {"photos": life.photos[month], "places": list(life.places[month].items())} for month in sorted(life.photos)}}


def zip64():
    """A small zip written the way zips over 4 GB, or with over 65,535 files, are written (ZIP64)."""
    limits = zipfile.ZIP64_LIMIT, zipfile.ZIP_FILECOUNT_LIMIT
    zipfile.ZIP64_LIMIT = zipfile.ZIP_FILECOUNT_LIMIT = 1
    try:
        with zipfile.ZipFile(OUT / "zip64.zip", "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("first/my_events.csv", "date,title,note\n2020-01,Moved to Lisbon,\n" * 20)
            archive.writestr("Été/notes.txt", "x" * 100)
    finally:
        zipfile.ZIP64_LIMIT, zipfile.ZIP_FILECOUNT_LIMIT = limits
    print("wrote zip64.zip")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    zip64()
    for name, make in (("towns", towns), ("journeys", journeys), ("dates", dates), ("demo-photos", demo_photos),
                       ("formats", formats), ("demo-life", demo_life)):
        (OUT / f"{name}.json").write_text(json.dumps(make(), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"wrote {name}.json")


if __name__ == "__main__":
    main()
