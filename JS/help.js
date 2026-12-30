/* Help, one tap from every screen, in three steps:
   1 a pretend call   2 tell someone / check on me later   3 SOS. */
(() => {
  /* ---------- 1. pretend call ---------- */
  const USUAL = ["Maa", "Papa", "Best friend"];
  const AI_ENDPOINT = null; // later: a small server that writes the replies
  const FILLERS = [
    "I can hear you. Keep going, I'm right here.",
    "Are you near a shop or a café? Head there if you can.",
    "I'm leaving now. I'll be there soon. Stay on with me.",
    "Tell me when you can see a lit place or other people.",
    "You're doing fine. I'm not hanging up."
  ];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSpeak = "speechSynthesis" in window;
  const callBox = $("#call");
  let caller = null, audio, ringTimer, waitTimer, idleTimer, clock, recog;
  let inCall = false, muted = false, speaking = false, seconds = 0, filler = 0;
  const said = [];

  window.renderCallers = function () {
    const names = [...new Set([...state.contacts.map((c) => c.name), ...USUAL])];
    if (!names.includes(caller)) caller = names[0];
    $("#callers").replaceChildren(...names.map((n) => h("button", { class: "chip", "aria-pressed": String(n === caller), onclick: () => { caller = n; window.renderCallers(); } }, n)));
  };

  $("#call-when").addEventListener("click", (e) => {
    const b = e.target.closest("[data-delay]");
    if (!b) return;
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* no sound */ } // sound must start from a tap
    const wait = Number(b.dataset.delay);
    $("#help").close();
    clearTimeout(waitTimer);
    waitTimer = setTimeout(ring, wait * 1000);
    if (wait) toast(`${caller} will call in ${wait === 60 ? "a minute" : wait + " seconds"}. Keep Voyni open.`);
  });

  function ring() {
    closeSheets();
    $("#call-name").textContent = caller;
    $("#call-face").textContent = caller[0].toUpperCase();
    $("#call-status").textContent = "Incoming call";
    $("#call-caption").textContent = "";
    $("#call-ringing").hidden = false;
    $("#call-live").hidden = true;
    callBox.showModal();
    const beep = () => {
      navigator.vibrate?.(400);
      if (!audio) return;
      [0, 0.45].forEach((at) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
        o.frequency.value = 620; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.03); g.gain.linearRampToValueAtTime(0.0001, t + 0.34);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.36);
      });
    };
    beep();
    clearInterval(ringTimer);
    ringTimer = setInterval(beep, 2000);
  }

  $("#call-accept").addEventListener("click", () => {
    clearInterval(ringTimer);
    inCall = true; muted = false; seconds = 0; said.length = 0;
    $("#call-ringing").hidden = true;
    $("#call-live").hidden = false;
    paintMute();
    $("#call-status").textContent = "00:00";
    clock = setInterval(() => { seconds++; $("#call-status").textContent = [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, "0")).join(":"); }, 1000);
    say("Hey! Finally. Where are you right now? I've been waiting.");
  });
  const paintMute = () => { $("#call-mute").setAttribute("aria-pressed", String(muted)); $("#call-mute i").textContent = muted ? "Muted" : "Mute"; };
  $("#call-mute").addEventListener("click", () => { muted = !muted; paintMute(); muted ? hush() : listen(); });
  $("#call-decline").addEventListener("click", () => callBox.close());
  $("#call-end").addEventListener("click", () => callBox.close());
  callBox.addEventListener("close", () => {
    inCall = false;
    clearInterval(ringTimer); clearInterval(clock); clearTimeout(idleTimer);
    hush();
    if (canSpeak) speechSynthesis.cancel();
  });
  const hush = () => { try { recog?.abort(); } catch { /* wasn't listening */ } };

  function say(text) {
    said.push({ role: "assistant", text });
    $("#call-caption").textContent = text;
    clearTimeout(idleTimer);
    hush();
    if (!canSpeak) return idle();
    speaking = true;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text), voices = speechSynthesis.getVoices();
    u.lang = "en-IN"; u.rate = 0.98; u.pitch = 1.05;
    u.voice = voices.find((v) => v.lang === "en-IN") || voices.find((v) => v.lang.startsWith("en")) || null;
    u.onend = u.onerror = () => { speaking = false; listen(); idle(); };
    speechSynthesis.speak(u);
  }
  /* if you go quiet, they keep talking, so it still sounds like a call */
  function idle() { clearTimeout(idleTimer); if (inCall) idleTimer = setTimeout(() => say(FILLERS[filler++ % FILLERS.length]), 9000); }
  function listen() {
    if (!SR || !inCall || muted || speaking) return;
    recog = new SR();
    recog.lang = "en-IN";
    recog.onresult = async (e) => { clearTimeout(idleTimer); const t = e.results[0][0].transcript; said.push({ role: "user", text: t }); const r = await answer(t); if (inCall) say(r); };
    recog.onend = () => { if (inCall && !muted && !speaking) setTimeout(listen, 300); };
    try { recog.start(); } catch { /* already listening */ }
  }
  async function answer(text) {
    if (AI_ENDPOINT) {
      try { const r = await fetch(AI_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caller, history: said, text }) }); const d = await r.json(); if (d.reply) return d.reply; } catch { /* use the script below */ }
    }
    const t = text.toLowerCase();
    if (/\b(where|location|kahan|here)\b/.test(t)) return "Okay, stay where there are people. I'm on my way, ten minutes max.";
    if (/\b(who|what|sorry|huh)\b/.test(t)) return "It's me! Just stay on the line with me, okay?";
    if (/\b(bye|later|gotta|have to go)\b/.test(t)) return "Okay, but call me the second you're sorted. Promise?";
    if (/\b(no|nahi|not)\b/.test(t)) return "Alright, no problem. Just stay on the call, don't hang up.";
    if (/\b(yes|yeah|okay|ok|haan|hmm|sure|fine)\b/.test(t)) return "Good. Keep walking towards somewhere well lit. I'm right here with you.";
    return FILLERS[filler++ % FILLERS.length];
  }

  /* ---------- 2. tell someone ---------- */
  let message = "";
  function reach(sos) {
    closeSheets();
    $("#reach-title").textContent = sos ? "Help is close." : "Send where you are";
    $("#reach-112").hidden = $("#reach-more").hidden = !sos;
    $("#reach-copy").textContent = "Copy the message";
    const m = state.medical, facts = [["Name", state.profile?.name], ["Blood group", m.blood], ["Allergies", m.allergy], ["Medicines", m.meds], ["Staying at", m.stay]].filter((f) => f[1]);
    $("#medical-show").hidden = facts.length < 2;
    $("#medical-show").replaceChildren(h("h3", {}, "Show this to someone near you"), h("dl", {}, ...facts.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])));
    write(sos, null);
    openSheet("reach");
    const status = $("#reach-status");
    status.textContent = "Finding where you are…";
    if (!navigator.geolocation) { status.textContent = "Voyni can't find your location here. You can still message or call."; return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { write(sos, `https://maps.google.com/?q=${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`); status.textContent = "Your location is in the message. Tap to send it."; },
      () => { status.textContent = "Voyni couldn't find your location. You can still message or call."; },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
    );
  }
  function write(sos, link) {
    const mood = !sos && state.settings.mood && state.memories[0] ? ` Feeling ${state.memories[0].mood.toLowerCase()}.` : "";
    message = sos ? (link ? `I need help. I'm here: ${link}` : "I need help. Please call me.") : link ? `I'm here: ${link}${mood}` : `Just checking in.${mood}`;
    message += " (sent from Voyni)";
    const body = encodeURIComponent(message);
    $("#reach-people").replaceChildren(...state.contacts.map((c) => h("li", {}, h("span", { class: "grow" }, h("b", {}, c.name), h("small", {}, c.phone)),
      h("a", { class: "btn", href: `sms:${c.phone}?&body=${body}` }, "Text"),
      h("a", { class: "btn soft", href: `https://wa.me/${c.phone.replace(/\D/g, "")}?text=${body}`, target: "_blank", rel: "noopener" }, "WhatsApp"),
      h("a", { class: "btn soft", href: "tel:" + c.phone }, "Call"))));
    if (!state.contacts.length) $("#reach-people").append(h("li", {}, h("span", { class: "grow" }, "You haven't added anyone yet."), h("button", { class: "btn", onclick: () => { closeSheets(); openSheet("person-sheet"); } }, "Add someone")));
  }
  $("#share-where").addEventListener("click", () => reach(false));
  $("#reach-copy").addEventListener("click", async (e) => {
    try { await navigator.clipboard.writeText(message); e.target.textContent = "Copied"; } catch { e.target.textContent = message; }
  });

  /* ---------- check on me later ---------- */
  window.setCheckin = function (min) {
    state.checkin = Date.now() + min * 60000;
    save(); closeSheets(); tick(); renderToday(); go("today");
    toast(`Voyni will ask at ${clockTime(state.checkin)}. Keep it open.`);
  };
  const clockTime = (ms) => new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const clearCheckin = () => { state.checkin = null; save(); tick(); renderToday(); };
  $("#checkin-set").addEventListener("click", (e) => { const b = e.target.closest("[data-min]"); if (b) window.setCheckin(Number(b.dataset.min)); });
  function tick() {
    const box = $("#checkin-live");
    box.hidden = !state.checkin;
    if (!state.checkin) return;
    const left = Math.ceil((state.checkin - Date.now()) / 60000);
    if (left > 0) return box.replaceChildren(h("span", {}, `Checking on you in ${left} min`), h("button", { onclick: () => { clearCheckin(); toast("Glad you're okay"); } }, "I'm okay"));
    if (!$("#due").open && !callBox.open && !$("#reach").open) { closeSheets(); openSheet("due"); navigator.vibrate?.([300, 150, 300]); }
  }
  setInterval(tick, 5000);
  document.addEventListener("visibilitychange", tick);
  $("#due").addEventListener("cancel", (e) => e.preventDefault()); // needs an answer
  $("#due-ok").addEventListener("click", () => { closeSheets(); clearCheckin(); toast("Glad you're okay"); });
  $("#due-more").addEventListener("click", () => window.setCheckin(15));
  $("#due-help").addEventListener("click", () => { clearCheckin(); reach(true); });

  /* ---------- 3. SOS: hold, so a pocket can't set it off ---------- */
  const sos = $("#sos");
  let hold;
  const start = () => { stop(); sos.classList.add("holding"); navigator.vibrate?.(30); hold = setTimeout(() => { stop(); navigator.vibrate?.([200, 100, 200]); reach(true); }, 1500); };
  const stop = () => { clearTimeout(hold); sos.classList.remove("holding"); };
  sos.addEventListener("pointerdown", start);
  ["pointerup", "pointerleave", "pointercancel", "blur"].forEach((ev) => sos.addEventListener(ev, stop));
  sos.addEventListener("contextmenu", (e) => e.preventDefault());
  sos.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } });
  sos.addEventListener("keyup", stop);
  $("#help").addEventListener("close", stop);

  /* ---------- your people ---------- */
  window.addPerson = function (name, raw) { // returns "" when added, or what went wrong
    let p = raw.replace(/[^\d+]/g, "");
    if (/^\d{10}$/.test(p)) p = "+91" + p;
    else if (/^0\d{10}$/.test(p)) p = "+91" + p.slice(1);
    else if (/^91\d{10}$/.test(p)) p = "+" + p;
    const n = p.replace(/\D/g, "").length;
    if (n < 8 || n > 15) return "That number looks incomplete. Please enter all the digits.";
    if (state.contacts.some((c) => c.phone === p)) return "That number is already in your list.";
    state.contacts.push({ name: name.trim() || "Contact", phone: p });
    save();
    return "";
  };
  $("#add-person").addEventListener("click", () => openSheet("person-sheet"));
  $("#person-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#p-name").value, wrong = window.addPerson(name, $("#p-phone").value);
    $("#person-msg").textContent = wrong; $("#person-msg").hidden = !wrong;
    if (wrong) return;
    e.target.reset(); renderAll(); closeSheets(); toast(`${name.trim()} added`);
  });
  if ("contacts" in navigator && "ContactsManager" in window) { // Chrome on Android
    $("#pick-contacts").hidden = false;
    $("#pick-contacts").addEventListener("click", async () => {
      try { (await navigator.contacts.select(["name", "tel"], { multiple: true })).forEach((p) => p.tel?.[0] && window.addPerson(p.name?.[0] || "Contact", p.tel[0])); renderAll(); closeSheets(); } catch { /* closed the picker */ }
    });
  }
  tick();
})();
