import { localDateToDateString } from "../core/seed.js";

export function getTodayLocalDateString() {
  return localDateToDateString(new Date());
}

export function getUserDateString() {
  return getTodayLocalDateString();
}
