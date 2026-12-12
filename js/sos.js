(() => {
    const btn = $("#sos");
    const sheet = $("#sos-sheet");
    let timer;

    const start = () => {
        btn.classList.add("holding");
        if (navigator.vibrate) navigator.vibrate(30);
        timer = setTimeout(trigger, 1500); // hold 1.5s so pocket taps do nothing
    };
    const stop = () => {
        clearTimeout(timer);
        btn.classList.remove("holding");
    };

    btn.addEventListener("pointerdown", start);
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, stop));
    btn.addEventListener("contextmenu", (e) => e.preventDefault());

    /* keyboard users: hold Enter or Space */
    btn.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); }
    });
    btn.addEventListener("keyup", stop);

    function trigger() {
        stop();
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        sheet.hidden = false;
        $("#sos-status").textContent = "Getting your location…";
        renderFamily(null);

        if (!navigator.geolocation) {
            $("#sos-status").textContent = "Location isn't available on this device. You can still message or call.";
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (p) => {
                const link = `https://maps.google.com/?q=${p.coords.latitude},${p.coords.longitude}`;
                $("#sos-status").textContent = state.contacts.length
                    ? "Your location is ready. Tap to send it."
                    : "Your location is ready. Add family contacts in Profile to send it.";
                renderFamily(link);
            },
            () => {
                $("#sos-status").textContent = "Couldn't get your location. You can still message or call.";
                renderFamily(null);
            },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
        );
    }

    function renderFamily(link) {
        const box = $("#sos-family");
        box.innerHTML = "";
        const text = link
            ? `I need help. My location: ${link} (sent from Voyni)`
            : "I need help. Please call me. (sent from Voyni)";

        state.contacts.forEach((c) => {
            const row = document.createElement("div");
            row.className = "sos-row";

            const name = document.createElement("strong");
            name.textContent = c.name;

            const sms = document.createElement("a");
            sms.className = "mini";
            sms.textContent = "Message";
            sms.href = `sms:${c.phone}?&body=${encodeURIComponent(text)}`;

            const wa = document.createElement("a");
            wa.className = "mini";
            wa.textContent = "WhatsApp";
            wa.href = `https://wa.me/${c.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
            wa.target = "_blank";
            wa.rel = "noopener";

            const call = document.createElement("a");
            call.className = "mini";
            call.textContent = "Call";
            call.href = `tel:${c.phone}`;

            row.append(name, sms, wa, call);
            box.append(row);
        });
    }

    const close = () => { sheet.hidden = true; };
    $("#sos-close").addEventListener("click", close);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();