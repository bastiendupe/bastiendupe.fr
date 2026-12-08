/* Coffre des livraisons clients : AES-GCM avec une clé dérivée du code client (PBKDF2).
   Sans le bon code, les données (dossier Drive, photos, titre, message) sont illisibles. */
(function () {
  "use strict";
  var SALT_HEX = "3efe1ef822063c1a2ad91da7f3e53460", ITERATIONS = 310000;
  var SESSION_KEY = "bd-client-code", LIENS_KEY = "bd-liens-livraison";
  var MESSAGE_FR = "Voici vos photos. Cliquez sur une image pour l’agrandir et téléchargez-la en haute définition.";
  var MESSAGE_EN = "Here are your photos. Click an image to enlarge it and download it in high definition.";

  var hexToBytes = function (h) { return new Uint8Array(h.match(/../g).map(function (x) { return parseInt(x, 16); })); };
  var b64 = function (bytes) { var s = ""; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); };
  var unb64 = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
  var normaliseCode = function (c) { return String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); };

  function deriveKey(code) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(normaliseCode(code)), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: hexToBytes(SALT_HEX), iterations: ITERATIONS, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function chiffrer(code, data) {
    return deriveKey(code).then(function (key) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(JSON.stringify(data))).then(function (ct) {
        return "v1." + b64(iv) + "." + b64(new Uint8Array(ct));
      });
    });
  }
  function dechiffrer(key, blob) {
    var p = String(blob || "").trim().split(".");
    if (p[0] !== "v1" || !p[1] || !p[2]) return Promise.resolve(null);
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(p[1]) }, key, unb64(p[2]))
      .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); })
      .catch(function () { return null; });
  }

  // Livraisons par lien : les données chiffrées voyagent dans le lien envoyé au client (#l=…)
  var versUrl = function (s) { return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  var depuisUrl = function (s) { var t = s.replace(/-/g, "+").replace(/_/g, "/"); return t + "===".slice((t.length + 3) % 4); };
  function blobVersLien(blob) { var p = blob.split("."); return versUrl(p[1]) + "." + versUrl(p[2]); }
  function lienVersBlob(part) {
    var p = decodeURIComponent(part || "").split(".");
    if (!p[0] || !p[1]) return "";
    return "v1." + depuisUrl(p[0]) + "." + depuisUrl(p[1]);
  }
  function lireLiens() {
    try { var v = JSON.parse(localStorage.getItem(LIENS_KEY) || "[]"); return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : []; } catch (e) { return []; }
  }
  function memoriserLien() {
    var m = location.hash.match(/[#&]l=([^&]+)/);
    if (!m) return "";
    var blob = lienVersBlob(m[1]);
    if (!blob) return "";
    var liste = [blob].concat(lireLiens().filter(function (b) { return b !== blob; })).slice(0, 12);
    try { localStorage.setItem(LIENS_KEY, JSON.stringify(liste)); } catch (e) {}
    return blob;
  }
  /** Cherche la livraison qui correspond au code (null si aucune). */
  function ouvrir(code) {
    return deriveKey(code).then(function (key) {
      var all = lireLiens().concat(window.BD_VAULT || []);
      var i = 0;
      var next = function () {
        if (i >= all.length) return null;
        return dechiffrer(key, all[i++]).then(function (d) { return d || next(); });
      };
      return next();
    });
  }

  window.BD_COFFRE = { ouvrir: ouvrir, chiffrer: chiffrer, blobVersLien: blobVersLien, normaliseCode: normaliseCode, memoriserLien: memoriserLien, SESSION_KEY: SESSION_KEY, MESSAGE_FR: MESSAGE_FR, MESSAGE_EN: MESSAGE_EN };
  memoriserLien();

  /* ---------- Page « Projet client » : saisie du code ---------- */
  var form = document.getElementById("code-form");
  if (!form) return;
  var input = form.querySelector("input"), btn = form.querySelector("button"), field = form.querySelector(".code-field"), msg = form.querySelector(".code-msg");
  var LEN = 8, HELP = msg.textContent, ARROW = btn.innerHTML;
  var GUARD = "bd-code-guard", MAX = 5;
  var readGuard = function () { try { var g = JSON.parse(localStorage.getItem(GUARD) || "null"); if (g && typeof g.fails === "number") return { fails: g.fails, until: g.until || 0, strikes: g.strikes || 0 }; } catch (e) {} return { fails: 0, until: 0, strikes: 0 }; };
  var writeGuard = function (g) { try { localStorage.setItem(GUARD, JSON.stringify(g)); } catch (e) {} };
  var locked = function (s) { return "Trop d’essais. Réessayez dans " + s + " s."; };
  var setMsg = function (t, cls) { msg.textContent = t; msg.className = "code-msg" + (cls ? " " + cls : ""); };
  var fail = function (t) {
    setMsg(t || "Ce code ne correspond à aucun projet. Vérifiez-le et réessayez.", "err");
    field.classList.remove("err"); void field.offsetWidth; field.classList.add("err");
    input.focus();
  };
  var timer = setInterval(function () {
    var w = Math.ceil((readGuard().until - Date.now()) / 1000);
    if (w > 0) setMsg(locked(w), "err");
    else if (msg.textContent.indexOf("Trop d’essais") === 0) setMsg(HELP);
  }, 1000);
  input.addEventListener("input", function () {
    input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, LEN);
    btn.disabled = input.value.length !== LEN;
    if (msg.classList.contains("err") && readGuard().until <= Date.now()) { setMsg(HELP); field.classList.remove("err"); }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var g = readGuard();
    if (g.until > Date.now()) return fail(locked(Math.ceil((g.until - Date.now()) / 1000)));
    var code = normaliseCode(input.value);
    if (code.length !== LEN) return fail("Le code doit contenir 8 caractères : lettres et chiffres.");
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    ouvrir(code).catch(function () { return null; }).then(function (d) {
      btn.innerHTML = ARROW;
      if (!d) {
        var g2 = readGuard(); g2.fails += 1;
        if (g2.fails >= MAX) {
          var min = Math.min(15, Math.pow(2, g2.strikes));
          g2.until = Date.now() + min * 60000; g2.strikes += 1; g2.fails = 0; writeGuard(g2);
          btn.disabled = false; return fail(locked(min * 60));
        }
        writeGuard(g2); btn.disabled = false; return fail();
      }
      writeGuard({ fails: 0, until: 0, strikes: 0 });
      try { sessionStorage.setItem(SESSION_KEY, code); } catch (e2) {}
      btn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      setMsg("Code validé, ouverture de votre projet…", "ok");
      clearInterval(timer);
      setTimeout(function () { location.href = "/espace-client/"; }, 450);
    });
  });
})();
