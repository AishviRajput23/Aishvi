/* Voyni payment tracking.
   Two ways in, both with a "confirm before adding" step:
   1) Apple Pay tap -> iPhone Shortcut opens Voyni with ?add=...&name=...
   2) Paste a bank text / email and Voyni reads the amount and shop. */
(() => {
  const CURRENCY_HINTS = [["₹", "INR"], ["rs", "INR"], ["inr", "INR"], ["$", "USD"], ["usd", "USD"],
                          ["€", "EUR"], ["eur", "EUR"], ["£", "GBP"], ["gbp", "GBP"]];

  /* "$12.50", "₹1,250.00", "Rs. 250", "12.50 USD"  ->  { value, cur } */
  function parseAmount(raw) {
    const s = String(raw || "");
    const m = s.match(/\d[\d,]*(?:\.\d+)?/);
    if (!m) return null;
    const value = parseFloat(m[0].replace(/,/g, ""));
    if (!isFinite(value) || value <= 0 || value > 10000000) return null;
    const near = s.slice(Math.max(0, m.index - 4), m.index + m[0].length + 4).toLowerCase();
    const hint = CURRENCY_HINTS.find(([sym]) => near.includes(sym));
    return { value, cur: hint ? hint[1] : "INR" };
  }

  const nice = (s) => {
    s = s.replace(/\s+\d{3,}$/, "").replace(/[\s.,;:-]+$/, "").trim();
    return s === s.toUpperCase() && /[A-Z]/.test(s)
      ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase())
      : s;
  };

  /* Works on typical Indian bank SMS and US card alerts. You can always edit before saving. */
  function parseBankText(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    const money = t.match(/(?:rs\.?|inr|₹|usd|\$|€|£|eur|gbp)\s?\d[\d,]*(?:\.\d+)?/i)
               || t.match(/\d[\d,]*(?:\.\d+)?\s?(?:rs|inr|usd|eur|gbp)\b/i);
    if (!money) return null;
    const amount = parseAmount(money[0]);
    if (!amount) return null;

    const end = "(?=\\s+(?:on|using|via|ref|avl|bal|with|for)\\b|[.,;]|$)";
    const tries = [
      new RegExp("\\bat\\s+([A-Za-z0-9&'.\\- ]{2,40}?)" + end, "i"),
      new RegExp("\\bwith\\s+([A-Za-z0-9&'.\\- ]{2,40}?)" + end, "i"),
      new RegExp("\\bto\\s+(?:vpa\\s+)?([A-Za-z0-9&'.@\\- ]{2,40}?)" + end, "i")
    ];
    let name = "Card payment";
    for (const re of tries) {
      const m = t.match(re);
      if (m && m[1].trim().length > 1) { name = nice(m[1]); break; }
    }
    return { ...amount, name };
  }

  /* ---------- the confirm sheet ---------- */
  const sheet = $("#pay-sheet");
  let pendingSource = "";

  function recentDuplicate(name, amount) {
    const first = state.expenses[0];
    return !!first && first.name === name && first.amount === amount && first.date &&
           Date.now() - new Date(first.date).getTime() < 60000;
  }

  function openPaySheet({ name, amount, cur, source }) {
    pendingSource = source;
    const foreign = cur !== "INR";
    $("#pay-source").textContent = "Spotted from " + source + ".";
    $("#pay-name").value = name;
    $("#pay-amount-label").textContent = foreign ? "How much was that in ₹?" : "Amount (₹)";
    $("#pay-amount").value = foreign ? "" : amount;
    $("#pay-note").textContent = foreign
      ? "You paid " + amount + " " + cur + ". Voyni budgets in ₹, so please enter the rupee amount."
      : recentDuplicate(name, amount) ? "Heads up: you added this same payment a moment ago." : "";
    sheet.hidden = false;
    setTimeout(() => $(foreign ? "#pay-amount" : "#pay-name").focus(), 50);
  }

  $("#pay-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = Number($("#pay-amount").value);
    const name = $("#pay-name").value.trim() || "Card payment";
    if (!(amount > 0)) { $("#pay-note").textContent = "Please enter the amount in ₹."; return; }
    state.expenses.unshift({ name: name.slice(0, 60), amount, source: pendingSource, date: new Date().toISOString() });
    save();
    sheet.hidden = true;
    renderAll();
    showScreen("journey");
    window.setJourneyView("budget");
  });
  $("#pay-skip").addEventListener("click", () => { sheet.hidden = true; });

  /* ---------- way 1: arrives from an iPhone Shortcut ---------- */
  (function checkIncoming() {
    const q = new URLSearchParams(location.search);
    if (!q.has("add")) return;
    const parsed = parseAmount(q.get("add"));
    const name = (q.get("name") || "Card payment").slice(0, 60);
    history.replaceState(null, "", location.pathname); // so a refresh doesn't ask again
    if (parsed) openPaySheet({ name, amount: parsed.value, cur: parsed.cur, source: "Apple Pay" });
  })();

  /* ---------- way 2: paste a bank alert ---------- */
  $("#paste-go").addEventListener("click", () => {
    const msg = $("#paste-msg");
    const hit = parseBankText($("#paste-text").value);
    if (!hit) { msg.textContent = "I couldn't find an amount. Try pasting the whole message."; msg.classList.add("error"); return; }
    msg.textContent = ""; msg.classList.remove("error");
    $("#paste-text").value = "";
    openPaySheet({ name: hit.name, amount: hit.value, cur: hit.cur, source: "your bank alert" });
  });

  /* ---------- the Shortcut link helper ---------- */
  const siteInput = $("#site-url");
  const linkBox = $("#link-template");
  siteInput.value = /^https:/.test(location.protocol) ? location.origin : "";
  const draw = () => {
    const site = siteInput.value.trim().replace(/\/+$/, "") || "https://YOUR-SITE";
    linkBox.textContent = site + "/?add=[Amount]&name=[Merchant]";
  };
  siteInput.addEventListener("input", draw);
  draw();

  $("#copy-link").addEventListener("click", async () => {
    const msg = $("#link-msg");
    try { await navigator.clipboard.writeText(linkBox.textContent); msg.textContent = "Copied."; msg.classList.remove("error"); }
    catch (err) { msg.textContent = "Press and hold the link above to copy it."; msg.classList.add("error"); }
  });
})();
