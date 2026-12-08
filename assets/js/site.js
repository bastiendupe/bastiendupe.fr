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
    var menu = $(".nav-menu", nav), burger = $(".burger", nav);
    if (menu) {
      var tgl = $("button", menu);
      tgl.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = !menu.classList.contains("open");
        menu.classList.toggle("open", open); tgl.setAttribute("aria-expanded", String(open));
      });
    }
    if (burger) burger.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = !nav.classList.contains("mobile-open");
      nav.classList.toggle("mobile-open", open);
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    });
    var close = function () {
      if (menu) { menu.classList.remove("open"); $("button", menu).setAttribute("aria-expanded", "false"); }
      nav.classList.remove("mobile-open"); if (burger) burger.setAttribute("aria-expanded", "false");
    };
    doc.addEventListener("click", function (e) { if (!e.target.closest(".nav-drop") && !e.target.closest(".mobile-panel")) close(); });
    $$(".nav-drop a, .mobile-panel a").forEach(function (a) { a.addEventListener("click", close); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }

  /* ---------------- Écran de chargement (une fois par visite) ---------------- */
  var pre = $(".preload");
  if (pre) {
    var seen = false;
    try { seen = sessionStorage.getItem("bd-preload") === "1"; sessionStorage.setItem("bd-preload", "1"); } catch (e) {}
    var hide = function () { pre.classList.add("done"); doc.documentElement.classList.remove("is-loading"); };
    if (seen || reduce) hide();
    else { var t0 = Date.now(); win.addEventListener("load", function () { setTimeout(hide, Math.max(0, 900 - (Date.now() - t0))); }); setTimeout(hide, 2600); }
  }

  /* ---------------- Apparition au défilement ---------------- */
  if ("IntersectionObserver" in win && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    $$(".reveal").forEach(function (el) { io.observe(el); });
  } else $$(".reveal").forEach(function (el) { el.classList.add("in"); });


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

  /* ---------------- Expériences : défilement horizontal ---------------- */
  var xp = $(".xp");
  if (xp) {
    var track = $(".xp-track", xp), sticky = $(".xp-sticky", xp);
    var dist = 0;
    var size = function () {
      dist = Math.max(0, track.scrollWidth - win.innerWidth);
      xp.style.height = (sticky.offsetHeight + dist) + "px";
      move();
    };
    var move = function () {
      var r = xp.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, -r.top / Math.max(1, dist)));
      track.style.transform = "translate3d(" + (-p * dist) + "px,0,0)";
    };
    win.addEventListener("scroll", move, { passive: true });
    win.addEventListener("resize", size);
    win.addEventListener("load", size);
    size();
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

  /* ---------------- Méthode : tracé ondulé + étape active ---------------- */
  var path = $(".path");
  if (path) {
    var steps = $$(".step", path), svg = $("svg.line", path), nodes = [];
    steps.forEach(function (s) { var n = doc.createElement("span"); n.className = "node"; s.appendChild(n); nodes.push(n); });
    var layout = function () {
      if (win.innerWidth <= 860) { nodes.forEach(function (n) { n.style.left = ""; n.style.top = ""; }); return; }
      var w = path.clientWidth, top = 160, bottom = 190, pts = [];
      steps.forEach(function (s, i) {
        var x = w * (0.08 + i * 0.168), y = i % 2 ? bottom : top;
        s.style.left = x + "px"; pts.push([x, y]);
        var n = nodes[i];
        n.style.left = "50%"; n.style.top = (i % 2 ? -20 : s.offsetHeight + 20) + "px";
      });
      var d = "M " + pts[0][0] + " " + pts[0][1];
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], mx = (a[0] + b[0]) / 2;
        d += " C " + mx + " " + a[1] + ", " + mx + " " + b[1] + ", " + b[0] + " " + b[1];
      }
      var last = pts[pts.length - 1];
      d += " L " + (last[0] + 50) + " " + last[1];
      svg.setAttribute("viewBox", "0 0 " + w + " " + path.clientHeight);
      svg.innerHTML = '<path d="' + d + '" fill="none" stroke="rgba(0,4,255,.45)" stroke-width="2" stroke-dasharray="7 7"/>' +
        '<path d="M ' + (last[0] + 40) + ' ' + (last[1] - 9) + ' L ' + (last[0] + 52) + ' ' + last[1] + ' L ' + (last[0] + 40) + ' ' + (last[1] + 9) + '" fill="none" stroke="rgba(0,4,255,.45)" stroke-width="2" stroke-linecap="round"/>';
    };
    var activate = function () {
      var r = path.getBoundingClientRect(), vh = win.innerHeight;
      var p = Math.min(1, Math.max(0, (vh * 0.75 - r.top) / Math.max(1, r.height + vh * 0.2)));
      var k = Math.min(steps.length - 1, Math.floor(p * steps.length));
      steps.forEach(function (s, i) { s.classList.toggle("active", i <= k); nodes[i].classList.toggle("active", i === k); });
    };
    win.addEventListener("resize", function () { layout(); activate(); });
    win.addEventListener("scroll", activate, { passive: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { layout(); activate(); });
    layout(); activate();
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
/* Lien « Projet client » dans le menu et le pied de page */
(function () {
  var mk = function (cls) { var a = document.createElement("a"); a.href = "/projet-client/"; a.className = cls; a.textContent = "Projet client"; return a; };
  var contact = document.querySelector(".nav-right .nav-link[href='/#contact']");
  if (contact) contact.insertAdjacentElement("afterend", mk("nav-link"));
  var mp = document.querySelector(".mobile-panel a[href='/#contact']");
  if (mp) mp.insertAdjacentElement("afterend", mk(""));
  var fn = document.querySelector(".footer nav a[href='/#contact']");
  if (fn) fn.insertAdjacentElement("afterend", mk(""));
})();
