/* Nearby: an honest read of the area, and places that suit you.
   Data: OpenStreetMap through the Overpass API. With no map to show, it draws a radar instead. */
(() => {
  const NEAR = 1000;
  const KINDS = {
    cafe: ["Café", "i-food"], restaurant: ["Restaurant", "i-food"], place_of_worship: ["Place of worship", "i-calm-place"], library: ["Library", "i-calm-place"],
    park: ["Park", "i-calm-place"], garden: ["Garden", "i-calm-place"], viewpoint: ["Viewpoint", "i-near"], museum: ["Museum", "i-fun"], hostel: ["Hostel", "i-stay"],
    pharmacy: ["Pharmacy", "i-medic"], hospital: ["Hospital", "i-medic"], clinic: ["Clinic", "i-medic"], police: ["Police", "i-help"]
  };
  const HELP = ["police", "hospital", "clinic", "pharmacy"];
  const OUTDOORS = ["park", "garden", "viewpoint"];
  const FILTERS = [["you", "For you"], ["eat", "Eat"], ["quiet", "Quiet"], ["help", "Get help"]];

  /* what each travel style likes, best first, and why Voyni picked it */
  const LIKES = {
    spirit: { viewpoint: "worth the wander", cafe: "easy stop on the way", museum: "something new", park: "open space" },
    calm: { garden: "quiet corner", place_of_worship: "a still place to sit", park: "room to breathe", library: "quiet indoors", cafe: "slow coffee" },
    careful: { cafe: "people around", restaurant: "busy and easy to find", museum: "staffed indoors", pharmacy: "useful to know" },
    social: { hostel: "travellers meet here", cafe: "good for a chat", restaurant: "shared tables", viewpoint: "where everyone ends up" }
  };

  /* shown when there is no location: roughly around Ram Jhula, marked as an example */
  const EXAMPLE = [
    ["Parmarth Niketan", "place_of_worship", 180, 40], ["Chotiwala Restaurant", "restaurant", 120, 190], ["Gita Bhawan garden", "garden", 330, 70],
    ["Beatles Ashram", "viewpoint", 950, 205], ["Madras Cafe", "cafe", 420, 290], ["Muni Ki Reti police", "police", 700, 265], ["Pharmacy by Ram Jhula", "pharmacy", 260, 330]
  ].map(([name, kind, dist, bearing]) => ({ name, kind, dist, bearing }));

  let places = [], me = null, map = null, markers = [], filter = "you", started = false, example = false, picked = null;

  const rad = (d) => (d * Math.PI) / 180;
  function distance(a, b) {
    const x = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(x));
  }
  function bearing(a, b) {
    const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
    const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }
  const far = (m) => (m < 1000 ? Math.max(10, Math.round(m / 10) * 10) + " m" : (m / 1000).toFixed(1) + " km");
  const isNight = () => { const x = new Date().getHours(); return x >= 19 || x < 6; };

  /* ---------- start ---------- */
  window.openNearby = function () {
    if (started) { if (map) setTimeout(() => map.invalidateSize(), 60); return; }
    started = true;
    if (state.demo) return showExample();
    locate();
  };
  window.resetNearby = () => { started = false; places = []; me = null; example = false; if (map) { map.remove(); map = null; } $("#map").hidden = true; $("#radar").hidden = false; };
  window.redrawPlaces = () => { if (started) draw(); };

  function locate() {
    $("#near-tag").hidden = true;
    $("#near-title").textContent = "Looking around you…";
    $("#evidence").replaceChildren();
    places = []; draw();
    if (!navigator.geolocation) return showExample("Location is off. Example: Rishikesh");
    navigator.geolocation.getCurrentPosition(
      (p) => run({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => showExample("Location is off. Example: Rishikesh"),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }
  $("#use-location").addEventListener("click", locate);

  function showExample(why) {
    example = true; places = EXAMPLE; me = null;
    if (map) { map.remove(); map = null; }
    $("#map").hidden = true; $("#radar").hidden = false;
    $("#near-tag").hidden = false;
    $("#near-tag span").textContent = why || "Example: Rishikesh, rough distances";
    show({ level: "calm", why: [["ok", "Cafés and shops within a few minutes"], ["ok", "Streets nearby are mapped as lit"], isNight() ? ["care", "It's late, so stay where people are"] : ["ok", "It's daytime"]] });
    draw();
  }

  async function run(pos) {
    example = false; me = pos;
    try {
      const data = await ask(pos);
      places = read(data, pos);
      show(judge(data, places));
    } catch {
      places = [];
      show({ level: "unknown", why: [["ask", "Voyni couldn't load the map data. Check your connection."]] });
    }
    drawMap(pos);
    draw();
  }

  /* ---------- ask OpenStreetMap ---------- */
  async function ask({ lat, lon }) {
    const near = `(around:${NEAR},${lat},${lon})`;
    const q = `[out:json][timeout:25];(nwr["amenity"~"^(cafe|restaurant|place_of_worship|library|hospital|clinic|police|pharmacy)$"]${near};nwr["leisure"~"^(park|garden)$"]${near};nwr["tourism"~"^(viewpoint|museum|hostel)$"]${near};);out center tags 120;way["highway"](around:200,${lat},${lon});out tags 60;`;
    const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: q }) });
    if (!r.ok) throw new Error("Overpass " + r.status);
    return r.json();
  }
  function read(data, from) {
    return data.elements.map((e) => {
      const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
      const kind = [t.amenity, t.leisure, t.tourism].find((k) => KINDS[k]);
      return t.name && kind && lat != null ? { name: t.name, kind, lat, lon, dist: distance(from, { lat, lon }), bearing: bearing(from, { lat, lon }) } : null;
    }).filter(Boolean).sort((a, b) => a.dist - b.dist);
  }

  /* ---------- comfort, with its reasons on show ---------- */
  function judge(data, list) {
    const roads = data.elements.filter((e) => e.tags?.highway), known = roads.filter((r) => r.tags.lit);
    const lit = known.filter((r) => r.tags.lit === "yes").length;
    if (!list.length && !roads.length) return { level: "unknown", why: [["ask", "There's too little map data here to say."]] };
    const open = list.filter((p) => p.dist < 300 && ["cafe", "restaurant", "pharmacy"].includes(p.kind)).length;
    const why = []; let score = 0;
    if (open >= 3) { score += 2; why.push(["ok", `${open} cafés and shops within 300 m`]); }
    else if (open) { score += 1; why.push(["ok", "A shop or café close by"]); }
    else why.push(["care", "Few shops or cafés close by"]);
    if (known.length >= 2) {
      if (lit / known.length >= 0.5) { score += 1; why.push(["ok", "Streets nearby are mapped as lit"]); }
      else why.push(["care", "Some streets may be poorly lit"]);
    } else why.push(["ask", "The map doesn't say if streets are lit"]);
    if (isNight()) { score -= 1; why.push(["care", "It's late, so stay where people are"]); } else why.push(["ok", "It's daytime"]);
    return { level: score >= 2 ? "calm" : score === 1 ? "okay" : "careful", why };
  }
  function show({ level, why }) {
    const title = { calm: "This area feels calm.", okay: "This area feels okay.", careful: "Take a little extra care here.", unknown: "Voyni can't read this area." }[level];
    $("#near-title").textContent = title;
    $("#evidence").replaceChildren(...why.map(([k, t]) => h("li", { class: k }, icon({ ok: "i-check", care: "i-care", ask: "i-ask" }[k]), t)));
    window.areaRead = { level, title, example, at: new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) };
    renderToday();
  }

  /* ---------- choosing places ---------- */
  function choose() {
    const likes = LIKES[state.profile?.type] || LIKES.calm, order = Object.keys(likes);
    const list = isNight() && filter !== "help" ? places.filter((p) => !OUTDOORS.includes(p.kind)) : places; // no parks or viewpoints after dark
    if (filter === "eat") return list.filter((p) => ["cafe", "restaurant"].includes(p.kind));
    if (filter === "quiet") return list.filter((p) => ["garden", "park", "place_of_worship", "library"].includes(p.kind));
    if (filter === "help") return list.filter((p) => HELP.includes(p.kind));
    return list.filter((p) => likes[p.kind] || !HELP.includes(p.kind)).map((p) => ({ ...p, why: likes[p.kind], rank: (likes[p.kind] ? order.indexOf(p.kind) * 180 : 1500) + p.dist })).sort((a, b) => a.rank - b.rank);
  }

  function draw() {
    $("#near-filter").replaceChildren(...FILTERS.map(([k, t]) => h("button", { class: "chip", "aria-pressed": String(k === filter), onclick: () => { filter = k; picked = null; draw(); } }, t)));
    const list = choose().slice(0, 6);
    $("#places").replaceChildren(...(list.length ? list.map((p, i) => {
      const to = p.lat != null ? `${p.lat},${p.lon}` : encodeURIComponent(p.name + ", Rishikesh");
      return h("li", { class: picked === i ? "on" : null, id: "place-" + i }, h("span", { class: "num" }, String(i + 1)),
        h("span", {}, h("b", {}, p.name), h("small", {}, KINDS[p.kind][0] + (p.why ? ", " + p.why : ""))),
        h("a", { href: `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${to}`, target: "_blank", rel: "noopener", "aria-label": `Walk to ${p.name}, ${far(p.dist)}` }, far(p.dist), h("small", {}, "Walk")));
    }) : started && $("#near-title").textContent.startsWith("Looking") ? [] : [h("li", { class: "empty" }, filter === "help" ? "None found on the map within 1 km. In an emergency call 112." : "Nothing found within 1 km.")]));
    drawRadar(list);
    drawPins(list);
  }
  function pick(i) { picked = i; draw(); document.getElementById("place-" + i)?.scrollIntoView({ block: "center", behavior: "smooth" }); }

  /* ---------- radar: true direction, distance squeezed so near things stay readable ---------- */
  function drawRadar(list) {
    const W = 400, H = 344, cx = 200, cy = 166, R = 138;
    const r = (m) => R * Math.sqrt(Math.min(m, NEAR) / NEAR);
    const rings = [250, 500, 1000].map((m) => `<circle cx="${cx}" cy="${cy}" r="${r(m).toFixed(1)}" fill="${m === 1000 ? "#0F5261" : m === 500 ? "#146172" : "#1B7183"}"/>`).reverse().join("");
    const labels = [250, 500].map((m) => `<text x="${cx}" y="${(cy + r(m) - 6).toFixed(1)}" text-anchor="middle">${m} m</text>`).join("");
    const spots = [250, 500].map((m) => [cx, cy + r(m) - 11]);
    const pins = list.map((p, i) => {
      let a = rad(p.bearing), d = Math.max(34, r(p.dist)), x, y, tries = 0;
      do { x = cx + d * Math.sin(a); y = cy - d * Math.cos(a); a += 0.16; } while (spots.some((s) => Math.hypot(s[0] - x, s[1] - y) < 35) && tries++ < 30);
      spots.push([x, y]);
      return `<g class="pin${picked === i ? " on" : ""}" data-i="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="16"/><text y="5.5">${i + 1}</text></g>`;
    }).join("");
    $("#radar").innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Places around you by direction and distance">${rings}${labels}
      <text x="${cx}" y="22" text-anchor="middle">North</text><circle class="pulse" cx="${cx}" cy="${cy}" r="16"/><circle cx="${cx}" cy="${cy}" r="9" fill="var(--accent)" stroke="#fff" stroke-width="3"/>${pins}</svg>`;
  }
  $("#radar").addEventListener("click", (e) => { const g = e.target.closest(".pin"); if (g) pick(Number(g.dataset.i)); });

  /* ---------- street map, if tiles arrive ---------- */
  function drawMap(pos) {
    if (map) { map.remove(); map = null; }
    if (!window.L) return;
    $("#map").hidden = false;
    map = L.map("map", { zoomControl: false }).setView([pos.lat, pos.lon], 16);
    let ok = false;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" })
      .on("tileload", () => { ok = true; $("#radar").hidden = true; $("#map").hidden = false; })
      .on("tileerror", () => { if (!ok) { $("#map").hidden = true; $("#radar").hidden = false; } })
      .addTo(map);
    map.attributionControl.setPosition("topleft").setPrefix("");
    L.marker([pos.lat, pos.lon], { icon: L.divIcon({ className: "lpin you" }), title: "You are here" }).addTo(map);
    setTimeout(() => map && map.invalidateSize(), 60);
  }
  function drawPins(list) {
    markers.forEach((m) => m.remove());
    markers = map && me ? list.filter((p) => p.lat != null).map((p, i) => L.marker([p.lat, p.lon], { title: p.name, icon: L.divIcon({ className: "lpin" + (picked === i ? " on" : ""), html: String(i + 1) }) }).on("click", () => pick(i)).addTo(map)) : [];
  }
})();
