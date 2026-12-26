/* Booty Invader — online high scores + Ethereum whitelist collector. */
(function () {
  "use strict";
  var WL_SCORE = (window.BI_CONFIG && window.BI_CONFIG.whitelistScore) || 15000;
  var ETH_RE = /^0x[a-fA-F0-9]{40}$/;
  var HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;
  var HS_KEY = "bootyInvaderScores_v2";
  var WL_KEY = "bootyInvaderWhitelist_v2";
  var HANDLE_KEY = "bootyInvaderHandle_v1";
  var PID_KEY = "bootyInvaderPid_v1";

  function $(id) { return document.getElementById(id); }
  function cfg() {
    var c = window.BI_CONFIG;
    if (!c || !c.lootlockerDomain || !c.gameKey || !c.boards || !c.boards.scores) return null;
    if (/[?&]nonet\b/.test(location.search)) return null;
    if (!/^https?:$/.test(location.protocol)) return null;
    return c;
  }
  function cleanHandle(h) {
    h = String(h || "").trim().replace(/^@+/, "");
    return HANDLE_RE.test(h) ? h : "";
  }
  function storedHandle() { try { return cleanHandle(localStorage.getItem(HANDLE_KEY) || ""); } catch (e) { return ""; } }
  function saveHandle(h) { h = cleanHandle(h); if (!h) return; try { localStorage.setItem(HANDLE_KEY, h); } catch (e) {} }
  function loadJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : fallback; } catch (e) { return fallback; }
  }
  function saveJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  function localScores() { return loadJSON(HS_KEY, []); }
  function addLocalScore(entry) {
    var list = localScores();
    list.push(entry);
    list.sort(function (a, b) { return b.score - a.score; });
    saveJSON(HS_KEY, list.slice(0, 50));
  }
  function localWL() { return loadJSON(WL_KEY, []); }
  function addLocalWL(entry) {
    var list = localWL();
    var key = entry.address.toLowerCase();
    var found = false;
    list = list.map(function (e) {
      if (String(e.address || "").toLowerCase() === key) { found = true; return entry.score >= (e.score || 0) ? entry : e; }
      return e;
    });
    if (!found) list.push(entry);
    saveJSON(WL_KEY, list);
  }

  function dedupeWL(rows) {
    var map = {};
    rows.forEach(function (r) {
      if (!r || !ETH_RE.test(r.address || "")) return;
      var k = r.address.toLowerCase();
      if (!map[k] || (r.score || 0) > (map[k].score || 0)) map[k] = { address: r.address, handle: cleanHandle(r.handle), score: r.score | 0, wave: r.wave | 0 };
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.score - a.score; });
  }

  var NET = { sess: null, ok: null };
  function base() { return cfg().lootlockerDomain.replace(/\/*$/, "/"); }
  function fetchJSON(url, opts) {
    var ms = (cfg() && cfg().timeoutMs) || 8000;
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) {} }, ms);
    return fetch(url, Object.assign({}, opts, ctl ? { signal: ctl.signal } : {})).then(function (r) {
      return r.text().then(function (t) {
        clearTimeout(timer);
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) throw Object.assign(new Error("http " + r.status), { status: r.status });
        return j;
      });
    });
  }
  function pid() {
    try {
      var p = localStorage.getItem(PID_KEY);
      if (!p) { p = "bi-" + Math.random().toString(16).slice(2) + Date.now().toString(16); localStorage.setItem(PID_KEY, p); }
      return p;
    } catch (e) { return "bi-anon"; }
  }
  function guestLogin(identifier) {
    var c = cfg();
    return fetchJSON(base() + "game/v2/session/guest", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game_key: c.gameKey, game_version: c.gameVersion || "2.0.0", player_identifier: identifier })
    }).then(function (j) {
      if (!j || !j.session_token) throw new Error("session");
      return { token: j.session_token, pid: String(j.player_id) };
    });
  }
  // Score board session: this device's own guest player (holds the X handle).
  function session() {
    if (NET.sess) return Promise.resolve(NET.sess);
    if (!NET.sessP) {
      NET.sessP = guestLogin(pid()).then(function (s) { NET.sess = s; return s; }, function (e) { NET.sessP = null; throw e; });
    }
    return NET.sessP;
  }
  // Whitelist session: a SEPARATE guest player per ETH address ("wl_<address>"), so writing the
  // 0x... address into that player's name never overwrites the X handle on the bi_scores player.
  // Keyed by address so re-submitting the same address updates the same whitelist player.
  function wlIdentifier(address) { return "wl_" + String(address || "").trim().toLowerCase(); }
  function wlSession(address) {
    var id = wlIdentifier(address);
    NET.wl = NET.wl || {};
    if (NET.wl[id]) return Promise.resolve(NET.wl[id]);
    return guestLogin(id).then(function (s) { NET.wl[id] = s; return s; });
  }
  function call(sessP, method, path, body) {
    return sessP.then(function (s) {
      return fetchJSON(base() + path, {
        method: method,
        headers: { "Content-Type": "application/json", "x-session-token": s.token },
        body: body ? JSON.stringify(body) : undefined
      });
    });
  }
  function api(method, path, body) { return call(session(), method, path, body); }
  function setName(name, sessP) { return call(sessP || session(), "PATCH", "game/player/name", { name: name }); }

  // LootLocker player names allow up to 255 chars; stay <= 64 to be safe.
  var NAME_MAX = 64;
  function wlName(entry) {
    // Address ALWAYS first and always complete (42 chars). Optional "|handle|wave" suffix is
    // dropped piecewise (never the address) if it would push the name past NAME_MAX.
    var addr = String(entry.address || "").trim();
    var handle = cleanHandle(entry.handle);
    var wave = String(entry.wave | 0);
    var full = addr + "|" + handle + "|" + wave;
    if (full.length <= NAME_MAX) return full;
    var noWave = addr + "|" + handle;
    if (handle && noWave.length <= NAME_MAX) return noWave;
    return addr;
  }

  function parseScoreName(raw) {
    var t = String(raw || "");
    var m = t.match(/^@?([A-Za-z0-9_]{1,15})(?:\|w(\d+))?$/);
    if (m) return { handle: m[1], wave: m[2] ? parseInt(m[2], 10) : 0 };
    return { handle: cleanHandle(t) || "anon", wave: 0 };
  }
  function parseWLName(raw) {
    // stored as 0xabc...|handle|wave  (address is 42 chars; handle optional)
    var t = String(raw || "");
    var m = t.match(/^(0x[a-fA-F0-9]{40})(?:\|([A-Za-z0-9_]{0,15}))?(?:\|(\d+))?$/);
    if (!m) return null;
    return { address: m[1], handle: m[2] || "", wave: m[3] ? parseInt(m[3], 10) : 0 };
  }

  function fetchOnlineScores() {
    var c = cfg();
    if (!c) return Promise.resolve(null);
    return api("GET", "game/leaderboards/" + c.boards.scores + "/list?count=50").then(function (j) {
      NET.ok = true;
      var items = j && Array.isArray(j.items) ? j.items : [];
      return items.map(function (it) {
        var pl = it.player || {};
        var parsed = parseScoreName(pl.name || it.metadata || "");
        return { handle: parsed.handle, score: Math.floor(Number(it.score) || 0), wave: parsed.wave, wl: (Number(it.score) || 0) >= WL_SCORE };
      }).sort(function (a, b) { return b.score - a.score; });
    }).catch(function () { NET.ok = false; return null; });
  }
  function submitOnlineScore(handle, score, wave) {
    var c = cfg();
    if (!c) return Promise.resolve(false);
    var name = (handle || "anon") + "|w" + (wave | 0);
    return setName(name).then(function () {
      return session();
    }).then(function (s) {
      return api("POST", "game/leaderboards/" + c.boards.scores + "/submit", { score: score, member_id: s.pid });
    }).then(function () { NET.ok = true; return true; }).catch(function () { NET.ok = false; return false; });
  }
  function fetchOnlineWL() {
    var c = cfg();
    if (!c || !c.boards.whitelist) return Promise.resolve(null);
    return api("GET", "game/leaderboards/" + c.boards.whitelist + "/list?count=200").then(function (j) {
      var items = j && Array.isArray(j.items) ? j.items : [];
      var rows = [];
      items.forEach(function (it) {
        var pl = it.player || {};
        var parsed = parseWLName(pl.name || "") || parseWLName(it.metadata || "");
        if (parsed) rows.push({ address: parsed.address, handle: parsed.handle, score: Math.floor(Number(it.score) || 0), wave: parsed.wave });
      });
      return dedupeWL(rows);
    }).catch(function () { return null; });
  }
  function submitOnlineWL(entry) {
    var c = cfg();
    if (!c || !c.boards.whitelist) return Promise.resolve(false);
    if (!ETH_RE.test(String(entry.address || "").trim())) return Promise.resolve(false);
    var name = wlName(entry);
    var sessP = wlSession(entry.address);
    return setName(name, sessP).then(function () { return sessP; }).then(function (s) {
      return call(Promise.resolve(s), "POST", "game/leaderboards/" + c.boards.whitelist + "/submit", { score: entry.score, member_id: s.pid });
    }).then(function () { return true; }).catch(function () { return false; });
  }

  var lastRun = { score: 0, wave: 1 };
  var exportRows = [];

  function renderScores(rows, src) {
    var ol = $("scoresList");
    ol.innerHTML = "";
    if (!rows.length) {
      var li = document.createElement("li");
      li.textContent = "NO SCORES YET. BE THE FIRST.";
      ol.appendChild(li);
    }
    rows.slice(0, 20).forEach(function (r, i) {
      var li = document.createElement("li");
      var cells = [String(i + 1), "@" + (r.handle || "anon"), String(r.score), String(r.wave || "-"), (r.score >= WL_SCORE ? "🏆" : "")];
      cells.forEach(function (txt, idx) {
        var sp = document.createElement("span");
        if (idx === 2) { var b = document.createElement("b"); b.textContent = txt; sp.appendChild(b); }
        else sp.textContent = txt;
        li.appendChild(sp);
      });
      ol.appendChild(li);
    });
    $("scoresStatus").textContent = src === "online" ? "ONLINE" : "OFFLINE — LOCAL SCORES";
  }

  function openScores() {
    $("scoresScreen").hidden = false;
    $("scoresStatus").textContent = cfg() ? "CONNECTING…" : "OFFLINE — LOCAL SCORES";
    fetchOnlineScores().then(function (rows) {
      if (rows) renderScores(rows, "online");
      else renderScores(localScores().map(function (r) { return { handle: r.handle, score: r.score, wave: r.wave }; }), "local");
    });
  }
  function closeScores() { $("scoresScreen").hidden = true; }

  function renderExport(rows, note) {
    exportRows = dedupeWL(rows);
    $("wlCount").textContent = String(exportRows.length);
    var tb = $("wlTable").querySelector("tbody");
    tb.innerHTML = "";
    exportRows.forEach(function (r) {
      var tr = document.createElement("tr");
      [r.address, r.handle ? "@" + r.handle : "—", String(r.score), String(r.wave || "-")].forEach(function (txt) {
        var td = document.createElement("td"); td.textContent = txt; tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    $("wlExportStatus").textContent = note;
  }
  function openExport() {
    $("wlExportScreen").hidden = false;
    $("scoresScreen").hidden = true;
    $("wlExportStatus").textContent = "LOADING…";
    fetchOnlineWL().then(function (rows) {
      var local = localWL();
      if (rows) renderExport(rows.concat(local), "ONLINE WHITELIST");
      else renderExport(local, cfg() ? "OFFLINE — SHOWING THIS DEVICE" : "LOCAL WHITELIST — online store not configured");
    });
  }
  function closeExport() {
    $("wlExportScreen").hidden = true;
    if (location.hash === "#whitelist") history.replaceState(null, "", location.pathname + location.search);
  }

  function showWhitelistIfQualified() {
    var panel = $("wlPanel");
    var ok = lastRun.score >= WL_SCORE;
    panel.hidden = !ok;
    if (ok) {
      $("wlHandle").value = storedHandle() ? "@" + storedHandle() : "";
      $("wlStatus").textContent = "";
    }
  }

  function onGameOver() {
    var st = window.BI && BI.state;
    if (!st) return;
    lastRun = { score: st.score || 0, wave: st.wave || 1 };
    var h = storedHandle();
    $("hsHandle").value = h ? "@" + h : "";
    $("hsStatus").textContent = "";
    showWhitelistIfQualified();
  }

  function bind() {
    $("btnScores").addEventListener("click", function () { openScores(); });
    $("btnOverScores").addEventListener("click", function () { openScores(); });
    $("btnScoresClose").addEventListener("click", closeScores);
    $("btnWlExport").addEventListener("click", openExport);
    $("btnWlClose").addEventListener("click", closeExport);

    $("btnSubmitScore").addEventListener("click", function () {
      var handle = cleanHandle($("hsHandle").value);
      if ($("hsHandle").value.trim() && !handle) { $("hsStatus").textContent = "HANDLE MUST BE 1–15 LETTERS, NUMBERS OR _"; return; }
      if (handle) saveHandle(handle);
      var entry = { handle: handle || "anon", score: lastRun.score, wave: lastRun.wave, t: Date.now() };
      addLocalScore(entry);
      $("hsStatus").textContent = "SAVING…";
      submitOnlineScore(entry.handle, entry.score, entry.wave).then(function (ok) {
        $("hsStatus").textContent = ok ? "SCORE SUBMITTED ONLINE" : "SAVED ON THIS DEVICE";
      });
    });

    $("btnWlSubmit").addEventListener("click", function () {
      var addr = $("wlEth").value.trim();
      if (!ETH_RE.test(addr)) { $("wlStatus").textContent = "ENTER A VALID PUBLIC 0x ADDRESS (40 HEX CHARACTERS)"; return; }
      var handle = cleanHandle($("wlHandle").value || $("hsHandle").value);
      if (handle) saveHandle(handle);
      var entry = { address: addr, handle: handle, score: lastRun.score, wave: lastRun.wave };
      addLocalWL(entry);
      $("wlStatus").textContent = "SAVING…";
      submitOnlineWL(entry).then(function (ok) {
        $("wlStatus").textContent = ok ? "WHITELIST SPOT LOCKED IN ONLINE" : "SPOT SAVED ON THIS DEVICE";
      });
    });

    $("btnCopyAll").addEventListener("click", function () {
      var text = exportRows.map(function (r) { return r.address; }).join("\n");
      function done() { $("wlExportStatus").textContent = "COPIED " + exportRows.length + " ADDRESSES"; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      else { fallbackCopy(text); done(); }
    });
    $("btnCsv").addEventListener("click", function () {
      var lines = ["address,handle,score,wave"].concat(exportRows.map(function (r) {
        return [r.address, r.handle || "", r.score, r.wave || 0].join(",");
      }));
      var blob = new Blob([lines.join("\n")], { type: "text/csv" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "theb00tyspace-whitelist.csv";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });

    var over = $("overScreen");
    new MutationObserver(function () { if (!over.hidden) onGameOver(); }).observe(over, { attributes: true, attributeFilter: ["hidden"] });

    function hash() { if (location.hash === "#whitelist") openExport(); }
    window.addEventListener("hashchange", hash);
    hash();
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();

  window.BIOnline = {
    WL_SCORE: WL_SCORE,
    validEth: function (a) { return ETH_RE.test(String(a || "").trim()); },
    dedupe: dedupeWL,
    localWL: localWL,
    localScores: localScores,
    wlName: wlName,
    wlIdentifier: wlIdentifier
  };
})();
