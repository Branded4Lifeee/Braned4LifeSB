// What Radio Branded plays, worked out from the clock alone, so that everyone
// hears the same thing at the same moment and nothing has to be kept running.
// notes/RADIO.md says how the recordings are made.

/** Station time is the same all year: seven hours behind UTC. */
const BEHIND = 7 * 3600;
/** The station's day begins with its first show, at five in the morning. */
const DAWN = 5 * 3600;
export const DAY = 86400;

/** Every recording is the same kind of MP3, so any two can be joined:
 *  96 kbit/s at 48 kHz is exactly 288 bytes to a frame of 24 ms. */
export const FRAME = 288;
export const RATE = 12000;

/** [title, reference, file, first byte, how many bytes] */
export type Recording = [title: string, ref: string, file: string, at: number, size: number];

export interface Show {
  id: string;
  /** The hour it starts, in station time. */
  from: number;
  name: string;
  under: string;
  opens: Recording | null;
  read: Recording[];
  own: Recording[];
}

export interface Block {
  id: string;
  name: string;
  under: string;
  hour: number;
  /** 0 is Sunday; every day if not said. */
  days?: number[];
  opens: Recording | null;
  items: Recording[];
  closes: Recording | null;
  /** How many of them each time; the next ones follow the next time. */
  most: number;
}

export interface Station {
  v: 1;
  /** When it was made; kept recordings of an earlier making are not used. */
  made: string;
  shows: Show[];
  /** "You're listening to…", between things. */
  names: Recording[];
  /** Silence, to end the day on time. */
  hush: Recording;
  /** What is on at the same hour every day it names: approved prayers, listeners'
   *  stories, the hours in Spanish (tool/station/people.py). */
  blocks?: Block[];
  /** The weekly half hour, and when it is on. [since] is when the station's day
   *  of its first Sunday began: a new one every week, then from the first again. */
  weekly: { since?: number; name: string; under: string; on: { day: number; hour: number }[]; episodes: Recording[] };
}

export interface Piece {
  /** Seconds since 1970. */
  start: number;
  secs: number;
  show: string;
  what: 'opening' | 'reading' | 'own' | 'name' | 'weekly' | 'block' | 'hush';
  recording: Recording;
}

export const secondsOf = (r: Recording) => r[4] / RATE;

/** When the station's day that [now] falls in began. */
export function dayStart(now: number): number {
  const shift = BEHIND + DAWN;
  return Math.floor((now - shift) / DAY) * DAY + shift;
}

/** Everything played from one five o'clock to the next. */
export function dayOf(station: Station, start: number): Piece[] {
  const day = Math.floor(start / DAY);
  const end = start + DAY;
  const out: Piece[] = [];
  let at = start;
  let named = day * 7;
  const put = (show: string, what: Piece['what'], recording: Recording, most = Infinity) => {
    const secs = Math.min(secondsOf(recording), most);
    out.push({ start: at, secs, show, what, recording });
    at += secs;
  };
  const turn = <T>(list: T[], n: number): T => list[((n % list.length) + list.length) % list.length];

  // The weekly show, at the first gap after its hour.
  const { weekly } = station;
  const weekday = new Date((start - BEHIND) * 1000).getUTCDay();
  const special = [
    ...weekly.on
      .filter((slot) => slot.day === weekday && slot.hour >= DAWN / 3600 && weekly.episodes.length)
      .map((slot) => ({ at: start + slot.hour * 3600 - DAWN, block: null as Block | null })),
    ...(station.blocks ?? [])
      .filter((b) => b.items.length && b.hour >= DAWN / 3600 && (!b.days || b.days.includes(weekday)))
      .map((b) => ({ at: start + b.hour * 3600 - DAWN, block: b as Block | null })),
  ].sort((a, b) => a.at - b.at);

  const week = weekly.since === undefined ? -1 : Math.max(0, Math.floor((start - weekly.since) / (7 * DAY)));

  station.shows.forEach((show, i) => {
    const until = i + 1 < station.shows.length ? start + station.shows[i + 1].from * 3600 - DAWN : end;
    if (show.opens) put(show.name, 'opening', show.opens);
    // Where yesterday left off, near enough: a day gets through about as many
    // chapters as fit in the show with something short after each.
    const middle = show.read.reduce((sum, r) => sum + secondsOf(r), 0) / show.read.length + 45;
    let reading = day * Math.max(1, Math.floor((until - start - show.from * 3600 + DAWN) / middle));
    let own = day * 3;
    // The last show ends on the second; the others may run over a little.
    const over = until === end ? 0 : 120;
    for (let turnOf = 0; at < until; turnOf++) {
      if (special.length && at >= special[0].at) {
        const { block } = special.shift()!;
        if (block) {
          if (block.opens) put(block.name, 'block', block.opens);
          const many = Math.min(block.most, block.items.length);
          for (let n = 0; n < many; n++) put(block.name, 'block', turn(block.items, day * many + n));
          if (block.closes) put(block.name, 'block', block.closes);
          continue;
        }
        put(weekly.name, 'weekly', turn(weekly.episodes, week));
        continue;
      }
      const room = until + over - at;
      const fits = (r: Recording) => secondsOf(r) <= room;
      const short = turnOf % 2 === 1;
      if (short && turnOf % 4 === 3 && show.own.length && fits(turn(show.own, own))) {
        put(show.name, 'own', turn(show.own, own++));
      } else if (short && station.names.length && fits(turn(station.names, named))) {
        put(show.name, 'name', turn(station.names, named++));
      } else if (!short && fits(turn(show.read, reading))) {
        put(show.name, 'reading', turn(show.read, reading++));
      } else {
        // Too little time for the next chapter: the longest thing there is time for.
        const left = [...show.read, ...show.own].filter(fits).sort((a, b) => b[4] - a[4])[0];
        if (left) put(show.name, show.own.includes(left) ? 'own' : 'reading', left);
        else if (until === end) put(show.name, 'hush', station.hush, until - at);
        else break;
      }
    }
  });
  return out;
}

/** What is on at [now], and what comes after it for [ahead] seconds. */
export function onAir(station: Station, now: number, ahead = 0): Piece[] {
  const start = dayStart(now);
  const pieces = dayOf(station, start);
  if (now + ahead >= start + DAY) pieces.push(...dayOf(station, start + DAY));
  return pieces.filter((p) => p.start + p.secs > now && p.start <= now + ahead);
}

/** The hour and minutes of station time, as "4 PM" or "4:30 PM". */
export function stationTime(at: number): string {
  const d = new Date((at - BEHIND) * 1000);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

/** The weekly shows that have been on, the newest first. */
export function aired(station: Station, now: number): { slug: string; at: number; recording: Recording }[] {
  const { since, episodes, on } = station.weekly;
  const slot = on[0];
  if (since === undefined || !slot) return [];
  return episodes
    .map((recording, i) => ({ slug: /^weekly-(\d{3}-[a-z0-9-]+?)-\d{12}/.exec(recording[2])?.[1] ?? '', at: since + i * 7 * DAY + slot.hour * 3600 - DAWN, recording }))
    .filter((e) => e.slug && e.at + secondsOf(e.recording) <= now)
    .reverse();
}

/** When a chapter is next read, at most [most] times in the [days] to come. */
export function nextOf(station: Station, ref: string, now: number, most = 3, days = 14): Piece[] {
  const out: Piece[] = [];
  for (let d = 0, start = dayStart(now); d < days && out.length < most; d++, start += DAY)
    for (const p of dayOf(station, start)) if (p.start > now + 60 && p.recording[1].split(':')[0] === ref && out.length < most) out.push(p);
  return out;
}
