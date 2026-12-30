/* Money: what's left, day by day, and three ways to add spending. Nothing is added until you confirm it. */
(() => {
  const CATS = {
    food: ["Food", /chai|tea|coffee|caf|restaurant|food|lunch|dinner|breakfast|thali|dosa|momo|snack|juice|lassi|swiggy|zomato|bakery|dhaba|water/i],
    stay: ["Stay", /hostel|hotel|stay|room|homestay|zostel|airbnb|oyo|camp|dorm/i],
    travel: ["Getting around", /auto|cab|taxi|uber|ola|rapido|bus|train|irctc|metro|flight|petrol|scooter|rickshaw|ferry|boat|ticket to/i],
    fun: ["Things to do", /raft|trek|museum|entry|tour|class|yoga|movie|bungee|kayak|activity|ticket/i],
    other: ["Everything else", /$^/]
  };
  const guess = (name) => Object.keys(CATS).find((k) => CATS[k][1].test(name)) || "other";
  const catOf = (e) => (CATS[e.cat] ? e.cat : guess(e.name));

  window.renderMoney = function () {
    const t = trip(), over = t.left < 0;
    $("#money-place").textContent = t.place;
    $("#money-title").textContent = rupees(Math.abs(t.left)) + (over ? " over" : " left");
    $("#money-sub").textContent = t.live ? `About ${rupees(t.allowance)} a day for ${t.daysLeft} ${t.daysLeft === 1 ? "day" : "days"}` : `${rupees(t.spent)} spent of ${rupees(t.budget)}`;

    /* one column per day, up to ten around today */
    const from = Math.max(0, Math.min(t.days - 10, t.day - 7)), keys = Array.from({ length: Math.min(10, t.days) }, (_, i) => addDays(t.start, from + i));
    const totals = keys.map((k) => state.expenses.filter((e) => t.when(e) === k).reduce((a, e) => a + e.amount, 0));
    const top = Math.max(...totals, t.allowance, 1), now = dayKey();
    $("#days-chart").replaceChildren(...keys.map((k, i) => {
      const ahead = k > now, v = ahead ? t.allowance : totals[i], pct = (v / top) * 80;
      const bar = h("i"), num = h("span", {}, !ahead && v ? (v >= 1000 ? "₹" + (v / 1000).toFixed(1) + "k" : rupees(v)) : "");
      bar.style.height = pct + "%"; num.style.bottom = pct + "%";
      return h("div", { class: "day" + (k === now ? " now" : ahead ? " ahead" : "") }, h("div", { class: "col" }, bar, num), k === now ? "Today" : String(fromKey(k).getDate()));
    }));
    $("#days-chart").setAttribute("role", "img");
    $("#days-chart").setAttribute("aria-label", keys.map((k, i) => (k > now ? "" : `${nice(k)} ${rupees(totals[i])}`)).filter(Boolean).join(", "));

    const sums = Object.keys(CATS).map((k) => [k, state.expenses.filter((e) => catOf(e) === k).reduce((a, e) => a + e.amount, 0)]).filter((c) => c[1]).sort((a, b) => b[1] - a[1]);
    $("#cats").replaceChildren(...(sums.length ? sums.map(([k, v]) => {
      const fill = h("i"); fill.style.width = (v / t.spent) * 100 + "%";
      return h("div", { class: "cat" }, icon("i-" + k, true), h("b", {}, CATS[k][0]), h("span", { class: "amt" }, rupees(v)), h("span", { class: "meter" }, fill));
    }) : [h("p", { class: "small" }, "Your first spend will show up here.")]));

    const list = state.expenses.map((e, i) => [e, i]).sort((a, b) => (t.when(b[0]) > t.when(a[0]) ? 1 : t.when(b[0]) < t.when(a[0]) ? -1 : a[1] - b[1]));
    $("#expenses").replaceChildren(...(list.length ? list.map(([e, i]) => h("li", {}, icon("i-" + catOf(e), true), h("span", { class: "grow" }, h("b", {}, e.name), h("small", {}, nice(t.when(e)) + (e.source ? ", " + e.source : ""))), h("span", { class: "amt" }, rupees(e.amount)),
      h("button", { class: "icon-btn", "aria-label": "Delete " + e.name, onclick: () => { state.expenses.splice(i, 1); save(); renderAll(); toast("Deleted"); } }, icon("i-bin"))))
      : [h("li", { class: "empty" }, "Nothing yet.")]));
  };

  /* ---------- the one place spending is added ---------- */
  let cat = "food", chosen = false, source = "";
  function drawCats() { $("#spend-cats").replaceChildren(...Object.entries(CATS).map(([k, c]) => h("button", { type: "button", class: "chip", "aria-pressed": String(k === cat), onclick: () => { cat = k; chosen = true; drawCats(); } }, c[0]))); }
  function openSpend({ name = "", amount = "", cur = "INR", from = "" } = {}) {
    closeSheets();
    source = from; chosen = false; cat = name ? guess(name) : "food";
    $("#spend-title").textContent = from ? "Is this right?" : "Add spending";
    $("#spend-name").value = name;
    $("#spend-amount").value = cur === "INR" ? amount : "";
    const twin = name && state.expenses.some((e) => e.name === name && e.amount === amount && Date.now() - new Date(e.date || 0) < 60000);
    const note = cur !== "INR" ? `You paid ${amount} ${cur}. How much was that in rupees?` : twin ? "You added this same payment a moment ago." : from ? `Found in ${from}.` : "";
    $("#spend-note").textContent = note; $("#spend-note").hidden = !note;
    drawCats(); openSheet("spend-sheet");
    $(name && cur === "INR" ? "#spend-name" : "#spend-amount").focus();
  }
  $("#add-expense").addEventListener("click", () => openSpend());
  $("#open-import").addEventListener("click", () => openSheet("import-sheet"));
  $("#spend-name").addEventListener("input", (e) => { if (!chosen) { const g = guess(e.target.value); if (g !== "other") { cat = g; drawCats(); } } });
  $("#spend-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = Number($("#spend-amount").value);
    state.expenses.unshift({ name: $("#spend-name").value.trim(), amount, cat, source: source || undefined, date: new Date().toISOString() });
    save(); renderAll(); closeSheets(); go("money"); toast(`${rupees(amount)} added`);
  });

  /* ---------- reading "Rs.180 spent at…" ---------- */
  const SIGNS = [["₹", "INR"], ["rs", "INR"], ["inr", "INR"], ["$", "USD"], ["usd", "USD"], ["€", "EUR"], ["eur", "EUR"], ["£", "GBP"], ["gbp", "GBP"]];
  function readAmount(raw) {
    const s = String(raw || ""), m = s.match(/\d[\d,]*(?:\.\d+)?/);
    if (!m) return null;
    const amount = parseFloat(m[0].replace(/,/g, ""));
    if (!(amount > 0) || amount > 1e7) return null;
    const near = s.slice(Math.max(0, m.index - 4), m.index + m[0].length + 4).toLowerCase();
    return { amount, cur: (SIGNS.find(([x]) => near.includes(x)) || [0, "INR"])[1] };
  }
  const neat = (s) => { s = s.replace(/\s+\d{3,}$/, "").replace(/[\s.,;:-]+$/, "").trim(); return s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s; };
  function readBank(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    const money = t.match(/(?:rs\.?|inr|₹|usd|\$|€|£|eur|gbp)\s?\d[\d,]*(?:\.\d+)?/i) || t.match(/\d[\d,]*(?:\.\d+)?\s?(?:rs|inr|usd|eur|gbp)\b/i);
    const hit = money && readAmount(money[0]);
    if (!hit) return null;
    const end = "(?=\\s+(?:on|using|via|ref|avl|bal|with|for)\\b|[.,;]|$)";
    for (const start of ["\\bat\\s+", "\\bwith\\s+", "\\bto\\s+(?:vpa\\s+)?"]) {
      const m = t.match(new RegExp(start + "([A-Za-z0-9&'@.\\- ]{2,40}?)" + end, "i"));
      if (m && m[1].trim().length > 1) return { ...hit, name: neat(m[1]) };
    }
    return { ...hit, name: "Card payment" };
  }
  $("#paste-go").addEventListener("click", () => {
    const hit = readBank($("#paste-text").value), msg = $("#paste-msg");
    msg.hidden = !!hit;
    if (!hit) { msg.textContent = "Voyni couldn't find an amount. Try pasting the whole message."; return; }
    $("#paste-text").value = "";
    openSpend({ ...hit, from: "a bank text" });
  });

  /* ---------- Apple Pay, through an iPhone Shortcut ---------- */
  const site = $("#site-url"), link = $("#link-template");
  site.value = location.protocol === "https:" ? location.origin + location.pathname : "";
  const paint = () => {
    let s = site.value.trim().replace(/[?#].*$/, "");
    if (s && !/\.html$/.test(s)) s = s.replace(/\/+$/, "") + "/app.html";
    link.textContent = (s || "https://YOUR-SITE/app.html") + "?add=[Amount]&name=[Merchant]";
  };
  site.addEventListener("input", paint); paint();
  $("#copy-link").addEventListener("click", async (e) => { try { await navigator.clipboard.writeText(link.textContent); e.target.textContent = "Copied"; } catch { e.target.textContent = "Press and hold the link to copy it"; } });

  window.checkIncoming = function () { // opened by the Shortcut: app.html?add=250&name=Cafe
    const q = new URLSearchParams(location.search);
    if (!q.has("add") || !state.profile) return;
    const hit = readAmount(q.get("add")), name = (q.get("name") || "Card payment").slice(0, 60);
    history.replaceState(null, "", location.pathname); // so a refresh doesn't ask twice
    if (hit) openSpend({ ...hit, name, from: "Apple Pay" });
  };
})();
