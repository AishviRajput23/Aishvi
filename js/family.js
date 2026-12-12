(() => {
    function cleanPhone(raw) {
        let p = raw.replace(/[^\d+]/g, "");
        if (/^\d{10}$/.test(p)) p = "+91" + p;               // 9876543210
        else if (/^0\d{10}$/.test(p)) p = "+91" + p.slice(1); // 09876543210
        else if (/^91\d{10}$/.test(p)) p = "+" + p;           // 919876543210
        return p;
    }

    /* returns "" when added, or a friendly message when it can't be */
    function addContact(name, phone, rel) {
        const p = cleanPhone(phone);
        const digits = p.replace(/\D/g, "");
        if (digits.length < 8 || digits.length > 15) return "That number looks incomplete. Please include the full number.";
        if (state.contacts.some((c) => c.phone === p)) return "That number is already in your list.";
        state.contacts.push({ name: name.trim() || "Contact", phone: p, rel: (rel || "").trim() });
        return "";
    }

    function showMsg(text, isError) {
        const m = $("#contact-msg");
        m.textContent = text;
        m.classList.toggle("error", !!isError);
    }

    function renderFamily() {
        const list = $("#contact-list");
        list.innerHTML = "";

        if (!state.contacts.length) {
            const empty = document.createElement("p");
            empty.className = "body empty-note";
            empty.textContent = "No one added yet. Add someone you trust.";
            list.append(empty);
        }

        state.contacts.forEach((c, i) => {
            const row = document.createElement("div");
            row.className = "card contact";

            const av = document.createElement("div");
            av.className = "avatar";
            av.textContent = c.name[0].toUpperCase();

            const info = document.createElement("div");
            info.className = "contact-info";
            const n = document.createElement("strong");
            n.className = "contact-name";
            n.textContent = c.name;
            const p = document.createElement("small");
            p.textContent = [c.rel, c.phone].filter(Boolean).join(" · ");
            info.append(n, p);

            const del = document.createElement("button");
            del.className = "icon-btn";
            del.setAttribute("aria-label", "Remove " + c.name);
            del.textContent = "✕";
            del.addEventListener("click", () => {
                state.contacts.splice(i, 1);
                save();
                renderFamily();
            });

            row.append(av, info, del);
            list.append(row);
        });

        $("#family-count").textContent = (state.contacts.length ? state.contacts.length + " added" : "Add someone") + " ›";
        if (window.renderCallers) window.renderCallers();
    }

    $("#contact-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const who = $("#c-name").value.trim();
        const problem = addContact($("#c-name").value, $("#c-phone").value, $("#c-rel").value);
        if (problem) { showMsg(problem, true); return; }
        save();
        e.target.reset();
        renderFamily();
        showMsg("Added " + (who || "contact") + ".", false);
    });

    /* Pick from the phone's own contacts (Chrome on Android only) */
    const hasPicker = "contacts" in navigator && "ContactsManager" in window;
    if (hasPicker) {
        const btn = $("#pick-contacts");
        btn.hidden = false;
        btn.addEventListener("click", async () => {
            try {
                const picked = await navigator.contacts.select(["name", "tel"], { multiple: true });
                picked.forEach((p) => {
                    if (p.tel && p.tel[0]) addContact((p.name && p.name[0]) || "Contact", p.tel[0], "");
                });
                save();
                renderFamily();
            } catch (err) { /* they closed the picker */ }
        });
    } else {
        $("#pick-note").textContent =
            "Choosing from your phone's contacts works in Chrome on Android. On iPhone or desktop, add people by hand for now.";
    }

    renderFamily();
})();