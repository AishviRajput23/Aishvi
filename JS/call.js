(() => {
    const DEFAULT_CALLERS = ["Mom", "Dad", "Best friend", "Brother"];
    const AI_ENDPOINT = null; // later: "/api/pretend-call" (a small server that holds the AI key)

    const FILLERS = [
        "I can hear you. Keep going, I'm right here.",
        "Are you near a shop or a café? Head there if you can.",
        "I'm leaving now. I'll be there soon. Stay on with me.",
        "Tell me when you can see a lit place or other people.",
        "You're doing fine. I'm not hanging up."
    ];

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canSpeak = "speechSynthesis" in window;
    const callEl = $("#call");

    let caller = null, delay = 0;
    let audioCtx, ringTimer;
    let inCall = false, muted = false, speaking = false;
    let idleTimer, recog, clock, seconds = 0, fillerIdx = 0;
    const history = [];

    /* ---------- setup page ---------- */
    window.renderCallers = function () {
        const names = [...new Set([...state.contacts.map((c) => c.name), ...DEFAULT_CALLERS])];
        if (!caller || !names.includes(caller)) caller = names[0];
        const box = $("#caller-choice");
        box.innerHTML = "";
        names.forEach((n) => {
            const b = document.createElement("button");
            b.className = "opt" + (n === caller ? " active" : "");
            b.textContent = n;
            b.addEventListener("click", () => { caller = n; window.renderCallers(); });
            box.append(b);
        });
    };

    $("#delay-choice").addEventListener("click", (e) => {
        const b = e.target.closest("[data-delay]");
        if (!b) return;
        delay = Number(b.dataset.delay);
        $$("#delay-choice .opt").forEach((o) => o.classList.toggle("active", o === b));
    });

    $("#start-call").addEventListener("click", () => {
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            audioCtx.resume(); // must happen on a tap, so the ringtone is allowed later
        } catch (err) { }
        showScreen("safety");
        setTimeout(showIncoming, delay * 1000);
    });

    /* ---------- ringing ---------- */
    function startRing() {
        const beep = () => {
            if (navigator.vibrate) navigator.vibrate(300);
            if (!audioCtx) return;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.value = 440;
            gain.gain.value = 0.08;
            osc.connect(gain).connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.4);
        };
        beep();
        ringTimer = setInterval(beep, 1500);
    }
    const stopRing = () => clearInterval(ringTimer);

    function showIncoming() {
        callEl.hidden = false;
        $("#call-name").textContent = caller;
        $("#call-avatar").textContent = caller[0].toUpperCase();
        $("#call-status").textContent = "incoming call…";
        $("#call-caption").textContent = "";
        $("#call-incoming").hidden = false;
        $("#call-live").hidden = true;
        startRing();
    }

    /* ---------- in the call ---------- */
    const fmt = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");

    $("#call-accept").addEventListener("click", () => {
        stopRing();
        inCall = true; muted = false; seconds = 0; history.length = 0;
        $("#call-incoming").hidden = true;
        $("#call-live").hidden = false;
        const mute = $("#call-mute");
        mute.setAttribute("aria-pressed", "false");
        mute.textContent = "Mute";
        $("#call-status").textContent = "00:00";
        clock = setInterval(() => { seconds++; $("#call-status").textContent = fmt(seconds); }, 1000);
        say("Hey! Finally. Where are you right now? I've been waiting.");
    });

    $("#call-decline").addEventListener("click", hangUp);
    $("#call-end").addEventListener("click", hangUp);

    $("#call-mute").addEventListener("click", (e) => {
        muted = !muted;
        e.currentTarget.setAttribute("aria-pressed", String(muted));
        e.currentTarget.textContent = muted ? "Muted" : "Mute";
        if (muted) { try { recog && recog.abort(); } catch (err) { } } else listen();
    });

    function hangUp() {
        stopRing();
        inCall = false;
        clearTimeout(idleTimer);
        clearInterval(clock);
        try { recog && recog.abort(); } catch (err) { }
        if (canSpeak) speechSynthesis.cancel();
        callEl.hidden = true;
        showScreen("safety");
    }

    /* the friend speaks (voice + caption, so it works with sound off too) */
    function say(text) {
        history.push({ role: "assistant", text });
        $("#call-caption").textContent = text;
        clearTimeout(idleTimer);
        try { recog && recog.abort(); } catch (err) { }

        if (!canSpeak) { scheduleIdle(); return; }
        speaking = true;
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-IN";
        u.rate = 0.98;
        u.pitch = 1.05;
        const voices = speechSynthesis.getVoices();
        const v = voices.find((x) => x.lang === "en-IN") || voices.find((x) => x.lang.startsWith("en"));
        if (v) u.voice = v;
        const done = () => { speaking = false; listen(); scheduleIdle(); };
        u.onend = done;
        u.onerror = done;
        speechSynthesis.speak(u);
    }

    /* if you go quiet, the friend keeps talking so the call feels real */
    function scheduleIdle() {
        clearTimeout(idleTimer);
        if (!inCall) return;
        idleTimer = setTimeout(() => say(FILLERS[fillerIdx++ % FILLERS.length]), 9000);
    }

    /* you speak (Chrome / Edge / Android; otherwise the friend just talks) */
    function listen() {
        if (!SR || !inCall || muted || speaking) return;
        recog = new SR();
        recog.lang = "en-IN";
        recog.interimResults = false;
        recog.onresult = (e) => reply(e.results[0][0].transcript);
        recog.onend = () => { if (inCall && !muted && !speaking) setTimeout(listen, 300); };
        recog.onerror = () => { };
        try { recog.start(); } catch (err) { }
    }

    async function reply(userText) {
        clearTimeout(idleTimer);
        history.push({ role: "user", text: userText });
        say(await getReply(userText));
    }

    async function getReply(text) {
        if (AI_ENDPOINT) {
            try {
                const r = await fetch(AI_ENDPOINT, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ caller, history, text })
                });
                const d = await r.json();
                if (d.reply) return d.reply;
            } catch (err) { /* fall back to scripted */ }
        }
        return scriptedReply(text);
    }

    function scriptedReply(t) {
        t = t.toLowerCase();
        if (/where|location|kahan|here/.test(t)) return "Okay, stay where there are people. I'm on my way, ten minutes max.";
        if (/who|what|sorry|huh/.test(t)) return "It's me! Just stay on the line with me, okay?";
        if (/bye|later|gotta|have to go/.test(t)) return "Okay, but call me the second you're sorted. Promise?";
        if (/\bno\b|nahi|not/.test(t)) return "Alright, no problem. Just stay on the call, don't hang up.";
        if (/yes|yeah|okay|ok|haan|hmm|sure|fine/.test(t)) return "Good. Keep walking towards somewhere well lit. I'm right here with you.";
        return FILLERS[fillerIdx++ % FILLERS.length];
    }

    window.renderCallers();
})();