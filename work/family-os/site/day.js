// FamilyOS landing page.
// Scene one is a day on the kitchen counter: scroll moves the clock, and the iPad shows what the
// app really does as the hours pass (events crossed out as they end, the quiet dinner screen, the
// dinner cards, screens off, bedtime one step at a time, then dark).
// Scene two walks the app's other parts, one tab at a time.
(() => {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return "rgb(" + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",") + ")"; };
  const day = $("day"), stage = $("stage"), screen = $("screen"), tabs = $("tabs"), stage2 = $("stage2"), screen2 = $("screen2");
  const set = (k, v) => stage.style.setProperty(k, v);

  // ---- where things happen along the day (0..1 of the scroll) ----
  const PH = { clock: [0.035, 0.27], quiet: [0.29, 0.34], press: [0.445, 0.465], sheetIn: [0.465, 0.51], prompts: [0.51, 0.735],
               sheetOut: [0.735, 0.765], bedIn: [0.8, 0.83], steps: [0.83, 0.955], off: [0.965, 0.99] };
  // the room: [progress, wall, counter top, counter face]
  const ROOM = [
    [0.00, "#f6efe2", "#efe6d8", "#e2d5c1"], [0.14, "#faf7f2", "#f1e9dc", "#e4d8c5"], [0.25, "#f0cba9", "#dfba97", "#c9a181"],
    [0.32, "#3d2f27", "#332720", "#28201a"], [0.765, "#3a2c25", "#30251e", "#251d18"], [0.81, "#1c2236", "#171c2c", "#111523"], [1.00, "#141929", "#101422", "#0b0e19"],
  ];
  const room = (p, col) => { let i = 0; while (i < ROOM.length - 2 && p > ROOM[i + 1][0]) i++; const a = ROOM[i], b = ROOM[i + 1]; return mix(a[col], b[col], clamp((p - a[0]) / (b[0] - a[0]))); };

  const T0 = 7 * 60 + 40, T1 = 17 * 60 + 45;
  const marks = [["ev1", 11 * 60 + 30, "done"], ["ev2", 16 * 60 + 45, "done"], ["ev3", T1 - 20, "now"],
                 ["th1", 9 * 60 + 10, "done"], ["th2", 12 * 60 + 40, "done"], ["th3", 15 * 60 + 20, "done"]].map(([id, at, cls]) => ({ el: $(id), at, cls }));

  // the dinner cards the page reads out, one of each kind (all from the app's own sets)
  const PROMPTS = [
    { k: "Grace", t: "Each person names one thing they’re thankful for today.", band: 0 },
    { k: "How was your day", t: "Highs and lows: the best part of your day and the hardest part.", band: 1 },
    { k: "Something extra · A story", t: "Tell the story of the day Lucia was born.", band: 2, x: 0 },
    { k: "Something extra · A game", t: "Would you rather have a pet dragon or a pet dinosaur?", band: 2, x: 1 },
    { k: "Something extra · A question", t: "What’s a place you’d love for us to go back to?", band: 2, x: 2 },
    { k: "Something extra · Kid’s pick", t: "Lucia, if you could be any animal tomorrow, which one?", band: 2, x: 3 },
  ];
  const STEPS = [
    ["Screens off, teeth, pajamas", "Screens went off an hour ago. Teeth, pajamas, lights low."],
    ["Read together", "You read to them, or they read to you. Talk about it a little."],
    ["Look back", "When did you feel brave today?"],
    ["Bless our family", "Say one good wish for each person in this house."],
    ["Lights out", "A hug, and the same last words every night."],
  ];

  // swap a block's words with a short fade
  const swapper = (box, apply) => { let t = 0, cur = -1; return (i) => { if (i === cur) return; const first = cur < 0; cur = i;
    if (first) return apply(i); box.classList.add("swap"); clearTimeout(t); t = setTimeout(() => { apply(cur); box.classList.remove("swap"); }, 260); }; };
  const sheet = $("sheet"), bands = [...sheet.querySelectorAll(".band")], xsets = [...sheet.querySelectorAll(".xset")], xchips = [...sheet.querySelectorAll(".chips > span")];
  const showPrompt = swapper($("cue"), (i) => { $("cue-k").textContent = PROMPTS[i].k; $("cue-t").textContent = PROMPTS[i].t; });
  let promptAt = -1;
  const pickPrompt = (i) => { if (i === promptAt) return; promptAt = i; const pr = PROMPTS[i]; showPrompt(i);
    bands.forEach((b, n) => b.classList.toggle("on", n === pr.band));
    const x = pr.x ?? 0; xsets.forEach((s, n) => s.classList.toggle("on", n === x)); xchips.forEach((s, n) => s.classList.toggle("on", n === x)); };
  const dots = [...$("bd-dots").children];
  const showStep = swapper($("bed"), (i) => { $("bd-t").textContent = STEPS[i][0]; $("bd-s").textContent = STEPS[i][1];
    $("bd-n").textContent = i === STEPS.length - 1 ? "We did bedtime" : "Next"; dots.forEach((d, n) => d.classList.toggle("on", n === i)); });
  let quietMode = "";
  const setQuiet = (m) => { if (m === quietMode) return; quietMode = m; $("quiet").classList.toggle("screens", m === "screens");
    $("q-clock").textContent = m === "screens" ? "7:00 PM" : "5:45 PM"; $("q-label").textContent = m === "screens" ? "Screens off" : "Dinner time";
    $("q-q").textContent = m === "screens" ? "Bedtime at 8:00 PM." : "What’s something small that made you smile today?"; };

  // ---- sizes ----
  let target = 0, p = -1, lastClock = "", kView = 1;
  // ?screen shows only the iPad's screen, full window, driven by FamilyDay.seek (used to record the tile's film)
  const ONLY = /[?&]screen\b/.test(location.search); if (ONLY) document.body.classList.add("only");
  const measure = () => { if (ONLY) return; const r = day.getBoundingClientRect(); target = clamp(-r.top / Math.max(1, r.height - innerHeight)); tabsAt(); };
  const fit = () => {
    const narrow = screen.clientWidth < 480;                 // phones get the simpler Today, drawn larger
    $("ui").classList.toggle("narrow", narrow);
    $("ui").style.transform = "scale(" + (screen.clientWidth / (narrow ? 720 : 1000)).toFixed(5) + ")";
    kView = screen.clientWidth / 800;
    for (const v of document.querySelectorAll(".view")) if (v !== sheet) v.style.transform = "scale(" + (v.parentElement.clientWidth / 800).toFixed(5) + ")";
    measure(); if (p >= 0) draw();
  };

  // ---- the day ----
  const draw = () => {
    set("--wall", room(p, 1)); set("--top", room(p, 2)); set("--face", room(p, 3));
    const dim = smooth(0.27, 0.33, p), night = p > 0.6;
    set("--text", mix("#1b1a19", "#f4efe6", smooth(0.285, 0.32, p)));
    set("--dim", dim.toFixed(3));
    if (!night) {                                           // window light crossing the wall
      const s = smooth(0, 0.33, p);
      set("--sun", mix(mix("#fff0b8", "#fff7de", smooth(0, 0.14, p)), "#ffb777", smooth(0.14, 0.26, p)));
      set("--sun-a", (0.7 * (1 - smooth(0.27, 0.33, p))).toFixed(3)); set("--sun-x", (s * 62).toFixed(2)); set("--sun-y", (s * 20).toFixed(2));
    } else {                                                // moonlight
      set("--sun", "#aebde9"); set("--sun-a", (0.2 * smooth(0.79, 0.84, p)).toFixed(3)); set("--sun-x", "6"); set("--sun-y", "3");
    }

    const m = Math.round(T0 + (T1 - T0) * smooth(PH.clock[0], PH.clock[1], p)), h24 = Math.floor(m / 60);
    const txt = ((h24 + 11) % 12 + 1) + ":" + String(m % 60).padStart(2, "0");
    if (txt !== lastClock) { lastClock = txt; $("clock").textContent = txt; $("ampm").textContent = h24 < 12 ? "AM" : "PM";
      $("hello").textContent = h24 < 12 ? "Good morning" : h24 < 17 ? "Good afternoon" : "Good evening";
      for (const k of marks) k.el.classList.toggle(k.cls, m >= k.at); }

    const q = smooth(PH.quiet[0], PH.quiet[1], p);
    $("today").style.opacity = (1 - smooth(0, 0.7, q)).toFixed(3);
    $("quiet").style.opacity = smooth(0.25, 1, q).toFixed(3);
    screen.style.background = mix("#faf7f2", "#1f1c18", q);
    setQuiet(p > 0.6 ? "screens" : "dinner");
    $("q-start").classList.toggle("press", p > PH.press[0] && p < PH.press[1]);

    const up = smooth(PH.sheetIn[0], PH.sheetIn[1], p) * (1 - smooth(PH.sheetOut[0], PH.sheetOut[1], p));
    sheet.style.transform = "translate3d(0," + ((1 - up) * screen.clientHeight * 1.06).toFixed(1) + "px,0) scale(" + kView.toFixed(5) + ")";
    sheet.style.visibility = up > 0.001 ? "visible" : "hidden";
    const reading = p >= PH.prompts[0] && p <= PH.prompts[1];
    sheet.classList.toggle("pick", reading);
    pickPrompt(clamp(Math.floor((p - PH.prompts[0]) / ((PH.prompts[1] - PH.prompts[0]) / PROMPTS.length)), 0, PROMPTS.length - 1));

    $("bed").style.opacity = smooth(PH.bedIn[0], PH.bedIn[1], p).toFixed(3);
    showStep(clamp(Math.floor((p - PH.steps[0]) / ((PH.steps[1] - PH.steps[0]) / STEPS.length)), 0, STEPS.length - 1));
    const off = smooth(PH.off[0], PH.off[1], p);
    $("off").style.opacity = off.toFixed(3);
    set("--glow", Math.max(dim * (1 - q), up, smooth(PH.bedIn[0], PH.bedIn[1], p) * 0.5 * (1 - off)).toFixed(3));

    // words
    const fade = (el, a, b, c, d, lift = 2) => { const o = smooth(a, b, p) * (1 - smooth(c, d, p)); el.style.opacity = o.toFixed(3);
      el.style.transform = "translate3d(0," + ((1 - smooth(a, b, p)) * lift).toFixed(2) + "svh,0)"; };
    const out = smooth(0.03, 0.08, p);
    $("brand").style.opacity = (1 - out).toFixed(3); $("brand").style.transform = "translate3d(0," + (-out * 3).toFixed(2) + "svh,0)";
    fade($("say1"), 0.345, 0.375, 0.435, 0.46);
    fade($("cue"), 0.5, 0.525, 0.725, 0.745);
    fade($("say4"), 0.835, 0.855, 0.94, 0.96);
    const at = p < 0.28 ? 0 : p < 0.77 ? 1 : 2;
    $("times").querySelectorAll("button").forEach((b, n) => b.classList.toggle("on", n === at));
  };

  // ---- the tabs ----
  const TABS = window.FOS_TABS || [], views = [...screen2.querySelectorAll(".tab")], chips = $("chips"), chipBtns = [...chips.querySelectorAll("button")];
  const head = stage2.querySelector(".tabhead");
  const showTab = swapper(head, (i) => { $("tab-name").textContent = TABS[i].name; $("tab-line").textContent = TABS[i].line; });
  let tabNow = -1;
  const tabsAt = () => { const r = tabs.getBoundingClientRect(); setTab(clamp(Math.floor(clamp(-r.top / Math.max(1, r.height - innerHeight)) * TABS.length), 0, TABS.length - 1)); };
  const setTab = (i) => {
    if (i === tabNow) return; tabNow = i;
    views.forEach((v, n) => v.classList.toggle("on", n === i));
    stage2.style.setProperty("--wall", TABS[i].wall); showTab(i);
    chipBtns.forEach((b, n) => b.classList.toggle("on", n === i));
    const b = chipBtns[i]; chips.scrollTo({ left: b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  };

  const tick = () => { const next = p < 0 ? target : p + (target - p) * 0.14; if (Math.abs(next - p) > 0.0003) { p = next; draw(); } requestAnimationFrame(tick); };
  const go = (y) => scrollTo({ top: y, behavior: "smooth" });
  $("times").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(day.offsetTop + (day.offsetHeight - innerHeight) * +b.dataset.to); });
  chips.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(tabs.offsetTop + (tabs.offsetHeight - innerHeight) * ((+b.dataset.i + 0.5) / TABS.length)); });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.2 });
  document.querySelectorAll(".rise").forEach((el) => io.observe(el));
  addEventListener("scroll", measure, { passive: true });
  addEventListener("resize", fit);
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  document.fonts?.ready.then(fit);
  fit(); tick(); if (ONLY) setTab(0);
  window.FamilyDay = { get p() { return p; }, get tab() { return tabNow; },
    // 0..1 is the day; 1..2 walks the tabs (film only)
    seek(v) { const tab = v > 1; document.body.classList.toggle("t", tab); if (tab) setTab(clamp(Math.floor((v - 1) * TABS.length), 0, TABS.length - 1)); else { p = target = clamp(v); draw(); } } };
})();
