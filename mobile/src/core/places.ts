// Where you've been: photo locations named as towns, grouped into visits, and visits away from home into trips.
// A line-by-line port of toolkit/lifekeeper/places.py. tests/places.test.ts checks it against the Python output.
//
// Towns come from GeoNames (geonames.org, CC BY 4.0): every place with more than 15,000 people (assets/towns.tsv.gz,
// the same file as toolkit/lifekeeper/cities.tsv.gz). A location takes the name of the town that best explains it: a
// big city 15 km away beats a small suburb 3 km away, but a real town of its own isn't swallowed by a city 30 km off.

import { addDays, dayNumber } from './dates.ts';

export const GAP_DAYS = 4; // more days than this between two days in one town starts a new visit
export const SEARCH_KM = 60; // towns farther than this don't name a location ("near ..." up to NEAR_KM)
export const NEAR_KM = 150;
export const HOME_KM = 30; // towns this close to home count as home: a day in the next town isn't a trip

export type Town = { name: string; lat: number; lon: number; country: string; people: number };
export type Found = { name: string; country: string; km: number };

/** town → day → photos taken there that day */
export type DaysByPlace = Map<string, Map<string, number>>;
export type Visit = { place: string; start: string; end: string; photos: number; days: number };
export type Trip = {
  start: string;
  end: string;
  visits: Visit[];
  places: string[];
  countries: string[];
  photos: number;
  days: number;
  note: string;
};
/** Where someone says they lived: a town, from, until ("" = still there). Dates as 2019, 2019-05 or 2019-05-01. */
export type ToldHome = { place: string; from: string; until: string };

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const p1 = lat1 * rad;
  const p2 = lat2 * rad;
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
}

/** Python's f"{x:.1f}": like toFixed(1), but an exact tie (x.25, x.75) rounds to even. */
export function fixed1(x: number): string {
  const quarters = x * 4;
  if (Number.isInteger(quarters) && Math.abs(quarters) % 2 === 1) {
    let tenths = Math.floor(Math.abs(x) * 10);
    if (tenths % 2 === 1) tenths += 1;
    return `${x < 0 ? '-' : ''}${(tenths / 10).toFixed(1)}`;
  }
  return x.toFixed(1);
}

export class Towns {
  readonly list: Town[] = [];
  private grid = new Map<string, number[]>();

  /** The town list as GeoNames lines: name, lat, lon, country, people (tab-separated, biggest first). */
  constructor(tsv: string) {
    for (const line of tsv.split('\n')) {
      if (!line) continue;
      const [name, lat, lon, country, people] = line.replace(/\r$/, '').split('\t');
      const town = { name, lat: Number(lat), lon: Number(lon), country, people: Number(people) };
      const key = `${Math.floor(town.lat)},${Math.floor(town.lon)}`;
      const cell = this.grid.get(key);
      if (cell) cell.push(this.list.length);
      else this.grid.set(key, [this.list.length]);
      this.list.push(town);
    }
  }

  /** The town that best explains a location, or null if no town is within NEAR_KM. */
  townAt(lat: number, lon: number): Found | null {
    if (!this.list.length) return null;
    const reach = Math.abs(lat) < 60 ? 2 : 4; // degrees of longitude shrink toward the poles
    let best: { pull: number; found: Found } | null = null;
    let nearest: Found | null = null;
    const rows = NEAR_KM > 111 ? [-1, 0, 1, 2] : [-1, 0, 1];
    for (const dlat of rows) {
      for (let dlon = -reach; dlon <= reach; dlon++) {
        const cell = this.grid.get(`${Math.floor(lat) + dlat},${Math.floor(lon) + dlon}`);
        if (!cell) continue;
        for (const index of cell) {
          const town = this.list[index];
          const km = distanceKm(lat, lon, town.lat, town.lon);
          if (nearest === null || km < nearest.km) nearest = { name: town.name, country: town.country, km };
          if (km <= SEARCH_KM) {
            const pull = town.people / (km + 2) ** 2; // big and close
            if (best === null || pull > best.pull) best = { pull, found: { name: town.name, country: town.country, km } };
          }
        }
      }
    }
    if (best) return best.found;
    if (nearest && nearest.km <= NEAR_KM) return nearest;
    return null;
  }

  /** What the page calls a location: "Lisbon", "near Évora", or coordinates far from any town. */
  placeLabel(lat: number, lon: number): string {
    const found = this.townAt(lat, lon);
    if (found === null) return `${fixed1(lat)}°, ${fixed1(lon)}°`;
    return found.km <= SEARCH_KM ? found.name : `near ${found.name}`;
  }

  /** lifekeeper.py's place_name: null when there is no location (0, 0 means none). */
  placeName(lat: number | null | undefined, lon: number | null | undefined): string | null {
    if (lat == null || lon == null || (Math.abs(lat) < 0.01 && Math.abs(lon) < 0.01)) return null;
    return this.placeLabel(lat, lon);
  }

  countryOf(place: string): string {
    for (const town of this.list) if (town.name === place) return town.country;
    return '';
  }

  private found = new Map<string, [number, number] | null>();

  /** Where a town is: by its name, the biggest town of that name, or else the first town whose name starts with it
   * ("New York" → New York City). Null for a name the list doesn't know. */
  where(place: string): [number, number] | null {
    if (!this.found.has(place)) {
      const town = this.list.find((t) => t.name === place) ?? this.list.find((t) => t.name.startsWith(`${place} `));
      this.found.set(place, town ? [town.lat, town.lon] : null);
    }
    return this.found.get(place) ?? null;
  }
}

/** Home, or a town within HOME_KM of it: Brooklyn when home is New York, the next town over. */
export function nearHome(place: string, home: string | undefined, towns: { where?(place: string): [number, number] | null }): boolean {
  if (home === undefined || place === home) return place === home;
  const a = towns.where?.(home);
  const b = towns.where?.(place);
  return !!a && !!b && distanceKm(a[0], a[1], b[0], b[1]) <= HOME_KM;
}

/** Only real towns count toward visits and trips, not "near ..." or coordinates. */
export function isTown(place: string): boolean {
  return !place.startsWith('near ') && !place.includes('°');
}

function days(start: string, end: string): number {
  return dayNumber(end) - dayNumber(start) + 1;
}

/** One place's days, split where more than GAP_DAYS pass, or where every day in between was spent only somewhere else. */
export function visits(daysByPlace: DaysByPlace): Visit[] {
  const placesOn = new Map<string, Set<string>>();
  for (const [place, byDay] of daysByPlace) {
    for (const day of byDay.keys()) {
      const there = placesOn.get(day);
      if (there) there.add(place);
      else placesOn.set(day, new Set([place]));
    }
  }
  const awayBetween = (place: string, first: string, last: string): boolean => {
    for (let day = addDays(first, 1); day < last; day = addDays(day, 1)) {
      const there = placesOn.get(day);
      if (there && there.size && !there.has(place)) return true;
    }
    return false;
  };

  const result: Visit[] = [];
  for (const [place, byDay] of daysByPlace) {
    const ordered = [...byDay.keys()].sort();
    let start = ordered[0];
    let previous = ordered[0];
    let photos = 0;
    for (const day of [...ordered, null]) {
      if (day !== null && day === start) {
        photos += byDay.get(day) as number;
        continue;
      }
      if (day !== null && dayNumber(day) - dayNumber(previous) <= GAP_DAYS && !awayBetween(place, previous, day)) {
        photos += byDay.get(day) as number;
        previous = day;
        continue;
      }
      result.push({ place, start, end: previous, photos, days: days(start, previous) });
      if (day !== null) {
        start = previous = day;
        photos = byDay.get(day) as number;
      }
    }
  }
  return result.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

function bump(counter: Map<string, number>, key: string, by: number): void {
  counter.set(key, (counter.get(key) ?? 0) + by);
}

// Home, month by month: each month a town earns HOME_MAIN if most of that month's photo days were there, HOME_SEEN if
// some were, and every move costs MOVE. So another town becomes home after about three months as the main one (two at
// the start or end of your photos), and a trip stays a trip even when it runs over into a second month.
export const HOME_MAIN = 7;
export const HOME_SEEN = 5;
export const MOVE = 9;

/** month → home town. What you said wins. Otherwise home is the town your photos keep coming back to, month after
 * month: the run of homes that earns the most (see HOME_MAIN), found by trying every town in every month. */
export function homes(daysByPlace: DaysByPlace, told: ToldHome[] = []): Map<string, string> {
  const perMonth = new Map<string, Map<string, number>>();
  for (const [place, byDay] of daysByPlace) {
    for (const day of byDay.keys()) {
      const month = day.slice(0, 7);
      let counter = perMonth.get(month);
      if (!counter) perMonth.set(month, (counter = new Map()));
      bump(counter, place, 1);
    }
  }
  const months = [...perMonth.keys()].sort();
  const monthsIn = new Map<string, number>();
  const daysIn = new Map<string, number>();
  for (const month of months) {
    for (const [place, n] of perMonth.get(month) as Map<string, number>) {
      bump(monthsIn, place, 1);
      bump(daysIn, place, n);
    }
  }
  // the towns in more months first, then more days, so a tie goes to the more familiar town
  const towns = [...monthsIn.keys()].sort(
    (a, b) => (monthsIn.get(b) as number) - (monthsIn.get(a) as number) || (daysIn.get(b) as number) - (daysIn.get(a) as number),
  );
  let score: number[] = towns.map(() => 0); // the most a run of homes can earn, ending with each town
  const stayed: boolean[][] = []; // month → town → whether that best run had the same home the month before
  const before: number[] = []; // month → the best town the month before, where a move comes from
  for (const month of months) {
    const seen = perMonth.get(month) as Map<string, number>;
    const most = Math.max(...seen.values());
    let best = 0;
    for (let t = 1; t < towns.length; t++) if (score[t] > score[best]) best = t;
    const keep = score.map((total) => total >= score[best] - MOVE);
    score = towns.map((town, t) => {
      const n = seen.get(town) ?? 0;
      return (n === 0 ? 0 : n === most ? HOME_MAIN : HOME_SEEN) + (keep[t] ? score[t] : score[best] - MOVE);
    });
    stayed.push(keep);
    before.push(best);
  }
  const home: string[] = [];
  let t = 0;
  for (let u = 1; u < towns.length; u++) if (score[u] > score[t]) t = u;
  for (let i = months.length - 1; i >= 0; i--) {
    home[i] = towns[t];
    if (!stayed[i][t]) t = before[i];
  }
  const result = new Map<string, string>(months.map((month, i) => [month, home[i]]));
  for (const { place, from, until } of told) {
    const last = until.length >= 7 ? until.slice(0, 7) : until ? `${until}-12` : '9999-12';
    for (const month of months) {
      if (from.slice(0, 7) <= month && month <= last) result.set(month, place);
    }
  }
  return result;
}

/** Visits away from home, joined into trips when one starts within GAP_DAYS of the last one's end.
 * notes: [day, text] of your own, sorted; one that falls inside a trip describes it.
 * toldTrips: [from, until, note] from my_trips.csv: visits within those days are one trip, however long the gaps
 * between them, and the note, if there is one, describes it. */
export function trips(
  daysByPlace: DaysByPlace,
  towns: { countryOf(place: string): string; where?(place: string): [number, number] | null },
  told: ToldHome[] = [],
  notes: [string, string][] = [],
  toldTrips: [string, string, string][] = [],
): Trip[] {
  const home = homes(daysByPlace, told);
  const away = visits(daysByPlace).filter((visit) => !nearHome(visit.place, home.get(visit.start.slice(0, 7)), towns));
  const journeys: { start: string; end: string; visits: Visit[] }[] = [];
  for (const visit of away) {
    const last = journeys[journeys.length - 1];
    const oneTrip = last && toldTrips.some(([start, end]) => start <= last.start && visit.end <= end);
    if (last && (dayNumber(visit.start) - dayNumber(last.end) <= GAP_DAYS || oneTrip)) {
      if (visit.end > last.end) last.end = visit.end;
      last.visits.push(visit);
    } else {
      journeys.push({ start: visit.start, end: visit.end, visits: [visit] });
    }
  }
  return journeys.map((journey) => {
    const places = [...new Set(journey.visits.map((visit) => visit.place))];
    const countries = [...new Set(places.map((place) => towns.countryOf(place)).filter(Boolean))];
    const said = toldTrips.find(([start, end, text]) => text && start <= journey.start && journey.end <= end);
    const note = notes.find(([day]) => day.length === 10 && journey.start <= day && day <= journey.end);
    return {
      ...journey,
      places,
      countries,
      photos: journey.visits.reduce((sum, visit) => sum + visit.photos, 0),
      days: days(journey.start, journey.end),
      note: said ? said[2] : note ? note[1] : '',
    };
  });
}
