/* Outil privé : crée une livraison client (lien + code) à partir d’un dossier Google Drive.
   Tout se passe dans le navigateur, rien n’est envoyé nulle part. */
(function () {
  "use strict";
  var C = window.BD_COFFRE, root = document.getElementById("admin");
  if (!C || !root) return;
  var API = (window.BD_CONFIG && window.BD_CONFIG.GOOGLE_API_KEY) || "";
  var ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  // Accès admin : seule l’empreinte du code est stockée ici (PBKDF2), jamais le code lui-même.
  var ADMIN_SALT = "800c0bf5e3d5f992acc02699729d3783";
  var ADMIN_HASH = "4150531b12682cecdd8062602f7bd20d3b3a1dfcd79917a648056f34bfb1df70";
  var ADMIN_OK = "bd-admin-ok", ADMIN_GUARD = "bd-admin-guard", HISTO_KEY = "bd-admin-livraisons";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  var css = document.createElement("style");
  css.textContent =
    ".admin{max-width:620px;margin:0 auto;background:#fff;border-radius:28px;padding:28px;border:1px solid rgba(0,4,255,.1);box-shadow:0 30px 80px rgba(0,4,255,.12);display:flex;flex-direction:column;gap:18px}" +
    ".admin label,.admin .lab{display:block;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:rgba(17,17,17,.55);margin:0 0 6px}" +
    ".admin input,.admin textarea{width:100%;padding:12px 14px;border-radius:12px;border:1.5px solid rgba(0,4,255,.14);background:#F6F7FF;font:inherit;font-size:15px;color:#111;outline:none}" +
    ".admin input:focus,.admin textarea:focus{border-color:#0004FF}" +
    ".admin textarea{min-height:90px;resize:vertical}" +
    ".admin .hint{font-size:12.5px;color:rgba(17,17,17,.55);margin:6px 2px 0}" +
    ".admin .warn{background:#FFF6E5;color:#7a4b00;border-radius:12px;padding:12px 14px;font-size:13.5px;line-height:1.5}" +
    ".admin .err{color:#E0245E;font-weight:600;font-size:13.5px;margin:0}" +
    ".admin .link{background:none;border:0;color:#0004FF;font-weight:600;cursor:pointer;padding:0;text-align:left;font-size:14px}" +
    ".admin .res{background:#F6F7FF;border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:12px}" +
    ".admin .code{font-size:26px;font-weight:700;letter-spacing:.14em;color:#0004FF}" +
    ".admin .row{display:flex;flex-wrap:wrap;gap:8px}" +
    ".admin .histo{border-top:1px solid rgba(17,17,17,.1);padding-top:16px;display:flex;flex-direction:column;gap:8px}" +
    ".admin .h{display:grid;grid-template-columns:1fr auto auto auto;gap:10px;align-items:center;font-size:13.5px}" +
    ".admin .h b{font-weight:600}.admin .h span{color:rgba(17,17,17,.5)}.admin .h code{font-weight:700;color:#0004FF;letter-spacing:.08em}" +
    ".admin .btn2{background:#fff;color:#0004FF;box-shadow:inset 0 0 0 1.5px rgba(0,4,255,.2)}" +
    "@media (max-width:520px){.admin{padding:20px}.admin .h{grid-template-columns:1fr auto}}";
  document.head.appendChild(css);

  var hex = function (h) { return new Uint8Array(h.match(/../g).map(function (x) { return parseInt(x, 16); })); };
  function empreinte(code) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: hex(ADMIN_SALT), iterations: 310000, hash: "SHA-256" }, base, 256);
    }).then(function (bits) { return Array.from(new Uint8Array(bits), function (b) { return b.toString(16).padStart(2, "0"); }).join(""); });
  }
  var ok = false;
  try { ok = sessionStorage.getItem(ADMIN_OK) === ADMIN_HASH.slice(0, 16); } catch (e) {}
  ok ? generateur() : verrou();

  function verrou() {
    root.innerHTML = '<form class="lock-f" style="display:flex;flex-direction:column;gap:14px">' +
      '<div style="display:flex;align-items:center;gap:8px;color:#0004FF"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3" fill="#0004FF"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#0004FF" stroke-width="2.4" stroke-linecap="round"/></svg><span style="font-size:11px;font-weight:600;letter-spacing:.2em;text-transform:uppercase">Accès admin</span></div>' +
      '<input type="password" autocomplete="off" placeholder="Code admin" aria-label="Code admin" style="font-size:18px;font-weight:600;letter-spacing:.14em">' +
      '<button class="btn btn-blue" type="submit" disabled>Entrer</button><p class="err" hidden></p></form>';
    var f = root.querySelector("form"), inp = f.querySelector("input"), btn = f.querySelector("button"), msg = f.querySelector(".err");
    inp.addEventListener("input", function () { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16); btn.disabled = !inp.value; msg.hidden = true; });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var g = { fails: 0, until: 0 };
      try { g = JSON.parse(localStorage.getItem(ADMIN_GUARD) || "null") || g; } catch (x) {}
      if (g.until > Date.now()) { msg.hidden = false; msg.textContent = "Trop d’essais. Réessaie dans " + Math.ceil((g.until - Date.now()) / 60000) + " min."; return; }
      btn.disabled = true; btn.textContent = "Vérification…";
      empreinte(inp.value).then(function (h) {
        btn.textContent = "Entrer"; btn.disabled = false;
        if (h === ADMIN_HASH) {
          try { sessionStorage.setItem(ADMIN_OK, ADMIN_HASH.slice(0, 16)); localStorage.removeItem(ADMIN_GUARD); } catch (x) {}
          return generateur();
        }
        g.fails += 1; if (g.fails >= 5) { g.until = Date.now() + 15 * 60000; g.fails = 0; }
        try { localStorage.setItem(ADMIN_GUARD, JSON.stringify(g)); } catch (x) {}
        msg.hidden = false; msg.textContent = g.until > Date.now() ? "Trop d’essais. Réessaie dans 15 min." : "Code incorrect.";
      });
    });
    inp.focus();
  }

  function folderId(url) {
    var m = url.match(/folders\/([\w-]+)/) || url.match(/[?&]id=([\w-]+)/);
    return m ? m[1] : /^[\w-]{20,}$/.test(url.trim()) ? url.trim() : "";
  }
  function nouveauCode() { var b = new Uint32Array(8); crypto.getRandomValues(b); return Array.from(b, function (x) { return ALPHA[x % ALPHA.length]; }).join(""); }
  function lireHisto() { try { var v = JSON.parse(localStorage.getItem(HISTO_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function messageClient(h) { return "Bonjour, vos photos « " + h.nom + " » sont prêtes !\n\n1. Ouvrez ce lien : " + h.lien + "\n2. Saisissez votre code d’accès : " + h.code + "\n\nVous pourrez les voir en grand et les télécharger en haute définition."; }
  function compterPhotos(id) {
    var lister = function (parent) {
      var photos = 0, dossiers = [], token = "";
      var page = function () {
        var q = encodeURIComponent("'" + parent + "' in parents and trashed = false");
        return fetch("https://www.googleapis.com/drive/v3/files?q=" + q + "&key=" + API + "&pageSize=1000&fields=nextPageToken,files(id,mimeType)" + (token ? "&pageToken=" + token : ""))
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (j) {
            (j.files || []).forEach(function (f) { var mt = String(f.mimeType || ""); if (mt.indexOf("folder") > -1) dossiers.push(f.id); else if (mt.indexOf("image/") === 0 || mt.indexOf("video/") === 0) photos++; });
            token = j.nextPageToken || ""; return token ? page() : { photos: photos, dossiers: dossiers };
          });
      };
      return page();
    };
    return lister(id).then(function (r) {
      var total = r.photos, p = Promise.resolve();
      r.dossiers.forEach(function (d) { p = p.then(function () { return lister(d).then(function (x) { total += x.photos; }); }); });
      return p.then(function () { return total; });
    });
  }
  function copier(txt, btn) {
    var old = btn.textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { btn.textContent = "Copié ✓"; setTimeout(function () { btn.textContent = old; }, 1800); }, function () {});
  }

  function generateur() {
    root.innerHTML =
      (API ? "" : '<div class="warn">Sans clé Google, le site ne peut pas lire un dossier Drive tout seul : colle aussi la liste des photos (une ligne « ID|nom » par photo) dans les options. Envoie le lien du dossier à Claude s’il faut préparer cette liste.</div>') +
      '<div><label for="a-nom">1 · Nom du projet</label><input id="a-nom" placeholder="Ex : Mariage Léa & Tom"></div>' +
      '<div><label for="a-dos">2 · Lien du dossier Google Drive</label><input id="a-dos" placeholder="https://drive.google.com/drive/folders/…"><p class="hint">Le dossier doit être partagé « Tous les utilisateurs disposant du lien ». Les sous-dossiers deviennent des onglets.</p></div>' +
      '<button class="link opt" type="button">+ Personnaliser le message et la liste des photos</button>' +
      '<div class="opts" hidden style="display:flex;flex-direction:column;gap:14px">' +
      '<div><label for="a-msg">Message (français)</label><textarea id="a-msg"></textarea></div>' +
      '<div><label for="a-msgen">Message (anglais)</label><textarea id="a-msgen"></textarea></div>' +
      '<div><label for="a-fic">Liste des photos (utile seulement sans clé Google)</label><textarea id="a-fic" placeholder="ID|nom.jpg — une ligne par photo. Pour des séries : une ligne « # Nom de la série | lien du sous-dossier » avant ses photos."></textarea></div></div>' +
      '<button class="btn btn-blue go" type="button">3 · Créer le lien client</button><p class="err" hidden></p><div class="out"></div><div class="histo-w"></div>';
    var $ = function (s) { return root.querySelector(s); };
    $("#a-msg").value = C.MESSAGE_FR; $("#a-msgen").value = C.MESSAGE_EN;
    var opts = $(".opts"); opts.hidden = true; opts.style.display = "none";
    $(".opt").onclick = function () { var show = opts.style.display === "none"; opts.style.display = show ? "flex" : "none"; this.textContent = show ? "− Masquer les options" : "+ Personnaliser le message et la liste des photos"; };
    var err = $(".err"), go = $(".go");
    var fail = function (t) { err.hidden = false; err.textContent = t; go.disabled = false; go.textContent = "3 · Créer le lien client"; };
    renderHisto();
    go.onclick = function () {
      err.hidden = true;
      var nom = $("#a-nom").value.trim(), id = folderId($("#a-dos").value), fichiers = $("#a-fic").value.trim();
      var message = $("#a-msg").value.trim(), messageEn = $("#a-msgen").value.trim();
      if (!nom) return fail("Donne un nom au projet.");
      if (!id) return fail("Colle le lien du dossier Google Drive (il commence par https://drive.google.com/drive/folders/…).");
      if (!API && !fichiers.split(/\n+/).some(function (l) { return /^[\w-]{15,}\|/.test(l.trim()); }))
        return fail("Impossible de créer ce lien pour l’instant : sans la clé Google, le site ne peut pas lire le dossier Drive et le client ne verrait aucune photo. Ajoute la liste des photos dans les options, ou envoie le lien du dossier à Claude pour qu’il la prépare.");
      go.disabled = true;
      var photos;
      var check = API ? (go.textContent = "Vérification du dossier Drive…", compterPhotos(id).then(function (n) {
        if (!n) throw new Error("vide"); photos = n;
      })) : Promise.resolve();
      check.then(function () {
        go.textContent = "Création du lien…";
        var code = nouveauCode();
        return C.ouvrir(code).then(function (exist) {
          if (exist) code = nouveauCode();
          var data = { nom: nom.toUpperCase(), dossier: "https://drive.google.com/drive/folders/" + id, date: new Date().toISOString().slice(0, 10) };
          if (message && message !== C.MESSAGE_FR) { data.message = message; data.messageEn = messageEn; }
          if (fichiers) data.fichiers = fichiers;
          return C.chiffrer(code, data).then(function (blob) {
            var lien = location.origin + "/projet-client/#l=" + C.blobVersLien(blob);
            var h = { nom: nom, code: code, lien: lien, date: new Date().toLocaleDateString("fr-FR"), photos: photos };
            var liste = [h].concat(lireHisto()).slice(0, 60);
            try { localStorage.setItem(HISTO_KEY, JSON.stringify(liste)); } catch (e) {}
            showResult(h); renderHisto();
            $("#a-nom").value = ""; $("#a-dos").value = ""; $("#a-fic").value = "";
            go.disabled = false; go.textContent = "3 · Créer le lien client";
          });
        });
      }).catch(function (e) {
        if (e && e.message === "vide") return fail("Aucune photo trouvée dans ce dossier. Vérifie que le lien est le bon et que le dossier est partagé « Tous les utilisateurs disposant du lien ».");
        if (API) return fail("Impossible d’ouvrir ce dossier. Dans Google Drive : clic droit sur le dossier › Partager › Accès général : « Tous les utilisateurs disposant du lien ».");
        fail("La création a échoué. Réessaie.");
      });
    };
    function showResult(h) {
      var o = $(".out");
      o.innerHTML = '<div class="res"><div style="font-weight:700;font-size:17px">C’est prêt ✓ <span style="font-weight:500;color:rgba(17,17,17,.55)">' + esc(h.nom) + (h.photos ? " · " + h.photos + " photos" : "") + "</span></div>" +
        '<div style="font-size:13.5px;color:rgba(17,17,17,.65)">Rien d’autre à faire : envoie simplement ce message à ton client.</div>' +
        '<div><span class="lab">Code</span><span class="code">' + esc(h.code) + "</span></div>" +
        '<textarea readonly style="min-height:150px"></textarea>' +
        '<div class="row"><button class="btn btn-blue c1" type="button">Copier le message pour le client</button><button class="btn btn2 c2" type="button">Copier le lien</button><a class="btn btn2" target="_blank" rel="noopener">Tester comme le client</a></div></div>';
      o.querySelector("textarea").value = messageClient(h);
      o.querySelector("a").href = h.lien;
      o.querySelector(".c1").onclick = function () { copier(messageClient(h), this); };
      o.querySelector(".c2").onclick = function () { copier(h.lien, this); };
    }
    function renderHisto() {
      var hs = lireHisto(), w = $(".histo-w");
      if (!hs.length) { w.innerHTML = ""; return; }
      w.innerHTML = '<div class="histo"><span class="lab">Mes livraisons (sur cet appareil)</span>' + hs.map(function (h, i) {
        return '<div class="h"><b>' + esc(h.nom) + "</b><span>" + esc(h.date) + "</span><code>" + esc(h.code) + '</code><button class="link" type="button" data-i="' + i + '">Copier le message</button></div>';
      }).join("") + "</div>";
      Array.prototype.forEach.call(w.querySelectorAll("button[data-i]"), function (b) { b.onclick = function () { copier(messageClient(hs[+b.getAttribute("data-i")]), b); }; });
    }
  }
})();
