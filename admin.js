"use strict";
/* Arya's list. The key arrives once in the link after #k= and stays in this browser. */
const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "" : "https://subletapi.vibingcode.com";
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const m = location.hash.match(/^#k=([\w-]{24,})$/);
if (m) { localStorage.setItem("sc-key", m[1]); history.replaceState(null, "", location.pathname); }
const key = localStorage.getItem("sc-key") || "";
const call = (path, opt = {}) => fetch(API + path, { ...opt, headers: { Authorization: "Bearer " + key } });
const nice = s => new Date(s + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const NAMES = { "": "Everyone", leaving: "Leaving", arriving: "Arriving", later: "Later" };
let list = [], side = "";
const pics = {};
const where = s => [...new Set([s.home_city, ...s.cities].filter(Boolean))];

function facts(s) {
  const home = [s.home_area, s.home_city].filter(Boolean).join(", "), look = s.cities.join(", ") + (s.areas ? ` (${s.areas})` : "");
  if (s.side === "later") return [s.later_sublet && "Might sublet", home && "Apartment: " + home, s.later_look && "Might look in " + look, s.roughly];
  const n = Math.round((Date.parse(s.end) - Date.parse(s.start)) / 864e5);
  const dates = s.start && s.end ? `${nice(s.start)} to ${nice(s.end)} (${n} ${n === 1 ? "day" : "days"}${s.flexible ? ", can move" : ""})` : s.start ? "From " + nice(s.start) : s.end ? "Until " + nice(s.end) : "";
  return [s.side === "leaving" ? home : look, dates, s.dates_unsure && "Not sure of dates yet", n > 0 && n < 30 && "Short stay: check the law before connecting them",
    { whole: "Whole place", room: "A room", either: "Whole place or room" }[s.place], s.beds && `${s.beds === "Studio" ? "Studio" : s.beds + " bed"}, ${s.baths} bath`, s.details_later && "Adding details and photos later",
    (s.side === "arriving" ? "Up to $" : "$") + s.budget.toLocaleString("en-US") + " a month"];
}
function draw() {
  const city = $("city").value, show = list.filter(s => (!side || s.side === side) && (!city || where(s).includes(city)));
  $("note").textContent = !list.length ? "No sign-ups yet." : show.length === 1 ? "1 person" : show.length + " people";
  $("list").replaceChildren(...show.map(s => {
    const row = el("article", "row"), h = el("h2", "", s.name), f = el("div"), c = el("div"), mail = el("a", "", s.email), del = el("button", "", "Delete");
    h.prepend(el("span", "tag typed " + s.side, NAMES[s.side]));
    facts(s).filter(Boolean).forEach(t => f.append(el("p", "facts", t)));
    mail.href = "mailto:" + encodeURIComponent(s.email).replace("%40", "@");
    const p = el("p"); p.append(mail); c.append(p); if (s.contact) c.append(el("p", "", s.contact));
    c.append(el("small", "", "Sent " + new Date(s.created).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })));
    row.append(h, f, c); if (s.notes) row.append(el("p", "notes", "“" + s.notes + "”"));
    if (s.photos.length) {
      const strip = el("div", "strip");
      s.photos.forEach(async (id, n) => {
        const a = el("a"), i = el("img"); a.target = "_blank"; i.alt = `${s.name}, photo ${n + 1}`; a.append(i); strip.append(a);
        pics[id] ||= call("/api/photos/" + id).then(async r => { if (!r.ok) throw new Error("photo"); return URL.createObjectURL(await r.blob()); });
        try { i.src = a.href = await pics[id]; } catch { delete pics[id]; a.replaceWith("Photo didn't load"); }
      });
      row.append(strip);
    }
    if (s.token) {
      const copy = el("button", "", "Copy their link to add photos"); copy.type = "button";
      copy.onclick = async () => { try { await navigator.clipboard.writeText(new URL("add.html#t=" + s.token, location.href).href); copy.textContent = "Copied"; } catch { copy.textContent = "Couldn't copy"; } };
      row.append(copy);
    }
    del.type = "button";
    del.onclick = async () => {
      if (!confirm(`Delete ${s.name}'s sign-up for good?`)) return;
      const r = await call("/api/signups/" + s.id, { method: "DELETE" }).catch(() => null);
      if (r && (r.ok || r.status === 404)) { list = list.filter(x => x !== s); draw(); } else alert("That didn't delete. Try again.");
    };
    row.append(del); return row;
  }));
}
async function load() {
  if (!key) { $("note").textContent = "Open this page with your private link."; return; }
  try {
    const r = await call("/api/signups");
    if (r.status === 401) { $("note").textContent = "This link isn't valid any more."; return; }
    list = (await r.json()).signups;
  } catch { $("note").textContent = "Couldn't load the list. Refresh to try again."; return; }
  for (const k in NAMES) {
    const l = el("label", "chip"), i = el("input"), n = k ? list.filter(s => s.side === k).length : list.length;
    i.type = "radio"; i.name = "side"; i.checked = !k; i.onchange = () => { side = k; draw(); };
    l.append(i, el("span", "", `${NAMES[k]} ${n}`)); $("sides").append(l);
  }
  $("city").append(new Option("Any city", ""), ...[...new Set(list.flatMap(where))].sort().map(c => new Option(c, c)));
  $("city").onchange = draw; $("filters").hidden = $("csv").hidden = !list.length; draw();
}
$("csv").onclick = async () => {
  const r = await call("/api/signups.csv"); if (!r.ok) return;
  const a = el("a"); a.href = URL.createObjectURL(await r.blob()); a.download = "sublet-club.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
};
load();
