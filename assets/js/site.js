/* Bastien Dupé — Portfolio : interactions du site (sans dépendance) */
(function () {
  "use strict";
  var doc = document, win = window;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var reduce = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------
     Traduction FR → EN : chaque texte affiché est remplacé à la volée.
     Le français reste la version d’origine ; le choix est mémorisé.
     ------------------------------------------------------------------ */
  var I18N = (function () {
    var DICT = win.BD_DICT || {};
    var KEY = "bd-lang", ATTRS = ["placeholder", "aria-label", "title", "alt"];
    var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CODE: 1, PRE: 1, svg: 1, SVG: 1 };
    var orig = new WeakMap(), mine = new WeakMap(), aOrig = new WeakMap(), aMine = new WeakMap();
    var lang = "fr";
    try { lang = localStorage.getItem(KEY) === "en" ? "en" : "fr"; } catch (e) {}
    var extra = win.__bdDictExtra = win.__bdDictExtra || {};
    var norm = function (s) { return String(s).replace(/[  ]/g, " ").replace(/\s+/g, " ").trim(); };
    function tr(k) {
      if (Object.prototype.hasOwnProperty.call(DICT, k)) return DICT[k];
      if (Object.prototype.hasOwnProperty.call(extra, k)) return extra[k];
      var m;
      if ((m = k.match(/^Tout télécharger \((\d+) photos\)$/))) return "Download all (" + m[1] + " photos)";
      if ((m = k.match(/^Trop d’essais\. Réessayez dans (\d+) s\.$/))) return "Too many attempts. Try again in " + m[1] + " s.";
      if ((m = k.match(/^Partie (\d+)\/(\d+) · (\d+)\/(\d+)$/))) return "Part " + m[1] + "/" + m[2] + " · " + m[3] + "/" + m[4];
      if ((m = k.match(/^Partie (\d+) · photos (\d+) à (\d+)$/))) return "Part " + m[1] + " · photos " + m[2] + " to " + m[3];
      if ((m = k.match(/^Préparation… (\d+)\/(\d+)$/))) return "Preparing… " + m[1] + "/" + m[2];
      if ((m = k.match(/^(\d+) vidéo(s?)$/i))) return m[1] + " video" + m[2];
      if ((m = k.match(/^(\d+) photo(s?)$/i))) return m[1] + " photo" + m[2];
      if ((m = k.match(/^Téléchargé \((\d+) manquante?s?\)$/))) return "Downloaded (" + m[1] + " missing)";
      return null;
    }
    function skipped(el) { return !el || SKIP[el.tagName] || (el.closest && el.closest("[data-no-translate]")); }
    function text(node) {
      if (skipped(node.parentElement)) return;
      var cur = node.nodeValue || "";
      if (mine.has(node) && mine.get(node) !== cur) { orig.delete(node); mine.delete(node); }
      var src = orig.has(node) ? orig.get(node) : cur;
      if (lang === "en") {
        var k = norm(src); if (!k) return;
        var en = tr(k); if (en == null) return;
        var next = (src.match(/^\s*/) || [""])[0] + en + (src.match(/\s*$/) || [""])[0];
        orig.set(node, src); mine.set(node, next);
        if (cur !== next) node.nodeValue = next;
      } else if (orig.has(node)) {
        var fr = orig.get(node); orig.delete(node); mine.delete(node);
        if (cur !== fr) node.nodeValue = fr;
      }
    }
    function attrs(el) {
      if (skipped(el)) return;
      for (var i = 0; i < ATTRS.length; i++) {
        var a = ATTRS[i], cur = el.getAttribute(a);
        if (cur == null) continue;
        var o = aOrig.get(el) || {}, m = aMine.get(el) || {};
        if (a in m && m[a] !== cur) { delete o[a]; delete m[a]; }
        var src = a in o ? o[a] : cur;
        if (lang === "en") {
          var en = tr(norm(src)); if (en == null) continue;
          o[a] = src; m[a] = en; aOrig.set(el, o); aMine.set(el, m);
          if (cur !== en) el.setAttribute(a, en);
        } else if (a in o) {
          var fr = o[a]; delete o[a]; delete m[a];
          if (cur !== fr) el.setAttribute(a, fr);
        }
      }
    }
    function walk(root) {
      if (!root) return;
      if (root.nodeType === 3) return text(root);
      if (root.nodeType !== 1 || skipped(root)) return;
      attrs(root);
      var tw = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), n;
      while ((n = tw.nextNode())) { if (n.nodeType === 3) text(n); else attrs(n); }
    }
    var titleFr = doc.title;
    function applyTitle() { doc.title = lang === "en" ? titleFr.split(" | ").map(function (p) { return tr(norm(p)) || p; }).join(" | ") : titleFr; }
    function sync() {
      doc.documentElement.lang = lang;
      $$("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang)); });
    }
    function set(l) {
      lang = l;
      try { localStorage.setItem(KEY, l); } catch (e) {}
      walk(doc.body); applyTitle(); sync();
      win.dispatchEvent(new CustomEvent("bd-lang-change", { detail: l }));
    }
    new MutationObserver(function (recs) {
      if (lang === "fr") return;
      recs.forEach(function (r) {
        if (r.type === "characterData") text(r.target);
        else if (r.type === "attributes") attrs(r.target);
        else r.addedNodes.forEach(walk);
      });
    }).observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    win.addEventListener("bd-i18n-refresh", function () { if (lang === "en") walk(doc.body); });
    doc.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-lang]");
      if (b && b.getAttribute("data-lang") !== lang) set(b.getAttribute("data-lang"));
    });
    sync();
    if (lang === "en") { walk(doc.body); applyTitle(); }
    return { get lang() { return lang; }, set: set, t: function (s) { return lang === "en" ? (tr(norm(s)) || s) : s; } };
  })();
  win.BD_I18N = I18N;

  /* ---------------- Navigation ---------------- */
  var nav = $(".nav");
  if (nav) {
    var pm = $(".pm", nav), pmBtn = pm && $(".pm-btn", pm), burger = $(".burger", nav), hoverT = 0;
    var setPm = function (open) { if (!pm) return; pm.classList.toggle("open", open); pmBtn.setAttribute("aria-expanded", String(open)); };
    var setMob = function (open) {
      nav.classList.toggle("open", open);
      if (burger) { burger.setAttribute("aria-expanded", String(open)); burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu"); }
    };
    if (pm) {
      var canHover = win.matchMedia && win.matchMedia("(hover: hover) and (pointer: fine)").matches;
      pmBtn.addEventListener("click", function (e) { e.stopPropagation(); setPm(!pm.classList.contains("open")); });
      if (canHover) {
        pm.addEventListener("mouseenter", function () { clearTimeout(hoverT); setPm(true); });
        pm.addEventListener("mouseleave", function () { clearTimeout(hoverT); hoverT = setTimeout(function () { setPm(false); }, 180); });
      }
    }
    if (burger) burger.addEventListener("click", function (e) { e.stopPropagation(); setMob(!nav.classList.contains("open")); });
    doc.addEventListener("click", function (e) { if (!e.target.closest(".pm-menu")) setPm(false); if (!e.target.closest(".nav-pill")) setMob(false); });
    $$(".pm-menu a, .mob a", nav).forEach(function (a) { a.addEventListener("click", function () { setPm(false); setMob(false); }); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape") { setPm(false); setMob(false); } });
  }

  /* ---------------- Écran de lancement : la caméra court, se tourne et flashe ---------------- */
  var html = doc.documentElement;
  var bdpl = $(".bdpl");
  var preDone = function () { win.__bdPreloaderDone = true; win.dispatchEvent(new Event("bd-preloader-done")); };
  var navIn = function () { html.classList.add("nav-in"); };
  if (!bdpl || html.classList.contains("bd-pl-seen")) { if (bdpl) bdpl.classList.add("done"); win.__bdPreloaderDone = true; navIn(); }
  else {
    var T = { stop: 640, turn: 700, front: 780, flash: 1040, out: 1200, done: 1560 };
    var prevO = html.style.overflow; html.style.overflow = "hidden";
    var unlock = function () { html.style.overflow = prevO; };
    var at = function (ms, fn) { setTimeout(fn, ms); };
    var finish = function () { try { sessionStorage.setItem("bd-preloader-seen", "1"); } catch (e) {} unlock(); bdpl.classList.add("done"); };
    if (reduce) { at(300, function () { bdpl.classList.add("out"); preDone(); navIn(); }); at(900, finish); }
    else {
      bdpl.classList.add("go");
      at(T.stop, function () { bdpl.classList.add("stop"); });
      at(T.turn, function () { bdpl.classList.add("turn"); });
      at(T.front, function () { bdpl.classList.remove("turn"); bdpl.classList.add("front", "pose"); });
      at(T.flash, function () { bdpl.classList.remove("pose"); bdpl.classList.add("flash"); });
      at(T.out - 120, function () { preDone(); navIn(); });
      at(T.out, function () { bdpl.classList.add("out"); unlock(); });
      at(T.done, finish);
    }
  }

  /* ---------------- Titre géant magnétique : les lettres fuient le curseur ---------------- */
  var titre = $(".titre");
  if (titre) {
    var spans = $$(".titre-l span", titre).concat([$(".titre-arrow", titre)]);
    var fsz = function () { return parseFloat(getComputedStyle(titre).fontSize) || 200; };
    var userActive = false, introRaf = 0, moveRaf = 0;
    var push = function (x, y, power, smooth) {
      var radius = fsz() * 0.75;
      spans.forEach(function (sp) {
        sp.style.transition = smooth ? "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)" : "transform 0.12s linear";
        var r = sp.getBoundingClientRect(), dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
        var k = Math.max(0, 1 - Math.hypot(dx, dy) / radius) * power;
        sp.style.transform = "translate(" + (-dx * k * 0.45) + "px," + (-dy * k * 0.45) + "px) rotate(" + (-dx * k * 0.12) + "deg)";
      });
    };
    var resetT = function () { spans.forEach(function (sp) { sp.style.transition = "transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)"; sp.style.transform = ""; }); };
    titre.addEventListener("mousemove", function (e) {
      userActive = true; cancelAnimationFrame(introRaf); cancelAnimationFrame(moveRaf);
      var x = e.clientX, y = e.clientY; moveRaf = requestAnimationFrame(function () { push(x, y, 1, true); });
    });
    titre.addEventListener("mouseleave", function () { cancelAnimationFrame(moveRaf); resetT(); });
    if (!reduce) {
      // Arrivée : un « curseur invisible » balaie le mot (en boucle sur tablette / téléphone)
      var loop = win.matchMedia("(hover: none), (max-width: 1199.98px)").matches, dir = 1;
      var run = function () {
        if (loop) { var b = titre.getBoundingClientRect(); if (b.bottom < 0 || b.top > win.innerHeight || doc.hidden) return setTimeout(run, 900); }
        var duration = loop ? 1700 : 1500, t0 = performance.now(), d = dir, F = fsz();
        var step = function (now) {
          if (userActive && !loop) return;
          var p = Math.min(1, (now - t0) / duration), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          var r = titre.getBoundingClientRect(), span = r.width + F * 0.6;
          var x = d > 0 ? r.left - F * 0.3 + e * span : r.right + F * 0.3 - e * span;
          push(x, r.top + r.height * (0.62 + 0.18 * Math.sin(p * Math.PI * 2)), 0.9, false);
          if (p < 1) introRaf = requestAnimationFrame(step);
          else { resetT(); if (loop) { dir = -dir; setTimeout(run, 1600); } }
        };
        introRaf = requestAnimationFrame(step);
      };
      var kick = function () { setTimeout(run, 500); };
      if (win.__bdPreloaderDone) kick(); else win.addEventListener("bd-preloader-done", kick, { once: true });
    }
  }

  /* ---------------- Bouton flottant : blanc sur fond bleu, bleu sur fond clair ---------------- */
  var back = $(".back");
  if (back) {
    var isBlue = function (c) { var m = c.match(/rgba?\(([^)]+)\)/); if (!m) return false; var p = m[1].split(",").map(parseFloat); return (p[3] == null ? 1 : p[3]) > 0.5 && p[2] > 180 && p[0] < 70 && p[1] < 90; };
    var bgAt = function (x, y) {
      var st = doc.elementsFromPoint(x, y);
      for (var i = 0; i < st.length; i++) {
        var nd = st[i]; if (back.contains(nd) || nd.closest(".nav")) continue;
        for (; nd && nd !== html; nd = nd.parentElement) {
          var bg = getComputedStyle(nd).backgroundColor, m = bg.match(/rgba?\(([^)]+)\)/);
          if (m) { var a = m[1].split(",")[3]; if ((a == null ? 1 : parseFloat(a)) > 0.5) return bg; }
        }
      }
      return "rgb(255, 255, 255)";
    };
    var tick = 0;
    var check = function () {
      tick = 0; var r = back.getBoundingClientRect();
      var blue = isBlue(bgAt(r.left + r.width / 2, r.top + r.height / 2));
      back.classList.toggle("on-blue", blue); back.classList.toggle("on-white", !blue);
    };
    win.addEventListener("scroll", function () { if (!tick) tick = requestAnimationFrame(check); }, { passive: true });
    win.addEventListener("resize", check); setTimeout(check, 50);
  }

  /* ---------------- Portrait : tête alignée sur « QUI JE SUIS ? » ---------------- */
  var ph = $(".about-photo picture"), aboutTitle = $(".about-text h2");
  if (ph && aboutTitle) {
    var alignHead = function () {
      var w = win.innerWidth;
      if (w <= 760) { ph.style.top = ""; return; }
      var ratio = w >= 1100 ? 0.2027 : 0.0213; // part de fond blanc au-dessus de la tête dans chaque image
      var box = ph.parentElement.getBoundingClientRect(), t = aboutTitle.getBoundingClientRect();
      var off = t.top - box.top + 4, S = box.height;
      ph.style.top = ((off - ratio * S) / (1 - ratio)) + "px";
    };
    win.addEventListener("resize", alignHead); win.addEventListener("load", alignHead);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(alignHead);
    alignHead();
  }

  /* ---------------- Expériences : défilement horizontal (piste qui glisse en douceur) ---------------- */
  var xp = $(".xp");
  if (xp) {
    var track = $(".xp-track", xp), sticky = $(".xp-sticky", xp);
    var dist = 0, curX = 0, targetX = 0, rafX = 0;
    var tickX = function () {
      rafX = 0; curX += (targetX - curX) * 0.14;
      if (Math.abs(targetX - curX) < 0.3) curX = targetX;
      track.style.transform = "translate3d(" + (-curX) + "px,0,0)";
      if (curX !== targetX) rafX = requestAnimationFrame(tickX);
    };
    var aimX = function (now) {
      var r = xp.getBoundingClientRect();
      targetX = Math.min(1, Math.max(0, -r.top / Math.max(1, dist))) * dist;
      if (now || reduce) { curX = targetX; track.style.transform = "translate3d(" + (-curX) + "px,0,0)"; return; }
      if (!rafX) rafX = requestAnimationFrame(tickX);
    };
    var sizeX = function () {
      dist = Math.max(0, track.scrollWidth - win.innerWidth);
      xp.style.height = (sticky.offsetHeight + dist) + "px";
      aimX(true);
    };
    // Molette / pavé tactile horizontal : fait avancer la piste
    sticky.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.05 || !dist) return;
      var r = xp.getBoundingClientRect(); if (r.top > 1 || r.bottom < win.innerHeight - 1) return;
      e.preventDefault(); win.scrollBy(0, e.deltaX);
    }, { passive: false });
    win.addEventListener("scroll", function () { aimX(false); }, { passive: true });
    win.addEventListener("resize", sizeX);
    win.addEventListener("load", sizeX);
    sizeX();
  }

  /* ---------------- Projets : filtres + Voir plus ---------------- */
  var pj = $("#projets");
  if (pj && $(".filters", pj)) {
    var cards = $$(".grid .card", pj), moreBtn = $(".more button", pj), empty = $(".empty", pj);
    var LIMIT = 6, expanded = false, filter = "all";
    var render = function () {
      var list = cards.filter(function (c) { return filter === "all" || (" " + c.getAttribute("data-cats") + " ").indexOf(" " + filter + " ") > -1; });
      cards.forEach(function (c) { c.hidden = true; });
      list.forEach(function (c, i) { c.hidden = !expanded && i >= LIMIT; });
      if (moreBtn) {
        moreBtn.parentElement.hidden = list.length <= LIMIT;
        $(".lbl", moreBtn).textContent = expanded ? "Voir moins" : "Voir plus";
        moreBtn.querySelector("svg").style.transform = expanded ? "rotate(180deg)" : "";
      }
      if (empty) empty.hidden = list.length > 0;
    };
    $$(".filters button", pj).forEach(function (b) {
      b.addEventListener("click", function () {
        filter = b.getAttribute("data-filter"); expanded = false;
        $$(".filters button", pj).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        render();
      });
    });
    if (moreBtn) moreBtn.addEventListener("click", function () {
      var wasExpanded = expanded; expanded = !expanded; render();
      if (wasExpanded) pj.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
    render();
  }

  /* ---------------- Méthode : un point parcourt le tracé au fil du scroll ---------------- */
  var mpRoot = $(".path");
  if (mpRoot) {
    var NS = "http://www.w3.org/2000/svg";
    var steps = $$(".step", mpRoot).map(function (s) { return { t: $("h3", s).textContent, d: $("p", s).textContent }; });
    var n = steps.length, blocks = [], svg, base, prog, nodes = [], chev, pulse, dot, L = 0, fr = [], vertical = false, reached = -1, entered = false, cur = 0, goal = 0, rafM = 0;
    var mk = function (tag, attrs) { var e = doc.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; };
    var smooth = function (pts, v) {
      var d = "M " + pts[0].x + " " + pts[0].y;
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i];
        if (v) { var my = (a.y + b.y) / 2; d += " C " + a.x + " " + my + ", " + b.x + " " + my + ", " + b.x + " " + b.y; }
        else { var mx = (a.x + b.x) / 2; d += " C " + mx + " " + a.y + ", " + mx + " " + b.y + ", " + b.x + " " + b.y; }
      }
      return d;
    };
    var build = function () {
      mpRoot.innerHTML = "";
      svg = mk("svg", { class: "mp", "aria-hidden": "true" });
      base = mk("path", { fill: "none", stroke: "#0004FF", "stroke-opacity": ".22", "stroke-width": "3", "stroke-dasharray": "7 9", "stroke-linecap": "round" });
      prog = mk("path", { fill: "none", stroke: "#0004FF", "stroke-linecap": "round" });
      chev = mk("path", { fill: "none", stroke: "#0004FF", "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-opacity": ".25", style: "transition:stroke-opacity .3s" });
      svg.appendChild(base); svg.appendChild(prog); svg.appendChild(chev);
      nodes = steps.map(function () { var c = mk("circle", { class: "mp-node", fill: "#fff", stroke: "#0004FF", "stroke-width": "3" }); svg.appendChild(c); return c; });
      pulse = mk("circle", { class: "mp-pulse", fill: "#0004FF" }); dot = mk("circle", { class: "mp-dot", fill: "#0004FF", stroke: "#fff", "stroke-width": "3" });
      pulse.style.display = "none"; dot.style.display = "none";
      svg.appendChild(pulse); svg.appendChild(dot);
      mpRoot.appendChild(svg);
      blocks = steps.map(function (st, i) {
        var b = doc.createElement("div"); b.className = "mp-step";
        b.innerHTML = '<div class="row"><div class="n"></div><h3></h3></div><p></p>';
        $(".n", b).textContent = String(i + 1).padStart(2, "0"); $("h3", b).textContent = st.t; $("p", b).textContent = st.d;
        mpRoot.appendChild(b); return b;
      });
    };
    var paint = function (v) {
      if (!L) return;
      prog.style.strokeDashoffset = L * (1 - v);
      var q = prog.getPointAtLength(Math.min(1, Math.max(0, v)) * L);
      pulse.setAttribute("cx", q.x); pulse.setAttribute("cy", q.y); dot.setAttribute("cx", q.x); dot.setAttribute("cy", q.y);
      var count = fr.filter(function (f) { return v >= f - 0.01; }).length;
      if (count !== reached) {
        reached = count;
        nodes.forEach(function (nd, i) { nd.classList.toggle("on", i < count); });
        blocks.forEach(function (b, i) { b.classList.toggle("on", i < count); });
        chev.setAttribute("stroke-opacity", count >= n ? "1" : ".25");
      }
    };
    var layoutM = function () {
      var W = mpRoot.clientWidth || 1120; vertical = W < 760;
      blocks.forEach(function (b) {
        b.classList.toggle("v", vertical);
        $(".row", b).style.display = vertical ? "flex" : "block";
        b.style.width = (vertical ? Math.max(160, W - 70) : Math.min(220, (W - 80) / Math.max(1, n - 1) - 12)) + "px";
        b.style.textAlign = vertical ? "left" : "center";
      });
      var hs = blocks.map(function (b) { return b.offsetHeight; }), pts = [], end, height, topY = 0, topH = 0;
      if (vertical) {
        var y = 20;
        for (var i = 0; i < n; i++) { pts.push({ x: i % 2 ? 40 : 16, y: y }); y += Math.max(78, (hs[i] || 96) + 20); }
        end = { x: pts[n - 1].x, y: pts[n - 1].y + Math.max(56, (hs[n - 1] || 96) - 6) }; height = end.y + 22;
      } else {
        var padX = 44, usable = W - padX * 2 - 40, botH = 0;
        hs.forEach(function (h, i) { if (i % 2) botH = Math.max(botH, h); else topH = Math.max(topH, h); });
        topY = Math.max(236, topH + 52); var botY = topY + 94;
        for (var k = 0; k < n; k++) pts.push({ x: padX + (k * usable) / Math.max(1, n - 1), y: k % 2 ? botY : topY });
        end = { x: Math.min(W - 6, pts[n - 1].x + 64), y: pts[n - 1].y }; height = botY + 30 + botH + 12;
      }
      mpRoot.style.height = height + "px"; svg.style.height = height + "px";
      var d = smooth(pts, vertical) + " L " + end.x + " " + end.y;
      base.setAttribute("d", d); prog.setAttribute("d", d);
      var sw = vertical ? 4.5 : 5; prog.setAttribute("stroke-width", sw); chev.setAttribute("stroke-width", sw);
      L = prog.getTotalLength(); prog.setAttribute("stroke-dasharray", L);
      var tip = prog.getPointAtLength(L), bk = prog.getPointAtLength(Math.max(0, L - 18)), ang = Math.atan2(tip.y - bk.y, tip.x - bk.x);
      var c = Math.cos(ang), sn = Math.sin(ang), len = vertical ? 11 : 14, spread = vertical ? 9 : 11, bx = tip.x - c * len, by = tip.y - sn * len;
      chev.setAttribute("d", "M " + (bx - sn * spread) + " " + (by + c * spread) + " L " + tip.x + " " + tip.y + " L " + (bx + sn * spread) + " " + (by - c * spread));
      nodes.forEach(function (nd, i) { nd.setAttribute("cx", pts[i].x); nd.setAttribute("cy", pts[i].y); nd.setAttribute("r", vertical ? 9 : 10); });
      pulse.setAttribute("r", vertical ? 22 : 26); dot.setAttribute("r", vertical ? 11 : 13);
      fr = pts.map(function (pt) {
        var best = 0, bd = Infinity;
        for (var s2 = 0; s2 <= 400; s2++) { var q = prog.getPointAtLength((s2 / 400) * L), dd = (q.x - pt.x) * (q.x - pt.x) + (q.y - pt.y) * (q.y - pt.y); if (dd < bd) { bd = dd; best = s2 / 400; } }
        return best;
      });
      blocks.forEach(function (b, i) {
        if (vertical) { b.style.left = "70px"; b.style.top = (pts[i].y - 19) + "px"; }
        else { var bw = b.offsetWidth; b.style.left = Math.min(Math.max(pts[i].x - bw / 2, 0), W - bw) + "px"; b.style.top = (i % 2 ? pts[i].y + 30 : topY - 30 - topH) + "px"; }
      });
      reached = -1; paint(cur);
    };
    var stepM = function () {
      rafM = 0; cur += (goal - cur) * 0.12;
      if (Math.abs(goal - cur) < 0.0008) cur = goal;
      paint(cur);
      if (cur !== goal) rafM = requestAnimationFrame(stepM);
    };
    var aimM = function () {
      var r = mpRoot.getBoundingClientRect(), vh = win.innerHeight || 800;
      goal = reduce ? 1 : Math.min(1, Math.max(0, (vh * 0.78 - r.top) / Math.max(1, r.height * 0.95)));
      if (goal > 0 && !entered) { entered = true; pulse.style.display = ""; dot.style.display = ""; dot.classList.add("pop"); }
      if (reduce) { cur = goal; paint(cur); return; }
      if (!rafM) rafM = requestAnimationFrame(stepM);
    };
    build(); layoutM(); aimM();
    win.addEventListener("scroll", aimM, { passive: true });
    var rtM = 0; win.addEventListener("resize", function () { clearTimeout(rtM); rtM = setTimeout(function () { layoutM(); aimM(); }, 80); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { layoutM(); aimM(); });
    win.addEventListener("bd-lang-change", function () { setTimeout(function () { layoutM(); aimM(); }, 30); });
  }

  /* ---------------- Formulaire de contact (FormSubmit) ---------------- */
  var form = $("form.form");
  if (form) {
    var status = $(".form-status", form), send = $("button[type=submit]", form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      if (fd.get("_honey")) return;
      if (!String(fd.get("prenom") || "").trim() || !String(fd.get("email") || "").trim() || !String(fd.get("message") || "").trim()) {
        status.textContent = "Merci de remplir votre prénom, votre e-mail et votre message."; return;
      }
      var data = {};
      fd.forEach(function (v, k) { data[k] = v; });
      data._subject = "Nouveau message du portfolio — " + (data.prenom || "") + " " + (data.nom || "");
      data._template = "table"; data._captcha = "false";
      send.disabled = true; $(".lbl", send).textContent = "Envoi en cours…"; status.textContent = "";
      fetch(form.getAttribute("action"), { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function () { form.reset(); $(".lbl", send).textContent = "Merci, message envoyé !"; setTimeout(function () { $(".lbl", send).textContent = "Envoyer le message"; send.disabled = false; }, 5000); })
        .catch(function () { $(".lbl", send).textContent = "Envoyer le message"; send.disabled = false; status.textContent = "Erreur, réessayez"; });
    });
  }

  /* ---------------- Lightbox ---------------- */
  var LB = (function () {
    var box, img, cnt, list = [], idx = 0, last;
    function build() {
      box = doc.createElement("div"); box.className = "lb"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Galerie photo");
      box.innerHTML = '<img alt="">' +
        '<button class="x" type="button" aria-label="Fermer"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>' +
        '<button class="prev" type="button" aria-label="Image précédente"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '<button class="next" type="button" aria-label="Image suivante"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '<div class="count"></div>';
      doc.body.appendChild(box);
      img = $("img", box); cnt = $(".count", box);
      $(".x", box).onclick = close; $(".prev", box).onclick = function () { go(-1); }; $(".next", box).onclick = function () { go(1); };
      box.addEventListener("click", function (e) { if (e.target === box) close(); });
      doc.addEventListener("keydown", function (e) {
        if (!box.classList.contains("open")) return;
        if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") go(-1); else if (e.key === "ArrowRight") go(1);
      });
      var sx = null;
      box.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
      box.addEventListener("touchend", function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); sx = null; });
    }
    function show() {
      var it = list[idx]; img.src = it.src; img.alt = it.alt || "";
      cnt.textContent = (idx + 1) + " / " + list.length;
      var many = list.length > 1; $(".prev", box).hidden = !many; $(".next", box).hidden = !many;
      if (list[idx + 1]) { var p = new Image(); p.src = list[idx + 1].src; }
    }
    function go(d) { idx = (idx + d + list.length) % list.length; show(); }
    function open(items, i) { if (!box) build(); list = items; idx = i || 0; last = doc.activeElement; show(); box.classList.add("open"); doc.body.classList.add("lock"); $(".x", box).focus(); }
    function close() { box.classList.remove("open"); doc.body.classList.remove("lock"); if (last && last.focus) last.focus(); }
    return { open: open };
  })();
  win.BD_LB = LB;

  /* ---------------- Galerie justifiée (pages projet) ---------------- */
  $$(".jgal").forEach(function (g) {
    var items = $$("button", g).map(function (b) { return { el: b, r: (+b.getAttribute("data-w")) / (+b.getAttribute("data-h")) || 1.5, src: b.getAttribute("data-full"), alt: $("img", b).alt }; });
    items.forEach(function (it, i) { it.el.addEventListener("click", function () { LB.open(items, i); }); });
    var lastW = 0;
    var lay = function () {
      var W = g.clientWidth; if (!W || W === lastW) return; lastW = W;
      var gap = 10, target = W < 600 ? 200 : W < 1000 ? 300 : 400;
      g.innerHTML = "";
      var rows = [], row = [], sum = 0;
      items.forEach(function (it) {
        row.push(it); sum += it.r;
        if ((W - gap * (row.length - 1)) / sum <= target) { rows.push({ r: row, s: sum, full: true }); row = []; sum = 0; }
      });
      if (row.length) {
        var prev = rows[rows.length - 1];
        // dernière rangée trop courte : on la fusionne avec la précédente
        if (prev && sum * target < W * 0.6) { prev.r = prev.r.concat(row); prev.s += sum; }
        else rows.push({ r: row, s: sum, full: false });
      }
      rows.forEach(function (R) {
        var h = (W - gap * (R.r.length - 1)) / R.s; if (!R.full) h = Math.min(target, h);
        var div = doc.createElement("div"); div.className = "jrow";
        R.r.forEach(function (it) { it.el.style.width = (h * it.r) + "px"; it.el.style.height = h + "px"; div.appendChild(it.el); });
        g.appendChild(div);
      });
    };
    lay();
    win.addEventListener("resize", function () { clearTimeout(g._t); g._t = setTimeout(lay, 80); });
  });

  /* ---------------- Vidéos YouTube (chargées au clic) ---------------- */
  $$(".vid").forEach(function (v) {
    v.addEventListener("click", function () {
      if (v.querySelector("iframe")) return;
      var f = doc.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + v.getAttribute("data-id") + "?autoplay=1&rel=0&playsinline=1";
      f.title = v.getAttribute("aria-label") || "Vidéo";
      f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      v.appendChild(f);
    });
  });

  /* ---------------- Recommandations aléatoires ---------------- */
  var reco = $(".recos .grid[data-current]");
  if (reco && win.BD_PROJECTS) {
    var cur = reco.getAttribute("data-current"), curCats = (reco.getAttribute("data-cats") || "").split(" ");
    var pool = win.BD_PROJECTS.filter(function (p) { return p.s !== cur; });
    pool.forEach(function (p) { p._w = Math.random() + (p.c.some(function (c) { return curCats.indexOf(c) > -1; }) ? 0.6 : 0); });
    pool.sort(function (a, b) { return b._w - a._w; });
    var tpl = $("template#card-tpl");
    pool.slice(0, 2).forEach(function (p) {
      var n = tpl.content.firstElementChild.cloneNode(true);
      n.href = "/projets/" + p.s + "/";
      var im = $("img", n); im.src = "/img/s/" + p.cov + ".webp"; im.alt = p.t;
      $(".card-num", n).remove();
      $(".cats", n).innerHTML = p.cl.map(function (c) { return "<span>" + c + "</span>"; }).join('<span class="dot">·</span>');
      $("h3", n).textContent = p.t; $("p", n).textContent = p.acc;
      reco.appendChild(n);
    });
  }
})();
