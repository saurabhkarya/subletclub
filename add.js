"use strict";
/* Opened from someone's own link: add.html#t=<token>. */
const token = (location.hash.match(/^#t=([\w-]{24,})$/) || [])[1] || "", mine = { "X-Place": token }, form = $("form");
const photos = photoBox($("photos"), async id => { const r = await fetch(`${API}/api/photos/${id}`, { method: "DELETE", headers: mine }).catch(() => null); return !!r && (r.ok || r.status === 404); });

(async () => {
  if (!token) { $("where").textContent = "Open this page with the link you got after sending the form."; return; }
  let p;
  try {
    const r = await fetch(API + "/api/place", { headers: mine });
    if (r.status === 401) { $("where").textContent = "This link doesn't work any more."; return; }
    if (!r.ok) throw new Error("load");
    p = await r.json();
  } catch { $("where").textContent = "That didn't load. Refresh to try again."; return; }
  chips($("beds"), "beds", BEDS, p.beds || "1"); chips($("baths"), "baths", BATHS, p.baths || "1");
  $("where").textContent = `${p.home_area}, ${p.home_city}`; $("notes").value = p.notes; form.hidden = false;
  for (const id of p.photos) {
    const r = await fetch(`${API}/api/photos/${id}`, { headers: mine }).catch(() => null);
    if (r?.ok) { photos.items.push({ id, url: URL.createObjectURL(await r.blob()) }); photos.draw(); }
  }
})();

form.addEventListener("input", () => { $("saved").textContent = ""; $("fail").hidden = true; });
form.addEventListener("submit", async e => {
  e.preventDefault();
  if ($("send").disabled) return;
  $("send").disabled = true; $("fail").hidden = true; $("saved").textContent = ""; $("send").textContent = "Saving…";
  let bad = "That didn't save. Try again.";
  try {
    const r = await fetch(API + "/api/place", { method: "POST", headers: { ...mine, "Content-Type": "application/json" }, body: JSON.stringify({ beds: form.beds.value, baths: form.baths.value, notes: $("notes").value }), signal: AbortSignal.timeout(20000) });
    if (r.ok) {
      const failed = await sendPhotos(photos, token, t => { $("send").textContent = t; });
      bad = failed ? `Saved, but ${failed} ${failed === 1 ? "photo" : "photos"} didn't send. Try again.` : "";
    }
  } catch { /* bad already says it */ }
  if (bad) { $("fail").textContent = bad; $("fail").hidden = false; } else $("saved").textContent = "Saved. You can come back to this link any time.";
  $("send").disabled = false; $("send").textContent = "Save";
});
