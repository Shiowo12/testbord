// Bouwt een agenda-bestand (iCalendar) uit de afspraken van het huishouden.
const enc = new TextEncoder();

function esc(t) {
  return String(t ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// Regels mogen maximaal 75 bytes lang zijn. Langere regels worden gevouwen.
function fold(line) {
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > 75) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n");
}

const pad = (n) => String(n).padStart(2, "0");
const dateStr = (d) => d.replace(/-/g, "");
const timeStr = (t) => t.slice(0, 5).replace(":", "") + "00";

function addMinutes(date, time, mins) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm + mins));
  return (
    "" + dt.getUTCFullYear() + pad(dt.getUTCMonth() + 1) + pad(dt.getUTCDate()) +
    "T" + pad(dt.getUTCHours()) + pad(dt.getUTCMinutes()) + "00"
  );
}

function stamp(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "19700101T000000Z";
  return (
    "" + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) +
    "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z"
  );
}

const RULES = {
  daily: "FREQ=DAILY",
  weekly: "FREQ=WEEKLY",
  biweekly: "FREQ=WEEKLY;INTERVAL=2",
  monthly: "FREQ=MONTHLY",
  yearly: "FREQ=YEARLY",
};

const TIMEZONE = [
  "BEGIN:VTIMEZONE",
  "TZID:Europe/Amsterdam",
  "BEGIN:STANDARD",
  "DTSTART:19701025T030000",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "BEGIN:DAYLIGHT",
  "DTSTART:19700329T020000",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "END:VTIMEZONE",
];

export function buildIcs(events) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Huishoudbord//NL",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Huishoudbord",
    "X-WR-TIMEZONE:Europe/Amsterdam",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    ...TIMEZONE,
  ];

  for (const e of events) {
    const timed = !!e.start_time;
    const modified = stamp(e.updated_at);
    lines.push("BEGIN:VEVENT");
    lines.push("UID:" + e.id + "@huishoudbord");
    lines.push("DTSTAMP:" + modified);
    lines.push("LAST-MODIFIED:" + modified);
    lines.push("SUMMARY:" + esc(e.title));
    if (e.notes) lines.push("DESCRIPTION:" + esc(e.notes));

    if (timed) {
      const start = e.start_time.slice(0, 5);
      const endOk = e.end_time && e.end_time.slice(0, 5) > start;
      lines.push("DTSTART;TZID=Europe/Amsterdam:" + dateStr(e.date) + "T" + timeStr(e.start_time));
      lines.push(
        "DTEND;TZID=Europe/Amsterdam:" +
          (endOk ? dateStr(e.date) + "T" + timeStr(e.end_time) : addMinutes(e.date, start, 60)),
      );
    } else {
      lines.push("DTSTART;VALUE=DATE:" + dateStr(e.date));
    }

    if (RULES[e.repeat]) lines.push("RRULE:" + RULES[e.repeat]);

    lines.push("BEGIN:VALARM");
    lines.push("ACTION:DISPLAY");
    lines.push("DESCRIPTION:" + esc(e.title));
    // Afspraak met tijd: 15 minuten van tevoren. Hele dag: 09:00 die dag.
    lines.push(timed ? "TRIGGER:-PT15M" : "TRIGGER;RELATED=START:PT9H");
    lines.push("END:VALARM");
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
