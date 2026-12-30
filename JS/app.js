/* Voyni core: saved data, moving between screens, Today and You.
   Load order: scene, app, leaflet, nearby, help, money, journal, start. */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

/* build an element: h("li", { class: "x", onclick: fn }, "text", child) */
function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (v == null || v === false) return;
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  });
  n.append(...kids.filter((k) => k != null));
  return n;
}
function icon(id, box) {
  const NS = "http://www.w3.org/2000/svg";
  const s = document.createElementNS(NS, "svg"), u = document.createElementNS(NS, "use");
  if (id.startsWith("m-")) s.setAttribute("viewBox", "0 0 32 32");
  u.setAttribute("href", "#" + id);
  s.append(u);
  return box ? h("span", { class: "ico" }, s) : s;
}

/* ---------- dates (always the traveller's own day, never UTC) ---------- */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 86400000);
const nice = (k, long) => fromKey(k).toLocaleDateString("en-IN", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });
const rupees = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

/* ---------- travel styles: colour, greeting and which places come first ---------- */
const STYLES = {
  spirit:  { name: "Free Spirit", line: "I decide as I go", color: "#F5A623", icon: "i-near", hello: (n) => `Where to today, ${n}?` },
  calm:    { name: "Calm Wanderer", line: "Slow, quiet, unhurried", color: "#C2B2F4", icon: "i-calm-place", hello: (n, p) => `Good ${p}, ${n}.` },
  careful: { name: "Careful Explorer", line: "I like knowing what's next", color: "#86CBF2", icon: "i-help", hello: (n) => `You've got this, ${n}.` },
  social:  { name: "Social Spark", line: "People are the point", color: "#FFA08C", icon: "i-food", hello: (n) => `Who will you meet, ${n}?` }
};
const MOODS = ["Peaceful", "Curious", "Grounded", "Joyful", "Uneasy"];

/* ---------- saved data ---------- */
const KEY = "voyni";
function tidy(s) {
  s = s && typeof s === "object" ? s : {};
  s.expenses = s.expenses || [];
  s.memories = s.memories || [];
  s.contacts = s.contacts || [];
  s.medical = s.medical || {};
  s.settings = Object.assign({ reminders: true, mood: false, dim: true }, s.settings);
  if (s.profile && !s.trip) s.trip = { place: "Rishikesh", start: dayKey(), days: 5, budget: 2000 }; // from an older version of Voyni
  return s;
}
let state;
try { state = tidy(JSON.parse(localStorage.getItem(KEY))); } catch { state = tidy(null); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast("This device is out of space, so that wasn't saved."); } };

/* ---------- the trip, in numbers ---------- */
function trip() {
  const t = state.trip || { place: "", start: dayKey(), days: 1, budget: 0 };
  const now = dayKey(), day = daysBetween(t.start, now) + 1;
  const when = (e) => (e.date ? dayKey(new Date(e.date)) : t.start);
  const spent = state.expenses.reduce((a, e) => a + e.amount, 0);
  const today = state.expenses.filter((e) => when(e) === now).reduce((a, e) => a + e.amount, 0);
  const live = day >= 1 && day <= t.days;
  const daysLeft = Math.max(1, t.days - day + 1);
  const allowance = Math.max(0, t.budget - (spent - today)) / daysLeft;
  return { ...t, day, live, spent, today, left: t.budget - spent, allowance, leftToday: allowance - today, when, daysLeft };
}

/* ---------- moving around ---------- */
let lastTab = "today";
function go(id) {
  if (id !== "you") lastTab = id;
  $$(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
  $$(".nav [data-go]").forEach((b) => {
    b.classList.toggle("on", b.dataset.go === id);
    b.dataset.go === id ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  });
  document.getElementById(id).scrollTop = 0;
  if (id === "nearby") window.openNearby();
}
const openSheet = (id) => { const d = document.getElementById(id); if (!d.open) d.showModal(); return d; };
const closeSheets = () => $$("dialog[open]").forEach((d) => d.close());

let toastTimer;
function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}

document.addEventListener("click", (e) => {
  const to = e.target.closest("[data-go]"), sheet = e.target.closest("[data-sheet]"), shut = e.target.closest("[data-close]");
  if (to) go(to.dataset.go);
  if (sheet) {
    if (sheet.dataset.sheet === "trip-sheet") fillTrip();
    if (sheet.dataset.sheet === "medical-sheet") fillMedical();
    openSheet(sheet.dataset.sheet);
  }
  if (shut) shut.closest("dialog").close();
  if (e.target.matches("dialog.sheet, dialog.photo")) { // a tap outside the sheet closes it
    const r = e.target.getBoundingClientRect();
    if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) e.target.close();
  }
});
$("#you-back").addEventListener("click", () => go(lastTab));

/* ---------- a row of five faces ---------- */
function moodRow(box, onPick, picked) {
  box.replaceChildren(...MOODS.map((m) => h("button", { type: "button", class: "mood", "aria-pressed": picked ? String(m === picked) : null, onclick: () => onPick(m) }, icon("m-" + m.toLowerCase()), m)));
}

/* ---------- look: sky, colour, night ---------- */
function paintLook() {
  const hour = new Date().getHours() + new Date().getMinutes() / 60, t = trip();
  const style = STYLES[state.profile?.type] || STYLES.spirit;
  const root = document.documentElement;
  root.style.setProperty("--accent", style.color);
  root.toggleAttribute("data-dark", !!state.settings.dim && (hour >= 19.5 || hour < 6));
  const view = { hour, day: Math.max(0, Math.min(t.day, t.days)), days: t.days, bag: style.color };
  $("#hero-scene").innerHTML = scene({ ...view, id: "hero" });
  $("#hero").classList.toggle("on-dark", skyIsDark(hour));
  if (matchMedia("(min-width: 640px)").matches) $("#backdrop").innerHTML = scene({ ...view, id: "back" });
  $("meta[name=theme-color]").content = skyTop(hour);
}

/* ---------- Today ---------- */
function renderToday() {
  const t = trip(), hour = new Date().getHours(), name = state.profile?.name || "traveller";
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const style = STYLES[state.profile?.type] || STYLES.calm;
  $("#hello").textContent = hour >= 20 || hour < 5 ? `Winding down, ${name}?` : style.hello(name, part);
  $("#trip-line").textContent = t.live ? `Day ${t.day} of ${t.days} in ${t.place}` : t.day < 1 ? `${t.place} in ${1 - t.day} ${t.day === 0 ? "day" : "days"}` : `${t.place}, all ${t.days} days done`;

  const over = t.live && t.leftToday < 0;
  $("#today-left").textContent = rupees(t.live ? Math.abs(t.leftToday) : t.left);
  $("#today-cap").textContent = !t.live ? `left of ${rupees(t.budget)}` : over ? "over today's share. Tomorrow adjusts by itself." : `to spend today, ${rupees(Math.max(0, t.left))} for the whole trip`;
  $("#today-meter").style.width = Math.min(100, t.live ? (t.today / (t.allowance || 1)) * 100 : (t.spent / (t.budget || 1)) * 100) + "%";
  $(".today-money .meter").classList.toggle("over", over);

  const a = window.areaRead;
  $("#area-row").replaceChildren(icon(a ? { calm: "i-check", okay: "i-check", careful: "i-care", unknown: "i-ask" }[a.level] : "i-near", true),
    h("span", {}, h("b", {}, a ? a.title : "How does this area feel?"), h("small", {}, a ? (a.example ? "Example reading" : `Checked at ${a.at}`) : "Take a look around you")), icon("i-next"));

  const nudge = $("#today-nudge");
  nudge.replaceChildren();
  if (state.settings.reminders && !state.checkin && t.live && (hour >= 18 || hour < 4)) {
    nudge.append(h("div", { class: "nudge" }, h("p", {}, "Heading out after dark? Voyni can check on you."), h("button", { class: "btn", onclick: () => window.setCheckin(30) }, "In 30 min")));
  }

  const m = state.memories[0], box = $("#last-moment");
  box.hidden = !m;
  if (m) {
    const shot = window.photoFor ? window.photoFor(dayKey(new Date(m.date))) : null;
    box.classList.toggle("solo", !shot);
    box.replaceChildren(...[shot ? h("img", { src: shot, alt: "" }) : null, h("span", {}, h("p", {}, m.text), h("small", {}, `${m.mood}, ${nice(dayKey(new Date(m.date)))}`))].filter(Boolean));
  }
}

/* ---------- You ---------- */
function renderYou() {
  const t = trip(), name = state.profile?.name || "Traveller", style = STYLES[state.profile?.type];
  $$("[data-initial]").forEach((n) => (n.textContent = name[0].toUpperCase()));
  $("#you-title").textContent = name;
  $("#you-sub").textContent = style ? style.name : "";
  $("#demo-note").hidden = !state.demo;
  $("#trip-row").replaceChildren(h("b", {}, `${t.place}, ${t.days} days`), h("small", {}, `From ${nice(t.start)} with ${rupees(t.budget)}`));
  const med = Object.values(state.medical).filter(Boolean).length;
  $("#medical-row").replaceChildren(h("b", {}, "Emergency card"), h("small", {}, med ? "Shows on the SOS screen" : "Blood group, allergies, where you're staying"));
  $("#people").replaceChildren(...(state.contacts.length ? state.contacts.map((c, i) => h("li", {}, icon("i-call", true), h("span", { class: "grow" }, h("b", {}, c.name), h("small", {}, c.phone)),
    h("button", { class: "icon-btn", "aria-label": "Remove " + c.name, onclick: () => { state.contacts.splice(i, 1); save(); renderAll(); } }, icon("i-bin"))))
    : [h("li", { class: "empty" }, "No one yet. SOS works best with at least one person here.")]));
  stylePicker($("#style-pick"), state.profile?.type, (k) => { state.profile.type = k; save(); renderAll(); window.redrawPlaces(); });
  $$("[data-key]").forEach((b) => (b.checked = !!state.settings[b.dataset.key]));
}
function stylePicker(box, current, onPick) {
  box.replaceChildren(...Object.entries(STYLES).map(([k, s]) => {
    const b = h("button", { type: "button", class: "style", "aria-pressed": String(k === current), onclick: () => onPick(k) }, icon(s.icon), h("b", {}, s.name), h("small", {}, s.line));
    b.style.setProperty("--c", s.color);
    return b;
  }));
}

function renderAll() {
  paintLook();
  renderToday();
  renderYou();
  window.renderMoney?.();
  window.renderJournal?.();
  window.renderCallers?.();
}

$$("[data-key]").forEach((b) => b.addEventListener("change", () => { state.settings[b.dataset.key] = b.checked; save(); paintLook(); renderToday(); }));

function fillTrip() {
  const t = trip();
  $("#t-name").value = state.profile?.name || ""; $("#t-place").value = t.place; $("#t-start").value = t.start; $("#t-days").value = t.days; $("#t-budget").value = t.budget;
}
$("#trip-form").addEventListener("submit", (e) => {
  e.preventDefault();
  state.profile.name = $("#t-name").value.trim() || state.profile.name;
  state.trip = { place: $("#t-place").value.trim(), start: $("#t-start").value, days: Number($("#t-days").value), budget: Number($("#t-budget").value) };
  save(); renderAll(); closeSheets(); toast("Trip saved");
});

const MED = { blood: "#md-blood", allergy: "#md-allergy", meds: "#md-meds", stay: "#md-stay" };
function fillMedical() { Object.entries(MED).forEach(([k, s]) => ($(s).value = state.medical[k] || "")); }
$("#medical-form").addEventListener("submit", (e) => {
  e.preventDefault();
  Object.entries(MED).forEach(([k, s]) => (state.medical[k] = $(s).value.trim()));
  save(); renderAll(); closeSheets(); toast("Emergency card saved");
});

async function wipe() {
  state = tidy(null);
  try { localStorage.removeItem(KEY); } catch { /* storage is off */ }
  await window.clearPhotos();
  window.areaRead = null;
  window.resetNearby();
  closeSheets(); renderAll(); go("today"); window.openStart();
}
$("#erase").addEventListener("click", () => openSheet("erase-sheet"));
$("#erase-yes").addEventListener("click", wipe);
$("#end-demo").addEventListener("click", wipe);

/* keep the sky honest while the app stays open */
setInterval(() => { if (!document.hidden) { paintLook(); renderToday(); } }, 5 * 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && state.profile) { paintLook(); renderToday(); } });
