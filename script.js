/* ============================================================
   heyojayy — ascii slides
   Navigation: keys, buttons, dots, wheel, swipe
   ============================================================ */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Theme toggle ---------- */
  var themeToggle = document.getElementById("themeToggle");

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#f3f8fc" : "#05070a");
    if (themeToggle) themeToggle.textContent = "theme: " + theme;
  }

  var saved = null;
  try { saved = localStorage.getItem("jay-theme"); } catch (e) {}
  applyTheme(saved === "light" ? "light" : "dark");

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem("jay-theme", next); } catch (e) {}
    });
  }

  /* ---------- Slides ---------- */
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var total = slides.length;
  var current = 0;

  var counter = document.getElementById("counter");
  var nameEl = document.getElementById("slideName");
  var fill = document.getElementById("progressFill");
  var prevBtn = document.getElementById("prevBtn");
  var nextBtn = document.getElementById("nextBtn");
  var dotsWrap = document.getElementById("dots");

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  var dots = slides.map(function (slide, i) {
    var dot = document.createElement("button");
    dot.type = "button";
    dot.className = "dot";
    dot.setAttribute("aria-label", "Go to slide " + (i + 1) + " — " + (slide.getAttribute("data-name") || ""));
    dot.addEventListener("click", function () { goTo(i); });
    if (dotsWrap) dotsWrap.appendChild(dot);
    return dot;
  });

  function goTo(index) {
    index = Math.max(0, Math.min(total - 1, index));
    current = index;

    slides.forEach(function (slide, i) {
      var active = i === current;
      slide.classList.toggle("is-active", active);
      slide.classList.toggle("is-before", i < current);
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      if ("inert" in slide) slide.inert = !active;
      if (active) slide.scrollTop = 0;
    });

    dots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === current);
      if (i === current) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });

    if (counter) counter.textContent = pad(current + 1) + " / " + pad(total);
    if (nameEl) nameEl.textContent = slides[current].getAttribute("data-name") || "";
    if (fill) fill.style.width = ((current + 1) / total * 100) + "%";
    if (prevBtn) prevBtn.disabled = current === 0;
    if (nextBtn) nextBtn.disabled = current === total - 1;

    var id = slides[current].id;
    if (id && history.replaceState) {
      try { history.replaceState(null, "", "#" + id); } catch (e) {}
    }
  }

  function findSlide(id) {
    for (var i = 0; i < total; i++) {
      if (slides[i].id === id) return i;
    }
    return -1;
  }

  var start = findSlide(location.hash.slice(1));
  goTo(start < 0 ? 0 : start);

  window.addEventListener("hashchange", function () {
    var i = findSlide(location.hash.slice(1));
    if (i >= 0 && i !== current) goTo(i);
  });

  /* ---------- Buttons ---------- */
  if (prevBtn) prevBtn.addEventListener("click", function () { goTo(current - 1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { goTo(current + 1); });

  /* ---------- In-page links ---------- */
  document.addEventListener("click", function (e) {
    var link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    var i = findSlide(link.getAttribute("href").slice(1));
    if (i >= 0) {
      e.preventDefault();
      goTo(i);
    }
  });

  /* ---------- Keyboard ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var key = e.key;
    var onControl = e.target && e.target.closest ? e.target.closest("a, button") : null;

    if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown" || (key === " " && !onControl)) {
      e.preventDefault();
      goTo(current + 1);
    } else if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") {
      e.preventDefault();
      goTo(current - 1);
    } else if (key === "Home") {
      e.preventDefault();
      goTo(0);
    } else if (key === "End") {
      e.preventDefault();
      goTo(total - 1);
    }
  });

  /* ---------- Wheel ---------- */
  var wheelLock = false;
  var wheelTimer = null;

  window.addEventListener("wheel", function (e) {
    var slide = slides[current];
    var dy = e.deltaY;
    if (Math.abs(dy) < 4) return;

    // Let a tall slide scroll on its own first.
    if (slide.scrollHeight - slide.clientHeight > 4) {
      if (dy > 0 && slide.scrollTop + slide.clientHeight < slide.scrollHeight - 2) return;
      if (dy < 0 && slide.scrollTop > 2) return;
    }

    if (wheelLock) {
      e.preventDefault();
      return;
    }
    if (Math.abs(dy) < 18) return;

    e.preventDefault();
    wheelLock = true;
    goTo(current + (dy > 0 ? 1 : -1));
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () { wheelLock = false; }, 850);
  }, { passive: false });

  /* ---------- Touch swipe ---------- */
  var startX = 0;
  var startY = 0;
  var tracking = false;

  window.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) return;
    tracking = true;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  }, { passive: true });

  window.addEventListener("touchend", function (e) {
    if (!tracking) return;
    tracking = false;

    var t = e.changedTouches[0];
    var dx = t.clientX - startX;
    var dy = t.clientY - startY;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      goTo(current + (dx < 0 ? 1 : -1));
      return;
    }

    if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.2) {
      var slide = slides[current];
      if (slide.scrollHeight - slide.clientHeight > 4 && !reduceMotion) return;
      goTo(current + (dy < 0 ? 1 : -1));
    }
  }, { passive: true });
})();
