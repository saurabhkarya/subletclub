"use strict";
const CITIES = ["New York", "San Francisco", "Los Angeles", "Austin", "Boston", "Chicago", "Miami", "Seattle", "Washington DC"];
const NYC = ["Upper East Side", "Upper West Side", "Midtown", "Murray Hill", "Kips Bay", "Gramercy", "Flatiron", "NoMad", "Chelsea", "Hell's Kitchen", "Greenwich Village", "West Village", "East Village", "Lower East Side", "SoHo", "Tribeca", "Financial District", "Harlem", "Morningside Heights", "Washington Heights", "Inwood", "Williamsburg", "Greenpoint", "DUMBO", "Brooklyn Heights", "Cobble Hill", "Carroll Gardens", "Park Slope", "Prospect Heights", "Crown Heights", "Bed-Stuy", "Fort Greene", "Bushwick", "Sunset Park", "Bay Ridge", "Flatbush", "Astoria", "Long Island City", "Sunnyside", "Jackson Heights", "Flushing", "Forest Hills", "Jamaica", "Riverdale", "Fordham", "Mott Haven", "St. George", "Tottenville"];
const OTHER = "Somewhere else", DAY = 864e5;
const all = (s, r = document) => [...r.querySelectorAll(s)];
const form = $("form"), val = id => $(id).value.trim(), on = id => $(id).checked;
const picked = name => form.querySelector(`[name="${name}"]:checked`)?.value || "";

for (const c of [...CITIES, OTHER]) {
  const l = el("label", "chip"), i = el("input");
  i.type = "checkbox"; i.name = "city"; i.value = c;
  l.append(i, el("span", "", c)); $("cities").append(l);
}
$("home_city").append(new Option("Pick a city", ""), ...[...CITIES, OTHER].map(c => new Option(c, c)));
chips($("beds"), "beds", BEDS, "1"); chips($("baths"), "baths", BATHS, "1");
const photos = photoBox($("photos"));
let details = ""; // "" until they choose, then "ok" or "later"
$("nyc").append(...NYC.map(a => new Option(a, a)));

const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const plus = (s, n) => new Date(Date.parse(s) + n * DAY).toISOString().slice(0, 10);
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const nice = s => new Date(s + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
$("start").min = iso(new Date());

function answers() {
  const side = picked("side"), other = val("cities_other");
  const cities = all('[name="city"]:checked').map(i => i.value === OTHER ? other : i.value).filter(Boolean);
  const a = { side, notes: val("notes"), name: val("name"), email: val("email"), contact: val("contact"), terms_ok: on("terms_ok"), website: val("website") };
  const home = () => ({ home_city: val("home_city") === OTHER ? val("home_city_other") : val("home_city"), home_area: val("home_area") });
  if (side === "later") {
    const look = form.later_look.checked;
    Object.assign(a, { later_look: look, later_sublet: form.later_sublet.checked, roughly: picked("roughly") }, form.later_sublet.checked ? home() : {}, look ? { cities, areas: val("areas") } : {});
  } else {
    Object.assign(a, { start: val("start"), end: val("end"), dates_unsure: on("dates_unsure"), flexible: on("flexible") && !on("dates_unsure"), place: picked("place"), budget: parseInt(val("budget").replace(/[^\d.]/g, ""), 10) || 0 });
    Object.assign(a, side === "leaving" ? { ...home(), details, details_later: details === "later", beds: picked("beds"), baths: picked("baths"), landlord_ok: on("landlord_ok") } : { cities, areas: val("areas") });
  }
  return a;
}

/* What still needs fixing, in page order: [field, message]. The server checks the same things again. */
function problems(a) {
  const out = [], need = (ok, f, m) => { if (!ok) out.push([f, m]); };
  const later = a.side === "later", subletting = a.side === "leaving" || a.later_sublet;
  if (later) need(a.later_look || a.later_sublet, "later", "Pick at least one.");
  if (subletting) { need(a.home_city, "home_city", "Add your city."); need(a.home_area, "home_area", "Add your area."); }
  if (a.cities) need(a.cities.length, "cities", "Pick at least one city.");
  if (later) need(form.querySelector('[name="roughly"]:checked'), "roughly", "Pick one.");
  if (!later) {
    need(a.start || a.dates_unsure, "start", "Pick a start date.");
    if (a.start) need(a.start >= $("start").min, "start", "That date has passed.");
    need(a.end || a.dates_unsure, "end", "Pick an end date.");
    if (a.start && a.end) {
      const n = days(a.start, a.end);
      if (n <= 0) need(false, "end", "The end needs to be after the start.");
      else need(n <= 731, "end", "Keep it to two years or less.");
    }
    need(a.place && !(a.side === "leaving" && a.place === "either"), "place", "Pick one.");
    if (a.side === "leaving") need(a.details, "details", "Press Continue, or add them later.");
    need(a.budget >= 100 && a.budget <= 50000, "budget", "Add a monthly amount in dollars.");
  }
  need(a.name, "name", "Add your name.");
  need(/^[^@\s,;<>"]{1,64}@[^@\s,;<>"]+\.[^@\s,;<>".]{2,}$/.test(a.email), "email", a.email ? "Check that email address." : "Add your email so we can reach you.");
  if (a.side === "leaving") need(a.landlord_ok, "landlord_ok", "Tick this to carry on.");
  need(a.terms_ok, "terms_ok", "Tick this to send it.");
  return out;
}

function clearErr(box) {
  box.classList.remove("bad"); box.querySelector(":scope > .err")?.remove();
  all("[aria-invalid]", box).forEach(i => { i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); });
}
function showErr(field, msg) {
  const box = form.querySelector(`[data-field="${field}"]`);
  if (!box) return null;
  clearErr(box); box.classList.add("bad");
  const p = el("p", "err", msg), i = box.querySelector("input:not([hidden]), select, textarea");
  p.id = "err-" + field; box.append(p);
  i.setAttribute("aria-invalid", "true"); i.setAttribute("aria-describedby", p.id);
  return i;
}

const rooms = a => [BEDS, BATHS].map((list, n) => list.find(x => x[0] === (n ? a.baths : a.beds))[1] + (n && a.baths === "3+" ? " baths" : !n && a.beds === "4+" ? " beds" : "")).join(", ");
function lines(a) {
  const place = { whole: "Whole place", room: "A room", either: "Whole place or room" }[a.place];
  const money = a.budget ? (a.side === "arriving" ? "Up to " : "") + "$" + a.budget.toLocaleString("en-US") + " a month" : "";
  const home = [a.home_area, a.home_city].filter(Boolean).join(", "), cities = (a.cities || []).join(", ");
  const from = a.start && a.end && a.start.slice(0, 4) === a.end.slice(0, 4) ? nice(a.start).split(",")[0] : a.start && nice(a.start);
  const dates = a.start ? (a.end ? from + " to " + nice(a.end) : "From " + from) : a.end ? "Until " + nice(a.end) : "";
  if (a.side === "later") return [a.later_sublet && "Might sublet my place", home, a.later_look && "Might look" + (cities ? " in " + cities : " for a sublet"), a.roughly && { "0-3 months": "Next 3 months" }[a.roughly] || a.roughly];
  return [a.side === "leaving" ? home : cities, a.areas, dates, a.dates_unsure && "Not sure of dates yet", a.flexible && "Dates can move", place, a.details === "ok" && rooms(a), money];
}
function flyer(a, done) {
  const box = el("div", "flyer " + (a.side || "")), sheet = el("div", "sheet"), tabs = el("div", "tabs typed");
  sheet.append(el("h2", "", { leaving: "Leaving", arriving: "Arriving", later: "Later" }[a.side] || "Sublet Club"));
  const text = a.side ? lines(a).filter(Boolean) : ["Someone's leaving", "Someone's arriving", "Free for both"];
  text.forEach(t => sheet.append(el("p", "typed", t)));
  for (let n = 0; n < 7; n++) tabs.append(el("i", n === 4 ? "gone" : done && n === 2 ? "torn" : "", "Sublet club"));
  box.append(sheet, tabs);
  return box;
}

/* One question at a time. The next one opens when this one is answered; optional ones never hold it up.
   A question that has opened stays open, so nothing jumps away while someone edits an earlier answer. */
const opened = new Set();
function steps(a) {
  const missing = new Set(problems(a).map(p => p[0]));
  const now = [a.side, a.later_sublet && "sublet", a.later_look && "look"];
  let open = !!a.side, total = 1, done = a.side ? 1 : 0, fresh = null;
  for (const q of all(".q", $("rest"))) {
    const applies = !q.dataset.show || q.dataset.show.split(" ").some(s => now.includes(s));
    if (applies && open && !opened.has(q)) { opened.add(q); fresh ||= q; }
    q.hidden = !applies || !opened.has(q);
    if (!applies || "optional" in q.dataset) continue;
    const ok = ![q.dataset.field, ...all("[data-field]", q).map(e => e.dataset.field)].some(f => missing.has(f));
    total++; if (ok) done++; else open = false;
  }
  if (open && !opened.has($("finish"))) { opened.add($("finish")); fresh ||= $("finish"); }
  $("finish").hidden = !opened.has($("finish"));
  const pct = Math.round(done / total * 100);
  $("fill").style.width = pct + "%"; $("track").setAttribute("aria-valuenow", pct);
  $("step").textContent = !a.side ? "" : done === total ? "Ready to send" : `${done} of ${total} done`;
  return fresh;
}

function refresh() {
  const a = answers(), side = a.side;
  form.classList.toggle("chosen", !!side); $("rest").hidden = !side;
  all("[data-show]:not(.q)", form).forEach(e => { e.hidden = !e.dataset.show.split(" ").includes(side); });
  $("home-title").textContent = side === "later" ? "Where's your apartment now?" : "Where's your place?";
  $("cities-title").textContent = side === "later" ? "Where would you look?" : "Where do you want to be?";
  $("dates-title").textContent = side === "leaving" ? "When are you away?" : "When do you need it?";
  $("unsure-text").textContent = side === "leaving" ? "I'm not sure yet" : "I'm not entirely sure yet";
  $("unsure-hint").hidden = !a.dates_unsure; $("flexible-row").hidden = !!a.dates_unsure;
  $("place-title").textContent = side === "leaving" ? "What are you subletting?" : "What kind of place?";
  $("notes-title").textContent = side === "leaving" ? "Describe your place" : "Anything else?";
  $("details").hidden = details === "later"; $("later-note").hidden = details !== "later";
  $("details-ok").hidden = details === "ok"; $("details-ok").textContent = details === "later" ? "Add them now" : "Continue"; $("details-later").hidden = details === "later";
  $("budget-title").textContent = side === "leaving" ? "Rent a month" : "The most you'd pay a month";
  const otherCity = !!form.querySelector(`[name="city"][value="${OTHER}"]:checked`);
  $("cities_other").hidden = !otherCity; $("home_city_other").hidden = val("home_city") !== OTHER;
  val("home_city") === "New York" ? $("home_area").setAttribute("list", "nyc") : $("home_area").removeAttribute("list");
  $("end").min = plus(a.start || $("start").min, 1);
  const n = a.start && a.end ? days(a.start, a.end) : 0;
  $("count").textContent = n > 0 ? `${n} ${n === 1 ? "day" : "days"}` : "";
  $("flyer-wide").replaceChildren(flyer(a)); $("flyer-phone").replaceChildren(flyer(a));
  return steps(a);
}

form.addEventListener("input", e => { const b = e.target.closest("[data-field]"); if (b) clearErr(b); $("fail").hidden = true; if (e.target.name === "side") opened.clear(); const next = refresh(); if (next && /^(radio|checkbox|date|select-one)$/.test(e.target.type)) show(next); });
form.addEventListener("change", e => {
  if (e.target.name === "side") { all("[data-field]", form).forEach(clearErr); }
  if (e.target.id === "budget") { const n = parseInt(val("budget").replace(/[^\d.]/g, ""), 10); if (n) e.target.value = n.toLocaleString("en-US"); }
  refresh();
});

const show = next => next?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
function choose(v) { details = v; clearErr($("details-title").parentElement); show(refresh()); }
$("details-ok").addEventListener("click", () => choose(details === "later" ? "" : "ok"));
$("details-later").addEventListener("click", () => choose("later"));

let sending = false;
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (sending || !picked("side")) return;
  const a = answers(), bad = problems(a).filter(([f]) => !form.querySelector(`[data-field="${f}"]`).closest("[hidden]")); // Enter can submit early: only mark what is on screen
  all("[data-field]", form).forEach(clearErr); $("fail").hidden = true;
  if (bad.length) { const first = bad.map(([f, m]) => showErr(f, m))[0]; first?.focus({ preventScroll: true }); first?.closest("[data-field]").scrollIntoView({ block: "center" }); return; }
  sending = true; $("send").disabled = true; $("send").textContent = "Sending…";
  let msg = "That didn't save. Your answers are still here, so try again. If it keeps failing, message @thesubletclub on Instagram.";
  try {
    const r = await fetch(API + "/api/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...a, details: undefined }), signal: AbortSignal.timeout(20000) });
    const j = await r.json();
    if (r.ok && j.ok) {
      const failed = j.place && !a.details_later ? await sendPhotos(photos, j.place, t => { $("send").textContent = t; }) : 0;
      return finish(a, j.place, failed);
    }
    const i = j.field && showErr(j.field, j.error);
    if (i) { i.focus(); return; }
    if (r.status === 429) msg = j.error;
    $("fail").textContent = msg; $("fail").hidden = false;
  } catch { $("fail").textContent = msg; $("fail").hidden = false; }
  finally { sending = false; $("send").disabled = false; $("send").textContent = "Send it to Sublet Club"; }
});

function finish(a, place, failed) {
  $("done-title").textContent = `Got it, ${a.name.split(/\s+/)[0]}.`;
  $("done-text").textContent = a.side === "later" ? "You're on the list for later. When your plans firm up, come back and send your dates."
    : "If we find someone who fits, we'll email you both before we share your details.";
  $("own").hidden = !place;
  if (place) {
    $("own-link").href = new URL("add.html#t=" + place, location.href).href;
    $("own-text").textContent = failed ? `${failed} ${failed === 1 ? "photo" : "photos"} didn't send. Your sign-up is saved. Use your own link to try them again.`
      : a.details_later ? "Here's your own link to add beds, baths and photos. Keep it somewhere safe." : "To change the details or photos later, keep your own link.";
  }
  $("flyer-done").replaceChildren(flyer(a, true));
  $("page").hidden = $("progress").hidden = true; $("done").hidden = false; scrollTo(0, 0); $("done").focus({ preventScroll: true });
}
$("own-copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("own-link").href); $("own-copy").textContent = "Copied"; } catch { $("own-copy").textContent = "Press and hold the link to copy it"; }
});
$("again").addEventListener("click", () => {
  const keep = ["name", "email", "contact"].map(id => [id, $(id).value]);
  form.reset(); photos.clear(); details = ""; $("own-copy").textContent = "Copy the link"; keep.forEach(([id, v]) => { $(id).value = v; });
  $("done").hidden = true; $("page").hidden = $("progress").hidden = false; opened.clear(); refresh(); scrollTo(0, 0);
});
refresh();
