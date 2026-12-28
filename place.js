"use strict";
/* Shared by the form (app.js) and the add-them-later page (add.js): beds, baths and photos of someone's place. */
const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "" : "https://subletapi.vibingcode.com";
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const BEDS = [["Studio", "Studio"], ["1", "1 bed"], ["2", "2 beds"], ["3", "3 beds"], ["4+", "4 or more"]];
const BATHS = [["1", "1 bath"], ["1.5", "1.5 baths"], ["2", "2 baths"], ["3+", "3 or more"]];
const MAX_PHOTOS = 10;

function chips(box, name, options, start) {
  for (const [value, label] of options) {
    const l = el("label", "chip"), i = el("input");
    i.type = "radio"; i.name = name; i.value = value; i.defaultChecked = value === start;
    l.append(i, el("span", "", label)); box.append(l);
  }
}

/* Every photo is redrawn smaller as a JPEG on the person's own device, which also drops the location a phone saves inside it. */
async function shrink(file) {
  const pic = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1600 / Math.max(pic.width, pic.height)), c = document.createElement("canvas");
  c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0, c.width, c.height); pic.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("photo")), "image/jpeg", .82));
}

/* The photo box: pick, preview, remove. items = [{ url, blob } new, or { url, id } already saved]. */
function photoBox(box, onRemoveSaved) {
  const items = [], grid = el("div", "photos"), pick = el("label", "pick"), input = el("input"), word = el("span", "", "Add photos"), note = el("p", "hint");
  input.type = "file"; input.accept = "image/*"; input.multiple = true; note.setAttribute("role", "status");
  pick.append(input, word); box.append(grid, pick, note);
  const api = { items, ready: Promise.resolve(), draw, clear() { items.splice(0).forEach(x => URL.revokeObjectURL(x.url)); note.textContent = ""; draw(); } };
  function draw() {
    grid.replaceChildren(...items.map((x, n) => {
      const f = el("figure"), i = el("img"), b = el("button", "", "Remove");
      i.src = x.url; i.alt = `Photo ${n + 1}`; b.type = "button"; b.setAttribute("aria-label", `Remove photo ${n + 1}`);
      b.onclick = async () => {
        if (x.id && !await onRemoveSaved(x.id)) { note.textContent = "That didn't remove. Try again."; return; }
        items.splice(items.indexOf(x), 1); URL.revokeObjectURL(x.url); note.textContent = ""; draw();
      };
      f.append(i, b); return f;
    }));
    word.textContent = items.length ? "Add more photos" : "Add photos"; pick.hidden = items.length >= MAX_PHOTOS;
  }
  input.onchange = () => {
    const files = [...input.files]; input.value = "";
    api.ready = api.ready.then(async () => {
      let failed = 0, extra = 0;
      note.textContent = "Getting your photos ready…";
      for (const f of files) {
        if (items.length >= MAX_PHOTOS) { extra++; continue; }
        try { const blob = await shrink(f); items.push({ blob, url: URL.createObjectURL(blob) }); draw(); } catch { failed++; }
      }
      note.textContent = [failed && `${failed} ${failed === 1 ? "file" : "files"} couldn't be opened. Try a JPG or PNG.`, extra && `${MAX_PHOTOS} photos is the most.`].filter(Boolean).join(" ");
    });
  };
  draw();
  return api;
}

/* Send the new photos one at a time. Returns how many didn't make it; those stay in the box. */
async function sendPhotos(box, token, say) {
  await box.ready;
  const todo = box.items.filter(x => !x.id); let failed = 0;
  for (const [n, x] of todo.entries()) {
    say(`Sending photo ${n + 1} of ${todo.length}…`);
    try {
      const r = await fetch(API + "/api/photos", { method: "POST", headers: { "X-Place": token, "Content-Type": "image/jpeg" }, body: x.blob, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error("photo");
      x.id = (await r.json()).id;
    } catch { failed++; }
  }
  return failed;
}
