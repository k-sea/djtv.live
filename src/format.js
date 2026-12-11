export function asDate(value) {
  if (!value) {
    return null;
  }
  if (typeof value.toDate === "function") {
    return value.toDate();
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function phase(show, now = Date.now()) {
  if (!show || show.status === "ended") {
    return "ended";
  }
  const start = asDate(show.startsAt);
  const end = asDate(show.endsAt);
  if (!start || !end) {
    return "scheduled";
  }
  const t0 = start.getTime();
  const t1 = end.getTime();
  if (now >= t0 && now < t1) {
    return "live";
  }
  if (now < t0) {
    return "scheduled";
  }
  return "ended";
}

const whenFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Denver",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

export function formatWhen(value) {
  const date = asDate(value);
  return date ? whenFormat.format(date) : "";
}

export function formatMastDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Denver",
    month: "long",
    day: "numeric",
    year: "numeric"
  }).formatToParts(date);
  const month = parts.find((part) => part.type === "month").value.toUpperCase();
  const day = parts.find((part) => part.type === "day").value;
  const year = parts.find((part) => part.type === "year").value;
  return `${month}${day}/${year}`;
}

export function toIso(value) {
  const date = asDate(value);
  return date ? date.toISOString() : "";
}
