/* Booty Invader — procedural vector/pixel sprites (no image assets). */
(function () {
  "use strict";

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function ell(c, x, y, rx, ry, rot) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); c.closePath();
  }
  function eyes(c, x1, x2, y, r, look, angry, color) {
    for (var i = 0; i < 2; i++) {
      var x = i ? x2 : x1;
      c.fillStyle = "#fff"; ell(c, x, y, r, r * 1.1); c.fill();
      c.fillStyle = color || "#1a1030"; ell(c, x + (look || 0), y + r * 0.15, r * 0.5, r * 0.55); c.fill();
      c.fillStyle = "#fff"; ell(c, x + (look || 0) - r * 0.18, y - r * 0.1, r * 0.16, r * 0.16); c.fill();
    }
    if (angry) {
      c.strokeStyle = "#1a1030"; c.lineWidth = r * 0.45; c.lineCap = "round";
      c.beginPath(); c.moveTo(x1 - r * 1.1, y - r * 1.7); c.lineTo(x1 + r * 0.9, y - r * 0.9); c.stroke();
      c.beginPath(); c.moveTo(x2 + r * 1.1, y - r * 1.7); c.lineTo(x2 - r * 0.9, y - r * 0.9); c.stroke();
    }
  }

  // ---------- HERO BOOTY (mooning stance: bent over, cheeks + cleft aimed UP at the invaders) ----------
  // o: { tilt, squish (0..1 move), recoil (0..1 shoot), t, hurt, shield }
  // EXIT = anus / cleft exit point in sprite-local units (relative to the draw center). Shots spawn here.
  var EXIT = { x: 0, y: -27 };
  function drawBooty(c, x, y, s, o) {
    o = o || {};
    var t = o.t || 0;
    var bob = Math.sin(t * 3.2) * 1.2 * s;
    var jig = Math.sin(t * 16) * (o.squish || 0) * 0.05;
    var rec = o.recoil || 0;
    // recoil: cheeks squeeze inward toward the cleft and the whole booty kicks downward
    var sx = 1 + (o.squish || 0) * 0.07 + jig - rec * 0.16;
    var sy = 1 - (o.squish || 0) * 0.04 - jig + rec * 0.06;
    c.save();
    c.translate(x, y + bob + rec * 4 * s);
    c.rotate((o.tilt || 0) * 0.14);
    c.scale(s * sx, s * sy);

    // shadow
    c.fillStyle = "rgba(0,0,0,.35)"; ell(c, 0, 33, 32, 5); c.fill();

    // lower back + neon waistband at the BOTTOM (the booty is bent over, so the waist sits low)
    var back = c.createLinearGradient(0, 18, 0, 34);
    back.addColorStop(0, "#e8956f"); back.addColorStop(1, "#c46a4a");
    c.fillStyle = back; c.strokeStyle = "#7e3522"; c.lineWidth = 1.8;
    rr(c, -22, 16, 44, 17, 7); c.fill(); c.stroke();
    var wb = c.createLinearGradient(0, 22, 0, 32);
    wb.addColorStop(0, "#ff6fbb"); wb.addColorStop(1, "#b8237a");
    c.fillStyle = wb; c.strokeStyle = "#5e0f3c"; c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-24, 32); c.lineTo(24, 32);
    c.lineTo(22, 23);
    c.quadraticCurveTo(0, 18, -22, 23);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(-21, 29.5, 42, 1.6);
    c.fillStyle = "#ffe66d";
    c.beginPath(); c.moveTo(0, 27); c.lineTo(-6, 24); c.lineTo(-6, 30); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, 27); c.lineTo(6, 24); c.lineTo(6, 30); c.closePath(); c.fill();
    c.fillStyle = "#fff3b0"; ell(c, 0, 27, 1.8, 1.8); c.fill();

    // cheeks: big round lobes whose fullest curves face UP toward the battle
    function cheek(dir) {
      var g = c.createRadialGradient(dir * 12, -12, 3, dir * 12, -2, 28);
      g.addColorStop(0, "#ffd6b8");
      g.addColorStop(0.5, "#f8ae8b");
      g.addColorStop(1, "#d9724f");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -17);
      c.bezierCurveTo(dir * 9, -30, dir * 31, -29, dir * 32, -6);
      c.bezierCurveTo(dir * 33, 12, dir * 22, 22, dir * 6, 22);
      c.bezierCurveTo(dir * 2, 22, 0, 20, 0, 17);
      c.closePath();
      c.fill();
      c.strokeStyle = "#7e3522"; c.lineWidth = 2; c.stroke();
    }
    cheek(-1);
    cheek(1);

    // glossy highlights on the upper outer curve of each cheek
    c.fillStyle = "rgba(255,255,255,.55)";
    ell(c, -21, -19, 7, 3.2, 0.35); c.fill();
    ell(c, 21, -19, 7, 3.2, -0.35); c.fill();
    c.fillStyle = "rgba(255,255,255,.3)";
    ell(c, -27, -8, 2.2, 4, 0.2); c.fill();
    ell(c, 27, -8, 2.2, 4, -0.2); c.fill();

    // deep cleft running up to the exit point
    c.strokeStyle = "rgba(110,40,28,.85)"; c.lineWidth = 2.6; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, -22); c.quadraticCurveTo(2, -4, 0, 16); c.stroke();
    c.strokeStyle = "rgba(255,220,190,.35)"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-2.6, -20); c.quadraticCurveTo(-1, -4, -2.4, 14); c.stroke();

    // expressive cartoon eyes on the cheeks
    var blink = (Math.sin(t * 0.9) > 0.985);
    var look = (o.tilt || 0) * 2.2;
    var ey = 1;
    if (o.hurt) {
      c.strokeStyle = "#3a1a20"; c.lineWidth = 2.4; c.lineCap = "round";
      [-15, 15].forEach(function (ex) {
        c.beginPath(); c.moveTo(ex - 4, ey - 4); c.lineTo(ex + 4, ey + 4); c.moveTo(ex + 4, ey - 4); c.lineTo(ex - 4, ey + 4); c.stroke();
      });
    } else if (blink) {
      c.strokeStyle = "#3a1a20"; c.lineWidth = 2.2; c.lineCap = "round";
      c.beginPath(); c.moveTo(-20, ey); c.quadraticCurveTo(-15, ey + 3, -10, ey); c.moveTo(10, ey); c.quadraticCurveTo(15, ey + 3, 20, ey); c.stroke();
    } else {
      [-15, 15].forEach(function (ex) {
        c.fillStyle = "#fff"; c.strokeStyle = "#7e3522"; c.lineWidth = 1.2;
        ell(c, ex, ey, 5.4, 6.2); c.fill(); c.stroke();
        // pupils look UP toward the invaders
        c.fillStyle = "#2a1430"; ell(c, ex + look, ey - 2, 2.7, 3.2); c.fill();
        c.fillStyle = "#fff"; ell(c, ex + look - 1, ey - 3.2, 1.1, 1.1); c.fill();
      });
    }
    // sassy brows (raised when firing)
    c.strokeStyle = "#7a3526"; c.lineWidth = 2; c.lineCap = "round";
    c.beginPath(); c.moveTo(-21, ey - 8 - rec * 2); c.quadraticCurveTo(-15, ey - 11 - rec * 2, -9, ey - 9 - rec * 2); c.stroke();
    c.beginPath(); c.moveTo(9, ey - 10 - rec * 2); c.quadraticCurveTo(15, ey - 11 - rec * 2, 21, ey - 7 - rec * 2); c.stroke();
    // blush
    c.fillStyle = "rgba(255,80,120,.42)";
    ell(c, -24, 6, 4.5, 2.4); c.fill();
    ell(c, 24, 6, 4.5, 2.4); c.fill();

    // cheek-clench when shooting: squeeze lines pulling toward the cleft
    if (rec > 0.25) {
      c.strokeStyle = "rgba(120,45,30," + (0.75 * rec).toFixed(2) + ")"; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-27, -14); c.quadraticCurveTo(-18, -17, -12, -22); c.stroke();
      c.beginPath(); c.moveTo(27, -14); c.quadraticCurveTo(18, -17, 12, -22); c.stroke();
      c.beginPath(); c.moveTo(-29, -4); c.quadraticCurveTo(-24, -6, -20, -4); c.stroke();
      c.beginPath(); c.moveTo(29, -4); c.quadraticCurveTo(24, -6, 20, -4); c.stroke();
    }

    // ---- the exit point: cartoon pucker / asterisk at the top of the cleft ----
    var ex0 = EXIT.x, ey0 = EXIT.y;
    var pr = 5.6 + rec * 2.4;
    c.fillStyle = "rgba(150,60,40,.35)"; ell(c, ex0, ey0, pr + 2.2, pr + 1.6); c.fill();
    c.fillStyle = rec > 0.3 ? "#8e3a2a" : "#b5563c";
    ell(c, ex0, ey0, pr, pr * 0.85); c.fill();
    c.strokeStyle = "#6e2a1c"; c.lineWidth = 1.1; c.lineCap = "round";
    var spokes = rec > 0.3 ? 8 : 6;
    for (var i = 0; i < spokes; i++) {
      var a = (i / spokes) * Math.PI * 2 + (rec > 0.3 ? 0.2 : 0);
      c.beginPath();
      c.moveTo(ex0 + Math.cos(a) * pr * 0.25, ey0 + Math.sin(a) * pr * 0.22);
      c.lineTo(ex0 + Math.cos(a) * pr * 0.95, ey0 + Math.sin(a) * pr * 0.8);
      c.stroke();
    }
    c.fillStyle = "#5a2014"; ell(c, ex0, ey0, 1.2 + rec * 1.6, 1 + rec * 1.3); c.fill();

    // muzzle burst + stink puff right at the exit point when firing
    if (rec > 0.15) {
      c.save();
      c.globalAlpha = Math.min(1, rec * 1.2);
      // starburst
      c.fillStyle = "#fff4b0";
      c.beginPath();
      var R1 = 7 + rec * 5, R2 = 3 + rec * 2.5;
      for (var k = 0; k < 16; k++) {
        var aa = (k / 16) * Math.PI * 2 - Math.PI / 2;
        var rr2 = k % 2 ? R2 : R1;
        var px = ex0 + Math.cos(aa) * rr2, py = ey0 - 3 + Math.sin(aa) * rr2 * 0.8;
        if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath(); c.fill();
      c.fillStyle = "#ffb347"; ell(c, ex0, ey0 - 3, 4 + rec * 3, 3 + rec * 2.5); c.fill();
      c.fillStyle = "#fffbe0"; ell(c, ex0, ey0 - 3, 2 + rec * 1.5, 1.6 + rec * 1.2); c.fill();
      // stink cloud puffs rising out of the exit
      c.fillStyle = "rgba(180,255,120," + (0.7 * rec).toFixed(3) + ")";
      ell(c, ex0 - 11 - rec * 5, ey0 - 8 - rec * 8, 5 + rec * 3, 3.5 + rec * 2.5); c.fill();
      ell(c, ex0 + 11 + rec * 5, ey0 - 8 - rec * 8, 5 + rec * 3, 3.5 + rec * 2.5); c.fill();
      ell(c, ex0 - 5, ey0 - 15 - rec * 10, 4 + rec * 3, 3 + rec * 2); c.fill();
      ell(c, ex0 + 6, ey0 - 16 - rec * 9, 3.5 + rec * 2.5, 3 + rec * 2); c.fill();
      c.restore();
    }
    c.restore();

    if (o.shield) {
      c.save();
      c.globalAlpha = 0.55 + 0.15 * Math.sin(t * 8);
      var bg = c.createRadialGradient(x, y, 22 * s, x, y, 48 * s);
      bg.addColorStop(0, "rgba(140,240,255,0)"); bg.addColorStop(0.8, "rgba(140,240,255,.25)"); bg.addColorStop(1, "rgba(200,255,255,.75)");
      c.fillStyle = bg; ell(c, x, y, 48 * s, 46 * s); c.fill();
      c.strokeStyle = "rgba(200,255,255,.9)"; c.lineWidth = 2; c.stroke();
      c.restore();
    }
  }

  // World-space exit point for a booty drawn at (x, y), scale s, matching drawBooty's bob/recoil transform.
  function exitPoint(x, y, s, o) {
    o = o || {};
    var t = o.t || 0;
    var bob = Math.sin(t * 3.2) * 1.2 * s;
    var rec = o.recoil || 0;
    return { x: x + EXIT.x * s, y: y + bob + rec * 4 * s + EXIT.y * s };
  }

  function drawMiniBooty(c, w, h) {
    c.clearRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h / 2 + 1); c.scale(w / 64, h / 58);
    drawBooty(c, 0, 0, 1, { t: 0 });
    c.restore();
  }

  // ---------- INVADERS (drawn centered, size ~ 30x24) ----------
  function drawPlunger(c, x, y, f, s) {
    s = s || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    var up = f ? -3 : 3;
    // arms holding plunger
    c.strokeStyle = "#c9a6ff"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(-11, 2); c.lineTo(-17, up); c.moveTo(11, 2); c.lineTo(17, -up); c.stroke();
    // royal cape
    c.fillStyle = "#7b2fd6";
    c.beginPath(); c.moveTo(-10, -4); c.lineTo(-16, 12 + (f ? 1 : -1)); c.lineTo(16, 12 + (f ? -1 : 1)); c.lineTo(10, -4); c.closePath(); c.fill();
    // body (plunger cup) 
    var g = c.createLinearGradient(0, -8, 0, 12);
    g.addColorStop(0, "#ff6b6b"); g.addColorStop(1, "#b3203a");
    c.fillStyle = g; c.strokeStyle = "#4a0a1a"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-12, 9); c.quadraticCurveTo(-13, -8, 0, -9); c.quadraticCurveTo(13, -8, 12, 9); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#6e1226"; rr(c, -14, 8, 28, 4, 2); c.fill();
    // handle
    c.fillStyle = "#e8c27a"; rr(c, -2, -20, 4, 12, 2); c.fill();
    // crown
    c.fillStyle = "#ffe66d"; c.strokeStyle = "#9a6b00"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-8, -12); c.lineTo(-8, -18); c.lineTo(-4, -14); c.lineTo(0, -20); c.lineTo(4, -14); c.lineTo(8, -18); c.lineTo(8, -12); c.closePath(); c.fill(); c.stroke();
    eyes(c, -5, 5, 0, 3.2, 0, true);
    c.strokeStyle = "#3a0a14"; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-4, 6); c.lineTo(-1, 5); c.lineTo(1, 6.5); c.lineTo(4, 5); c.stroke();
    // feet
    c.fillStyle = "#c9a6ff";
    rr(c, f ? -11 : -9, 12, 6, 3, 1.5); c.fill();
    rr(c, f ? 5 : 3, 12, 6, 3, 1.5); c.fill();
    c.restore();
  }

  function drawTPRoll(c, x, y, f, s) {
    s = s || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    // dangling sheet
    c.fillStyle = "#f4f1ff";
    var sway = f ? 3 : -3;
    c.beginPath(); c.moveTo(6, 4); c.quadraticCurveTo(14, 8, 11 + sway, 18); c.lineTo(5 + sway, 17); c.quadraticCurveTo(8, 9, 3, 6); c.closePath(); c.fill();
    c.strokeStyle = "#b9b2d8"; c.lineWidth = 0.8;
    for (var i = 0; i < 2; i++) { c.beginPath(); c.moveTo(6 + sway * 0.5, 10 + i * 3); c.lineTo(11 + sway * 0.7, 11 + i * 3); c.stroke(); }
    // roll body
    var g = c.createLinearGradient(-13, 0, 13, 0);
    g.addColorStop(0, "#cfc9ea"); g.addColorStop(0.3, "#ffffff"); g.addColorStop(1, "#d8d2f0");
    c.fillStyle = g; c.strokeStyle = "#6d6590"; c.lineWidth = 1.5;
    rr(c, -13, -11, 26, 22, 5); c.fill(); c.stroke();
    // top ellipse
    c.fillStyle = "#ffffff"; ell(c, 0, -11, 13, 4); c.fill(); c.stroke();
    c.fillStyle = "#8a6a4a"; ell(c, 0, -11, 4.5, 1.8); c.fill();
    // arms
    c.strokeStyle = "#ffffff"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(-12, 0); c.lineTo(-18, f ? -5 : 4); c.moveTo(12, -1); c.lineTo(17, f ? 4 : -5); c.stroke();
    eyes(c, -5.5, 5.5, -1, 3.4, 0, true, "#c0203a");
    c.strokeStyle = "#5a2040"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-4, 7); c.quadraticCurveTo(0, 4.5, 4, 7); c.stroke();
    c.restore();
  }

  function drawStinkBot(c, x, y, f, s) {
    s = s || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    // stink cloud puffs
    c.fillStyle = "rgba(170,255,90,.35)";
    ell(c, f ? -17 : 17, -12, 4, 3); c.fill();
    ell(c, f ? -21 : 21, -16, 2.5, 2); c.fill();
    // antenna
    c.strokeStyle = "#9dff57"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -10); c.lineTo(f ? 3 : -3, -17); c.stroke();
    c.fillStyle = "#d6ff6b"; ell(c, f ? 3 : -3, -18, 2.2, 2.2); c.fill();
    // body
    var g = c.createLinearGradient(0, -10, 0, 11);
    g.addColorStop(0, "#a6f55a"); g.addColorStop(1, "#3f9a1e");
    c.fillStyle = g; c.strokeStyle = "#1d4a0c"; c.lineWidth = 1.5;
    rr(c, -12, -10, 24, 21, 6); c.fill(); c.stroke();
    // spray nozzle arm
    c.fillStyle = "#d0d6e0";
    rr(c, f ? 11 : -17, -2, 6, 5, 1.5); c.fill();
    c.fillStyle = "#7b8494"; rr(c, f ? 15 : -19, -4, 3, 3, 1); c.fill();
    // side arm
    c.strokeStyle = "#7fdc3a"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(f ? -11 : 11, 2); c.lineTo(f ? -17 : 17, f ? 6 : -3); c.stroke();
    // visor
    c.fillStyle = "#10240a"; rr(c, -9, -6, 18, 9, 3); c.fill();
    eyes(c, -4.5, 4.5, -1.5, 3, f ? 1 : -1, true, "#ff3b3b");
    // grille mouth
    c.strokeStyle = "#1d4a0c"; c.lineWidth = 1.2;
    for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 2.5, 5); c.lineTo(i * 2.5, 8.5); c.stroke(); }
    // legs
    c.fillStyle = "#2f7a16";
    rr(c, f ? -10 : -7, 11, 4, 4, 1); c.fill(); rr(c, f ? 6 : 3, 11, 4, 4, 1); c.fill();
    c.restore();
  }

  function drawBidet(c, x, y, f, s) {
    s = s || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    // water jet
    c.strokeStyle = "rgba(140,230,255,.8)"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(f ? 4 : -4, -14, f ? 1 : -1, -18); c.stroke();
    c.fillStyle = "rgba(180,240,255,.9)"; ell(c, f ? 1 : -1, -19, 1.6, 2.2); c.fill();
    // bowl
    var g = c.createLinearGradient(-14, 0, 14, 0);
    g.addColorStop(0, "#bfefff"); g.addColorStop(0.35, "#ffffff"); g.addColorStop(1, "#8fd3ee");
    c.fillStyle = g; c.strokeStyle = "#2b6f8c"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-14, -7); c.lineTo(14, -7); c.quadraticCurveTo(13, 10, 0, 11); c.quadraticCurveTo(-13, 10, -14, -7); c.closePath(); c.fill(); c.stroke();
    // rim
    c.fillStyle = "#e8fbff"; rr(c, -15, -9, 30, 4, 2); c.fill(); c.stroke();
    // faucet
    c.fillStyle = "#ffd36b"; rr(c, -2, -12, 4, 4, 1); c.fill();
    // feet
    c.fillStyle = "#8fd3ee";
    rr(c, f ? -12 : -9, 10, 5, 4, 1.5); c.fill(); rr(c, f ? 7 : 4, 10, 5, 4, 1.5); c.fill();
    eyes(c, -5.5, 5.5, 0, 3.3, 0, true, "#1d3a60");
    c.strokeStyle = "#2b4f70"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-4, 7.5); c.quadraticCurveTo(0, 5, 4, 7.5); c.stroke();
    c.restore();
  }

  function drawUFO(c, x, y, t, s) {
    s = s || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    // glow
    c.fillStyle = "rgba(255,220,80,.18)"; ell(c, 0, 0, 30, 16); c.fill();
    // dome (toilet tank)
    var dg = c.createLinearGradient(0, -14, 0, 0);
    dg.addColorStop(0, "#fff6c2"); dg.addColorStop(1, "#f0b429");
    c.fillStyle = dg; c.strokeStyle = "#8a5a00"; c.lineWidth = 1.4;
    rr(c, -9, -15, 18, 13, 3); c.fill(); c.stroke();
    c.fillStyle = "#fff"; rr(c, -11, -16, 22, 3, 1.5); c.fill();
    // saucer = toilet bowl / seat
    var g = c.createLinearGradient(0, -3, 0, 9);
    g.addColorStop(0, "#ffe66d"); g.addColorStop(1, "#c98a0a");
    c.fillStyle = g;
    ell(c, 0, 2, 24, 7); c.fill(); c.stroke();
    c.fillStyle = "#fff3b0"; ell(c, 0, 0, 15, 4); c.fill();
    c.fillStyle = "#7a4d00"; ell(c, 0, 0.5, 9, 2.4); c.fill();
    // lights
    for (var i = -2; i <= 2; i++) {
      c.fillStyle = (Math.floor(t * 8) + i) % 2 ? "#ff4fb8" : "#8ff6ff";
      ell(c, i * 9, 5, 2, 1.6); c.fill();
    }
    c.restore();
  }

  // ---------- BOSS: Porcelain Overlord ----------
  function drawBoss(c, x, y, t, o) {
    o = o || {};
    var s = o.scale || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    var flash = o.flash > 0;
    // aura
    c.fillStyle = "rgba(255,79,184,.10)"; ell(c, 0, 0, 90, 60); c.fill();
    // tank
    var tg = c.createLinearGradient(-40, 0, 40, 0);
    tg.addColorStop(0, "#b9a8e8"); tg.addColorStop(0.35, "#ffffff"); tg.addColorStop(1, "#9f8fd6");
    c.fillStyle = flash ? "#ffffff" : tg; c.strokeStyle = "#3b2a70"; c.lineWidth = 2.5;
    rr(c, -44, -58, 88, 40, 6); c.fill(); c.stroke();
    c.fillStyle = flash ? "#fff" : "#efeaff"; rr(c, -50, -64, 100, 10, 4); c.fill(); c.stroke();
    // crown
    c.fillStyle = "#ffe66d"; c.strokeStyle = "#8a5a00"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-26, -64); c.lineTo(-26, -80); c.lineTo(-13, -70); c.lineTo(0, -86); c.lineTo(13, -70); c.lineTo(26, -80); c.lineTo(26, -64); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#ff4fb8"; ell(c, 0, -76, 3, 3); c.fill();
    // flush handle
    c.fillStyle = "#ffd36b"; rr(c, 44, -50, 10, 5, 2); c.fill();
    // bowl
    var bg = c.createLinearGradient(-60, 0, 60, 0);
    bg.addColorStop(0, "#c7b8f0"); bg.addColorStop(0.35, "#ffffff"); bg.addColorStop(1, "#a596dc");
    c.fillStyle = flash ? "#ffffff" : bg; c.strokeStyle = "#3b2a70"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-62, -18); c.lineTo(62, -18);
    c.quadraticCurveTo(60, 30, 20, 36); c.lineTo(22, 50); c.lineTo(-22, 50); c.lineTo(-20, 36);
    c.quadraticCurveTo(-60, 30, -62, -18); c.closePath(); c.fill(); c.stroke();
    // seat rim
    c.fillStyle = "#e4dcff"; ell(c, 0, -18, 66, 12); c.fill(); c.stroke();
    c.fillStyle = "#2a1d55"; ell(c, 0, -18, 46, 7); c.fill();
    // evil eyes on tank
    eyes(c, -18, 18, -40, 9, Math.sin(t * 1.5) * 3, true, "#ff2b5e");
    // mouth (grin with teeth) on bowl
    c.fillStyle = "#2a0a30";
    c.beginPath(); c.moveTo(-30, 8); c.quadraticCurveTo(0, 30, 30, 8); c.quadraticCurveTo(0, 16, -30, 8); c.closePath(); c.fill();
    c.fillStyle = "#fff";
    for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 10 - 4, 10 + Math.abs(i)); c.lineTo(i * 10 + 4, 10 + Math.abs(i)); c.lineTo(i * 10, 17 - Math.abs(i) * 1.5); c.closePath(); c.fill(); }
    c.restore();
  }

  function drawTurret(c, x, y, t, hp, maxhp) {
    c.save(); c.translate(x, y);
    var g = c.createLinearGradient(-14, 0, 14, 0);
    g.addColorStop(0, "#cfc9ea"); g.addColorStop(0.4, "#ffffff"); g.addColorStop(1, "#c2bce0");
    c.fillStyle = g; c.strokeStyle = "#5a5288"; c.lineWidth = 1.5;
    rr(c, -14, -12, 28, 24, 5); c.fill(); c.stroke();
    c.fillStyle = "#8a6a4a"; ell(c, 0, -12, 5, 2); c.fill();
    // barrel
    c.fillStyle = "#7b8494"; rr(c, -4, 10, 8, 8, 2); c.fill();
    eyes(c, -5, 5, -1, 3.2, 0, true, "#c0203a");
    // hp pips
    for (var i = 0; i < maxhp; i++) { c.fillStyle = i < hp ? "#b6ff6b" : "#3a3458"; c.fillRect(-12 + i * 6, 14, 4, 2); }
    c.restore();
  }

  // ---------- PROJECTILES ----------
  function drawPoop(c, x, y, rot, s, golden) {
    s = s || 1;
    c.save(); c.translate(x, y); c.rotate(rot * 0.35); c.scale(s, s);
    var outline = golden ? "#8a5a00" : "#3e220c";
    var base = golden ? "#d9961a" : "#7a4a1e";
    var mid = golden ? "#f5bf35" : "#9c6228";
    var top = golden ? "#ffd95c" : "#b5762f";
    var hi = golden ? "#fff4b8" : "#d99a4e";
    // glow
    c.fillStyle = golden ? "rgba(255,210,74,.28)" : "rgba(190,255,120,.16)";
    ell(c, 0, 0, 15, 17); c.fill();
    c.lineJoin = "round";
    c.strokeStyle = outline; c.lineWidth = 1.6;
    // bottom mound
    c.fillStyle = base;
    c.beginPath(); c.moveTo(-12, 11); c.quadraticCurveTo(-13, 3, -6, 2); c.lineTo(6, 2); c.quadraticCurveTo(13, 3, 12, 11);
    c.quadraticCurveTo(0, 14.5, -12, 11); c.closePath(); c.fill(); c.stroke();
    // middle coil
    c.fillStyle = mid;
    c.beginPath(); c.moveTo(-8.5, 3.5); c.quadraticCurveTo(-9, -4, -3, -4.5); c.lineTo(4, -4.5); c.quadraticCurveTo(9.5, -4, 8.5, 3.5);
    c.quadraticCurveTo(0, 6.5, -8.5, 3.5); c.closePath(); c.fill(); c.stroke();
    // top coil
    c.fillStyle = top;
    c.beginPath(); c.moveTo(-5.5, -3.5); c.quadraticCurveTo(-6, -9, -1.5, -9.5); c.quadraticCurveTo(6, -9, 5.5, -3.5);
    c.quadraticCurveTo(0, -1, -5.5, -3.5); c.closePath(); c.fill(); c.stroke();
    // tip curl
    c.fillStyle = hi;
    c.beginPath(); c.moveTo(-2.5, -9); c.quadraticCurveTo(-3, -14, 1.5, -16); c.quadraticCurveTo(1, -12, 3, -9.5); c.closePath(); c.fill(); c.stroke();
    // shine
    c.fillStyle = "rgba(255,255,255,.5)"; ell(c, -5, -6, 1.6, 1, -0.5); c.fill();
    c.fillStyle = "rgba(255,255,255,.35)"; ell(c, -7.5, 0, 1.8, 1, -0.5); c.fill();
    // cheeky face
    c.fillStyle = "#fff"; ell(c, -3.4, 7.2, 1.9, 2.2); c.fill(); ell(c, 3.4, 7.2, 1.9, 2.2); c.fill();
    c.fillStyle = "#1a0a00"; ell(c, -3.2, 7.6, 0.9, 1.1); c.fill(); ell(c, 3.6, 7.6, 0.9, 1.1); c.fill();
    c.strokeStyle = outline; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-2, 10.6); c.quadraticCurveTo(0, 12, 2, 10.6); c.stroke();
    c.restore();
  }

  function drawEnemyShot(c, x, y, kind, t) {
    c.save(); c.translate(x, y);
    if (kind === "plunger") {
      c.fillStyle = "#e8c27a"; c.fillRect(-1.5, -12, 3, 14);
      c.fillStyle = "#e0344a"; c.strokeStyle = "#5a0a1a"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-6, 6); c.quadraticCurveTo(-6, -1, 0, -1); c.quadraticCurveTo(6, -1, 6, 6); c.closePath(); c.fill(); c.stroke();
    } else if (kind === "bubble") {
      var r = 6 + Math.sin(t * 10) * 0.6;
      var g = c.createRadialGradient(-2, -2, 1, 0, 0, r);
      g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.6, "rgba(150,230,255,.45)"); g.addColorStop(1, "rgba(120,200,255,.9)");
      c.fillStyle = g; ell(c, 0, 0, r, r); c.fill();
      c.strokeStyle = "rgba(220,250,255,.9)"; c.lineWidth = 1; c.stroke();
    } else { // squirt
      c.fillStyle = "rgba(170,255,90,.35)"; rr(c, -4, -12, 8, 24, 4); c.fill();
      var sg = c.createLinearGradient(0, -10, 0, 10);
      sg.addColorStop(0, "#e6ff9a"); sg.addColorStop(1, "#6fdc2a");
      c.fillStyle = sg; rr(c, -2.5, -10, 5, 20, 2.5); c.fill();
    }
    c.restore();
  }

  var POWER_INFO = {
    rapid:  { label: "R", color: "#ff9f43", name: "RAPID TOOT" },
    taco:   { label: "T", color: "#ffe66d", name: "TACO TUESDAY" },
    mega:   { label: "M", color: "#ffd24a", name: "MEGA PLOP" },
    shield: { label: "S", color: "#8ff6ff", name: "TP SHIELD" }
  };

  function drawPowerup(c, x, y, type, t) {
    var info = POWER_INFO[type] || POWER_INFO.rapid;
    c.save(); c.translate(x, y + Math.sin(t * 6) * 2);
    c.rotate(Math.sin(t * 3) * 0.2);
    c.shadowColor = info.color; c.shadowBlur = 14;
    c.fillStyle = "rgba(10,6,30,.9)";
    rr(c, -13, -13, 26, 26, 7); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = info.color; c.lineWidth = 2.5; rr(c, -13, -13, 26, 26, 7); c.stroke();
    if (type === "taco") {
      c.fillStyle = "#f2c14e"; c.beginPath(); c.arc(0, 3, 9, Math.PI, 0); c.closePath(); c.fill();
      c.fillStyle = "#7ac943"; c.fillRect(-8, -1, 16, 3);
      c.fillStyle = "#e34b4b"; c.fillRect(-6, -3, 4, 2); c.fillRect(2, -3, 4, 2);
    } else if (type === "mega") {
      drawPoop(c, 0, 2, 0, 0.9, true);
    } else if (type === "shield") {
      c.fillStyle = "#fff"; rr(c, -6, -7, 12, 13, 2); c.fill();
      c.fillStyle = "#b9b2d8"; c.fillRect(-6, -3, 12, 1); c.fillRect(-6, 1, 12, 1);
      c.fillStyle = "#8ff6ff"; c.fillRect(-2, -8, 4, 2);
    } else {
      c.fillStyle = info.color;
      c.beginPath(); c.moveTo(2, -9); c.lineTo(-6, 1); c.lineTo(-1, 1); c.lineTo(-3, 9); c.lineTo(6, -2); c.lineTo(1, -2); c.closePath(); c.fill();
    }
    c.restore();
  }

  window.BISprites = {
    rr: rr, ell: ell,
    drawBooty: drawBooty, drawMiniBooty: drawMiniBooty, exitPoint: exitPoint, EXIT: EXIT,
    drawPlunger: drawPlunger, drawTPRoll: drawTPRoll, drawStinkBot: drawStinkBot, drawBidet: drawBidet,
    drawUFO: drawUFO, drawBoss: drawBoss, drawTurret: drawTurret,
    drawPoop: drawPoop, drawEnemyShot: drawEnemyShot, drawPowerup: drawPowerup,
    POWER_INFO: POWER_INFO
  };
})();
