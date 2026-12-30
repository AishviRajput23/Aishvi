/* Journal: moments and photos that sort themselves into the days of the trip. */
(() => {
  /* ---------- photos live in IndexedDB, which has far more room than localStorage ---------- */
  let photos = [], db = null, mood = "Peaceful", waiting = [];
  const ready = new Promise((done) => {
    try {
      const r = indexedDB.open("voyni-photos", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
      r.onsuccess = () => { db = r.result; done(); };
      r.onerror = () => done();
    } catch { done(); }
  });
  const store = (mode) => db.transaction("photos", mode).objectStore("photos");
  window.loadPhotos = async function () {
    await ready;
    if (db) photos = await new Promise((ok) => { const r = store("readonly").getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); });
    window.renderJournal(); renderToday();
  };
  window.clearPhotos = async function () { photos = []; await ready; if (db) await new Promise((ok) => { const r = store("readwrite").clear(); r.onsuccess = r.onerror = ok; }); };
  window.photoFor = (day) => photos.find((p) => p.day === day)?.src;
  window.putPhoto = (p) => { photos.push(p); if (db) try { store("readwrite").put(p); } catch { /* kept until you close Voyni */ } };

  /* the date inside a JPEG (EXIF), or the file's own date */
  async function takenOn(file) {
    try {
      const v = new DataView(await file.slice(0, 131072).arrayBuffer());
      if (v.getUint16(0) === 0xffd8) {
        const text = new TextDecoder("latin1").decode(v.buffer);
        const dates = [...text.matchAll(/((?:19|20)\d\d):([01]\d):([0-3]\d) \d\d:\d\d:\d\d/g)];
        if (dates.length) { const d = dates[dates.length > 1 ? 1 : 0]; return `${d[1]}-${d[2]}-${d[3]}`; } // the second date is when it was taken
      }
    } catch { /* not a photo with a date inside */ }
    return dayKey(new Date(file.lastModified || Date.now()));
  }
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = h("canvas", { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.82);
    } finally { URL.revokeObjectURL(url); }
  }
  async function addPhotos(files, day) {
    const days = new Set(); let bad = 0;
    for (const f of files) {
      try { const p = { id: Date.now() + "-" + Math.random().toString(36).slice(2), day: day || (await takenOn(f)), src: await shrink(f) }; window.putPhoto(p); days.add(p.day); } catch { bad++; }
    }
    return { n: files.length - bad, bad, days: days.size };
  }
  $("#bulk-photos").addEventListener("change", async (e) => {
    const files = [...e.target.files]; e.target.value = "";
    if (!files.length) return;
    $("#photo-note").textContent = "Sorting your photos…";
    const r = await addPhotos(files);
    $("#photo-note").textContent = `${r.n} ${r.n === 1 ? "photo" : "photos"} sorted into ${r.days} ${r.days === 1 ? "day" : "days"}.` + (r.bad ? ` ${r.bad} couldn't be opened.` : "");
    renderAll();
  });

  /* ---------- the trail: one stop per day, newest first ---------- */
  window.renderJournal = function () {
    const t = trip(), byDay = {};
    const slot = (k) => (byDay[k] = byDay[k] || { moments: [], shots: [] });
    state.memories.forEach((m, i) => slot(dayKey(new Date(m.date))).moments.push([m, i]));
    photos.forEach((p) => slot(p.day).shots.push(p));
    const keys = Object.keys(byDay).sort().reverse();
    $("#journal-sub").textContent = `${t.place}, from ${nice(t.start)}`;
    $("#journal-title").textContent = keys.length ? "Your story so far" : "Your story starts here";
    $("#trail").replaceChildren(...(keys.length ? keys.map((k) => {
      const { moments, shots } = byDay[k], n = daysBetween(t.start, k) + 1, first = shots.slice(0, 5);
      const spent = state.expenses.filter((e) => t.when(e) === k).reduce((a, e) => a + e.amount, 0);
      return h("article", { class: "tday" }, h("h2", {}, n < 1 ? "Before the trip" : n > t.days ? "After the trip" : k === dayKey() ? `Day ${n}, today` : `Day ${n}`),
        h("p", {}, nice(k, true) + (spent ? `, ${rupees(spent)} spent` : "")),
        first.length ? h("div", { class: "shots n" + first.length }, ...first.map((p) => h("button", { "aria-label": "Open photo from " + nice(k), onclick: () => view(p) }, h("img", { src: p.src, alt: p.alt || "", loading: "lazy" })))) : null,
        shots.length > 5 ? h("p", {}, `and ${shots.length - 5} more`) : null,
        ...moments.map(([m, i]) => h("div", { class: "moment" }, icon("m-" + m.mood.toLowerCase()), h("p", {}, m.text), h("button", { class: "icon-btn", "aria-label": "Delete this moment", onclick: () => { state.memories.splice(i, 1); save(); renderAll(); toast("Deleted"); } }, icon("i-bin")))));
    }) : [h("p", { class: "none" }, "One line a day is enough. Write what you'd tell a friend tonight.")]));
  };
  function view(p) {
    $("#photo-big").src = p.src; $("#photo-big").alt = p.alt || "Photo from " + nice(p.day);
    $("#photo-del").onclick = () => { photos = photos.filter((x) => x !== p); if (db) store("readwrite").delete(p.id); closeSheets(); renderAll(); };
    openSheet("photo-view");
  }

  /* ---------- adding a moment ---------- */
  function drawMood() { moodRow($("#moment-moods"), (m) => { mood = m; drawMood(); }, mood); $("#uneasy-note").hidden = mood !== "Uneasy"; }
  function openMoment(m) { mood = m || "Peaceful"; waiting = []; $("#moment-form").reset(); $("#moment-count").textContent = "Add photos"; drawMood(); openSheet("moment-sheet"); }
  $("#add-moment").addEventListener("click", () => openMoment());
  $("#uneasy-help").addEventListener("click", () => { closeSheets(); openSheet("help"); });
  $("#moment-photos").addEventListener("change", (e) => { waiting = [...e.target.files]; $("#moment-count").textContent = waiting.length ? `${waiting.length} ${waiting.length === 1 ? "photo" : "photos"} added` : "Add photos"; });
  $("#moment-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("#moment-text").value.trim();
    if (!text) return;
    state.memories.unshift({ text, mood, date: new Date().toISOString() });
    save(); closeSheets();
    if (waiting.length) await addPhotos(waiting, dayKey());
    renderAll(); go("journal"); toast("Kept");
  });
  moodRow($("#today-moods"), openMoment);
})();
