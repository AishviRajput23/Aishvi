/* Voyni "What is this app?" introduction: 4 swipeable slides.
   openIntro(callback) shows it; the callback runs when the person finishes or skips. */
(() => {
  const root = $("#intro");
  if (!root) return;

  const slides = $$("#intro .slide");
  const dotsBox = $("#intro-dots");
  const nextBtn = $("#intro-next");
  const backBtn = $("#intro-back");
  let index = 0;
  let whenDone = null;

  function show(n) {
    index = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach((s, k) => {
      s.classList.toggle("active", k === index);
      s.setAttribute("aria-hidden", String(k !== index));
    });
    dotsBox.textContent = "";
    slides.forEach((_, k) => {
      const d = document.createElement("span");
      d.className = "dot-step" + (k === index ? " on" : k < index ? " done" : "");
      dotsBox.append(d);
    });
    backBtn.classList.toggle("invisible", index === 0);
    nextBtn.textContent = index === slides.length - 1 ? "Let's begin" : "Next";
  }

  function close() {
    root.hidden = true;
    const cb = whenDone;
    whenDone = null;
    if (cb) cb();
  }

  window.openIntro = function (done) {
    whenDone = done || null;
    root.hidden = false;
    show(0);
  };

  nextBtn.addEventListener("click", () => (index === slides.length - 1 ? close() : show(index + 1)));
  backBtn.addEventListener("click", () => show(index - 1));
  $("#intro-skip").addEventListener("click", close);

  /* swipe left / right on touch screens */
  let startX = null;
  root.addEventListener("pointerdown", (e) => { startX = e.clientX; });
  root.addEventListener("pointerup", (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) < 50) return;
    if (dx < 0) { if (index < slides.length - 1) show(index + 1); }
    else show(index - 1);
  });

  /* arrow keys */
  document.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.key === "ArrowRight") nextBtn.click();
    if (e.key === "ArrowLeft") backBtn.click();
  });
})();
