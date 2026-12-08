/* Espace client : ouvre la livraison qui correspond au code saisi, puis affiche la galerie
   (photos Google Drive) avec téléchargement photo par photo, en entier ou par parties de 20. */
(function () {
  "use strict";
  var C = window.BD_COFFRE, root = document.getElementById("espace");
  if (!C || !root) return;
  var API = (window.BD_CONFIG && window.BD_CONFIG.GOOGLE_API_KEY) || "";
  var BLUE = "#0004FF", FOLDER = "application/vnd.google-apps.folder", VIDEO_RE = /\.(mp4|mov|m4v|webm|avi|mkv)$/i, BATCH = 20;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var el = function (h) { var d = document.createElement("div"); d.innerHTML = h.trim(); return d.firstElementChild; };
  var ICON_DL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_OK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  var css = document.createElement("style");
  css.textContent =
    ".ep-band{background:" + BLUE + ";color:#fff;padding:clamp(150px,16vw,190px) 0 clamp(56px,6vw,80px)}" +
    ".ep-band .kicker{color:rgba(255,255,255,.75);font-size:14px;letter-spacing:.08em;margin-bottom:18px}" +
    ".ep-band h1{font-size:clamp(46px,8vw,96px);color:#fff;margin-bottom:18px}" +
    ".ep-band p{margin:0;max-width:760px;font-size:clamp(17px,1.6vw,20px);line-height:1.5}" +
    ".ep-gal{padding:clamp(28px,4vw,48px) 0 96px}" +
    ".ep-tabs{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 clamp(22px,3vw,32px)}" +
    ".ep-tab{font-size:15px;font-weight:600;padding:11px 20px;border-radius:15px;border:2px solid " + BLUE + ";cursor:pointer;background:#fff;color:" + BLUE + "}" +
    ".ep-tab[aria-selected=true]{background:" + BLUE + ";color:#fff}" +
    ".ep-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;margin-bottom:22px}" +
    ".ep-count{font-size:14px;font-weight:600;color:rgba(17,17,17,.6)}" +
    ".ep-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}" +
    ".ep-parts{width:100%;background:#F6F7FF;border-radius:16px;padding:16px;margin-bottom:22px}" +
    ".ep-parts p{margin:0 0 12px;font-size:13.5px;color:rgba(17,17,17,.65);line-height:1.5}" +
    ".ep-parts .row{display:flex;flex-wrap:wrap;gap:8px}" +
    ".ep-parts button{border:1.5px solid rgba(0,4,255,.2);background:#fff;color:" + BLUE + ";font-weight:600;font-size:13px;padding:9px 14px;border-radius:11px;cursor:pointer;display:inline-flex;gap:6px;align-items:center}" +
    ".ep-parts button.done{background:" + BLUE + ";color:#fff;border-color:" + BLUE + "}" +
    ".ep-grid{columns:3 260px;column-gap:12px}" +
    ".ep-tile{position:relative;break-inside:avoid;margin:0 0 12px;border-radius:12px;overflow:hidden;background:#F3F3F5;cursor:zoom-in}" +
    ".ep-tile img{width:100%;height:auto;min-height:120px;object-fit:cover;transition:transform .5s ease}" +
    ".ep-tile:hover img{transform:scale(1.02)}" +
    ".ep-tile .dl{position:absolute;right:10px;bottom:10px;width:40px;height:40px;border-radius:12px;border:0;background:#fff;color:" + BLUE + ";display:grid;place-items:center;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.18);opacity:0;transform:translateY(6px);transition:opacity .2s,transform .2s}" +
    ".ep-tile:hover .dl,.ep-tile .dl:focus-visible{opacity:1;transform:none}" +
    "@media (hover:none){.ep-tile .dl{opacity:1;transform:none}}" +
    ".ep-tile .seen{position:absolute;left:10px;top:10px;background:rgba(255,255,255,.92);color:" + BLUE + ";font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px;display:inline-flex;gap:4px;align-items:center}" +
    ".ep-tile .play{position:absolute;inset:0;display:grid;place-items:center}" +
    ".ep-tile .play span{width:56px;height:56px;border-radius:999px;background:rgba(0,4,255,.85);display:grid;place-items:center}" +
    ".ep-view[hidden]{display:none}.ep-view{position:fixed;inset:0;z-index:120;background:rgba(6,6,20,.95);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:60px 16px 24px}" +
    ".ep-view img{max-width:min(94vw,1800px);max-height:calc(100vh - 150px);object-fit:contain;border-radius:6px}" +
    ".ep-view iframe{width:min(1100px,92vw);aspect-ratio:16/9;border:0;border-radius:12px;background:#000}" +
    ".ep-view .nav-b{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:48px;border-radius:999px;border:0;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;display:grid;place-items:center}" +
    ".ep-view .prev{left:14px}.ep-view .next{right:14px}" +
    ".ep-view .close{position:absolute;top:14px;right:14px;width:44px;height:44px;border-radius:999px;border:0;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;display:grid;place-items:center}" +
    ".ep-view .foot{display:flex;gap:12px;align-items:center;color:rgba(255,255,255,.75);font-size:13px}" +
    ".ep-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:130;background:#111;color:#fff;padding:11px 16px;border-radius:12px;font-size:13.5px;font-weight:500;box-shadow:0 10px 30px rgba(0,0,0,.25);display:flex;gap:10px;align-items:center}" +
    ".ep-toast .bar{width:120px;height:5px;border-radius:9px;background:rgba(255,255,255,.2);overflow:hidden}.ep-toast .bar i{display:block;height:100%;background:#fff;width:0;transition:width .3s}";
  document.head.appendChild(css);

  /* ---------- Outils Drive ---------- */
  function folderIdFrom(url) {
    if (!url) return "";
    var m = url.match(/folders\/([\w-]+)/) || url.match(/[?&]id=([\w-]+)/);
    return m ? m[1] : /^[\w-]{20,}$/.test(String(url).trim()) ? String(url).trim() : "";
  }
  function parseFiles(txt) {
    return String(txt || "").split(/[\n,;]+/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var parts = l.split("|"), raw = parts.shift();
      var fu = raw.match(/\/d\/([\w-]+)/) || raw.match(/[?&]id=([\w-]+)/);
      var id = (fu ? fu[1] : raw).trim(), name = parts.join("|").trim();
      return { id: id, name: name, video: VIDEO_RE.test(name) };
    }).filter(function (i) { return /^[\w-]{15,}$/.test(i.id); });
  }
  function listDrive(folderId) {
    var out = [], dirs = [], token = "";
    var page = function () {
      var q = encodeURIComponent("'" + folderId + "' in parents and trashed = false");
      return fetch("https://www.googleapis.com/drive/v3/files?q=" + q + "&key=" + API + "&pageSize=1000&orderBy=name_natural&fields=nextPageToken,files(id,name,mimeType)" + (token ? "&pageToken=" + token : ""))
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) {
          (j.files || []).forEach(function (f) {
            var mt = String(f.mimeType || "");
            if (mt === FOLDER) dirs.push({ id: f.id, nom: String(f.name || "").trim() || "Série" });
            else if (mt.indexOf("image/") === 0 || mt.indexOf("video/") === 0) out.push({ id: f.id, name: f.name, video: mt.indexOf("video/") === 0 });
          });
          token = j.nextPageToken || "";
          return token ? page() : { files: out, dirs: dirs };
        });
    };
    return page();
  }
  function seriesFromList(txt, rootId) {
    var lignes = String(txt || "").split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lignes.some(function (l) { return l.charAt(0) === "#"; })) return [];
    var out = [], cur = null;
    lignes.forEach(function (l) {
      if (l.charAt(0) === "#") {
        var p = l.replace(/^#+/, "").split("|");
        cur = { id: folderIdFrom((p[1] || "").trim()) || rootId + "-" + (out.length + 1), nom: p[0].trim() || "Série " + (out.length + 1), fichiers: "" };
        out.push(cur);
      } else {
        if (!cur) { cur = { id: rootId || "racine", nom: "Photos", fichiers: "" }; out.push(cur); }
        cur.fichiers += l + "\n";
      }
    });
    return out.filter(function (g) { return g.fichiers.trim(); });
  }
  var thumb = function (it, w) { return it.video ? "https://drive.google.com/thumbnail?id=" + it.id + "&sz=w" + w : "https://lh3.googleusercontent.com/d/" + it.id + "=w" + w; };
  var screenUrl = function (it) {
    var need = Math.max(innerWidth, innerHeight) * Math.min(2, devicePixelRatio || 1);
    return "https://lh3.googleusercontent.com/d/" + it.id + "=s" + (need <= 1200 ? 1200 : need <= 1600 ? 1600 : 2048);
  };
  var sourceUrl = function (it) { return API ? "https://www.googleapis.com/drive/v3/files/" + it.id + "?alt=media&key=" + API : "https://lh3.googleusercontent.com/d/" + it.id + "=s0"; };
  var fileName = function (it, i) { var c = (it.name || "").replace(/[\\/:*?"<>|]+/g, "-").trim(); return c || "photo-" + String(i + 1).padStart(3, "0") + ".jpg"; };
  function fetchFile(it) {
    if (it.video && !API) return Promise.reject(new Error("video"));
    return fetch(sourceUrl(it), { credentials: "omit", referrerPolicy: "no-referrer" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); });
  }
  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  /* ZIP sans compression (idéal pour les photos), écrit au fil de l’eau */
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function createZip(write) {
    var enc = new TextEncoder(), central = [], offset = 0, count = 0, d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
    var date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return {
      add: function (name, data) {
        var nb = enc.encode(name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
        h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true);
        h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
        return write(new Uint8Array(h.buffer)).then(function () { return write(nb); }).then(function () { return write(data); }).then(function () {
          var c = new DataView(new ArrayBuffer(46));
          c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
          c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true);
          c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, offset, true);
          var e = new Uint8Array(46 + nb.length); e.set(new Uint8Array(c.buffer), 0); e.set(nb, 46); central.push(e);
          offset += 30 + nb.length + data.length; count++;
        });
      },
      finish: function () {
        var start = offset, size = 0, p = Promise.resolve();
        central.forEach(function (e) { p = p.then(function () { size += e.length; return write(e); }); });
        return p.then(function () {
          var end = new DataView(new ArrayBuffer(22));
          end.setUint32(0, 0x06054b50, true); end.setUint16(8, count, true); end.setUint16(10, count, true);
          end.setUint32(12, size, true); end.setUint32(16, start, true);
          return write(new Uint8Array(end.buffer));
        });
      }
    };
  }

  /* ---------- Notification de progression ---------- */
  var toast = null;
  function showToast(text, pct) {
    if (!toast) { toast = el('<div class="ep-toast" role="status" aria-live="polite"><span class="t"></span><span class="bar"><i></i></span></div>'); document.body.appendChild(toast); }
    toast.querySelector(".t").textContent = text;
    toast.querySelector(".bar").style.display = pct == null ? "none" : "";
    if (pct != null) toast.querySelector("i").style.width = Math.round(pct * 100) + "%";
    clearTimeout(toast._t);
  }
  function hideToast(delay) { if (toast) toast._t = setTimeout(function () { if (toast) { toast.remove(); toast = null; } }, delay || 0); }

  /* ---------- Galerie d’une série ---------- */
  function Gallery(host, items, zipName, storeKey) {
    var done = new Set();
    try { JSON.parse(localStorage.getItem(storeKey) || "[]").forEach(function (x) { done.add(x); }); } catch (e) {}
    var mark = function (ids) { ids.forEach(function (x) { done.add(x); }); try { localStorage.setItem(storeKey, JSON.stringify(Array.from(done))); } catch (e) {} paintSeen(); };
    var busy = false;
    var photos = items.filter(function (i) { return !i.video; }).length;
    var batches = Math.ceil(items.length / BATCH);
    var base = (zipName || "photos").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "photos";
    var batchDone = new Set();

    host.innerHTML = "";
    if (!items.length) { host.appendChild(el('<p class="empty">Aucun fichier pour le moment.</p>')); return; }
    var bar = el('<div class="ep-bar"><span class="ep-count"></span><div class="ep-actions"><button class="btn btn-blue all" type="button">' + ICON_DL + '<span class="lbl"></span></button></div></div>');
    bar.querySelector(".ep-count").textContent = items.length + " photo" + (items.length > 1 ? "s" : "");
    var allLbl = function () { return "Tout télécharger (" + items.length + " photos)"; };
    bar.querySelector(".lbl").textContent = allLbl();
    host.appendChild(bar);
    var parts = null;
    if (batches > 1) {
      var rows = "";
      for (var b = 0; b < batches; b++) rows += '<button type="button" data-b="' + b + '">' + ICON_DL + "<span>Partie " + (b + 1) + " · photos " + (b * BATCH + 1) + " à " + Math.min(items.length, (b + 1) * BATCH) + "</span></button>";
      parts = el('<div class="ep-parts"><p>Les photos sont en haute qualité : tout télécharger d’un coup peut être long, voire échouer, surtout sur téléphone. En cas de souci, téléchargez-les par parties de 20 ci-dessous.</p><div class="row">' + rows + "</div></div>");
      host.appendChild(parts);
      parts.addEventListener("click", function (e) { var bt = e.target.closest("button[data-b]"); if (bt) downloadBatch(+bt.getAttribute("data-b")); });
    }
    var grid = el('<div class="ep-grid"></div>');
    items.forEach(function (it, i) {
      var t = el('<div class="ep-tile" role="button" tabindex="0" aria-label="Agrandir l’image"><img alt="" loading="lazy" referrerpolicy="no-referrer" decoding="async"></div>');
      var img = t.querySelector("img"); img.src = thumb(it, 800); img.alt = it.name || "Photo " + (i + 1);
      img.onerror = function () { if (!img._r) { img._r = 1; img.src = "https://drive.google.com/thumbnail?id=" + it.id + "&sz=w800"; } };
      if (it.video) t.appendChild(el('<span class="play"><span><svg width="22" height="22" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#fff"/></svg></span></span>'));
      var dl = el('<button class="dl" type="button" aria-label="Télécharger la photo">' + ICON_DL + "</button>");
      dl.addEventListener("click", function (e) { e.stopPropagation(); downloadOne(it, i); });
      t.appendChild(dl);
      t.addEventListener("click", function () { view(i); });
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); view(i); } });
      t._id = it.id; grid.appendChild(t);
    });
    host.appendChild(grid);
    function paintSeen() {
      Array.prototype.forEach.call(grid.children, function (t) {
        var s = t.querySelector(".seen");
        if (done.has(t._id) && !s) t.appendChild(el('<span class="seen">' + ICON_OK + "<span>Déjà téléchargée</span></span>"));
      });
    }
    paintSeen();

    function downloadOne(it, i) {
      if (it.video && !API) { window.open("https://drive.google.com/file/d/" + it.id + "/view", "_blank", "noopener"); return; }
      showToast("Téléchargement…", null);
      fetchFile(it).then(function (blob) { saveBlob(blob, fileName(it, i)); mark([it.id]); showToast("Téléchargé", null); hideToast(1800); })
        .catch(function () {
          showToast("Échec du téléchargement", null); hideToast(2500);
          window.open("https://drive.google.com/uc?export=download&id=" + it.id, "_blank", "noopener");
        });
    }
    function downloadBatch(b) {
      if (busy) return;
      var all = b < 0, first = all ? 0 : b * BATCH, list = all ? items : items.slice(first, first + BATCH);
      if (!list.length) return;
      var name = batches > 1 && !all ? base + "-partie-" + (b + 1) + "-sur-" + batches + ".zip" : base + ".zip";
      var start = function () {
        var writable = null, chunks = [];
        var pick = (typeof window.showSaveFilePicker === "function" && window.self === window.top)
          ? window.showSaveFilePicker({ suggestedName: name, types: [{ description: "Archive ZIP", accept: { "application/zip": [".zip"] } }] }).then(function (h) { return h.createWritable(); }).then(function (w) { writable = w; }, function (e) { if (e && e.name === "AbortError") throw e; })
          : Promise.resolve();
        return pick.then(function () {
          busy = true;
          var write = function (c) { if (writable) return writable.write(c); chunks.push(c); return Promise.resolve(); };
          var zip = createZip(write), used = new Set(), ok = [], failed = 0, pending = [];
          var get = function (i) { return fetchFile(list[i]).catch(function () { return null; }); };
          for (var i = 0; i < Math.min(4, list.length); i++) pending.push(get(i));
          var label = function (k) { return batches > 1 && !all ? "Partie " + (b + 1) + "/" + batches + " · " + k + "/" + list.length : "Préparation… " + k + "/" + list.length; };
          showToast(label(0), 0);
          var step = function (i) {
            if (i >= list.length) return Promise.resolve();
            return pending[i].then(function (blob) {
              if (i + 4 < list.length) pending.push(get(i + 4));
              var p = Promise.resolve();
              if (blob) {
                var n = fileName(list[i], first + i), k = 2;
                while (used.has(n)) n = n.replace(/(\.[^.]+)?$/, "-" + (k++) + "$1");
                used.add(n); ok.push(list[i].id);
                p = blob.arrayBuffer().then(function (ab) { return zip.add(n, new Uint8Array(ab)); });
              } else failed++;
              return p.then(function () { showToast(label(i + 1), (i + 1) / list.length); return step(i + 1); });
            });
          };
          return step(0).then(function () { return zip.finish(); }).then(function () {
            if (writable) return writable.close();
            saveBlob(new Blob(chunks, { type: "application/zip" }), name);
          }).then(function () {
            mark(ok); if (!all) batchDone.add(b);
            if (parts) Array.prototype.forEach.call(parts.querySelectorAll("button[data-b]"), function (x) { x.classList.toggle("done", batchDone.has(+x.getAttribute("data-b"))); });
            showToast(failed ? "Téléchargé (" + failed + " manquante" + (failed > 1 ? "s" : "") + ")" : "Téléchargé", 1); hideToast(4000);
          }).catch(function () {
            try { if (writable) writable.abort(); } catch (e) {}
            showToast("Échec du téléchargement", null); hideToast(4000);
          }).then(function () { busy = false; });
        }).catch(function () { busy = false; });
      };
      start();
    }
    bar.querySelector(".all").addEventListener("click", function () { downloadBatch(-1); });

    /* Visionneuse */
    var box = null, cur = 0;
    function view(i) {
      cur = i;
      if (!box) {
        box = el('<div class="ep-view" role="dialog" aria-modal="true" aria-label="Galerie photo">' +
          '<button class="close" type="button" aria-label="Fermer"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>' +
          '<button class="nav-b prev" type="button" aria-label="Image précédente"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
          '<button class="nav-b next" type="button" aria-label="Image suivante"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
          '<div class="media"></div><div class="foot"><span class="n"></span><button class="btn btn-white dlv" type="button">' + ICON_DL + "<span>Télécharger</span></button></div></div>");
        document.body.appendChild(box);
        box.querySelector(".close").onclick = closeView;
        box.querySelector(".prev").onclick = function () { view((cur - 1 + items.length) % items.length); };
        box.querySelector(".next").onclick = function () { view((cur + 1) % items.length); };
        box.querySelector(".dlv").onclick = function () { downloadOne(items[cur], cur); };
        box.addEventListener("click", function (e) { if (e.target === box) closeView(); });
        document.addEventListener("keydown", function (e) {
          if (!box || box.hidden) return;
          if (e.key === "Escape") closeView(); else if (e.key === "ArrowLeft") box.querySelector(".prev").click(); else if (e.key === "ArrowRight") box.querySelector(".next").click();
        });
        var sx = null;
        box.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
        box.addEventListener("touchend", function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) box.querySelector(dx < 0 ? ".next" : ".prev").click(); sx = null; });
      }
      box.hidden = false; document.body.classList.add("lock");
      var it = items[i], media = box.querySelector(".media");
      if (it.video) media.innerHTML = '<iframe allow="autoplay; fullscreen" title="' + esc(it.name) + '" src="https://drive.google.com/file/d/' + it.id + '/preview"></iframe>';
      else {
        media.innerHTML = '<img alt="" referrerpolicy="no-referrer">';
        var im = media.querySelector("img"); im.alt = it.name || ""; im.src = thumb(it, 800);
        var hi = new Image(); hi.referrerPolicy = "no-referrer"; hi.onload = function () { if (cur === i) im.src = hi.src; }; hi.src = screenUrl(it);
      }
      box.querySelector(".n").textContent = (i + 1) + " / " + items.length;
    }
    function closeView() { box.hidden = true; box.querySelector(".media").innerHTML = ""; document.body.classList.remove("lock"); }
  }

  /* ---------- Page ---------- */
  function denied() {
    root.innerHTML = '<div class="soft" style="min-height:78vh;display:flex;align-items:center;justify-content:center"><div style="max-width:460px;text-align:center;padding:0 20px">' +
      '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="margin:0 auto 16px"><rect x="4" y="10" width="16" height="11" rx="3" fill="#0004FF"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#0004FF" stroke-width="2.4" stroke-linecap="round"/></svg>' +
      '<h1 class="display" style="font-size:44px;color:#0004FF;margin-bottom:14px">Espace protégé</h1>' +
      '<p style="margin:0 0 26px;color:rgba(17,17,17,.65)">Pour voir vos photos, saisissez le code d’accès reçu avec votre livraison.</p>' +
      '<a class="btn btn-blue" href="/projet-client/">Saisir mon code</a></div></div>';
  }
  var code = "";
  try { code = sessionStorage.getItem(C.SESSION_KEY) || ""; } catch (e) {}
  if (!code) return denied();
  C.ouvrir(code).then(function (d) {
    if (!d) { try { sessionStorage.removeItem(C.SESSION_KEY); } catch (e) {} return denied(); }
    if (d.message === undefined) { d.message = C.MESSAGE_FR; if (d.messageEn === undefined) d.messageEn = C.MESSAGE_EN; }
    document.title = d.nom + " | Projet client";
    if (d.message && d.messageEn) {
      var n = function (s) { return String(s).replace(/[  ]/g, " ").replace(/\s+/g, " ").trim(); };
      window.__bdDictExtra = window.__bdDictExtra || {}; window.__bdDictExtra[n(d.message)] = n(d.messageEn);
    }
    root.innerHTML = "";
    var band = el('<header class="ep-band"><div class="wrap"><p class="kicker">Projet client</p><h1 class="display"></h1><p class="msg"></p></div></header>');
    band.querySelector("h1").textContent = d.nom; band.querySelector(".msg").textContent = d.message || "";
    root.appendChild(band);
    var sec = el('<section class="ep-gal"><div class="wrap"></div></section>'); root.appendChild(sec);
    var wrap = sec.firstElementChild;
    var rootId = folderIdFrom(d.dossier || "");
    var key = function (id) { return "bd-dl-" + (id || rootId || "x"); };
    var renderSeries = function (series) {
      if (!series.length) return;
      if (series.length === 1) { var g = el("<div></div>"); wrap.appendChild(g); return series[0].load().then(function (items) { Gallery(g, items, d.nom, key(series[0].id)); }); }
      var tabs = el('<div class="ep-tabs" role="tablist" aria-label="Séries de photos"></div>'), host = el("<div></div>");
      wrap.appendChild(tabs); wrap.appendChild(host);
      var show = function (i) {
        Array.prototype.forEach.call(tabs.children, function (t, k) { t.setAttribute("aria-selected", String(k === i)); });
        host.innerHTML = '<div style="display:flex;justify-content:center;padding:60px 0"><span class="spin blue"></span></div>';
        series[i].load().then(function (items) { Gallery(host, items, d.nom + " - " + series[i].nom, key(series[i].id)); }, function () { host.innerHTML = '<p class="empty">Aucun fichier pour le moment.</p>'; });
      };
      series.forEach(function (s, i) {
        var t = el('<button class="ep-tab" role="tab" type="button"></button>'); t.textContent = s.nom;
        t.onclick = function () { show(i); }; tabs.appendChild(t);
      });
      show(0);
    };
    var fromList = seriesFromList(d.fichiers || "", rootId);
    if (fromList.length) return renderSeries(fromList.map(function (s) { return { id: s.id, nom: s.nom, load: function () { return Promise.resolve(parseFiles(s.fichiers)); } }; }));
    var listed = parseFiles(d.fichiers || "");
    if (listed.length || !API || !rootId) return renderSeries([{ id: rootId, nom: "Photos", load: function () { return Promise.resolve(listed); } }]);
    wrap.innerHTML = '<div style="display:flex;justify-content:center;padding:60px 0"><span class="spin blue"></span></div>';
    listDrive(rootId).then(function (r) {
      wrap.innerHTML = "";
      var series = r.dirs.map(function (x) { return { id: x.id, nom: x.nom, load: function () { return listDrive(x.id).then(function (y) { return y.files; }); } }; });
      if (r.files.length) series.unshift({ id: rootId, nom: "Photos", load: function () { return Promise.resolve(r.files); } });
      if (!series.length) series = [{ id: rootId, nom: "Photos", load: function () { return Promise.resolve([]); } }];
      renderSeries(series);
    }, function () { wrap.innerHTML = '<p class="empty">Aucun fichier pour le moment.</p>'; });
  });
})();
