/* Voyni website scripts (used by all 7 pages).
   1. mobile menu button   2. footer year
   3. contact form: check that nothing is left blank   4. message counter */
(function () {
  "use strict";

  /* 1. Mobile menu: the Menu button shows or hides the navigation list */
  var toggle = document.getElementById("menu-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  /* 2. Put the current year in the footer */
  var year = document.getElementById("year");
  if (year) { year.textContent = new Date().getFullYear(); }

  /* 3. Contact form */
  var form = document.getElementById("contact-form");
  if (!form) { return; }

  var counter = document.getElementById("counter");
  var message = document.getElementById("message");
  if (message && counter) {
    message.addEventListener("input", function () {
      counter.textContent = message.value.length + " / 1000";
    });
  }

  /* shows or clears the red message under a field */
  function setError(id, text) {
    var box = document.getElementById("err-" + id);
    if (box) { box.textContent = text; }
  }

  /* returns true when the form is complete; otherwise shows what is missing */
  function check() {
    var firstBad = null;

    function fail(id, field, text) {
      setError(id, text);
      if (field) { field.setAttribute("aria-invalid", "true"); }
      if (!firstBad) { firstBad = field; }
    }
    function pass(id, field) {
      setError(id, "");
      if (field) { field.removeAttribute("aria-invalid"); }
    }

    var name = form.elements["name"];
    if (name.value.trim() === "") { fail("name", name, "Please tell us your name."); } else { pass("name", name); }

    var email = form.elements["email"];
    var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    if (!emailOk) { fail("email", email, "Please enter a valid email address."); } else { pass("email", email); }

    var who = form.elements["who"];
    if (who.value === "") { fail("who", who, "Please choose one option."); } else { pass("who", who); }

    var trips = form.querySelectorAll('input[name="trips"]');
    var picked = Array.prototype.some.call(trips, function (r) { return r.checked; });
    if (!picked) { fail("trips", trips[0], "Please choose one option."); } else { pass("trips", trips[0]); }

    if (message.value.trim().length < 10) { fail("message", message, "Please write at least 10 characters."); } else { pass("message", message); }

    var consent = form.elements["consent"];
    if (!consent.checked) { fail("consent", consent, "Please tick the box so we can store your message."); } else { pass("consent", consent); }

    if (firstBad) { firstBad.focus(); return false; }
    return true;
  }

  form.addEventListener("submit", function (event) {
    if (!check()) { event.preventDefault(); }
  });
})();
