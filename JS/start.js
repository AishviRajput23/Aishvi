/* First run: five short steps. The traveller crosses the bridge as you answer,
   so setting up the trip already feels like starting it. Runs last. */
(() => {
  const box = $("#start"), card = $("#start-card");
  let step = 0, bag = "#F5A623", drawn = false, d = {};
  const STEPS = [welcome, who, where, style, person];

  window.openStart = function () {
    d = { name: "", place: "", days: 5, budget: 2000, start: dayKey(), type: "calm", people: 0 };
    step = 0; bag = STYLES.spirit.color; drawn = false;
    box.hidden = false;
    show();
  };

  function show() {
    document.documentElement.style.setProperty("--accent", bag);
    /* draw the valley once, then only move the traveller and re-colour the bag */
    const next = document.createElement("div");
    next.innerHTML = scene({ hour: new Date().getHours(), day: step + 1, days: 5, bag, id: "first" });
    if (!drawn) { $("#start-scene").replaceChildren(...next.childNodes); drawn = true; }
    else {
      const from = $("#start-scene .traveller"), to = next.querySelector(".traveller");
      ["--x", "--y"].forEach((v) => from.style.setProperty(v, to.style.getPropertyValue(v)));
      from.innerHTML = to.innerHTML;
      const flags = next.querySelectorAll("svg > .flag");
      $$("#start-scene svg > .flag").forEach((f, i) => { f.setAttribute("fill", flags[i].getAttribute("fill")); f.setAttribute("opacity", flags[i].getAttribute("opacity")); });
    }
    $("#start-back").hidden = step === 0;
    card.replaceChildren(...STEPS[step]().filter(Boolean));
    card.scrollTop = 0;
  }
  const move = (n) => { step += n; show(); };
  $("#start-back").addEventListener("click", () => move(-1));

  function form(save, ...kids) { return h("form", { onsubmit: (e) => { e.preventDefault(); if (save() !== false) move(1); } }, ...kids); }
  const next = (t = "Continue") => h("button", { class: "btn wide", type: "submit" }, t);

  function welcome() {
    return [h("h1", { class: "wordmark" }, "Voyni"), h("p", { class: "lead" }, "Travel on your own, with someone in your corner."),
      h("button", { class: "btn wide", onclick: () => move(1) }, "Start my trip"), h("button", { class: "btn soft wide", onclick: demo }, "Look around an example")];
  }
  function who() {
    const name = h("input", { id: "s-name", maxlength: 24, autocomplete: "given-name", value: d.name, required: true, "aria-label": "Your first name", placeholder: "Your first name" });
    return [h("h1", {}, "What should Voyni call you?"), h("p", { class: "lead" }, "No account. It stays on this device."), form(() => { d.name = name.value.trim(); return !!d.name; }, name, next())];
  }
  function where() {
    const f = (id, label, props) => { const i = h("input", { id, required: true, ...props }); return [h("div", {}, h("label", { for: id }, label), i), i]; };
    const [a, place] = f("s-place", "Where to?", { maxlength: 40, placeholder: "Rishikesh", value: d.place });
    const [b, start] = f("s-start", "First day", { type: "date", value: d.start });
    const [c, days] = f("s-days", "Days", { type: "number", min: 1, max: 60, value: d.days });
    const [e, budget] = f("s-budget", "Budget in ₹", { type: "number", min: 1, value: d.budget });
    return [h("h1", {}, `Where are you going, ${d.name}?`), form(() => { Object.assign(d, { place: place.value.trim(), start: start.value, days: Number(days.value), budget: Number(budget.value) }); }, a, h("div", { class: "pair" }, b, c), e, next())];
  }
  function style() {
    const pick = h("div", { class: "styles" });
    const draw = () => stylePicker(pick, d.type, (k) => { d.type = k; bag = STYLES[k].color; draw(); document.documentElement.style.setProperty("--accent", bag); $("#start-scene .traveller rect").setAttribute("fill", bag); });
    bag = STYLES[d.type].color; draw();
    document.documentElement.style.setProperty("--accent", bag);
    return [h("h1", {}, "How do you like to travel?"), h("p", { class: "lead" }, "Sets your colour and which places Voyni shows first."), pick, h("button", { class: "btn wide", onclick: () => move(1) }, "Continue")];
  }
  function person() {
    const name = h("input", { id: "s-pname", maxlength: 40, placeholder: "Maa" }), phone = h("input", { id: "s-phone", type: "tel", inputmode: "tel", placeholder: "98765 43210" }), msg = h("p", { class: "note bad", role: "alert", hidden: true });
    const f = h("form", { onsubmit: (e) => {
      e.preventDefault();
      const wrong = window.addPerson(name.value, phone.value);
      msg.textContent = wrong; msg.hidden = !wrong;
      if (!wrong) finish();
    } }, h("label", { for: "s-pname" }, "Name"), name, h("label", { for: "s-phone" }, "Phone number"), phone, msg, next("Add and start"));
    return [h("h1", {}, "Who should you be able to reach?"), h("p", { class: "lead" }, "They won't be told. Nothing is sent until you tap send."), f, h("button", { class: "btn soft wide", onclick: finish }, "Not now")];
  }
  function finish() {
    state.profile = { name: d.name, type: d.type };
    state.trip = { place: d.place, start: d.start, days: d.days, budget: d.budget };
    save(); box.hidden = true; renderAll(); go("today");
  }

  /* ---------- the example trip ---------- */
  function demo() {
    const at = (n, hr) => { const x = fromKey(addDays(dayKey(), n)); x.setHours(hr); return x.toISOString(); };
    state = tidy({
      demo: true,
      profile: { name: "Agriti", type: "spirit" },
      trip: { place: "Rishikesh", start: addDays(dayKey(), -2), days: 5, budget: 6000 },
      contacts: [{ name: "Maa", phone: "+915550100123" }, { name: "Rhea", phone: "+915550100456" }],
      medical: { blood: "B+", allergy: "Peanuts", stay: "A hostel near Ram Jhula" },
      expenses: [["Lemon tea", 60, "food", 0, 0], ["Shared auto to Tapovan", 80, "travel", 0, 0], ["Rafting", 950, "fun", -1, 11], ["Aloo paratha", 120, "food", -1, 9], ["Hostel, two nights", 1100, "stay", -2, 14], ["Bus from Haridwar", 140, "travel", -2, 10]].map(([name, amount, cat, n, hr]) => ({ name, amount, cat, date: at(n, hr) })),
      memories: [["Sat on the bridge steps with tea and didn't check my phone once.", "Grounded", 0, 0], ["Watched the aarti alone. Thought I'd feel lonely, but I just felt still.", "Peaceful", -1, 19], ["Got off the bus on my own. Hands shaking, big grin.", "Joyful", -2, 12]].map(([text, m, n, hr]) => ({ text, mood: m, date: at(n, hr) }))
    });
    const shot = (n, file, alt) => window.putPhoto({ id: "demo-" + file, day: addDays(dayKey(), n), src: `Images/${file}.svg`, alt });
    shot(0, "example-tea", "A glass of tea on a wall above the river");
    shot(-1, "example-aarti", "Lamps floating on the river at night");
    shot(-1, "example-raft", "A raft on green water between hills");
    shot(-2, "example-bridge", "The hanging bridge at sunset");
    save(); box.hidden = true; renderAll(); go("today");
  }

  /* ---------- go ---------- */
  renderAll();
  window.loadPhotos();
  if (state.profile) window.checkIncoming(); else window.openStart();
})();
