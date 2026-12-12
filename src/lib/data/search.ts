/**
 * Helpers for the submissions search box. Pure functions (no database access)
 * so they can be unit-tested.
 */

/** Removes characters that would break a PostgREST filter string. */
export function cleanSearchTerm(raw: string | undefined | null): string {
  if (!raw) return "";
  return raw
    .replace(/[,()*%\\"'`:;<>[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/** Builds the value for PostgREST `.or(...)`. Returns "" when there is nothing to search. */
export function buildSearchFilter(term: string, teamIds: number[]): string {
  if (!term) return "";
  const parts = [
    `title.ilike.*${term}*`,
    `reference.ilike.*${term}*`,
    `imported_reference.ilike.*${term}*`,
  ];
  const ids = [...new Set(teamIds)].filter((n) => Number.isInteger(n)).slice(0, 200);
  if (ids.length > 0) parts.push(`team_id.in.(${ids.join(",")})`);
  return parts.join(",");
}

/** Turns a URL value into a positive whole number, or null. */
export function toPositiveInt(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}
