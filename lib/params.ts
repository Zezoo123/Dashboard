import { ALL } from "./metrics";
import type { Db } from "./types";

export type Search = { [key: string]: string | string[] | undefined };
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function readFilters(db: Db, search: Search) {
  const brandParam = one(search.brand);
  const brand = brandParam && db.brands.includes(brandParam) ? brandParam : ALL;
  const monthsParam = Number(one(search.months));
  const months = [3, 6, 12].includes(monthsParam) ? monthsParam : 6;
  return { brand, months };
}

export function href(path: string, params: Record<string, string | number>) {
  const q = Object.entries(params).filter(([, v]) => v !== ALL && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
  return q ? `${path}?${q}` : path;
}
