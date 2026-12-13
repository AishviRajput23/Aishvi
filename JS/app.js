const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

const userName = () => (state.profile && state.profile.name) || "Traveler";
const TRIP_BUDGET = 2000;

/* ---------- saved data ---------- */
const defaults = {
    expenses: [{ name: "Chai at the ghat", amount: 40 }],
    memories: [{ text: "Watched the aarti alone. Thought I'd feel lonely, but I just felt still.", mood: "Peaceful", date: new Date().toISOString() }],
    settings: { share: true, mood: false, reminders: true }
};

let state;
try { state = JSON.parse(localStorage.getItem("voyni")) || defaults; }
catch { state = defaults; }

state.contacts = state.contacts || [];

const save = () => localStorage.setItem("voyni", JSON.stringify(state));
const rupees = (n) => "₹" + n.toLocaleString("en-IN");

/* ---------- navigation ---------- */
function showScreen(id) {
    const screen = document.getElementById(id);
    $$(".screen").forEach((s) => s.classList.toggle("active", s === screen));
    const tab = screen.dataset.parent || id;
    $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.target === tab));
    window.scrollTo(0, 0);
    if (id === "safety" && window.onSafetyOpen) window.onSafetyOpen();
}

document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) showScreen(go.dataset.go);
});

/* Journey sub-tabs (Memories / Budget). Home cards open them directly. */
function setJourneyView(view) {
    $$(".seg-btn").forEach((x) => x.classList.toggle("active", x.dataset.view === view));
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === view));
}
window.setJourneyView = setJourneyView;

document.addEventListener("click", (e) => {
    const seg = e.target.closest(".seg-btn");
    if (seg) setJourneyView(seg.dataset.view);
    const open = e.target.closest("[data-open]");
    if (open) { showScreen("journey"); setJourneyView(open.dataset.open); }
});
document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-open]")) {
        e.preventDefault();
        e.target.click();
    }
});

/* ---------- rendering ---------- */
function renderHome() {
    const hour = new Date().getHours();
    const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    const name = userName();
    const type = window.travelerType ? window.travelerType() : null;
    const greetings = {
        spirit: ["Hey " + name + ",", "where to today?"],
        social: ["Hello " + name + "!", "Who will you meet today?"],
        careful: ["Good " + part + ",", name + ". We've got you."],
        calm: ["Good " + part + ",", name + "."]
    };
    const [line1, line2] = greetings[type] || greetings.calm;
    const g = $("#greeting");
    g.textContent = line1;
    g.append(document.createElement("br"), line2);
    $("#today").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });

    const spent = state.expenses.reduce((sum, e) => sum + e.amount, 0);
    const pct = Math.min(100, (spent / TRIP_BUDGET) * 100);
    $("#home-left").textContent = rupees(Math.max(0, TRIP_BUDGET - spent));
    $("#home-bar").style.width = pct + "%";

    const last = state.memories[0];
    $("#home-memory").textContent = last ? last.text : "Your first memory will show up here.";
}

function renderMemories() {
    const list = $("#memory-list");
    list.innerHTML = "";
    state.memories.forEach((m) => {
        const card = document.createElement("div");
        card.className = "card";

        const when = document.createElement("p");
        when.className = "label";
        when.textContent = new Date(m.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

        const text = document.createElement("p");
        text.className = "body";
        text.textContent = m.text;

        const chip = document.createElement("span");
        chip.className = "chip " + m.mood.toLowerCase();
        chip.textContent = m.mood;
        chip.classList.add("chip-block");

        card.append(when, text, chip);
        list.append(card);
    });
}

function renderExpenses() {
    const spent = state.expenses.reduce((sum, e) => sum + e.amount, 0);
    $("#spent").textContent = rupees(spent) + " spent";
    $("#budget-bar").style.width = Math.min(100, (spent / TRIP_BUDGET) * 100) + "%";

    const list = $("#expense-list");
    list.innerHTML = "";
    const card = document.createElement("div");
    card.className = "card list";
    state.expenses.forEach((e) => {
        const row = document.createElement("div");
        row.className = "link-row";
        const name = document.createElement("span");
        name.className = "row-name";
        name.textContent = e.name;
        if (e.source) {
            const tag = document.createElement("small");
            tag.textContent = " · " + e.source;
            tag.className = "row-source";
            name.append(tag);
        }
        const amt = document.createElement("strong");
        amt.className = "row-amount";
        amt.textContent = rupees(e.amount);
        row.append(name, amt);
        card.append(row);
    });
    list.append(card);
}

function renderProfile() {
    $("#profile-name").textContent = userName();
    $("#avatar").textContent = userName()[0].toUpperCase();
    const typeName = window.travelerTypeName ? window.travelerTypeName() : "";
    $("#profile-sub").textContent = (typeName ? typeName + " · " : "") + "Rishikesh trip · Day 3";
    $("#retake-note").textContent = (typeName ? typeName + " " : "") + "›";
    $$("[data-key]").forEach((box) => (box.checked = !!state.settings[box.dataset.key]));
}

function renderAll() {
    renderHome();
    renderMemories();
    renderExpenses();
    renderProfile();
}

/* ---------- interactions ---------- */
$("#memory-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.memories.unshift({
        text: $("#memory-text").value.trim(),
        mood: $("#memory-mood").value,
        date: new Date().toISOString()
    });
    save();
    e.target.reset();
    renderAll();
});

$("#expense-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.expenses.unshift({
        name: $("#expense-name").value.trim(),
        amount: Number($("#expense-amount").value)
    });
    save();
    e.target.reset();
    renderAll();
});

$$("[data-key]").forEach((box) =>
    box.addEventListener("change", () => {
        state.settings[box.dataset.key] = box.checked;
        save();
    })
);
$$(".nav-btn").forEach((b) => b.addEventListener("click", () => showScreen(b.dataset.target)));


/* draw everything once when the page loads */
renderAll();
