/**
 * Seasons: the game dresses up for the time of year, using the real date.
 * Everyone wears the season's hat, and at Christmas it snows and the Starter Village gets a tree.
 *
 * To try a season out of its time, add ?season=christmas (or halloween, spring, summer, none) to the URL.
 */

export type SeasonId = "christmas" | "halloween" | "spring" | "summer";

export interface Season {
  id: SeasonId;
  name: string;
  /** The hat everyone wears (see buildHat). */
  hat: string;
  /** A line villagers say during the season. */
  hello: string;
}

const SEASONS: Record<SeasonId, Season> = {
  christmas: { id: "christmas", name: "🎄 Christmas", hat: "santa", hello: "Merry Christmas! Have you opened a present under the big tree in the Starter Village?" },
  halloween: { id: "halloween", name: "🎃 Halloween", hat: "witch", hello: "Happy Halloween! Do you like my costume?" },
  spring: { id: "spring", name: "🌷 Spring", hat: "bunny", hello: "Happy spring! The flowers are coming back." },
  summer: { id: "summer", name: "☀️ Summer", hat: "sunhat", hello: "Summer at last! Don't forget your sun hat." },
};

/** Which season a date falls in (some days are in none). */
export function seasonOn(date: Date): Season | undefined {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  // Only close to the holiday itself: the rest of the year has no theme.
  if (month === 12 && day >= 18 && day <= 26) return SEASONS.christmas;
  if (month === 10 && day >= 24) return SEASONS.halloween;
  if ((month === 3 && day >= 28) || (month === 4 && day <= 10)) return SEASONS.spring;
  if ((month === 6 && day >= 28) || (month === 7 && day <= 7)) return SEASONS.summer;
  return undefined;
}

function pickSeason(): Season | undefined {
  const asked = typeof location !== "undefined" ? new URLSearchParams(location.search).get("season") : null;
  if (asked === "none") return undefined;
  if (asked && asked in SEASONS) return SEASONS[asked as SeasonId];
  return seasonOn(new Date());
}

/** The season right now, worked out once when the game loads. */
export const SEASON: Season | undefined = pickSeason();

export const isSeason = (id: SeasonId) => SEASON?.id === id;

/** Today as YYYY-MM-DD in local time, for once-a-day things like the Christmas present. */
export function todayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
