/* Booty Invader — game logic, rendering, input, and test hook (window.BI). */
(function () {
  "use strict";
  var S = window.BISprites, A = window.BIAudio;
  var W = 480, H = 720;
  var STEP = 1 / 60;

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var $ = function (id) { return document.getElementById(id); };

  // ---------------- persistence ----------------
  var highScore = 0;
  try { highScore = parseInt(localStorage.getItem("bootyInvaderHi") || "0", 10) || 0; } catch (e) {}
  function saveHi() { try { localStorage.setItem("bootyInvaderHi", String(highScore)); } catch (e) {} }

  // ---------------- state ----------------
  var G = null;
  var mode = "title"; // title | playing | paused | gameover
  var time = 0;       // global animation clock
  var stars = [];
  for (var i = 0; i < 110; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + 0.3, p: Math.random() * 6.28, s: 0.5 + Math.random() * 1.8, c: Math.random() });
  }

  var POWER_TIME = { rapid: 10, taco: 10, mega: 8 };
  var POWER_NAMES = { rapid: "RAPID TOOT!", taco: "TACO SPREAD!", mega: "MEGA PLOP!", shield: "TP SHIELD!" };

  function rowType(r) { return r === 0 ? "plunger" : r === 1 ? "tp" : r === 2 ? "stink" : "bidet"; }
  function rowPoints(r) { return r === 0 ? 30 : r <= 2 ? 20 : 10; }
  function shotKindFor(type) { return type === "plunger" ? "plunger" : type === "bidet" ? "bubble" : "squirt"; }

  function makeShields() {
    var shields = [];
    var cols = 4, sw = 66, gap = (W - cols * sw) / (cols + 1);
    var cell = 3;
    var gw = Math.floor(sw / cell), gh = 16;
    for (var i = 0; i < cols; i++) {
      var x = gap + i * (sw + gap);
      var grid = [];
      for (var gy = 0; gy < gh; gy++) {
        var row = [];
        for (var gx = 0; gx < gw; gx++) {
          var on = 1;
          // rounded top corners
          var cx = gx < gw / 2 ? gx : gw - 1 - gx;
          if (gy < 4 && cx < 4 - gy) on = 0;
          // arch notch at bottom
          var mid = Math.abs(gx - (gw - 1) / 2);
          if (gy >= gh - 6 && mid < 4.5 - (gh - 1 - gy) * 0.2) on = 0;
          row.push(on);
        }
        grid.push(row);
      }
      shields.push({ x: x, y: 556, cell: cell, gw: gw, gh: gh, grid: grid });
    }
    return shields;
  }

  function shieldCount(sh) { var n = 0; for (var y = 0; y < sh.gh; y++) for (var x = 0; x < sh.gw; x++) n += sh.grid[y][x]; return n; }

  var FORMATION_NAMES = ["CLASSIC GRID", "V-WEDGE", "TWIN COLUMNS", "DIAMOND PHALANX"];
  function formationKind(wave) {
    if (wave % 5 === 0) return "boss";
    return ["classic", "v", "columns", "diamond"][(wave - 1) % 4];
  }
  function makeFormation(wave) {
    var list = [];
    var startY = 118 + Math.min(wave - 1, 6) * 12;
    var kind = formationKind(wave);
    for (var r = 0; r < 5; r++) {
      for (var c = 0; c < 11; c++) {
        var x = 52 + c * 37, y = startY + r * 38;
        if (kind === "v") y += Math.abs(c - 5) * 9;
        else if (kind === "columns") x += (c < 5 ? -16 : c > 5 ? 16 : 0);
        else if (kind === "diamond") {
          var d = Math.abs(c - 5) + Math.abs(r - 2);
          y += (4 - d) * 5;
          x += (c - 5) * (r === 2 ? 1.5 : 0);
        }
        var type = rowType(r);
        var inv = { row: r, col: c, type: type, pts: rowPoints(r), x: x, y: y, fx: x, fy: y, alive: true, w: 30, h: 26, hp: 1, maxhp: 1, dive: null, splitter: false, sniper: false, armor: false, mini: false };
        if (wave >= 2 && r === 0 && type === "plunger" && (c % 2 === 0)) { inv.armor = true; inv.hp = 2; inv.maxhp = 2; inv.pts = 50; }
        if (wave >= 3 && type === "tp" && (c % 3 === 1)) inv.splitter = true;
        if (wave >= 2 && type === "bidet" && (c % 4 === 0)) inv.sniper = true;
        list.push(inv);
      }
    }
    return { list: list, dir: 1, timer: 0, frame: 0, step: 0, dropNext: false, kind: kind, diveT: 3.2, sniperT: 2.4 };
  }

  function makeBoss(wave) {
    var hp = 40 + Math.floor(wave / 5) * 15;
    return {
      x: W / 2, y: 150, t: 0, hp: hp, maxhp: hp, flash: 0, dir: 1, phase: 0,
      fireT: 1.2, sweepT: 2.5, summonT: 8, dying: 0,
      turrets: [{ x: -104, y: 44, hp: 6, maxhp: 6, alive: true, fireT: 1.5 }, { x: 104, y: 44, hp: 6, maxhp: 6, alive: true, fireT: 2.2 }]
    };
  }

  function newGame() {
    G = {
      score: 0, lives: 3, wave: 0, combo: 0, comboT: 0, bestCombo: 1, mult: 1,
      shotsFired: 0, shotsHit: 0,
      player: { x: W / 2, y: 664, vx: 0, tilt: 0, squish: 0, recoil: 0, cool: 0, inv: 0, shieldT: 0, hurtT: 0 },
      shots: [], eshots: [], particles: [], pops: [], powerups: [],
      power: null, powerT: 0, powerMax: 1,
      formation: null, boss: null, bossWave: false,
      shields: makeShields(),
      ufo: null, ufoT: 14,
      shake: 0, flash: 0,
      banner: null, bannerT: 0,
      waveDelay: 0, dying: 0,
      nextLife: 5000,
      overT: 0,
      fever: 0, feverT: 0, feverOn: false,
      bombs: 1, bombFx: 0,
      powerLvl: 1,
      mini: null, escorts: [],
      bombMilestone: 8000
    };
    startWave(1);
  }

  function startWave(n) {
    G.wave = n;
    G.shots = []; G.eshots = []; G.powerups = [];
    G.ufo = null; G.ufoT = 12 + Math.random() * 8;
    G.bossWave = n % 5 === 0;
    G.mini = null;
    G.escorts = [];
    if (G.bossWave) {
      G.formation = null; G.boss = makeBoss(n);
      banner("WAVE " + n + " — PORCELAIN OVERLORD!", "#ff4fb8", 2.6);
      A.bossAlarm();
    } else {
      G.boss = null; G.formation = makeFormation(n);
      var fk = G.formation.kind;
      var fname = fk === "v" ? "V-WEDGE" : fk === "columns" ? "TWIN COLUMNS" : fk === "diamond" ? "DIAMOND PHALANX" : "CLASSIC GRID";
      banner("WAVE " + n + " — " + fname, "#b6ff6b", 2.0);
      if (n === 3 || n === 8) {
        G.mini = makeMini(n);
        banner("WAVE " + n + " — TWIN PLUNGER DREADNOUGHT!", "#ff9f43", 2.4);
      }
    }
    G.waveDelay = 1.2;
    // repair shields a bit each wave
    if (n > 1) repairShields(0.35);
  }

  function banner(text, color, dur) { G.banner = { text: text, color: color }; G.bannerT = dur; }

  function repairShields(frac) {
    var full = makeShields();
    G.shields.forEach(function (sh, i) {
      var f = full[i];
      for (var y = 0; y < sh.gh; y++) for (var x = 0; x < sh.gw; x++) {
        if (!sh.grid[y][x] && f.grid[y][x] && Math.random() < frac) sh.grid[y][x] = 1;
      }
    });
  }

  // ---------------- helpers ----------------
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pop(x, y, text, color, size) { G.pops.push({ x: x, y: y, text: text, color: color || "#fff", t: 0, life: 1.0, size: size || 16 }); }
  function addScore(n) {
    G.score += n;
    if (G.score > highScore) { highScore = G.score; saveHi(); }
    if (G.score >= G.nextLife) { G.lives++; G.nextLife += 5000; pop(G.player.x, G.player.y - 50, "EXTRA BOOTY!", "#ff8fc4", 18); A.extraLife(); }
  }
  function burst(x, y, colors, n, speed, size) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = rnd(speed * 0.3, speed);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - speed * 0.2, t: 0, life: rnd(0.35, 0.8), color: colors[i % colors.length], size: rnd(size * 0.5, size * 1.4), grav: 260, kind: "splat" });
    }
  }
  function confetti(x, y, n) {
    var cols = ["#ff4fb8", "#ffe66d", "#8ff6ff", "#b6ff6b", "#ff9f43", "#c9a6ff", "#ffffff"];
    for (var i = 0; i < n; i++) {
      G.particles.push({ x: x + rnd(-30, 30), y: y + rnd(-20, 20), vx: rnd(-260, 260), vy: rnd(-380, -60), t: 0, life: rnd(1.2, 2.2), color: cols[i % cols.length], size: rnd(3, 7), grav: 220, kind: "confetti", rot: Math.random() * 6, vr: rnd(-8, 8) });
    }
  }
  function shake(n) { G.shake = Math.max(G.shake, n); }

  // ---------------- input ----------------
  var keys = { left: false, right: false, fire: false };
  var touch = { left: false, right: false, fire: false, drag: false, dragX: 0 };

  function keyMap(e) {
    var k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") return "left";
    if (k === "ArrowRight" || k === "d" || k === "D") return "right";
    if (k === " " || k === "ArrowUp" || k === "z" || k === "Z" || k === "w" || k === "W") return "fire";
    return null;
  }

  window.addEventListener("keydown", function (e) {
    A.unlock();
    var m = keyMap(e);
    if (m) { keys[m] = true; if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].indexOf(e.key) >= 0) e.preventDefault(); }
    if (e.repeat) return;
    if (e.key === "p" || e.key === "P" || e.key === "Escape") togglePause();
    if (e.key === "m" || e.key === "M") toggleMute();
    if ((e.key === "x" || e.key === "X" || e.key === "Shift") && mode === "playing") useBomb();
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if ((e.key === "Enter" || e.key === " ") && mode === "title") startGame();
    else if ((e.key === "Enter" || e.key === " ") && mode === "gameover" && G && G.overT > 0.6) startGame();
  });
  window.addEventListener("keyup", function (e) { var m = keyMap(e); if (m) keys[m] = false; });
  window.addEventListener("blur", function () { keys.left = keys.right = keys.fire = false; });

  function bindHold(el, prop) {
    var ids = {};
    el.addEventListener("pointerdown", function (e) {
      e.preventDefault(); A.unlock();
      ids[e.pointerId] = true; touch[prop] = true; el.classList.add("down");
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      document.body.classList.add("touch");
    });
    function up(e) { delete ids[e.pointerId]; if (!Object.keys(ids).length) { touch[prop] = false; el.classList.remove("down"); } }
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  bindHold($("tLeft"), "left");
  bindHold($("tRight"), "right");
  bindHold($("tFire"), "fire");
  $("tBomb").addEventListener("pointerdown", function (e) { e.preventDefault(); A.unlock(); useBomb(); });

  // canvas drag to move (+ fire while dragging)
  var dragId = null, dragStartX = 0, dragStartPX = 0;
  function canvasToLogical(clientX) {
    var r = canvas.getBoundingClientRect();
    return (clientX - r.left) / r.width * W;
  }
  canvas.addEventListener("pointerdown", function (e) {
    A.unlock();
    if (mode !== "playing") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragId = e.pointerId; dragStartX = canvasToLogical(e.clientX); dragStartPX = G.player.x;
    touch.drag = true; touch.dragX = G.player.x;
    if (e.pointerType !== "mouse") document.body.classList.add("touch");
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  canvas.addEventListener("pointermove", function (e) {
    if (dragId !== e.pointerId || !G) return;
    touch.dragX = dragStartPX + (canvasToLogical(e.clientX) - dragStartX);
    e.preventDefault();
  });
  function endDrag(e) { if (dragId === e.pointerId) { dragId = null; touch.drag = false; } }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // ---------------- flow ----------------
  function startGame() {
    A.unlock(); A.click();
    newGame();
    mode = "playing";
    syncScreens();
  }
  function togglePause() {
    if (mode === "playing") { mode = "paused"; A.click(); }
    else if (mode === "paused") { mode = "playing"; A.click(); }
    syncScreens();
  }
  function toggleMute() { var m = A.toggleMute(); syncMute(m); }
  function syncMute(m) {
    var b = $("btnMute");
    b.textContent = m ? "✕" : "♪";
    b.classList.toggle("off", m);
    b.setAttribute("aria-label", m ? "Unmute" : "Mute");
  }
  function toTitle() { mode = "title"; syncScreens(); }

  function gameOver() {
    mode = "gameover";
    G.overT = 0;
    A.gameOver();
    var isNew = G.score >= highScore && G.score > 0;
    if (G.score > highScore) { highScore = G.score; saveHi(); }
    $("oScore").textContent = String(G.score);
    $("oWave").textContent = String(G.wave);
    $("oAcc").textContent = (G.shotsFired ? Math.round(100 * G.shotsHit / G.shotsFired) : 0) + "%";
    $("oCombo").textContent = "x" + G.bestCombo;
    $("oHi").textContent = String(highScore);
    $("newHi").hidden = !isNew;
    syncScreens();
  }

  function syncScreens() {
    $("titleScreen").hidden = mode !== "title";
    $("pauseScreen").hidden = mode !== "paused";
    $("overScreen").hidden = mode !== "gameover";
    $("btnPause").textContent = mode === "paused" ? "▶" : "❚❚";
    updateHud();
  }

  $("btnPlay").addEventListener("click", startGame);
  $("btnAgain").addEventListener("click", startGame);
  $("btnMenu").addEventListener("click", function () { A.click(); toTitle(); });
  $("btnHow").addEventListener("click", function () { A.unlock(); A.click(); var h = $("howBox"); h.hidden = !h.hidden; });
  $("btnPause").addEventListener("click", function () { A.unlock(); togglePause(); });
  $("btnMute").addEventListener("click", function () { A.unlock(); toggleMute(); });
  $("btnResume").addEventListener("click", togglePause);
  $("btnQuit").addEventListener("click", function () { A.click(); toTitle(); });

  // ---------------- shooting ----------------
  // World-space anus/cleft exit point of the booty (matches the sprite transform).
  function muzzle(p) {
    p = p || G.player;
    return S.exitPoint(p.x, p.y, 1, { t: time, recoil: p.recoil });
  }

  function fire() {
    var p = G.player;
    if (p.cool > 0 || G.waveDelay > 0 || G.dying > 0) return;
    var pw = G.power;
    // every shot is born exactly at the exit point
    var m = muzzle(p);
    var mk = function (vx, vy, dx) { return { x: m.x + (dx || 0), y: m.y, vx: vx || 0, vy: vy || -520, rot: 0, kind: "poop", hit: false, fromExit: true }; };
    if (pw === "mega") {
      G.shots.push({ x: m.x, y: m.y, vx: 0, vy: -600, rot: 0, kind: "mega", pierce: true, hit: false, fromExit: true });
      p.cool = (G.powerLvl >= 2 ? 0.32 : 0.42) * (G.feverOn ? 0.62 : 1); A.shoot("mega");
    } else if (pw === "taco") {
      var spr = G.powerLvl >= 2 ? 250 : 170;
      G.shots.push(mk(0, -520)); G.shots.push(mk(-spr, -490)); G.shots.push(mk(spr, -490));
      p.cool = 0.4 * (G.feverOn ? 0.62 : 1); A.shoot();
    } else if (pw === "rapid") {
      // double stream: both launch from the exit, then drift apart into two parallel streams
      var r1 = mk(-150, -540), r2 = mk(150, -540); r1.spread = r2.spread = true; G.shots.push(r1); G.shots.push(r2);
      p.cool = (G.powerLvl >= 2 ? 0.09 : 0.15) * (G.feverOn ? 0.62 : 1); A.shoot();
    } else {
      // classic feel: limit normal shots on screen
      var n = 0; for (var i = 0; i < G.shots.length; i++) if (G.shots[i].kind === "poop") n++;
      if (n >= 3) return;
      G.shots.push(mk(0, 0));
      p.cool = 0.34 * (G.feverOn ? 0.62 : 1); A.shoot();
    }
    G.shotsFired++;
    p.recoil = 1;
    launchBurst(m, pw);
  }

  // punchy launch FX right at the anus: stink-cloud puffs + little burst sparks
  function launchBurst(m, pw) {
    var mega = pw === "mega";
    for (var i = 0; i < (mega ? 12 : 7); i++) {
      G.particles.push({ x: m.x + rnd(-3, 3), y: m.y - 2, vx: rnd(-70, 70), vy: rnd(-150, -50), t: 0, life: rnd(0.35, 0.7), color: mega ? "rgba(255,220,90,.75)" : "rgba(180,255,120,.7)", size: rnd(3, mega ? 8 : 6), grav: -30, kind: "wisp" });
    }
    for (var k = 0; k < 5; k++) {
      var a = -Math.PI / 2 + rnd(-0.9, 0.9), sp = rnd(90, 170);
      G.particles.push({ x: m.x, y: m.y - 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: rnd(0.18, 0.32), color: k % 2 ? "#fff4b0" : "#ffb347", size: rnd(2, 3.5), grav: 0, kind: "splat" });
    }
  }

  function activatePower(type) {
    A.powerup();
    pop(G.player.x, G.player.y - 60, POWER_NAMES[type], S.POWER_INFO[type].color, 20);
    if (type === "shield") {
      repairShields(1);
      G.player.shieldT = 6;
      A.shield();
      return;
    }
    if (G.power === type) {
      G.powerLvl = 2;
      pop(G.player.x, G.player.y - 82, POWER_NAMES[type].replace("!", "") + " LVL 2!", "#ffe66d", 16);
    } else G.powerLvl = 1;
    G.power = type; G.powerT = POWER_TIME[type]; G.powerMax = POWER_TIME[type];
  }

  function dropPower(x, y, force) {
    if (!force && Math.random() > 0.14) return;
    var types = ["rapid", "taco", "mega", "shield"];
    var type = types[Math.floor(Math.random() * types.length)];
    G.powerups.push({ x: x, y: y, type: type, vy: 95, t: 0 });
  }

  // ---------------- collisions ----------------
  function hitShield(x, y, radius, fromPlayer) {
    for (var i = 0; i < G.shields.length; i++) {
      var sh = G.shields[i];
      var lx = x - sh.x, ly = y - sh.y;
      if (lx < -radius || ly < -radius || lx > sh.gw * sh.cell + radius || ly > sh.gh * sh.cell + radius) continue;
      var gx = Math.floor(lx / sh.cell), gy = Math.floor(ly / sh.cell);
      var hit = false;
      for (var yy = gy - 1; yy <= gy + 1 && !hit; yy++) for (var xx = gx - 1; xx <= gx + 1; xx++) {
        if (yy >= 0 && yy < sh.gh && xx >= 0 && xx < sh.gw && sh.grid[yy][xx]) { hit = true; break; }
      }
      if (!hit) continue;
      // erode a chunk
      var rad = fromPlayer ? 1.6 : 2.3;
      for (var cy = Math.floor(gy - rad - 1); cy <= gy + rad + 1; cy++) {
        for (var cx = Math.floor(gx - rad - 1); cx <= gx + rad + 1; cx++) {
          if (cy < 0 || cy >= sh.gh || cx < 0 || cx >= sh.gw) continue;
          var d = Math.hypot(cx - gx, (cy - gy) * 0.9);
          if (d <= rad + Math.random() * 0.6) sh.grid[cy][cx] = 0;
        }
      }
      A.crunch();
      burst(x, y, ["#ffffff", "#e6e1ff", "#c9c2ea"], 6, 90, 3);
      return true;
    }
    return false;
  }


  function makeMini(wave) {
    var hp = 18 + wave;
    return { x: W / 2, y: 92, t: 0, hp: hp, maxhp: hp, dir: 1, fireT: 1.1, flash: 0, dying: 0, kind: "mini" };
  }

  function addFever(n) {
    if (!G || G.feverOn) return;
    G.fever = Math.min(100, G.fever + n);
    if (G.fever >= 100) {
      G.feverOn = true; G.feverT = 8; G.fever = 100;
      banner("DEGEN FEVER!", "#ffe66d", 1.6);
      if (A.fever) A.fever();
      G.flash = 0.4;
    }
  }

  function scoreMult() {
    return G.mult * (G.feverOn ? 2 : 1);
  }

  function grantBomb(why) {
    if (G.bombs >= 3) return;
    G.bombs++;
    pop(W / 2, 300, "MEGA FART BOMB +1", "#b6ff6b", 18);
  }

  function useBomb() {
    if (!G || mode !== "playing" || G.dying > 0 || G.waveDelay > 0) return;
    if (G.bombs <= 0) return;
    G.bombs--;
    G.bombFx = 0.7;
    G.eshots = [];
    shake(14);
    if (A.bomb) A.bomb(); else A.explosion();
    pop(G.player.x, G.player.y - 70, "MEGA FART!", "#b6ff6b", 22);
    burst(G.player.x, G.player.y - 20, ["#b6ff6b", "#ffe66d", "#ffffff", "#8ff6ff"], 40, 280, 6);
    if (G.formation) {
      G.formation.list.forEach(function (v) {
        if (!v.alive) return;
        damageInvader(v, 2, true);
      });
    }
    if (G.mini && G.mini.dying <= 0) damageMini(4);
    if (G.boss && G.boss.dying <= 0) damageBoss(8, G.boss.x, G.boss.y);
    if (G.escorts) G.escorts.forEach(function (e) { e.alive = false; });
  }

  function damageInvader(inv, dmg, fromBomb) {
    if (!inv.alive) return;
    inv.hp -= dmg;
    if (inv.hp > 0) {
      inv.cracked = true;
      burst(inv.x, inv.y, ["#ffffff", "#ffe66d", "#c9d6ff"], 10, 140, 3);
      pop(inv.x, inv.y - 16, "CRACK!", "#ffe66d", 13);
      A.crunch();
      return;
    }
    killInvader(inv, { bomb: !!fromBomb, mega: false });
  }

  function killInvader(inv, opt) {
    opt = opt || {};
    inv.alive = false;
    var diving = inv.dive && inv.dive !== "form";
    if (inv.splitter && !inv.mini && !opt.bomb && !opt.mega) {
      for (var sp = -1; sp <= 1; sp += 2) {
        G.formation.list.push({ row: inv.row, col: inv.col, type: "tp", pts: 15, x: inv.x + sp * 16, y: inv.y + 8, fx: inv.x + sp * 16, fy: inv.y + 8, alive: true, w: 18, h: 16, hp: 1, maxhp: 1, dive: null, splitter: false, sniper: false, armor: false, mini: true });
      }
      pop(inv.x, inv.y - 22, "SPLIT!", "#ffffff", 13);
    }
    G.combo++;
    G.comboT = 2.2;
    G.mult = Math.min(4, 1 + Math.floor(G.combo / 4));
    if (G.mult > G.bestCombo) G.bestCombo = G.mult;
    var pts = inv.pts * scoreMult();
    if (diving) { pts *= 2; pop(inv.x, inv.y - 26, "2x DIVE KILL!", "#ff9f43", 14); }
    addFever(diving ? 16 : 8);
    addScore(pts);
    pop(inv.x, inv.y - 10, "+" + pts + (G.mult > 1 ? " x" + G.mult : ""), G.mult > 1 ? "#ffe66d" : "#ffffff", G.mult > 1 ? 18 : 15);
    if (G.combo > 0 && G.combo % 4 === 0 && G.mult <= 4) pop(inv.x, inv.y + 14, "SPLATTED!", "#ff8fc4", 14);
    var colors = { plunger: ["#ff6b6b", "#ffe66d", "#7b2fd6"], tp: ["#ffffff", "#e6e1ff", "#8a5526"], stink: ["#a6f55a", "#d6ff6b", "#8a5526"], bidet: ["#bfefff", "#ffffff", "#8a5526"] }[inv.type];
    burst(inv.x, inv.y, colors, 18, 190, 5);
    G.particles.push({ x: inv.x, y: inv.y, vx: 0, vy: 0, t: 0, life: 0.22, color: "rgba(255,245,210,.9)", size: 16, grav: 0, kind: "splat" });
    for (var q = 0; q < 6; q++) G.particles.push({ x: inv.x, y: inv.y, vx: rnd(-70, 70), vy: rnd(-90, 10), t: 0, life: rnd(0.5, 0.9), color: "#8a5526", size: rnd(4, 7), grav: 200, kind: "splat" });
    shake(3);
    A.splat(false);
    dropPower(inv.x, inv.y, false);
  }

  function hurtPlayer() {
    var p = G.player;
    if (p.inv > 0 || G.dying > 0) return;
    if (p.shieldT > 0) {
      p.shieldT = 0; p.inv = 1.0; A.crunch();
      burst(p.x, p.y, ["#8ff6ff", "#ffffff"], 18, 160, 4);
      pop(p.x, p.y - 50, "SHIELD POP!", "#8ff6ff", 16);
      return;
    }
    G.lives--;
    G.combo = 0; G.mult = 1;
    p.hurtT = 0.6;
    shake(10);
    A.playerHit();
    burst(p.x, p.y, ["#f7ad8a", "#ff8fc4", "#8a5526"], 22, 200, 5);
    G.eshots = [];
    if (G.lives <= 0) { G.dying = 1.4; }
    else { p.inv = 2.4; }
  }

  // ---------------- update ----------------
  function aliveInvaders() { var n = 0; if (G.formation) G.formation.list.forEach(function (v) { if (v.alive) n++; }); return n; }


  function damageMini(n) {
    var M = G.mini;
    if (!M || M.dying > 0) return;
    M.hp -= n; M.flash = 0.1;
    A.bossHit();
    if (M.hp <= 0) {
      M.hp = 0; M.dying = 1.2;
      addScore(800 * scoreMult());
      pop(M.x, M.y, "DREADNOUGHT DOWN!", "#ff9f43", 20);
      confetti(M.x, M.y, 50);
      A.explosion();
      grantBomb("mini");
    }
  }

  function updateDivers(dt) {
    var F = G.formation;
    if (!F || G.wave < 2 || G.waveDelay > 0) return;
    F.diveT -= dt;
    if (F.diveT <= 0) {
      F.diveT = Math.max(1.6, 3.4 - G.wave * 0.12);
      var cand = F.list.filter(function (v) { return v.alive && (!v.dive || v.dive === "form") && !v.mini; });
      if (cand.length) {
        var v = cand[Math.floor(Math.random() * cand.length)];
        v.dive = "telegraph"; v.diveT = 0.55;
      }
    }
    F.list.forEach(function (v) {
      if (!v.alive || !v.dive || v.dive === "form") return;
      v.diveT -= dt;
      if (v.dive === "telegraph") {
        v.x = v.fx; v.y = v.fy;
        if (v.diveT <= 0) {
          v.dive = "dive"; v.diveT = 0;
          v.dx0 = v.x; v.dy0 = v.y;
          v.tx = G.player.x;
        }
      } else if (v.dive === "dive") {
        v.diveT += dt;
        var u = Math.min(1, v.diveT / 1.7);
        var sway = Math.sin(u * Math.PI * 2) * 70;
        v.x = v.dx0 + (v.tx - v.dx0) * u + sway * (1 - u);
        v.y = v.dy0 + (640 - v.dy0) * u;
        if (Math.random() < dt * 1.6) {
          G.eshots.push({ x: v.x, y: v.y + 12, vx: (G.player.x - v.x) * 0.4, vy: 210, kind: shotKindFor(v.type) });
        }
        if (u >= 1) { v.dive = "return"; v.diveT = 0; }
        if (Math.abs(v.x - G.player.x) < 24 && Math.abs(v.y - G.player.y) < 24) hurtPlayer();
      } else if (v.dive === "return") {
        v.diveT += dt;
        var u2 = Math.min(1, v.diveT / 1.1);
        v.x = v.x + (v.fx - v.x) * Math.min(1, dt * 3);
        v.y = 40 + (v.fy - 40) * u2;
        if (u2 >= 1) { v.dive = "form"; v.x = v.fx; v.y = v.fy; }
      }
    });
  }

  function updateSnipers(dt) {
    var F = G.formation;
    if (!F || G.waveDelay > 0) return;
    F.sniperT -= dt;
    if (F.sniperT <= 0) {
      F.sniperT = Math.max(1.8, 3.6 - G.wave * 0.1);
      var sn = F.list.filter(function (v) { return v.alive && v.sniper && !v.laserT; });
      if (sn.length) {
        var v = sn[Math.floor(Math.random() * sn.length)];
        v.laserT = 0.65;
        v.laserX = G.player.x;
      }
    }
    F.list.forEach(function (v) {
      if (!v.alive || !v.laserT) return;
      v.laserT -= dt;
      if (v.laserT <= 0) {
        v.laserT = 0;
        G.eshots.push({ x: v.laserX, y: v.y + 16, vx: 0, vy: 460, kind: "beam" });
        A.enemyShot("squirt");
      }
    });
  }

  function updateMini(dt) {
    var M = G.mini;
    if (!M) return;
    if (M.dying > 0) { M.dying -= dt; if (M.dying <= 0) G.mini = null; return; }
    M.t += dt; M.flash = Math.max(0, M.flash - dt);
    M.x += M.dir * 140 * dt;
    if (M.x > W - 70) { M.x = W - 70; M.dir = -1; }
    if (M.x < 70) { M.x = 70; M.dir = 1; }
    M.y = 92 + Math.sin(M.t * 2.2) * 8;
    if (G.waveDelay > 0) return;
    M.fireT -= dt;
    if (M.fireT <= 0) {
      M.fireT = 1.15;
      var a = Math.atan2(G.player.y - M.y, G.player.x - M.x);
      [-0.18, 0.18].forEach(function (o) { bossShoot(M.x + o * 40, M.y + 18, Math.cos(a + o) * 240, Math.sin(a + o) * 240, "plunger"); });
    }
  }

  function updateEscorts(dt) {
    if (!G.escorts) return;
    for (var i = G.escorts.length - 1; i >= 0; i--) {
      var e = G.escorts[i];
      if (!e.alive) { G.escorts.splice(i, 1); continue; }
      e.t += dt;
      e.x += Math.sin(e.t * 2.4) * 90 * dt + e.dir * 40 * dt;
      e.y += 70 * dt;
      if (e.y > H + 20) { G.escorts.splice(i, 1); continue; }
      if (Math.abs(e.x - G.player.x) < 22 && Math.abs(e.y - G.player.y) < 22) { e.alive = false; hurtPlayer(); }
    }
  }

  function updateFormation(dt) {
    var F = G.formation;
    var alive = aliveInvaders();
    if (!alive) return;
    var base = Math.max(0.045, 0.62 - (G.wave - 1) * 0.05);
    var interval = Math.max(0.04, base * (alive / 55) + 0.035);
    F.timer += dt;
    var guard = 0;
    while (F.timer >= interval && guard++ < 4) {
      F.timer -= interval;
      F.frame ^= 1; F.step++;
      A.march(F.step);
      if (F.dropNext) {
        F.dropNext = false; F.dir *= -1;
        F.list.forEach(function (v) { v.fy += 18; if (!v.dive || v.dive === "form") v.y += 18; });
      } else {
        var minX = 1e9, maxX = -1e9;
        F.list.forEach(function (v) { if (v.alive) { minX = Math.min(minX, v.fx - 16); maxX = Math.max(maxX, v.fx + 16); } });
        var dx = F.dir * (8 + Math.min(G.wave, 6));
        if ((F.dir > 0 && maxX + dx > W - 8) || (F.dir < 0 && minX + dx < 8)) { F.dropNext = true; dx = 0; }
        F.list.forEach(function (v) { v.fx += dx; if (!v.dive || v.dive === "form") v.x += dx; });
      }
    }
    // invaders reach the booty line -> lose a life & push back
    var lowest = 0;
    F.list.forEach(function (v) { if (v.alive) lowest = Math.max(lowest, v.y); });
    if (lowest > 540 && G.dying <= 0) {
      G.lives--;
      shake(10); A.playerHit();
      pop(W / 2, 400, "INVADED!", "#ff4fb8", 26);
      if (G.lives <= 0) { G.dying = 1.2; }
      else { var sy = 118; F.list.forEach(function (v) { var dy = lowest - 300; v.fy -= dy; v.y -= dy; }); G.player.inv = 2; }
    }
    // enemy fire from bottom-most alive in random active columns
    F.fireT = (F.fireT || 1) - dt;
    if (F.fireT <= 0 && G.waveDelay <= 0) {
      F.fireT = rnd(0.55, 1.1) / (1 + (G.wave - 1) * 0.12);
      var maxShots = Math.min(6, 3 + Math.floor(G.wave / 2));
      if (G.eshots.length < maxShots) {
        var cols = {};
        F.list.forEach(function (v) { if (v.alive && (!cols[v.col] || v.row > cols[v.col].row)) cols[v.col] = v; });
        var arr = Object.keys(cols);
        if (arr.length) {
          var v = cols[arr[Math.floor(Math.random() * arr.length)]];
          var kind = shotKindFor(v.type);
          G.eshots.push({ x: v.x, y: v.y + 14, vx: 0, vy: (kind === "bubble" ? 150 : 190) + G.wave * 12 + (55 - alive) * 1.2, kind: kind });
          A.enemyShot(kind);
        }
      }
    }
  }

  function bossShoot(x, y, vx, vy, kind) { G.eshots.push({ x: x, y: y, vx: vx, vy: vy, kind: kind }); A.enemyShot(kind); }

  function updateBoss(dt) {
    var B = G.boss;
    if (B.dying > 0) {
      B.dying -= dt;
      if (Math.random() < 0.5) burst(B.x + rnd(-60, 60), B.y + rnd(-50, 40), ["#ffffff", "#c7b8f0", "#8a5526", "#ffe66d"], 8, 220, 5);
      if (B.dying <= 0) { waveClear(); }
      return;
    }
    B.t += dt;
    B.flash = Math.max(0, B.flash - dt);
    var speed = 60 + (1 - B.hp / B.maxhp) * 90 + G.wave * 2;
    B.x += B.dir * speed * dt;
    if (B.x > W - 126) { B.x = W - 126; B.dir = -1; }
    if (B.x < 126) { B.x = 126; B.dir = 1; }
    B.y = 150 + Math.sin(B.t * 1.3) * 10;
    if (G.waveDelay > 0) return;
    var rage = 1 + (1 - B.hp / B.maxhp) * 0.8;

    B.enraged = B.hp <= B.maxhp * 0.5;
    if (B.enraged && !B.phase2Announced) { B.phase2Announced = true; banner("PHASE 2 — ENRAGED!", "#ff4fb8", 1.6); }
    if (B.enraged) {
      B.escortT = (B.escortT || 2.5) - dt;
      if (B.escortT <= 0) {
        B.escortT = 3.2;
        G.escorts.push({ x: B.x - 40, y: B.y + 30, t: 0, dir: -1, alive: true, type: "stink" });
        G.escorts.push({ x: B.x + 40, y: B.y + 30, t: 0.4, dir: 1, alive: true, type: "stink" });
      }
    }
    B.fireT -= dt * rage;
    if (B.fireT <= 0) {
      B.fireT = 1.6;
      B.phase = (B.phase + 1) % 3;
      if (B.phase === 0) { // aimed triple plunger
        var ang = Math.atan2(G.player.y - B.y, G.player.x - B.x);
        [-0.25, 0, 0.25].forEach(function (o) { bossShoot(B.x, B.y + 40, Math.cos(ang + o) * 230, Math.sin(ang + o) * 230, "plunger"); });
      } else if (B.phase === 1) { // sweeping fan of bubbles
        for (var i = -3; i <= 3; i++) bossShoot(B.x + i * 14, B.y + 36, i * 45 + Math.sin(B.t) * 40, 190, "bubble");
      } else { // squirt rain
        for (var j = 0; j < 5; j++) bossShoot(rnd(30, W - 30), B.y + 30, rnd(-30, 30), 230, "squirt");
      }
    }
    B.turrets.forEach(function (T, idx) {
      if (!T.alive) return;
      T.fireT -= dt * rage;
      if (T.fireT <= 0) {
        T.fireT = rnd(1.6, 2.6);
        var tx = B.x + T.x, ty = B.y + T.y;
        var a = Math.atan2(G.player.y - ty, G.player.x - tx);
        bossShoot(tx, ty + 16, Math.cos(a) * 200, Math.sin(a) * 200, idx ? "squirt" : "bubble");
      }
    });
  }

  function damageBoss(amount, x, y) {
    var B = G.boss;
    if (B.dying > 0) return;
    B.hp -= amount; B.flash = 0.08;
    A.bossHit();
    burst(x, y, ["#ffffff", "#c7b8f0", "#8a5526"], 8, 140, 4);
    shake(2);
    if (B.hp <= 0) {
      B.hp = 0; B.dying = 1.8;
      addScore(1000 * G.wave / 5 * G.mult + 500);
      pop(B.x, B.y, "OVERLORD FLUSHED!", "#ffe66d", 24);
      A.explosion(); shake(16);
      confetti(B.x, B.y, 140);
      burst(B.x, B.y, ["#ffffff", "#c7b8f0", "#8a5526", "#ff4fb8"], 60, 320, 7);
      G.eshots = [];
    }
  }

  function waveClear() {
    A.fanfare();
    confetti(W / 2, H / 2, 60);
    var bonus = 100 * G.wave;
    addScore(bonus);
    pop(W / 2, 330, "WAVE CLEAR! +" + bonus, "#b6ff6b", 24);
    if (G.bossWave) grantBomb("boss");
    startWave(G.wave + 1);
    G.waveDelay = 2.2;
  }

  function updateUFO(dt) {
    if (G.bossWave) return;
    if (!G.ufo) {
      G.ufoT -= dt;
      if (G.ufoT <= 0 && G.waveDelay <= 0) {
        var dir = Math.random() < 0.5 ? 1 : -1;
        G.ufo = { x: dir > 0 ? -40 : W + 40, y: 78, dir: dir, snd: A.ufo() };
      }
      return;
    }
    var u = G.ufo;
    u.x += u.dir * 110 * dt;
    if (u.x < -60 || u.x > W + 60) { if (u.snd) u.snd.stop(); G.ufo = null; G.ufoT = 16 + Math.random() * 10; }
  }

  function update(dt) {
    time += dt;
    if (mode === "gameover" && G) G.overT += dt;
    if (mode !== "playing" || !G) return;

    var p = G.player;
    G.shake = Math.max(0, G.shake - dt * 30);
    G.flash = Math.max(0, G.flash - dt * 2);
    if (G.bannerT > 0) G.bannerT -= dt;
    if (G.waveDelay > 0) G.waveDelay -= dt;

    if (G.dying > 0) {
      G.dying -= dt;
      updateParticles(dt);
      if (G.dying <= 0) gameOver();
      return;
    }

    // player movement
    var left = keys.left || touch.left, right = keys.right || touch.right;
    var speed = 300 * (G.feverOn ? 1.35 : 1);
    var target = 0;
    if (left) target -= speed;
    if (right) target += speed;
    if (touch.drag && !left && !right) {
      var d = touch.dragX - p.x;
      target = Math.max(-speed * 1.6, Math.min(speed * 1.6, d * 14));
    }
    p.vx += (target - p.vx) * Math.min(1, dt * 18);
    p.x += p.vx * dt;
    if (p.x < 34) { p.x = 34; p.vx = 0; }
    if (p.x > W - 34) { p.x = W - 34; p.vx = 0; }
    p.tilt += ((p.vx / speed) - p.tilt) * Math.min(1, dt * 10);
    p.squish += (Math.min(1, Math.abs(p.vx) / speed) - p.squish) * Math.min(1, dt * 8);
    p.recoil = Math.max(0, p.recoil - dt * 5);
    p.cool -= dt;
    if (p.inv > 0) p.inv -= dt;
    if (p.shieldT > 0) p.shieldT -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;
    if ((keys.fire || touch.fire || (touch.drag && dragId !== null && false)) ) fire();

    if (G.power) { G.powerT -= dt; if (G.powerT <= 0) { G.power = null; G.powerT = 0; G.powerLvl = 1; } }
    if (G.feverOn) { G.feverT -= dt; if (G.feverT <= 0) { G.feverOn = false; G.fever = 0; G.feverT = 0; } }
    if (G.bombFx > 0) G.bombFx -= dt;
    if (G.score >= G.bombMilestone) { G.bombMilestone += 8000; grantBomb("score"); }
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.mult = 1; } }

    // player shots
    for (var i = G.shots.length - 1; i >= 0; i--) {
      var s = G.shots[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.rot += dt * (s.kind === "mega" ? 14 : 9);
      if (s.spread) { s.spreadT = (s.spreadT || 0) + dt; if (s.spreadT > 0.07) s.vx *= Math.max(0, 1 - dt * 30); }
      if (Math.random() < 0.5) G.particles.push({ x: s.x + rnd(-3, 3), y: s.y + 10, vx: rnd(-8, 8), vy: rnd(10, 30), t: 0, life: rnd(0.3, 0.6), color: s.kind === "mega" ? "rgba(255,220,90,.55)" : "rgba(170,220,110,.4)", size: rnd(2, 4), grav: -20, kind: "wisp" });
      if (s.y < -20 || s.x < -20 || s.x > W + 20) { G.shots.splice(i, 1); if (!s.hit) { G.combo = 0; G.mult = 1; } continue; }
      var removed = false;
      // shields
      if (hitShield(s.x, s.y, 4, true)) {
        if (!s.pierce) { G.shots.splice(i, 1); removed = true; }
        continue;
      }
      // UFO
      if (G.ufo && Math.abs(s.x - G.ufo.x) < 26 && Math.abs(s.y - G.ufo.y) < 16) {
        var vals = [50, 100, 150, 200, 300];
        var pts = vals[Math.floor(Math.random() * vals.length)];
        addScore(pts); s.hit = true;
        pop(G.ufo.x, G.ufo.y - 16, "+" + pts + " BONUS!", "#ffe66d", 18);
        burst(G.ufo.x, G.ufo.y, ["#ffe66d", "#fff6c2", "#ff4fb8"], 24, 200, 5);
        dropPower(G.ufo.x, G.ufo.y + 10, true);
        if (G.ufo.snd) G.ufo.snd.stop();
        G.ufo = null; G.ufoT = 16 + Math.random() * 10;
        A.ufoHit(); shake(5);
        if (!s.pierce) { G.shots.splice(i, 1); continue; }
      }
      // invaders
      if (G.formation) {
        var L = G.formation.list;
        for (var j = 0; j < L.length; j++) {
          var v = L[j];
          if (!v.alive) continue;
          var hw = (v.mini ? 11 : 16) + (s.kind === "mega" && G.powerLvl >= 2 ? 10 : 0);
          if (Math.abs(s.x - v.x) < hw && Math.abs(s.y - v.y) < 14) {
            if (v.hp > 1 && s.kind !== "mega") damageInvader(v, 1, false);
            else killInvader(v, { mega: s.kind === "mega" });
            s.hit = true; G.shotsHit++;
            if (!s.pierce) { G.shots.splice(i, 1); removed = true; }
            break;
          }
        }
        if (removed) continue;
      }
      // mini-boss
      if (G.mini && G.mini.dying <= 0 && Math.abs(s.x - G.mini.x) < 46 && Math.abs(s.y - G.mini.y) < 28) {
        s.hit = true; G.shotsHit++;
        damageMini(s.kind === "mega" ? 3 : 1);
        if (!s.pierce) { G.shots.splice(i, 1); continue; }
      }
      if (G.escorts) {
        var hitE = false;
        for (var ei = 0; ei < G.escorts.length; ei++) {
          var ee = G.escorts[ei];
          if (ee.alive && Math.abs(s.x - ee.x) < 16 && Math.abs(s.y - ee.y) < 14) {
            ee.alive = false; hitE = true; s.hit = true; G.shotsHit++;
            addScore(40 * scoreMult()); addFever(8);
            burst(ee.x, ee.y, ["#b6ff6b", "#ffffff"], 12, 160, 4);
            break;
          }
        }
        if (hitE && !s.pierce) { G.shots.splice(i, 1); continue; }
      }
      // boss
      if (G.boss && G.boss.dying <= 0) {
        var B = G.boss;
        var hitT = false;
        for (var k = 0; k < B.turrets.length; k++) {
          var T = B.turrets[k];
          if (!T.alive) continue;
          if (Math.abs(s.x - (B.x + T.x)) < 18 && Math.abs(s.y - (B.y + T.y)) < 16) {
            T.hp--; s.hit = true; G.shotsHit++; hitT = true;
            burst(s.x, s.y, ["#ffffff", "#8a5526"], 8, 120, 3); A.splat(false);
            if (T.hp <= 0) { T.alive = false; addScore(200); pop(B.x + T.x, B.y + T.y, "+200 TURRET DOWN", "#8ff6ff", 14); burst(B.x + T.x, B.y + T.y, ["#ffffff", "#cfc9ea", "#ff4fb8"], 24, 200, 5); confetti(B.x + T.x, B.y + T.y, 20); shake(6); dropPower(B.x + T.x, B.y + T.y, true); }
            break;
          }
        }
        if (!hitT && Math.abs(s.x - B.x) < 62 && s.y < B.y + 50 && s.y > B.y - 64) {
          s.hit = true; G.shotsHit++;
          damageBoss(s.kind === "mega" ? 3 : 1, s.x, s.y);
          hitT = true;
        }
        if (hitT && !s.pierce) { G.shots.splice(i, 1); continue; }
        if (hitT && s.pierce) { s.y -= 20; }
      }
      // enemy shots can be shot down
      for (var e = G.eshots.length - 1; e >= 0; e--) {
        var es = G.eshots[e];
        if (Math.abs(s.x - es.x) < 9 && Math.abs(s.y - es.y) < 12) {
          G.eshots.splice(e, 1);
          burst(es.x, es.y, ["#ffffff", "#bfefff"], 6, 90, 3);
          if (!s.pierce) { G.shots.splice(i, 1); removed = true; }
          break;
        }
      }
    }

    // enemy shots
    for (var q = G.eshots.length - 1; q >= 0; q--) {
      var b = G.eshots[q];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > H + 20 || b.x < -20 || b.x > W + 20) { G.eshots.splice(q, 1); continue; }
      if (hitShield(b.x, b.y, 4, false)) { G.eshots.splice(q, 1); continue; }
      if (Math.abs(b.x - p.x) < 26 && Math.abs(b.y - p.y) < 24) {
        G.eshots.splice(q, 1);
        hurtPlayer(); // clears G.eshots
        break;
      }
      if (!b.grazed && Math.abs(b.x - p.x) < 46 && Math.abs(b.y - p.y) < 40) {
        b.grazed = true;
        addScore(50);
        addFever(7);
        pop(p.x, p.y - 46, "+50 GRAZE!", "#8ff6ff", 14);
        burst(p.x, p.y - 20, ["#8ff6ff", "#ffffff", "#ffe66d"], 8, 120, 3);
        if (A.graze) A.graze();
      }
    }

    // powerups
    for (var u = G.powerups.length - 1; u >= 0; u--) {
      var pw = G.powerups[u];
      pw.y += pw.vy * dt; pw.t += dt;
      pw.x += Math.sin(pw.t * 3) * 20 * dt;
      if (pw.y > H + 20) { G.powerups.splice(u, 1); continue; }
      if (Math.abs(pw.x - p.x) < 32 && Math.abs(pw.y - p.y) < 30) {
        G.powerups.splice(u, 1);
        activatePower(pw.type);
        burst(pw.x, pw.y, [S.POWER_INFO[pw.type].color, "#ffffff"], 14, 140, 4);
      }
    }

    if (G.formation && G.waveDelay <= 0) { updateFormation(dt); updateDivers(dt); updateSnipers(dt); }
    updateMini(dt);
    updateEscorts(dt);
    if (G.boss) updateBoss(dt);
    updateUFO(dt);

    // wave clear check
    if (G.formation && aliveInvaders() === 0 && (!G.mini || G.mini.dying > 0) && G.waveDelay <= 0) waveClear();

    updateParticles(dt);
  }

  function updateParticles(dt) {
    for (var i = G.particles.length - 1; i >= 0; i--) {
      var pt = G.particles[i];
      pt.t += dt;
      if (pt.t >= pt.life) { G.particles.splice(i, 1); continue; }
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.rot !== undefined) pt.rot += pt.vr * dt;
    }
    if (G.particles.length > 700) G.particles.splice(0, G.particles.length - 700);
    for (var j = G.pops.length - 1; j >= 0; j--) {
      var pp = G.pops[j];
      pp.t += dt; pp.y -= 34 * dt;
      if (pp.t >= pp.life) G.pops.splice(j, 1);
    }
  }

  // ---------------- render ----------------
  function drawBackground() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0b0730"); g.addColorStop(0.55, "#07051a"); g.addColorStop(1, "#120826");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // nebula
    var n1 = ctx.createRadialGradient(90, 200, 10, 90, 200, 220);
    n1.addColorStop(0, "rgba(255,79,184,.10)"); n1.addColorStop(1, "rgba(255,79,184,0)");
    ctx.fillStyle = n1; ctx.fillRect(0, 0, W, H);
    var n2 = ctx.createRadialGradient(400, 480, 10, 400, 480, 240);
    n2.addColorStop(0, "rgba(80,200,255,.08)"); n2.addColorStop(1, "rgba(80,200,255,0)");
    ctx.fillStyle = n2; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var a = 0.35 + 0.65 * Math.abs(Math.sin(time * s.s + s.p));
      ctx.globalAlpha = a;
      ctx.fillStyle = s.c < 0.7 ? "#ffffff" : s.c < 0.85 ? "#8ff6ff" : "#ffb3dc";
      ctx.fillRect(s.x, (s.y + time * s.s * 4) % H, s.r * 1.6, s.r * 1.6);
    }
    ctx.globalAlpha = 1;
  }

  function drawShields() {
    G.shields.forEach(function (sh) {
      for (var y = 0; y < sh.gh; y++) {
        for (var x = 0; x < sh.gw; x++) {
          if (!sh.grid[y][x]) continue;
          var px = sh.x + x * sh.cell, py = sh.y + y * sh.cell;
          ctx.fillStyle = (y % 4 === 3) ? "#d9d3f5" : "#fbfaff";
          ctx.fillRect(px, py, sh.cell, sh.cell);
          if (y % 4 === 1 && x % 3 === 0) { ctx.fillStyle = "rgba(143,246,255,.55)"; ctx.fillRect(px + 1, py + 1, 1, 1); }
        }
      }
      // little TP roll core on top
      ctx.fillStyle = "#ffffff";
      S.rr(ctx, sh.x + sh.gw * sh.cell / 2 - 9, sh.y - 7, 18, 8, 3); ctx.fill();
      ctx.fillStyle = "#8a6a4a"; S.ell(ctx, sh.x + sh.gw * sh.cell / 2, sh.y - 3, 2.5, 2); ctx.fill();
    });
  }

  function drawGround() {
    ctx.strokeStyle = "#b6ff6b"; ctx.lineWidth = 2;
    ctx.shadowColor = "#b6ff6b"; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(0, 700); ctx.lineTo(W, 700); ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function render() {
    ctx.save();
    if (G && G.shake > 0) ctx.translate(rnd(-G.shake, G.shake), rnd(-G.shake, G.shake));
    drawBackground();

    if (mode === "title" || !G) {
      drawAttract();
      ctx.restore();
      drawScanlines();
      return;
    }

    // UFO
    if (G.ufo) S.drawUFO(ctx, G.ufo.x, G.ufo.y, time, 1);

    // invaders
    if (G.formation) {
      var f = G.formation.frame;
      G.formation.list.forEach(function (v) {
        if (!v.alive) return;
        if (v.type === "plunger") S.drawPlunger(ctx, v.x, v.y, f, 1);
        else if (v.type === "tp") S.drawTPRoll(ctx, v.x, v.y, f, 1);
        else if (v.type === "stink") S.drawStinkBot(ctx, v.x, v.y, f, 1);
        else S.drawBidet(ctx, v.x, v.y, f, 1);
        if (v.mini) { ctx.save(); ctx.globalAlpha = 0.0; ctx.restore(); }
        if (v.armor) {
          ctx.strokeStyle = v.cracked ? "#ffe66d" : "#d7e6ff"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(v.x, v.y, 18, 0, Math.PI * 2); ctx.stroke();
          if (v.cracked) { ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.moveTo(v.x - 6, v.y - 10); ctx.lineTo(v.x + 2, v.y); ctx.lineTo(v.x - 3, v.y + 10); ctx.stroke(); }
        }
        if (v.splitter) { ctx.fillStyle = "#ffe66d"; ctx.fillRect(v.x - 3, v.y - 18, 6, 3); }
        if (v.dive === "telegraph") {
          ctx.strokeStyle = "rgba(255,180,60," + (0.5 + 0.5 * Math.sin(time * 20)).toFixed(2) + ")";
          ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(v.x, v.y, 20, 0, Math.PI * 2); ctx.stroke();
        }
      });
    }

    // boss
    if (G.boss) {
      var B = G.boss;
      if (B.dying <= 0 || Math.floor(B.dying * 12) % 2 === 0) {
        B.turrets.forEach(function (T) { if (T.alive) S.drawTurret(ctx, B.x + T.x, B.y + T.y, time, T.hp, T.maxhp); });
        S.drawBoss(ctx, B.x, B.y, time, { flash: B.flash });
      }
      // health bar
      var bw = 300, bx = (W - bw) / 2, by = 30;
      ctx.fillStyle = "rgba(0,0,0,.55)"; S.rr(ctx, bx - 3, by - 3, bw + 6, 16, 6); ctx.fill();
      var hgr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      hgr.addColorStop(0, "#ff4fb8"); hgr.addColorStop(1, "#ffe66d");
      ctx.fillStyle = hgr; S.rr(ctx, bx, by, Math.max(0.01, bw * B.hp / B.maxhp), 10, 4); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1.5; S.rr(ctx, bx - 3, by - 3, bw + 6, 16, 6); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "bold 12px 'Arial Black', Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("PORCELAIN OVERLORD", W / 2, by - 8);
    }

    // sniper telegraphs
    if (G.formation) {
      G.formation.list.forEach(function (v) {
        if (!v.alive || !v.laserT) return;
        ctx.save();
        ctx.strokeStyle = "rgba(255,70,90," + (0.35 + 0.45 * Math.abs(Math.sin(time * 18))).toFixed(2) + ")";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(v.laserX, v.y + 12); ctx.lineTo(v.laserX, H - 20); ctx.stroke();
        ctx.restore();
      });
    }

    if (G.mini && (G.mini.dying <= 0 || Math.floor(G.mini.dying * 12) % 2 === 0)) {
      var M = G.mini;
      S.drawPlunger(ctx, M.x - 22, M.y, G.formation ? G.formation.frame : 0, 1.7);
      S.drawPlunger(ctx, M.x + 22, M.y, G.formation ? G.formation.frame : 0, 1.7);
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(M.x - 50, M.y - 36, 100, 6);
      ctx.fillStyle = "#ff9f43"; ctx.fillRect(M.x - 50, M.y - 36, 100 * Math.max(0, M.hp / M.maxhp), 6);
    }
    if (G.escorts) G.escorts.forEach(function (e) { if (e.alive) S.drawStinkBot(ctx, e.x, e.y, 0, 0.85); });

    drawShields();

    // powerups
    G.powerups.forEach(function (pw) { S.drawPowerup(ctx, pw.x, pw.y, pw.type, time); });

    // shots
    G.shots.forEach(function (s) {
      if (s.kind === "mega") {
        ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#ffd24a"; S.rr(ctx, s.x - 7, s.y - 6, 14, 60, 7); ctx.fill(); ctx.restore();
        S.drawPoop(ctx, s.x, s.y, s.rot, 1.7, true);
      } else S.drawPoop(ctx, s.x, s.y, s.rot, 1, false);
    });
    G.eshots.forEach(function (b) { S.drawEnemyShot(ctx, b.x, b.y, b.kind, time); });

    // player
    var p = G.player;
    var blinkOff = p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0;
    if (G.dying > 0) {
      if (Math.floor(G.dying * 10) % 2 === 0) S.drawBooty(ctx, p.x, p.y, 1, { t: time, hurt: true });
    } else if (!blinkOff) {
      S.drawBooty(ctx, p.x, p.y, 1, { t: time, tilt: p.tilt, squish: p.squish, recoil: p.recoil, hurt: p.hurtT > 0, shield: p.shieldT > 0 });
    }

    drawGround();

    // FEVER + BOMB status
    ctx.save();
    ctx.font = "bold 11px 'Arial Black', Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#8ff6ff";
    ctx.fillText("FEVER", 12, 18);
    ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fillRect(58, 9, 110, 10);
    var fw = 110 * Math.max(0, Math.min(1, (G.feverOn ? G.feverT / 8 : G.fever / 100)));
    ctx.fillStyle = G.feverOn ? "#ffe66d" : "#ff4fb8";
    ctx.fillRect(58, 9, fw, 10);
    if (G.feverOn) { ctx.fillStyle = "#ffe66d"; ctx.fillText("DEGEN FEVER", 174, 18); }
    ctx.textAlign = "right";
    ctx.fillStyle = "#b6ff6b";
    ctx.fillText("BOMB x" + G.bombs, W - 12, 18);
    ctx.restore();
    if (G.feverOn) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,220,90," + (0.25 + 0.2 * Math.sin(time * 8)).toFixed(2) + ")";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.restore();
    }
    if (G.bombFx > 0) {
      var br = (0.7 - G.bombFx) / 0.7 * 520;
      ctx.save();
      ctx.strokeStyle = "rgba(182,255,107," + Math.max(0, G.bombFx / 0.7).toFixed(2) + ")";
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(G.player.x, G.player.y - 10, br, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // player shots are drawn again on top of the booty so a freshly launched poop
    // is visible emerging straight out of the anus/cleft exit point
    G.shots.forEach(function (s) {
      if (s.kind === "mega") {
        ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#ffd24a"; S.rr(ctx, s.x - 7, s.y - 6, 14, 60, 7); ctx.fill(); ctx.restore();
        S.drawPoop(ctx, s.x, s.y, s.rot, 1.7, true);
      } else S.drawPoop(ctx, s.x, s.y, s.rot, 1, false);
    });

    // particles
    G.particles.forEach(function (pt) {
      var a = 1 - pt.t / pt.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = pt.color;
      if (pt.kind === "confetti") {
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot); ctx.fillRect(-pt.size / 2, -pt.size / 3, pt.size, pt.size * 0.66); ctx.restore();
      } else if (pt.kind === "wisp") {
        S.ell(ctx, pt.x, pt.y, pt.size, pt.size * 0.8); ctx.fill();
      } else {
        S.ell(ctx, pt.x, pt.y, pt.size * (0.6 + a * 0.6), pt.size * (0.5 + a * 0.5)); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;

    // popups
    ctx.textAlign = "center";
    G.pops.forEach(function (pp) {
      var a = 1 - Math.pow(pp.t / pp.life, 2);
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = "bold " + pp.size + "px 'Arial Black', Arial, sans-serif";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.7)";
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color; ctx.fillText(pp.text, pp.x, pp.y);
    });
    ctx.globalAlpha = 1;

    // banner
    if (G.bannerT > 0 && G.banner) {
      var ba = Math.min(1, G.bannerT * 2);
      ctx.globalAlpha = ba;
      ctx.fillStyle = "rgba(5,3,15,.55)"; ctx.fillRect(0, 300, W, 70);
      ctx.font = "bold " + (G.banner.text.length > 14 ? 24 : 36) + "px 'Arial Black', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = G.banner.color; ctx.shadowBlur = 16;
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(5,3,15,.9)"; ctx.lineJoin = "round";
      ctx.strokeText(G.banner.text, W / 2, 345);
      ctx.fillStyle = G.banner.color;
      ctx.fillText(G.banner.text, W / 2, 345);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    if (mode === "paused") {
      ctx.fillStyle = "rgba(5,3,15,.35)"; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    drawScanlines();
  }

  function drawScanlines() {
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = "#000";
    for (var y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.45)");
    ctx.globalAlpha = 1; ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // attract mode behind title: invaders marching + booty
  var attract = null;
  function drawAttract() {
    if (!attract) {
      attract = { list: [], dir: 1, t: 0, frame: 0, px: W / 2, shots: [] };
      for (var r = 0; r < 5; r++) for (var c = 0; c < 11; c++) attract.list.push({ r: r, x: 52 + c * 37, y: 118 + r * 38, type: rowType(r) });
    }
    var f = Math.floor(time * 2) % 2;
    var off = Math.sin(time * 0.5) * 20;
    attract.list.forEach(function (v) {
      var x = v.x + off;
      if (v.type === "plunger") S.drawPlunger(ctx, x, v.y, f, 1);
      else if (v.type === "tp") S.drawTPRoll(ctx, x, v.y, f, 1);
      else if (v.type === "stink") S.drawStinkBot(ctx, x, v.y, f, 1);
      else S.drawBidet(ctx, x, v.y, f, 1);
    });
    S.drawUFO(ctx, (time * 60) % (W + 80) - 40, 78, time, 1);
    var px = W / 2 + Math.sin(time * 0.9) * 120;
    var shotY = (664 + S.EXIT.y) - ((time * 300) % 520);
    S.drawPoop(ctx, px, shotY, time * 9, 1, false);
    S.drawBooty(ctx, px, 664, 1, { t: time, tilt: Math.cos(time * 0.9) * 0.6, squish: 0.4, recoil: (shotY > 600 ? 0.6 : 0) });
    drawGround();
  }

  // ---------------- legend ----------------
  function drawLegend() {
    var lc = $("legend");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cw = 440, ch = 150;
    lc.width = cw * dpr; lc.height = ch * dpr;
    var c = lc.getContext("2d");
    c.scale(dpr, dpr);
    c.clearRect(0, 0, cw, ch);
    var rows = [
      { draw: function (x, y) { S.drawUFO(c, x, y, 0.1, 0.8); }, label: "= ?  MYSTERY", color: "#ffe66d" },
      { draw: function (x, y) { S.drawPlunger(c, x, y, 0, 0.9); }, label: "= 30  ROYAL PLUNGER CAPTAIN", color: "#ff8a8a" },
      { draw: function (x, y) { S.drawTPRoll(c, x, y - 2, 1, 0.85); }, label: "= 20  ANGRY TP ROLL", color: "#ffffff" },
      { draw: function (x, y) { S.drawStinkBot(c, x, y, 0, 0.9); }, label: "= 20  STINK-SPRAY BOT", color: "#b6ff6b" },
      { draw: function (x, y) { S.drawBidet(c, x, y, 1, 0.9); }, label: "= 10  GRUMPY BIDET", color: "#8fe3ff" }
    ];
    c.font = "bold 14px 'Arial Black', Arial, sans-serif";
    c.textAlign = "left"; c.textBaseline = "middle";
    rows.forEach(function (r, i) {
      var y = 16 + i * 29;
      r.draw(60, y);
      c.fillStyle = r.color;
      c.shadowColor = r.color; c.shadowBlur = 6;
      c.fillText(r.label, 100, y + 1);
      c.shadowBlur = 0;
    });
  }

  // ---------------- HUD ----------------
  var hudCache = "";
  function updateHud() {
    var score = G && mode !== "title" ? G.score : 0;
    $("hScore").textContent = String(score).padStart(6, "0");
    $("hHi").textContent = String(highScore).padStart(6, "0");
    $("tHi").textContent = String(highScore).padStart(6, "0");
    $("hWave").textContent = String(G && mode !== "title" ? G.wave : 1).padStart(2, "0");
    var lives = G && mode !== "title" ? Math.max(0, G.lives) : 3;
    var mult = G && mode !== "title" ? G.mult : 1;
    var pw = G && mode !== "title" ? (G.power || (G.player.shieldT > 0 ? "shield" : null)) : null;
    var pfrac = pw ? (G.power ? G.powerT / G.powerMax : G.player.shieldT / 6) : 0;
    var key = [lives, mult, pw, pfrac.toFixed(2)].join("|");
    if (key === hudCache) return;
    hudCache = key;
    var lc = $("hLives");
    lc.innerHTML = "";
    for (var i = 0; i < Math.min(lives, 5); i++) {
      var cv = document.createElement("canvas");
      cv.width = 44; cv.height = 40;
      S.drawMiniBooty(cv.getContext("2d"), 44, 40);
      lc.appendChild(cv);
    }
    if (lives > 5) { var sp = document.createElement("span"); sp.textContent = "+" + (lives - 5); lc.appendChild(sp); }
    var cb = $("hCombo");
    cb.textContent = "x" + mult;
    cb.classList.toggle("hot", mult > 1);
    $("hPower").style.width = Math.round(pfrac * 100) + "%";
    $("hPowerName").textContent = pw ? S.POWER_INFO[pw].name : "POWER";
  }

  // ---------------- sizing ----------------
  function resize() {
    var stage = $("stage");
    var sw = stage.clientWidth, sh = stage.clientHeight - 12;
    var scale = Math.min(sw / W, sh / H);
    var cssW = Math.floor(W * scale), cssH = Math.floor(H * scale);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    var bw = Math.max(1, Math.round(cssW * dpr)), bh = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", function () { setTimeout(resize, 150); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);

  // ---------------- loop ----------------
  var last = performance.now(), acc = 0, manual = false;
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!manual) {
      acc += dt;
      var guard = 0;
      while (acc >= STEP && guard++ < 6) { update(STEP); acc -= STEP; }
    }
    render();
    updateHud();
    requestAnimationFrame(frame);
  }

  // pause when tab hidden
  document.addEventListener("visibilitychange", function () { if (document.hidden && mode === "playing") { mode = "paused"; syncScreens(); } });
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
  document.addEventListener("dblclick", function (e) { e.preventDefault(); });

  resize();
  drawLegend();
  syncMute(A.muted);
  syncScreens();
  requestAnimationFrame(frame);

  // ---------------- debug / test hook ----------------
  function snapshot() {
    if (!G) return { mode: mode, highScore: highScore };
    return {
      mode: mode, score: G.score, highScore: highScore, lives: G.lives, wave: G.wave,
      combo: G.combo, mult: G.mult, bestCombo: G.bestCombo,
      shotsFired: G.shotsFired, shotsHit: G.shotsHit,
      playerX: G.player.x, playerY: G.player.y, playerInv: G.player.inv, shieldT: G.player.shieldT,
      exit: muzzle(), recoil: G.player.recoil,
      shotList: G.shots.map(function (s) { return { x: s.x, y: s.y, kind: s.kind, vx: s.vx }; }),
      shots: G.shots.length, eshots: G.eshots.length, powerups: G.powerups.length,
      power: G.power, powerT: G.powerT,
      invadersAlive: aliveInvaders(), bossWave: G.bossWave,
      boss: G.boss ? { hp: G.boss.hp, maxhp: G.boss.maxhp, turrets: G.boss.turrets.map(function (t) { return t.alive; }), dying: G.boss.dying } : null,
      ufo: !!G.ufo, particles: G.particles.length,
      shieldBlocks: G.shields.map(shieldCount),
      waveDelay: G.waveDelay, dying: G.dying,
      fever: G.fever, feverOn: G.feverOn, feverT: G.feverT, bombs: G.bombs, powerLvl: G.powerLvl,
      formation: G.formation ? G.formation.kind : (G.bossWave ? "boss" : null),
      armored: G.formation ? G.formation.list.filter(function (v) { return v.alive && v.armor; }).length : 0,
      splitters: G.formation ? G.formation.list.filter(function (v) { return v.alive && v.splitter; }).length : 0,
      minis: G.formation ? G.formation.list.filter(function (v) { return v.alive && v.mini; }).length : 0,
      diving: G.formation ? G.formation.list.filter(function (v) { return v.alive && v.dive && v.dive !== "form"; }).map(function (v) { return v.dive; }) : [],
      lasers: G.formation ? G.formation.list.filter(function (v) { return v.alive && v.laserT > 0; }).length : 0,
      beams: G.eshots.filter(function (b) { return b.kind === "beam"; }).length,
      mini: G.mini ? { hp: G.mini.hp, dying: G.mini.dying } : null,
      escorts: G.escorts ? G.escorts.length : 0,
      bossEnraged: !!(G.boss && G.boss.enraged),
      audio: { ready: A.ready, state: A.state, muted: A.muted, played: A.stats.played, last: A.stats.last }
    };
  }

  window.BI = {
    get state() { return snapshot(); },
    get mode() { return mode; },
    G: function () { return G; },
    start: startGame,
    pause: function () { if (mode === "playing") togglePause(); },
    resume: function () { if (mode === "paused") togglePause(); },
    toggleMute: toggleMute,
    title: toTitle,
    setManual: function (m) { manual = !!m; },
    step: function (frames, dt) {
      frames = frames || 1; dt = dt || STEP;
      for (var i = 0; i < frames; i++) update(dt);
      render(); updateHud();
      return snapshot();
    },
    input: function (o) { o = o || {}; if ("left" in o) keys.left = !!o.left; if ("right" in o) keys.right = !!o.right; if ("fire" in o) keys.fire = !!o.fire; },
    fire: function () { if (G) { G.player.cool = 0; fire(); } },
    setPlayerX: function (x) { if (G) G.player.x = x; },
    givePower: function (type) { if (G) activatePower(type); },
    spawnPowerup: function (type) { if (G) G.powerups.push({ x: G.player.x, y: G.player.y - 120, type: type, vy: 95, t: 0 }); },
    spawnUFO: function () { if (G && !G.ufo) G.ufo = { x: -40, y: 78, dir: 1, snd: A.ufo() }; },
    killInvaders: function (keep) {
      if (!G || !G.formation) return;
      var alive = G.formation.list.filter(function (v) { return v.alive; });
      alive.forEach(function (v, i) { if (i < alive.length - (keep || 0)) v.alive = false; });
    },
    gotoWave: function (n) { if (G) startWave(n); },
    hurtPlayer: function () { if (G) { G.player.inv = 0; G.player.shieldT = 0; hurtPlayer(); } },
    setLives: function (n) { if (G) G.lives = n; },
    hitShield: function (x, y) { return G ? hitShield(x, y, 4, false) : false; },
    damageBoss: function (n) { if (G && G.boss) damageBoss(n, G.boss.x, G.boss.y + 20); },
    bomb: function () { useBomb(); },
    addFever: function (n) { addFever(n); },
    damageMini: function (n) { damageMini(n); },
    forceDive: function () {
      if (!G || !G.formation) return null;
      var v = G.formation.list.filter(function (q) { return q.alive; })[0];
      if (!v) return null;
      v.dive = "telegraph"; v.diveT = 0.55;
      return { x: v.x, y: v.y };
    },
    forceSniper: function () {
      if (!G || !G.formation) return null;
      var v = G.formation.list.filter(function (q) { return q.alive && q.sniper; })[0] || G.formation.list.filter(function (q) { return q.alive; })[0];
      if (!v) return null;
      v.sniper = true; v.laserT = 0.65; v.laserX = G.player.x;
      return true;
    },
    enemyShotAtPlayer: function () { if (G) G.eshots.push({ x: G.player.x, y: G.player.y - 36, vx: 0, vy: 220, kind: "plunger" }); },
    invadersDropTo: function (y) { if (G && G.formation) { var low = 0; G.formation.list.forEach(function (v) { if (v.alive) low = Math.max(low, v.y); }); G.formation.list.forEach(function (v) { v.y += y - low; }); } },
    freezeInvaders: function (f) { if (G && G.formation) G.formation.frozen = f; },
    resize: resize,
    version: "2.0.0"
  };
})();
