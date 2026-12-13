/* Voyni: opening animation + welcome quiz + personal theme.
   Note: this is a profile set-up that lives on this device, not a password login. */
(() => {
  const PRIORITY = ["careful", "spirit", "calm", "social"]; // order wins ties (safety first)

  /* Each theme only changes brand colours. Safety green / amber / SOS red never change. */
  const THEMES = {
    spirit: {
      name: "Free Spirit",
      blurb: "Bold, independent and happiest without a schedule. I'll stay out of your way and only speak up when it matters.",
      perks: ["Notifications only for emergencies", "Warm, sunny colours to match your energy", "SOS and Pretend call always one tap away"],
      vars: { "--lavender-100": "#FFE6D9", "--lavender-300": "#F7B596", "--lavender-700": "#B4461F",
              "--sand-50": "#FFF9F5", "--sand-100": "#FBEDE4", "--sand-200": "#F0DCCF" }
    },
    calm: {
      name: "Calm Wanderer",
      blurb: "Reflective and unhurried. I'll keep things quiet and help you hold on to the moments that matter.",
      perks: ["Soft, quiet colours", "Memories and journal front and centre", "A gentle nudge only when it helps"],
      vars: { "--lavender-100": "#E8E4F5", "--lavender-300": "#C5BBEA", "--lavender-700": "#6254A8",
              "--sand-50": "#FBF9F5", "--sand-100": "#F4F0EA", "--sand-200": "#E6E0D6" }
    },
    careful: {
      name: "Careful Explorer",
      blurb: "Thoughtful and prepared. I'll keep safety cues close and your people quietly in the loop.",
      perks: ["Cool, steady colours that feel dependable", "Safety checks and calm places up front", "Quiet check-ins with the people you trust"],
      vars: { "--lavender-100": "#DCE8F2", "--lavender-300": "#A9C7DE", "--lavender-700": "#2F6A91",
              "--sand-50": "#F7F9FB", "--sand-100": "#EAF0F5", "--sand-200": "#D9E3EC" }
    },
    social: {
      name: "Social Spark",
      blurb: "Warm and curious, you collect stories (and people) wherever you go.",
      perks: ["Sunny, friendly colours", "Memories you'll want to share", "Updates that keep you connected"],
      vars: { "--lavender-100": "#FFF1CC", "--lavender-300": "#F4CF6B", "--lavender-700": "#8A5F00",
              "--sand-50": "#FFFCF4", "--sand-100": "#FBF3DD", "--sand-200": "#EEE2BE" }
    }
  };

  const QUESTIONS = [
    { key: "explore", title: "How do you like to explore?", lead: "No wrong answers. Pick what feels most like you.",
      options: [
        { label: "On my own, my way", note: "Spontaneous. I decide as I go.", score: { spirit: 2 } },
        { label: "Slow and thoughtful", note: "I like to soak things in.", score: { calm: 2 } },
        { label: "With a plan I trust", note: "I like knowing what's next.", score: { careful: 2 } },
        { label: "Wherever the people are", note: "I find the fun as I go.", score: { social: 2 } }
      ] },
    { key: "notify", title: "How much should I speak up?", lead: "You can change this any time.",
      options: [
        { label: "Only in emergencies", note: "Stay quiet the rest of the time.", score: { spirit: 2 }, set: { reminders: false, mood: false } },
        { label: "A gentle nudge now and then", note: "Soft reminders are fine.", score: { calm: 1, careful: 1 }, set: { reminders: true, mood: false } },
        { label: "Keep me in the loop", note: "Updates help me feel looked after.", score: { careful: 2, social: 1 }, set: { reminders: true, mood: true } }
      ] },
    { key: "company", title: "What about company on the road?", lead: "Think about your ideal day away.",
      options: [
        { label: "I love the quiet", score: { calm: 2, spirit: 1 } },
        { label: "Company, sometimes", score: { social: 1, calm: 1 } },
        { label: "Meeting people is the point", score: { social: 3 } }
      ] },
    { key: "feeling", title: "How are you feeling about going solo?", lead: "Honest answers help me help you.",
      options: [
        { label: "Ready for anything", score: { spirit: 2 } },
        { label: "Excited, a little nervous", score: { careful: 1, calm: 1 } },
        { label: "This is my first time", score: { careful: 2 } }
      ] }
  ];

  const TOTAL = QUESTIONS.length + 2; // name + questions + result
  const answers = {};
  let step = 0, name = "", editing = false, locked = false;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  /* ---------- theme ---------- */
  function applyTheme(key) {
    const t = THEMES[key] || THEMES.calm;
    Object.entries(t.vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  }

  function computeType() {
    const score = { careful: 0, spirit: 0, calm: 0, social: 0 };
    QUESTIONS.forEach((q) => {
      const pick = answers[q.key];
      if (pick == null) return;
      const s = q.options[pick].score;
      Object.keys(s).forEach((k) => (score[k] += s[k]));
    });
    return PRIORITY.reduce((best, k) => (score[k] > score[best] ? k : best), PRIORITY[0]);
  }

  window.travelerType = () => (state.profile ? state.profile.type : null);
  window.travelerTypeName = () => (state.profile && THEMES[state.profile.type] ? THEMES[state.profile.type].name : "");

  /* ---------- opening animation ---------- */
  function runSplash(done) {
    const splash = $("#splash");
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try { done(); } catch (err) { console.error(err); } // open the next screen first, so nothing flashes
      splash.classList.add("leaving");
      setTimeout(() => { splash.hidden = true; }, 500);
    };
    splash.addEventListener("click", finish); // tap anywhere to skip
    setTimeout(finish, reduce ? 1200 : (state.profile ? 4200 : 7800)); // newcomers see the whole story
  }

  /* ---------- welcome quiz ---------- */
  function openWelcome(isEdit) {
    editing = !!isEdit;
    step = 0;
    name = (state.profile && state.profile.name) || "";
    Object.keys(answers).forEach((k) => delete answers[k]);
    if (isEdit && state.profile && state.profile.answers) Object.assign(answers, state.profile.answers);
    $("#welcome").hidden = false;
    render();
  }

  function renderDots() {
    const dots = $("#w-dots");
    dots.textContent = "";
    for (let i = 0; i < TOTAL; i++) {
      dots.append(el("span", "dot-step" + (i === step ? " on" : i < step ? " done" : "")));
    }
  }

  function render() {
    const box = $("#w-step");
    box.textContent = "";
    $("#w-back").classList.toggle("invisible", step === 0);
    renderDots();
    if (step === 0) nameStep(box);
    else if (step <= QUESTIONS.length) questionStep(box, step - 1);
    else resultStep(box);
    $("#welcome").scrollTop = 0;
  }

  function nameStep(box) {
    box.append(el("div", "w-badge", "V"));
    box.append(el("h1", "", "Hi, I'm Voyni."));
    box.append(el("p", "lead", "Your calm companion for travelling solo. What should I call you?"));

    const form = el("form");
    const input = el("input", "w-input");
    input.type = "text";
    input.placeholder = "Your first name";
    input.maxLength = 24;
    input.autocomplete = "given-name";
    input.value = name;
    input.setAttribute("aria-label", "Your first name");
    const error = el("p", "w-error");
    error.setAttribute("role", "alert");
    const go = el("button", "primary", "Continue");
    go.type = "submit";
    go.classList.add("no-top");
    form.append(input, error, go);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) { error.textContent = "Tell me what to call you."; input.focus(); return; }
      name = v;
      step = 1;
      render();
    });
    box.append(form);
    setTimeout(() => input.focus(), 50);
  }

  function questionStep(box, qi) {
    const q = QUESTIONS[qi];
    box.append(el("h1", "", q.title));
    box.append(el("p", "lead", q.lead));
    q.options.forEach((o, oi) => {
      const b = el("button", "w-option" + (answers[q.key] === oi ? " picked" : ""));
      b.type = "button";
      b.append(el("strong", "", o.label));
      if (o.note) b.append(el("small", "", o.note));
      b.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        answers[q.key] = oi;
        $$(".w-option").forEach((x) => x.classList.toggle("picked", x === b));
        setTimeout(() => { locked = false; step++; render(); }, 240);
      });
      box.append(b);
    });
  }

  function resultStep(box) {
    const key = computeType();
    applyTheme(key); // the whole screen changes colour right here
    const t = THEMES[key];

    const burst = el("div", "burst");
    for (let i = 0; i < 14; i++) {
      const s = el("i");
      s.style.setProperty("--a", (i * 360) / 14 + "deg");
      s.style.setProperty("--d", 54 + (i % 3) * 16 + "px");
      burst.append(s);
    }
    burst.append(el("div", "w-badge", t.name[0]));

    box.append(burst);
    box.append(el("h1", "", "You're a " + t.name + ", " + name + "."));
    box.append(el("p", "lead", t.blurb));

    const sw = el("div", "swatches");
    ["--lavender-700", "--lavender-300", "--lavender-100"].forEach((v) => {
      const s = el("span");
      s.style.background = t.vars[v];
      sw.append(s);
    });
    box.append(sw);

    const list = el("ul", "perks");
    t.perks.forEach((p) => list.append(el("li", "", p)));
    box.append(list);

    const go = el("button", "primary", editing ? "Save my changes" : "Start my journey");
    go.type = "button";
    go.classList.add("no-top");
    go.addEventListener("click", finish);
    box.append(go);
  }

  function finish() {
    const type = computeType();
    state.profile = { name, type, answers: { ...answers } };
    const n = QUESTIONS[1].options[answers.notify];
    if (n && n.set) Object.assign(state.settings, n.set);
    save();
    $("#welcome").hidden = true;
    renderAll();
    showScreen(editing ? "profile" : "home");
  }

  const backBtn = $("#w-back");
  if (backBtn) backBtn.addEventListener("click", () => { if (step > 0) { step--; render(); } });
  const retakeBtn = $("#retake");
  if (retakeBtn) retakeBtn.addEventListener("click", () => openWelcome(true));

  /* ---------- go ---------- */
  runSplash(() => {
    if (state.profile) return;
    // first visit: explain what Voyni is, then ask the questions
    if (window.openIntro) window.openIntro(() => openWelcome(false));
    else openWelcome(false);
  }); // first, so the splash can always finish
  const introBtn = $("#show-intro");
  if (introBtn) introBtn.addEventListener("click", () => { if (window.openIntro) window.openIntro(); });
  try {
    if (state.profile && THEMES[state.profile.type]) applyTheme(state.profile.type);
    renderAll();
  } catch (err) { console.error(err); }
})();
