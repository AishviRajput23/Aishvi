/* Voyni scene: the living landscape behind the app.
   - The sky follows the real time of day.
   - The hanging bridge is the trip: one flag per day, and the traveller walks it.
   scene({ hour, day, days, bag }) returns an SVG string. */
(() => {
  const PHASES = {
    dawn:  { sky: ["#F3A98F", "#FCE3B4"], sun: "#FFF4D2", far: "#C99AA0", mid: "#8C7C93", near: "#4F6B78", lit: "#6D8790", bank: "#2C5560", water: ["#F2C9A5", "#7FA9AE"], line: "#2B3F4C", dark: false },
    day:   { sky: ["#4FB0CC", "#D9F1E4"], sun: "#FFF6C9", far: "#9CCBCB", mid: "#5FA3A0", near: "#2F7D78", lit: "#4B9A8D", bank: "#1D5F5E", water: ["#BFE6DF", "#3E9CA6"], line: "#12404A", dark: false },
    dusk:  { sky: ["#3A3F7A", "#F79A5F"], sun: "#FFD98A", far: "#B5677F", mid: "#7A4A78", near: "#40406E", lit: "#5B5487", bank: "#23305A", water: ["#F2A66E", "#4A4C86"], line: "#141E3C", dark: true },
    night: { sky: ["#061826", "#1D4F69"], sun: "#F3F0DC", far: "#1F4D63", mid: "#163E53", near: "#0F3042", lit: "#1C4659", bank: "#0A2433", water: ["#1F5A70", "#0C2C3D"], line: "#04121C", dark: true }
  };

  const phaseOf = (h) => (h >= 5 && h < 8 ? "dawn" : h >= 8 && h < 17 ? "day" : h >= 17 && h < 20 ? "dusk" : "night");

  /* the deck sags a little between its two towers */
  const X0 = 74, X1 = 330, DECK = 292;
  const deckY = (t) => DECK + 10 * 4 * t * (1 - t);
  const cableY = (t) => 214 + 62 * 4 * t * (1 - t);
  const at = (t) => X0 + (X1 - X0) * t;

  function temple(x, y, s, c, lit, glow) {
    /* a stepped shikhara: body, tower, light side, flag */
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-13 0V-20H13V0Z" fill="${c}"/><path d="M3 0V-20H13V0Z" fill="${lit}"/>
      <path d="M-11-20C-10-38-5-50 0-60 5-50 10-38 11-20Z" fill="${c}"/><path d="M2-20C4-38 3-50 0-60 5-50 10-38 11-20Z" fill="${lit}"/>
      <path d="M-15-20H15" stroke="${c}" stroke-width="3"/><path d="M0-60V-72" stroke="${c}" stroke-width="1.4"/>
      <path class="flag" d="M0-72 10-69 0-65Z" fill="#F5A623"/>
      <path d="M-4 0V-9a4 4 0 0 1 8 0V0Z" fill="${glow}"/></g>`;
  }

  function houses(c, lit, glow) {
    const list = [[12, 26, 20], [34, 19, 28], [88, 22, 17], [112, 18, 24], [132, 22, 15]];
    return list.map(([x, w, h], i) => `<path d="M${x} 262V${262 - h}H${x + w}V262Z" fill="${i % 2 ? lit : c}"/>
      <rect x="${x + 4}" y="${262 - h + 5}" width="4" height="5" rx="1" fill="${glow}"/><rect x="${x + w - 9}" y="${262 - h + 5}" width="4" height="5" rx="1" fill="${glow}"/>`).join("");
  }

  function traveller(bag, line) {
    return `<ellipse cx="0" cy="1" rx="8" ry="1.8" fill="#000" opacity=".18"/>
      <g class="walk"><path class="leg a" d="M-1-13-4 0" stroke="${line}" stroke-width="3.6" stroke-linecap="round"/>
      <path class="leg b" d="M1-13 4 0" stroke="${line}" stroke-width="3.6" stroke-linecap="round"/>
      <rect x="-11.5" y="-28" width="9" height="15" rx="3.6" fill="${bag}"/><rect x="-11" y="-31" width="8" height="4" rx="2" fill="#fff"/>
      <path d="M-4-13C-5-22-4-28 1-28S6-22 5-13Z" fill="#fff"/><path d="M1-28C6-28 6-22 5-13H2Z" fill="#E4EEF0"/>
      <path d="M2-25 8-18" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      <circle cx="1.5" cy="-33" r="5" fill="#A9684A"/><path d="M-4-32C-5-39 1-41 5-38 6.5-36.5 6-35 5-35.2 2-36-1-35.5-1.5-31Z" fill="#23190F"/></g>`;
  }

  window.skyPhase = phaseOf;
  window.skyIsDark = (h) => PHASES[phaseOf(h)].dark;
  window.skyTop = (h) => PHASES[phaseOf(h)].sky[0];

  window.scene = function ({ hour = 12, day = 1, days = 5, bag = "#F5A623", id = "s" } = {}) {
    const name = phaseOf(hour), p = PHASES[name];
    const span = { dawn: [5, 8], day: [8, 17], dusk: [17, 20] }[name];
    const night = name === "night";
    /* sun climbs, crosses, and drops; the moon hangs to the right */
    let sx = 304, sy = 92;
    if (!night) {
      const t = (hour - span[0]) / (span[1] - span[0]);
      if (name === "dawn") { sx = 262 + 26 * t; sy = 196 - 60 * t; }
      if (name === "day") { sx = 288 + 50 * t; sy = 110 - 36 * Math.sin(Math.PI * t); }
      if (name === "dusk") { sx = 292 - 20 * t; sy = 138 + 62 * t; }
    }
    const glow = p.dark ? "#FFD27A" : "#FFF3D0";
    const n = Math.max(1, Math.min(days, 30));
    const pos = n === 1 ? 0.5 : Math.min(1, Math.max(0, (day - 1) / (n - 1)));
    const tt = 0.07 + pos * 0.86;

    const hangers = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return `M${at(t).toFixed(1)} ${cableY(t).toFixed(1)}V${deckY(t).toFixed(1)}`; }).join("");
    const curve = (f) => Array.from({ length: 25 }, (_, i) => { const t = i / 24; return `${i ? "L" : "M"}${at(t).toFixed(1)} ${f(t).toFixed(1)}`; }).join("");
    const flags = Array.from({ length: n }, (_, i) => {
      const t = n === 1 ? 0.5 : 0.07 + (i / (n - 1)) * 0.86;
      const done = i < day, w = Math.min(8, 150 / n);
      return `<path class="flag" d="M${(at(t) - w / 2).toFixed(1)} ${(cableY(t)).toFixed(1)}h${w}v${w * 1.15}l${-w / 2} ${-w * 0.3} ${-w / 2} ${w * 0.3}z" fill="${done ? bag : "#fff"}" opacity="${done ? 1 : 0.5}"/>`;
    }).join("");
    const stars = night ? Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 83 + 17) % 400}" cy="${(i * 47 + 9) % 170}" r="${i % 5 ? 0.9 : 1.6}" fill="#fff" opacity="${0.35 + (i % 4) * 0.18}"/>`).join("") : "";
    const tower = (x) => `<path d="M${x - 9} 312V212h18v100h-5v-72a4 4 0 0 0-8 0v72z" fill="${p.line}"/><path d="M${x + 4} 312V212h5v100z" fill="${p.lit}" opacity=".55"/><path d="M${x - 11} 212h22l-3-6h-16z" fill="${p.line}"/>`;

    return `<svg class="scene" viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="1" stop-color="${p.sky[1]}"/></linearGradient>
        <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.water[0]}"/><stop offset="1" stop-color="${p.water[1]}"/></linearGradient>
        <radialGradient id="${id}c"><stop offset="0" stop-color="${p.sun}" stop-opacity=".6"/><stop offset="1" stop-color="${p.sun}" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="-200" y="-400" width="800" height="401" fill="${p.sky[0]}"/><rect x="-200" width="800" height="270" fill="url(#${id}a)"/>${stars}
      <circle cx="${sx}" cy="${sy}" r="${night ? 46 : 74}" fill="url(#${id}c)"/>${night ? `<path d="M${sx} ${sy - 15}a15 15 0 1 0 14 21 12.5 12.5 0 0 1-14-21z" fill="${p.sun}"/>` : `<circle cx="${sx}" cy="${sy}" r="21" fill="${p.sun}"/>
      <g class="birds" fill="none" stroke="${p.line}" stroke-width="1.6" stroke-linecap="round" opacity=".6"><path d="M206 146q5-5 9 0 5-5 9 0"/><path d="M230 158q4-4 7 0 4-4 7 0"/></g>`}
      <path d="M-200 214C-90 190-40 196 16 172S96 150 134 176 210 206 246 176 330 148 372 172 520 196 600 190V320H-200Z" fill="${p.far}"/>
      <path d="M-200 236C-100 214-20 226 40 202S120 190 168 222 250 238 300 206 400 178 440 196 560 220 600 214V320H-200Z" fill="${p.mid}"/>
      <path d="M300 206C340 186 400 178 440 196V300H322C318 262 330 232 300 206Z" fill="${p.lit}" opacity=".5"/>
      <path d="M-200 236C-60 226 40 232 92 244S170 262 196 266H-200ZM232 268C270 262 290 232 344 226S560 222 600 230V300H232Z" fill="${p.near}"/>
      <path d="M344 226C400 220 560 222 600 230V300H352C362 270 366 246 344 226Z" fill="${p.lit}" opacity=".45"/>
      ${houses(p.bank, p.lit, glow)}${temple(70, 262, 0.82, p.bank, p.lit, glow)}${temple(150, 264, 0.42, p.bank, p.lit, glow)}
      <path d="M-200 262H176l8 6H-200z" fill="${p.bank}"/><path d="M-200 268H190l8 6H-200z" fill="${p.lit}"/><path d="M-200 274H204l8 6H-200z" fill="${p.bank}"/>
      <rect x="-200" y="280" width="800" height="150" fill="url(#${id}b)"/>
      <g stroke="#fff" stroke-linecap="round" opacity="${p.dark ? 0.22 : 0.5}"><path class="rip" d="M96 332h46M210 324h30M168 348h70M268 356h52M112 368h30" stroke-width="2"/></g>
      <path d="M${sx - 13} 292h26M${sx - 19} 304h38M${sx - 11} 317h22M${sx - 16} 331h32" stroke="${p.sun}" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <path d="M-200 430V316C-60 300 30 296 78 306 108 316 96 350 60 368 20 390-10 410-20 430Z" fill="${p.bank}"/>
      <path d="M600 430V312C480 298 380 296 326 308 300 320 318 346 350 364 380 384 396 410 400 430Z" fill="${p.bank}"/>
      <path d="M326 308C380 296 480 298 600 312V330C480 312 390 308 340 318Z" fill="${p.near}"/>
      <path d="${curve(cableY)}M${X0} 214 -40 300M${X1} 214 440 300" fill="none" stroke="${p.line}" stroke-width="2.4"/>
      <path d="${hangers}" stroke="${p.line}" stroke-width="1" opacity=".7"/>${flags}
      ${tower(X0)}${tower(X1)}
      <path d="M-60 ${DECK + 2}H${X0}${curve(deckY).replace("M", "L")}L460 ${DECK + 2}" fill="none" stroke="${p.line}" stroke-width="5"/>
      <g class="traveller" style="--x:${at(tt).toFixed(1)}px;--y:${(deckY(tt) - 2).toFixed(1)}px">${traveller(bag, p.line)}</g>
      <g fill="${p.near}"><path d="M372 300c-16-4-20-24-8-34 0-16 22-22 30-8 16-2 22 18 10 28 2 12-14 18-32 14z"/><path d="M384 312V280" stroke="${p.line}" stroke-width="4"/></g>
    </svg>`;
  };
})();
