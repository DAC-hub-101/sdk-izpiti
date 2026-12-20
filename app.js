"use strict";

const GROUPS = [
  { status: "known", title: "Знаем", note: "Има формат и дата." },
  { status: "partial", title: "Знаем частично", note: "Форматът е ясен, но датата не е сигурна." },
  { status: "unknown", title: "Не знаем", note: "Още няма информация или лекциите не са минали." }
];
const ZONE = "Europe/Sofia";
const DAY = 86400000;

const format = (date, options) => new Intl.DateTimeFormat("bg-BG", { timeZone: ZONE, ...options }).format(date);

// en-CA formats as YYYY-MM-DD, so days are compared as Sofia calendar dates.
const sofiaDay = date => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(date));

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(child => child != null));
  return node;
}

function remaining(at, now) {
  if (at < now) return "мина";
  const days = Math.round((sofiaDay(at) - sofiaDay(now)) / DAY);
  if (days === 0) return "днес";
  return days === 1 ? "утре" : `след ${days} дни`;
}

function urgency(at, now) {
  if (at < now) return "past";
  return at - now < 7 * DAY ? "soon" : "later";
}

function dateRow({ what, at, time }, now) {
  const date = new Date(at);
  const leaf = el("time", "leaf",
    el("b", "", format(date, { day: "numeric" })),
    el("span", "", format(date, { month: "long" })));
  leaf.dateTime = at;
  return el("li", `date ${urgency(date, now)}`,
    leaf,
    el("div", "what", el("strong", "", what), el("span", "", `${format(date, { weekday: "long" })}, ${time}`)),
    el("span", "left", remaining(date, now)));
}

function fact(label, text) {
  return text ? el("p", "fact", el("b", "", `${label}: `), text) : null;
}

function card(item, now) {
  const node = el("article", `card ${item.status}`,
    el("h3", "", item.subject),
    item.teacher ? el("p", "teacher", item.teacher) : null,
    item.dates ? el("ul", "dates", ...item.dates.map(date => dateRow(date, now))) : null,
    el("p", "format", item.format),
    fact("Чухме", item.heard),
    fact("Липсва", item.missing));
  if (item.source || item.link) {
    const meta = el("p", "meta", item.source ? `Източник: ${item.source}` : null);
    if (item.link) {
      const link = el("a", "", "Отвори в Мудъл");
      link.href = item.link;
      link.target = "_blank";
      link.rel = "noopener";
      meta.append(link);
    }
    node.append(meta);
  }
  return node;
}

// Cards are ordered by their next open deadline; finished ones go last.
function nextDeadline(item, now) {
  const open = (item.dates ?? []).map(date => Date.parse(date.at)).filter(at => at >= now);
  return open.length ? Math.min(...open) : Infinity;
}

function render() {
  const now = new Date();
  const items = [...BOARD.items].sort((a, b) => {
    const [x, y] = [nextDeadline(a, now), nextDeadline(b, now)];
    return x === y ? 0 : x - y;
  });

  const updated = document.getElementById("updated");
  updated.dateTime = BOARD.updated;
  updated.textContent = format(new Date(`${BOARD.updated}T12:00:00Z`), { dateStyle: "long" });

  const upcoming = items
    .flatMap(item => (item.dates ?? []).map(date => ({ ...date, subject: item.subject })))
    .filter(date => new Date(date.at) >= now)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
  document.getElementById("next").replaceChildren(...(upcoming
    ? [el("h2", "", "Следващ срок"), el("p", "subject", upcoming.subject), el("ul", "dates", dateRow(upcoming, now))]
    : [el("h2", "", "Няма предстоящи потвърдени срокове")]));

  const jump = [], sections = [];
  for (const { status, title, note } of GROUPS) {
    const group = items.filter(item => item.status === status);
    if (!group.length) continue;
    const link = el("a", status, el("b", "", String(group.length)), ` ${title.toLowerCase()}`);
    link.href = `#${status}`;
    jump.push(link);
    const section = el("section", "group", el("h2", "", title), el("p", "note", note), ...group.map(item => card(item, now)));
    section.id = status;
    sections.push(section);
  }
  document.getElementById("jump").replaceChildren(...jump);
  document.getElementById("groups").replaceChildren(...sections);
}

render();
setInterval(render, 60000);
