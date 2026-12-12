/* Voyni map + nearby places + comfort cues.
   Data: OpenStreetMap (tiles) and Overpass API (places, lit roads). */

const FALLBACK = { lat: 30.0869, lon: 78.2676 }; // Rishikesh, used if location is blocked
const RADIUS = 1000; // meters

let map, started = false;

window.onSafetyOpen = function () {
    if (!started) {
        started = true;
        initMap();
    } else if (map) {
        setTimeout(() => map.invalidateSize(), 50);
    }
};

function initMap() {
    if (!navigator.geolocation) return run(FALLBACK, false);
    navigator.geolocation.getCurrentPosition(
        (pos) => run({ lat: pos.coords.latitude, lon: pos.coords.longitude }, true),
        () => run(FALLBACK, false),
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

async function run(pos, isReal) {
    map = L.map("map", { zoomControl: false }).setView([pos.lat, pos.lon], 16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap contributors"
    }).addTo(map);

    L.circleMarker([pos.lat, pos.lon], {
        radius: 8, color: "#fff", weight: 3, fillColor: (getComputedStyle(document.documentElement).getPropertyValue("--lavender-700").trim() || "#6254A8"), fillOpacity: 1
    }).addTo(map).bindTooltip("You are here");

    setTimeout(() => map.invalidateSize(), 50);

    try {
        const data = await fetchNearby(pos);
        const places = parsePlaces(data, pos);
        drawPlaces(places);
        showComfort(readComfort(data, places), isReal);
    } catch (err) {
        showComfort({ level: "unknown", reason: "Couldn't load nearby info. Check your connection." }, isReal);
        $("#places-list").textContent = "Couldn't load places right now.";
    }
}

/* ---------- ask OpenStreetMap what's around ---------- */
async function fetchNearby({ lat, lon }) {
    const query = `
    [out:json][timeout:25];
    (
      node["amenity"~"cafe|restaurant|place_of_worship|hospital|police|pharmacy"](around:${RADIUS},${lat},${lon});
      way["amenity"~"cafe|restaurant|place_of_worship|hospital|police|pharmacy"](around:${RADIUS},${lat},${lon});
      node["leisure"="park"](around:${RADIUS},${lat},${lon});
      way["leisure"="park"](around:${RADIUS},${lat},${lon});
    );
    out center tags 60;
    way["highway"](around:200,${lat},${lon});
    out tags 60;`;
    const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        body: "data=" + encodeURIComponent(query)
    });
    if (!res.ok) throw new Error("Overpass error");
    return res.json();
}

/* ---------- turn raw data into a tidy list ---------- */
const TYPE_LABEL = {
    cafe: "Café", restaurant: "Restaurant", place_of_worship: "Place of worship",
    hospital: "Hospital", police: "Police", pharmacy: "Pharmacy", park: "Park"
};

function distanceM(a, b) { // haversine: straight-line meters between two points
    const R = 6371000, rad = (d) => (d * Math.PI) / 180;
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

function parsePlaces(data, me) {
    return data.elements
        .filter((e) => e.tags && e.tags.name && (e.tags.amenity || e.tags.leisure))
        .map((e) => {
            const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
            const kind = e.tags.amenity || e.tags.leisure;
            return { name: e.tags.name, kind, lat, lon, dist: distanceM(me, { lat, lon }) };
        })
        .filter((p) => p.lat && p.lon)
        .sort((a, b) => a.dist - b.dist);
}

function drawPlaces(places) {
    const list = $("#places-list");
    list.innerHTML = "";
    if (!places.length) { list.textContent = "No named places found nearby."; return; }

    places.slice(0, 5).forEach((p) => {
        L.circleMarker([p.lat, p.lon], { radius: 6, color: "#fff", weight: 2, fillColor: "#3E6E4C", fillOpacity: 1 })
            .addTo(map).bindTooltip(p.name);

        const row = document.createElement("div");
        row.className = "place";
        const left = document.createElement("div");
        const name = document.createElement("span");
        name.textContent = p.name;
        const type = document.createElement("small");
        type.textContent = TYPE_LABEL[p.kind] || "Place";
        left.append(name, type);
        const dist = document.createElement("span");
        dist.className = "dist";
        dist.textContent = p.dist < 1000 ? Math.round(p.dist / 10) * 10 + " m" : (p.dist / 1000).toFixed(1) + " km";
        row.append(left, dist);
        list.append(row);
    });
}

/* ---------- comfort cues (NOT a safety guarantee) ---------- */
function readComfort(data, places) {
    const hour = new Date().getHours();
    const isNight = hour >= 20 || hour < 6;

    const open = places.filter((p) => p.dist < 300 && ["cafe", "restaurant", "pharmacy"].includes(p.kind)).length;

    const roads = data.elements.filter((e) => e.tags && e.tags.highway);
    const taggedLit = roads.filter((r) => r.tags.lit).length;
    const lit = roads.filter((r) => r.tags.lit === "yes").length;

    let score = 0;
    const reasons = [];

    if (open >= 3) { score += 2; reasons.push("several cafés and shops close by"); }
    else if (open >= 1) { score += 1; reasons.push("a few shops nearby"); }
    else reasons.push("few shops or cafés nearby");

    if (taggedLit >= 2) {
        if (lit / taggedLit >= 0.5) { score += 1; reasons.push("streets are mapped as lit"); }
        else reasons.push("some streets may be poorly lit");
    }

    if (isNight) { score -= 1; reasons.push("it's late, so take extra care"); }

    // not enough data at all? say so honestly
    if (!places.length && !roads.length) {
        return { level: "unknown", reason: "Not enough map data here to say." };
    }

    const level = score >= 2 ? "calm" : score >= 1 ? "okay" : "careful";
    return { level, reason: reasons.join(" · ") };
}

function showComfort({ level, reason }, isReal) {
    const screen = $("#safety");
    screen.classList.remove("calm", "careful", "unknown");
    screen.classList.add(level === "okay" ? "calm" : level);

    const titles = {
        calm: "This area feels calm.",
        okay: "This area feels okay.",
        careful: "Take a little extra care here.",
        unknown: "We can't read this area yet."
    };
    $("#safety-title").textContent = titles[level];
    $("#safety-text").textContent = reason;
    $("#safety-time").textContent = isReal ? "Updated just now" : "Showing Rishikesh (location off)";
}