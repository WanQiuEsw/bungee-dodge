/* 《下班蹦极：躲锅大作战》高颜值软萌潮玩风角色建模 + 6角色专属起跳/空中/落地特效引擎 (ES2017 / Chrome 61) */
(function (global) {
  'use strict';

  var INK = '#3A2630'; // Warm cocoa-plum ink (softer and cuter than harsh black)

  function roundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  // Soft pear/mochi organic chibi body silhouette (wider plump cheeks/hips, gentle crown)
  function mochiBodyPath(ctx, wTop, wBot, h) {
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.bezierCurveTo(wTop * 0.92, -h, wTop * 1.04, -h * 0.62, wBot, -h * 0.34);
    ctx.bezierCurveTo(wBot * 1.03, -h * 0.05, wBot * 0.65, 0, 0, 0);
    ctx.bezierCurveTo(-wBot * 0.65, 0, -wBot * 1.03, -h * 0.05, -wBot, -h * 0.34);
    ctx.bezierCurveTo(-wTop * 1.04, -h * 0.62, -wTop * 0.92, -h, 0, -h);
    ctx.closePath();
  }

  function fillShadedMochi(ctx, wTop, wBot, h, topCol, midCol, botCol, sheenAlpha) {
    var g = ctx.createLinearGradient(-wTop * 0.35, -h, wBot * 0.3, 0);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, midCol);
    g.addColorStop(1, botCol);
    mochiBodyPath(ctx, wTop, wBot, h);
    ctx.fillStyle = g;
    ctx.fill();

    // Soft bottom cel-shadow rim inside body
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(72, 34, 48, 0.11)';
    ctx.beginPath();
    ctx.ellipse(2, 1, wBot * 1.05, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy vinyl-toy top-left highlight pill
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (sheenAlpha || 0.36) + ')';
    ctx.beginPath();
    ctx.ellipse(-wTop * 0.36, -h * 0.76, wTop * 0.26, h * 0.11, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp outer warm ink contour
    mochiBodyPath(ctx, wTop, wBot, h);
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  function drawStar(ctx, cx, cy, outerR, innerR, color, strokeCol) {
    ctx.save();
    ctx.fillStyle = color || '#FFE066';
    ctx.beginPath();
    for (var i = 0; i < 8; i += 1) {
      var r = i % 2 === 0 ? outerR : innerR;
      var a = (i * Math.PI) / 4 - Math.PI / 8;
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    if (strokeCol) {
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = strokeCol;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeart(ctx, cx, cy, s, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color || '#FF7BA3';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 0.9, -s * 0.35, -s * 0.5, -s * 1.15, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 0.5, -s * 1.15, s * 0.9, -s * 0.35, 0, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLeaf(ctx, cx, cy, len, angle, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = color || '#34D399';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -len * 0.55, len, 0);
    ctx.quadraticCurveTo(0, len * 0.55, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPawPrint(ctx, cx, cy, s, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color || '#FF8EB2';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.25, s * 0.52, s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-s * 0.52, -s * 0.28, s * 0.22, 0, Math.PI * 2);
    ctx.arc(-s * 0.17, -s * 0.52, s * 0.23, 0, Math.PI * 2);
    ctx.arc(s * 0.2, -s * 0.52, s * 0.23, 0, Math.PI * 2);
    ctx.arc(s * 0.54, -s * 0.28, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSoftBlush(ctx, x1, y1, x2, y2, r, col) {
    ctx.save();
    var c = col || 'rgba(255, 115, 148, 0.52)';
    var g1 = ctx.createRadialGradient(x1, y1, 0.5, x1, y1, r || 4.8);
    g1.addColorStop(0, c);
    g1.addColorStop(1, 'rgba(255, 115, 148, 0)');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.ellipse(x1, y1, r || 4.8, (r || 4.8) * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    var g2 = ctx.createRadialGradient(x2, y2, 0.5, x2, y2, r || 4.8);
    g2.addColorStop(0, c);
    g2.addColorStop(1, 'rgba(255, 115, 148, 0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.ellipse(x2, y2, r || 4.8, (r || 4.8) * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Luminous kawaii eyes with iris gradient & twin star catchlights
  function drawKawaiiEyes(ctx, lx, rx, y, mood, blink, topIris, botIris, chillIdle) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (mood === 'charge') {
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(lx - 2.6, y - 2.1); ctx.lineTo(lx + 1.8, y); ctx.lineTo(lx - 2.6, y + 2.1);
      ctx.moveTo(rx + 2.6, y - 2.1); ctx.lineTo(rx - 1.8, y); ctx.lineTo(rx + 2.6, y + 2.1);
      ctx.stroke();
    } else if (mood === 'hurt') {
      ctx.lineWidth = 2;
      var s = 2.4;
      ctx.beginPath();
      ctx.moveTo(lx - s, y - s); ctx.lineTo(lx + s, y + s);
      ctx.moveTo(lx + s, y - s); ctx.lineTo(lx - s, y + s);
      ctx.moveTo(rx - s, y - s); ctx.lineTo(rx + s, y + s);
      ctx.moveTo(rx + s, y - s); ctx.lineTo(rx - s, y + s);
      ctx.stroke();
    } else if (blink) {
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(lx, y + 1.2, 2.7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, y + 1.2, 2.7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (chillIdle && mood === 'idle') {
      // Chill zen half-lidded capybara eyes (super iconic & cute)
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(lx, y + 0.6, 2.7, 2.0, 0, 0, Math.PI * 2);
      ctx.ellipse(rx, y + 0.6, 2.7, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(lx - 0.8, y, 0.9, 0, Math.PI * 2);
      ctx.arc(rx - 0.8, y, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx - 3.3, y - 1.2); ctx.lineTo(lx + 3.1, y - 1.2);
      ctx.moveTo(rx - 3.1, y - 1.2); ctx.lineTo(rx + 3.3, y - 1.2);
      ctx.stroke();
    } else {
      var r = (mood === 'jump' || mood === 'dash' || mood === 'perfect') ? 3.5 : 3.1;
      var xs = [lx, rx];
      for (var i = 0; i < 2; i += 1) {
        var ex = xs[i];
        var eg = ctx.createLinearGradient(ex, y - r, ex, y + r);
        eg.addColorStop(0, topIris || INK);
        eg.addColorStop(1, botIris || topIris || '#5B3E52');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, y, r, 0, Math.PI * 2);
        ctx.fill();

        // Lower glossy crescent highlight
        if (botIris) {
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(ex, y + r * 0.42, r * 0.42, 0, Math.PI);
          ctx.fill();
        }
        // Main top-left catchlight
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - r * 0.34, y - r * 0.34, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        // Micro sparkle dot
        ctx.beginPath();
        ctx.arc(ex + r * 0.34, y + r * 0.25, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Expressive little chubby arms that react to charge, jump, and perfect!
  function drawPaws(ctx, fillCol, mood, t, bodyW) {
    ctx.save();
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    var leftAng = 0.35;
    var rightAng = -0.35;
    var ly = -12;
    var ry = -12;

    if (mood === 'jump' || mood === 'dash' || mood === 'perfect') {
      // Joyfully raised waving paws \o/
      leftAng = 2.25 + Math.sin(t * 14) * 0.22;
      rightAng = -2.25 - Math.sin(t * 14) * 0.22;
      ly = -16;
      ry = -16;
    } else if (mood === 'charge') {
      // Pressing down firmly to coil spring power
      leftAng = 0.75;
      rightAng = -0.75;
      ly = -9;
      ry = -9;
    } else {
      var sway = Math.sin(t * 3.4) * 0.1;
      leftAng = 0.4 + sway;
      rightAng = -0.4 - sway;
    }

    ctx.save();
    ctx.translate(-(bodyW - 1), ly);
    ctx.rotate(leftAng);
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 3.2, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(bodyW - 1, ry);
    ctx.rotate(rightAng);
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 3.2, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawStubbyFeet(ctx, fillCol, mood, vy) {
    ctx.save();
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    var air = mood === 'jump' || mood === 'dash';
    var kick = air ? Math.max(-0.4, Math.min(0.4, vy * 0.00055)) : 0;
    ctx.beginPath();
    ctx.ellipse(-6.5, -2 + (air ? 1.5 : 0), 4.6, 3.0, -0.15 + kick, 0, Math.PI * 2);
    ctx.ellipse(6.5, -2 + (air ? 1.5 : 0), 4.6, 3.0, 0.15 - kick, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawSweatDrop(ctx, x, y) {
    ctx.save();
    var g = ctx.createLinearGradient(x, y - 5, x, y + 4);
    g.addColorStop(0, '#BAE6FD');
    g.addColorStop(1, '#38BDF8');
    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y - 5.5);
    ctx.quadraticCurveTo(x + 3.8, y, x, y + 3.6);
    ctx.quadraticCurveTo(x - 3.8, y, x, y - 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ===== High-Craft Chibi Mascot Renderer (origin at feet (0,0)) =====
  function drawMascot(ctx, charId, opts) {
    var o = opts || {};
    var mood = o.mood || 'idle';
    var t = Number(o.time) || 0;
    var vy = Number(o.vy) || 0;
    var scaleX = Number(o.scaleX) || 1;
    var scaleY = Number(o.scaleY) || 1;
    var streak = Number(o.streak) || 0;
    var blink = mood === 'idle' && (Math.floor(t * 1.15) % 6 === 0) && ((t * 1.15) % 1 < 0.12);
    var breathe = mood === 'idle' ? Math.sin(t * 3.4) * 0.032 : 0;
    var earPhysics = Math.max(-0.55, Math.min(0.55, -vy * 0.00075)) + Math.sin(t * 4.5) * 0.06;
    var airTilt = (mood === 'jump' || mood === 'dash') ? Math.max(-0.2, Math.min(0.18, vy * 0.00032)) : 0;

    ctx.save();
    ctx.rotate(airTilt);
    ctx.scale(scaleX * (1 + breathe), scaleY * (1 - breathe));

    if (charId === 'ragdoll') {
      // 🐱 脆皮布偶猫 — plush cloud-pear body, silky cocoa ear tips, sapphire eyes, pink silk ribbon
      // Fluffy swaying tail
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11, -7);
      ctx.bezierCurveTo(-22, -10, -24, -22 + Math.sin(t * 5.2) * 3, -15, -24 + Math.sin(t * 5.2) * 2.5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8.4;
      ctx.stroke();
      ctx.strokeStyle = '#9C7865';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      drawStubbyFeet(ctx, '#FFF8F0', mood, vy);

      // Soft triangular cat ears (behind head)
      ctx.save();
      var earSides = [-1, 1];
      for (var ei = 0; ei < 2; ei += 1) {
        var dir = earSides[ei];
        ctx.save();
        ctx.translate(dir * 9.5, -28);
        ctx.rotate(dir * (0.22 - earPhysics * 0.25));
        ctx.beginPath();
        ctx.moveTo(-5, 2);
        ctx.quadraticCurveTo(0, -13, 5, 2);
        ctx.closePath();
        var eg = ctx.createLinearGradient(0, -12, 0, 2);
        eg.addColorStop(0, '#7D5B4B');
        eg.addColorStop(0.65, '#B38E79');
        eg.addColorStop(1, '#FFF8F0');
        ctx.fillStyle = eg;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Pink inner velvet
        ctx.fillStyle = '#FFB6CC';
        ctx.beginPath();
        ctx.moveTo(-2.5, 0.5);
        ctx.quadraticCurveTo(0, -7.5, 2.5, 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      fillShadedMochi(ctx, 13.5, 15.2, 32, '#FFFFFF', '#FFF8F0', '#EFE2D6', 0.55);

      // Soft Ragdoll cocoa face mask (delicate butterfly shading)
      ctx.fillStyle = 'rgba(138, 102, 84, 0.2)';
      ctx.beginPath();
      ctx.ellipse(-6.2, -20.5, 5.8, 4.4, -0.2, 0, Math.PI * 2);
      ctx.ellipse(6.8, -20.5, 5.8, 4.4, 0.2, 0, Math.PI * 2);
      ctx.fill();

      drawPaws(ctx, '#FFF8F0', mood, t, 14.5);
      drawSoftBlush(ctx, -8.5, -16.8, 9.5, -16.8, 4.8);
      drawKawaiiEyes(ctx, -4.8, 5.8, -20.8, mood, blink, '#1D4ED8', '#60A5FA', false);

      // Tiny pink nose + cute :3 mouth
      ctx.fillStyle = '#FF7DA0';
      ctx.beginPath();
      ctx.ellipse(0.6, -18, 1.8, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(-1.1, -16.2, 1.9, 0.1, Math.PI - 0.1);
      ctx.arc(2.4, -16.2, 1.9, 0.1, Math.PI - 0.1);
      ctx.stroke();

      // Satin pink neck ribbon bow with twin tails
      ctx.save();
      ctx.translate(0.5, -10);
      ctx.fillStyle = '#FF5C8D';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-1, 1); ctx.lineTo(-4.5, 6.5); ctx.lineTo(-1.2, 5.5); ctx.closePath();
      ctx.moveTo(1, 1); ctx.lineTo(4.5, 6.5); ctx.lineTo(1.2, 5.5); ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-4, 0, 4.2, 2.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(4, 0, 4.2, 2.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

    } else if (charId === 'shiba') {
      // 🐶 准点小柴犬 — plump golden mochi, heart cream face, curled tail, fluttering red scarf!
      // Curled fluffy cinnamon-roll tail
      ctx.save();
      ctx.translate(-14, -12 + Math.sin(t * 8) * 1.4);
      ctx.fillStyle = '#F5A644';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFF5E1';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0.5, 0, 2.5, 0.3, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();

      drawStubbyFeet(ctx, '#FFF4E0', mood, vy);

      // Perked Shiba ears
      var sDirs = [-1, 1];
      for (var si = 0; si < 2; si += 1) {
        var sd = sDirs[si];
        ctx.save();
        ctx.translate(sd * 9.5, -28);
        ctx.rotate(sd * (0.2 - earPhysics * 0.22));
        ctx.beginPath();
        ctx.moveTo(-5.2, 2);
        ctx.quadraticCurveTo(0, -12.5, 5.2, 2);
        ctx.closePath();
        ctx.fillStyle = '#F3A13E';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = '#FFE6C9';
        ctx.beginPath();
        ctx.moveTo(-2.6, 0.5);
        ctx.quadraticCurveTo(0, -7, 2.6, 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      fillShadedMochi(ctx, 14, 16, 32, '#FFC46B', '#F5A13E', '#DF8328', 0.34);

      // Iconic Shiba heart-shaped cream cheek & belly mask
      ctx.save();
      mochiBodyPath(ctx, 14, 16, 32);
      ctx.clip();
      ctx.fillStyle = '#FFF7EA';
      ctx.beginPath();
      ctx.ellipse(-4.5, -14, 7.5, 6.2, 0.15, 0, Math.PI * 2);
      ctx.ellipse(5.5, -14, 7.5, 6.2, -0.15, 0, Math.PI * 2);
      ctx.ellipse(0.5, -7, 11.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      mochiBodyPath(ctx, 14, 16, 32);
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // White Shiba eyebrow dots
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.ellipse(-4.6, -25.8, 2.4, 1.5, -0.15, 0, Math.PI * 2);
      ctx.ellipse(6, -25.8, 2.4, 1.5, 0.15, 0, Math.PI * 2);
      ctx.fill();

      drawPaws(ctx, '#FFF4E0', mood, t, 15);
      drawSoftBlush(ctx, -9, -17.2, 10, -17.2, 4.8);
      drawKawaiiEyes(ctx, -4.4, 6, -20.8, mood, blink, '#3A2630', '#704436', false);

      // Glossy button nose & happy smile
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(1, -18.2, 2.5, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(1, -15.8, 2.9, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Fluttering knitted red "准点下班" scarf!
      ctx.save();
      var flutter = Math.sin(t * 9) * 2.2 - vy * 0.008;
      ctx.fillStyle = '#FF385C';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -9.5);
      ctx.quadraticCurveTo(-16, -7 + flutter * 0.6, -21, -3 + flutter);
      ctx.lineTo(-18, 1 + flutter);
      ctx.quadraticCurveTo(-12, -3.5, -5.5, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, -12.5, -12.2, 25, 5.4, 2.7);
      ctx.fill();
      ctx.stroke();
      // Gold stripe detail on scarf
      ctx.fillStyle = '#FFE066';
      ctx.fillRect(-4, -11.4, 2.2, 3.8);
      ctx.fillRect(3, -11.4, 2.2, 3.8);
      ctx.restore();

    } else if (charId === 'panda') {
      // 🐼 熬夜大熊猫 — ultra-plump steamed-bun panda with emerald bamboo leaf
      drawStubbyFeet(ctx, '#3A2630', mood, vy);

      // Round plush charcoal ears
      ctx.fillStyle = '#362A38';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(-10.5, -30.5, 5.4, 0, Math.PI * 2);
      ctx.arc(10.5, -30.5, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      fillShadedMochi(ctx, 14.2, 16.2, 32, '#FFFFFF', '#FAF8FC', '#E6E1ED', 0.5);

      // Soft charcoal shoulder sweater band
      ctx.save();
      mochiBodyPath(ctx, 14.2, 16.2, 32);
      ctx.clip();
      ctx.fillStyle = '#362A38';
      ctx.beginPath();
      ctx.ellipse(0, -10.5, 19, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      mochiBodyPath(ctx, 14.2, 16.2, 32);
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Cute tilted panda eye patches
      ctx.fillStyle = '#362A38';
      ctx.beginPath();
      ctx.ellipse(-5.4, -20.6, 5.1, 4.1, -0.25, 0, Math.PI * 2);
      ctx.ellipse(6.4, -20.6, 5.1, 4.1, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Sparkling bright eyes inside dark patches
      if (mood === 'charge') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-7.2, -22); ctx.lineTo(-3.8, -20.5); ctx.lineTo(-7.2, -19);
        ctx.moveTo(8.2, -22); ctx.lineTo(4.8, -20.5); ctx.lineTo(8.2, -19);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-4.8, -21, 2.0, 0, Math.PI * 2);
        ctx.arc(5.8, -21, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#A7F3D0';
        ctx.beginPath();
        ctx.arc(-3.6, -19.6, 0.85, 0, Math.PI * 2);
        ctx.arc(7.0, -19.6, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      drawPaws(ctx, '#362A38', mood, t, 15.2);
      drawSoftBlush(ctx, -9.8, -16.5, 10.8, -16.5, 4.5);

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0.6, -17.6, 2.2, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fresh emerald bamboo shoot with twin leaves!
      drawLeaf(ctx, 8.8, -15.2, 5.5, -0.35 + Math.sin(t * 4) * 0.1, '#22C55E');
      drawLeaf(ctx, 11.2, -12.5, 3.8, 0.35, '#4ADE80');

    } else if (charId === 'bunny') {
      // 🐰 奶茶垂耳兔 — marshmallow silhouette, physics-driven velvet lop ears, rose satin bow!
      drawStubbyFeet(ctx, '#FFE4EE', mood, vy);

      // Physics-driven plush lop ears (sweep gracefully with vy!)
      var bDirs = [-1, 1];
      for (var bi = 0; bi < 2; bi += 1) {
        var bd = bDirs[bi];
        ctx.save();
        ctx.translate(bd * 12, -27);
        ctx.rotate(bd * (0.28 + earPhysics));
        var earG = ctx.createLinearGradient(0, 0, 0, 19);
        earG.addColorStop(0, '#FFFFFF');
        earG.addColorStop(1, '#FFE8F0');
        ctx.fillStyle = earG;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 9.5, 4.8, 9.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFB3CC';
        ctx.beginPath();
        ctx.ellipse(0, 10.5, 2.4, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      fillShadedMochi(ctx, 13.2, 14.8, 32, '#FFFFFF', '#FFF8FB', '#F7DCE7', 0.6);
      drawPaws(ctx, '#FFF8FB', mood, t, 14);
      drawSoftBlush(ctx, -7.8, -17.4, 8.8, -17.4, 5.2, 'rgba(255, 110, 160, 0.55)');
      drawKawaiiEyes(ctx, -4.4, 5.4, -21, mood, blink, '#581C46', '#EC4899', false);

      // Sweet bunny nose + Y mouth
      ctx.fillStyle = '#FF759F';
      ctx.beginPath();
      ctx.arc(0.5, -18.2, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(0.5, -16.8); ctx.lineTo(-1.8, -14.8);
      ctx.moveTo(0.5, -16.8); ctx.lineTo(2.8, -14.8);
      ctx.stroke();

      // Satin rose head-bow + golden pearl
      ctx.save();
      ctx.translate(0.5, -33.2);
      ctx.fillStyle = '#FF5C93';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-5, 0, 5.2, 3.2, -0.22, 0, Math.PI * 2);
      ctx.ellipse(5, 0, 5.2, 3.2, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

    } else if (charId === 'frog') {
      // 🐸 暴富小青蛙 — plump matcha jelly dumpling, oversized sparkly dome eyes, gleaming 3D gold ingot!
      drawStubbyFeet(ctx, '#4ADE80', mood, vy);

      fillShadedMochi(ctx, 14.5, 16.5, 29.5, '#A7F3B5', '#5EE38A', '#2EC46A', 0.45);

      // Creamy lotus belly
      ctx.fillStyle = '#FEFCE8';
      ctx.beginPath();
      ctx.ellipse(0, -10, 10.5, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Raised shiny frog eye domes
      var domeG = ctx.createLinearGradient(0, -37, 0, -25);
      domeG.addColorStop(0, '#A7F3B5');
      domeG.addColorStop(1, '#5EE38A');
      ctx.fillStyle = domeG;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(-7.6, -29.8, 6.4, 0, Math.PI * 2);
      ctx.arc(7.6, -29.8, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawKawaiiEyes(ctx, -7.6, 7.6, -29.8, mood, blink, '#1E293B', '#10B981', false);
      drawPaws(ctx, '#5EE38A', mood, t, 15.6);
      drawSoftBlush(ctx, -10.5, -19.8, 10.5, -19.8, 5, 'rgba(255, 118, 148, 0.58)');

      // Big sunny frog smile
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -20.5, 5.8, 0.14, Math.PI - 0.14);
      ctx.stroke();

      // Gleaming 3D Golden Yuanbao Ingot hovering gently on head!
      ctx.save();
      var ingotFloat = (mood === 'jump' || mood === 'dash') ? -2.8 : Math.sin(t * 4.5) * 0.8;
      ctx.translate(0, -35.8 + ingotFloat);
      var goldG = ctx.createLinearGradient(0, -6, 0, 3);
      goldG.addColorStop(0, '#FEF08A');
      goldG.addColorStop(0.5, '#FACC15');
      goldG.addColorStop(1, '#D97706');
      ctx.fillStyle = goldG;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -2.6, 3.2, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-7.2, -3.2);
      ctx.quadraticCurveTo(0, 0.8, 7.2, -3.2);
      ctx.lineTo(4.8, 2.2);
      ctx.lineTo(-4.8, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawStar(ctx, 6.5, -6, 3.2, 1.2, '#FEF08A');
      ctx.restore();

    } else {
      // 🍊 默认：橘顶卡皮巴拉 — plush potato-mochi capybara with independent bouncing tangerine!
      drawStubbyFeet(ctx, '#9F6438', mood, vy);

      // Soft round caramel ears
      ctx.fillStyle = '#B57444';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-9.8, -30, 4.6, 0, Math.PI * 2);
      ctx.arc(9.8, -30, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E6B38B';
      ctx.beginPath();
      ctx.arc(-9.8, -30, 2.1, 0, Math.PI * 2);
      ctx.arc(9.8, -30, 2.1, 0, Math.PI * 2);
      ctx.fill();

      fillShadedMochi(ctx, 14.2, 16.2, 32, '#E6AF7C', '#CF8F5A', '#B1703E', 0.34);

      // Velvety warm-cream tummy
      ctx.fillStyle = '#F5D5B2';
      ctx.beginPath();
      ctx.ellipse(-0.5, -10.5, 10.2, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute plump oval capybara snout
      roundRect(ctx, -1, -23.5, 14.8, 10.6, 5.3);
      ctx.fillStyle = '#F6D8B8';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Signature tiny Y-nose
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8.8, -19.8); ctx.lineTo(8.8, -16.8);
      ctx.moveTo(8.8, -16.8); ctx.lineTo(6.9, -15.3);
      ctx.moveTo(8.8, -16.8); ctx.lineTo(10.7, -15.3);
      ctx.stroke();

      drawPaws(ctx, '#CF8F5A', mood, t, 15.2);
      drawSoftBlush(ctx, -8, -17.6, 6.2, -16.2, 4.8);
      drawKawaiiEyes(ctx, -5, 4.2, -22, mood, blink, INK, '#5C3A21', true);

      // Cute glossy red office tie (flutters slightly when jumping!)
      ctx.save();
      ctx.translate(-1.5, -13);
      ctx.rotate((mood === 'jump' ? 0.25 : 0) + Math.sin(t * 6) * 0.06);
      ctx.fillStyle = '#FF385C';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-2.4, 0); ctx.lineTo(2.4, 0); ctx.lineTo(3.2, 7.2); ctx.lineTo(0, 10); ctx.lineTo(-3.2, 7.2); ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Signature Plump Glossy Tangerine with spring lag on jump/landing!
      var tangLagY = Math.max(-5.5, Math.min(2.5, vy * 0.0065));
      ctx.save();
      ctx.translate(0, -35.8 + tangLagY + Math.sin(t * 4) * 0.6);
      var tg = ctx.createRadialGradient(-2, -2, 1, 0, 0, 6);
      tg.addColorStop(0, '#FFD166');
      tg.addColorStop(0.55, '#FF8C24');
      tg.addColorStop(1, '#E85D04');
      ctx.fillStyle = tg;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.6, 4.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glossy highlight + leaf
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-2, -1.6, 1.7, 1.0, -0.4, 0, Math.PI * 2);
      ctx.fill();
      drawLeaf(ctx, 2.8, -4.6, 3.6, -0.42, '#22C55E');
      ctx.restore();
    }

    // Dynamic emotional stickers
    if (mood === 'charge') {
      drawSweatDrop(ctx, -17.5, -28);
    }
    if (streak >= 2 || mood === 'dash' || mood === 'perfect') {
      drawStar(ctx, 17, -33, 5.8, 2.3, '#FFE066', INK);
      drawStar(ctx, -17, -35, 4.2, 1.7, '#FF759F', INK);
    }

    ctx.restore();
  }

  // ===== 6 Character-Exclusive Takeoff / Airborne / Landing VFX Engine =====
  // Each character spawns bespoke particle shapes & shockwave rings!
  function spawnCharTakeoff(vfxList, ringList, charId, x, y, charge, reducedMotion) {
    var mult = reducedMotion ? 0.45 : 1;
    var power = 0.75 + Math.min(1, charge || 0.5) * 0.5;

    if (charId === 'ragdoll') {
      // 🐱 粉白小肉垫 + 爱心闪星
      ringList.push({ x: x, y: y, r: 6, maxR: 38 * power, color: '#FF85B3', style: 'paw', life: 0.38, maxLife: 0.38 });
      var c1 = Math.max(3, Math.round(9 * mult));
      for (var i1 = 0; i1 < c1; i1 += 1) {
        var a1 = -Math.PI * 0.15 - (Math.PI * 0.7 * i1) / Math.max(1, c1 - 1) + (Math.random() - 0.5) * 0.25;
        vfxList.push({
          kind: i1 % 2 === 0 ? 'heart' : 'star',
          x: x + (Math.random() - 0.5) * 14, y: y - 4,
          vx: Math.cos(a1) * (65 + Math.random() * 65), vy: Math.sin(a1) * (65 + Math.random() * 55),
          size: 5 + Math.random() * 3.5, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 6,
          color: i1 % 3 === 0 ? '#93C5FD' : '#FF7BA3', gravity: 180, life: 0.55, maxLife: 0.55
        });
      }
    } else if (charId === 'shiba') {
      // 🐶 热血速度线 + 橙金火花爆裂
      ringList.push({ x: x, y: y, r: 8, maxR: 46 * power, color: '#FF385C', style: 'burst', life: 0.34, maxLife: 0.34 });
      var c2 = Math.max(4, Math.round(11 * mult));
      for (var i2 = 0; i2 < c2; i2 += 1) {
        var a2 = -Math.PI * 0.08 - (Math.PI * 0.84 * i2) / Math.max(1, c2 - 1);
        vfxList.push({
          kind: i2 % 3 === 0 ? 'star' : 'spark',
          x: x, y: y - 4,
          vx: Math.cos(a2) * (95 + Math.random() * 75), vy: Math.sin(a2) * (80 + Math.random() * 60),
          size: 6 + Math.random() * 4, rot: a2, vrot: 0,
          color: i2 % 2 === 0 ? '#FF385C' : '#FFB72B', gravity: 240, life: 0.45, maxLife: 0.45
        });
      }
    } else if (charId === 'panda') {
      // 🐼 翠绿竹叶旋风 + 提神星芒
      ringList.push({ x: x, y: y, r: 7, maxR: 42 * power, color: '#22C55E', style: 'double', life: 0.42, maxLife: 0.42 });
      var c3 = Math.max(4, Math.round(10 * mult));
      for (var i3 = 0; i3 < c3; i3 += 1) {
        var a3 = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
        vfxList.push({
          kind: i3 % 3 === 0 ? 'star' : 'leaf',
          x: x + (Math.random() - 0.5) * 16, y: y - 4,
          vx: Math.cos(a3) * (60 + Math.random() * 65), vy: Math.sin(a3) * (70 + Math.random() * 50),
          size: 5.5 + Math.random() * 3, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 9,
          color: i3 % 2 === 0 ? '#22C55E' : '#4ADE80', gravity: 135, life: 0.65, maxLife: 0.65
        });
      }
    } else if (charId === 'bunny') {
      // 🐰 Q弹黑糖波霸珍珠 + 草莓奶盖泡泡
      ringList.push({ x: x, y: y, r: 6, maxR: 40 * power, color: '#F472B6', style: 'milk', life: 0.4, maxLife: 0.4 });
      var c4 = Math.max(4, Math.round(11 * mult));
      for (var i4 = 0; i4 < c4; i4 += 1) {
        var a4 = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
        vfxList.push({
          kind: i4 % 2 === 0 ? 'boba' : 'bubble',
          x: x + (Math.random() - 0.5) * 14, y: y - 3,
          vx: Math.cos(a4) * (65 + Math.random() * 60), vy: Math.sin(a4) * (75 + Math.random() * 55),
          size: 3.8 + Math.random() * 2.8, rot: 0, vrot: 0,
          color: i4 % 2 === 0 ? '#4A2511' : '#FBCFE8', gravity: 280, life: 0.56, maxLife: 0.56
        });
      }
    } else if (charId === 'frog') {
      // 🐸 荷叶涟漪 + 漫天金币星光
      ringList.push({ x: x, y: y, r: 8, maxR: 48 * power, color: '#FACC15', style: 'double', life: 0.42, maxLife: 0.42 });
      var c5 = Math.max(4, Math.round(11 * mult));
      for (var i5 = 0; i5 < c5; i5 += 1) {
        var a5 = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
        vfxList.push({
          kind: i5 % 2 === 0 ? 'coin' : 'star',
          x: x + (Math.random() - 0.5) * 14, y: y - 4,
          vx: Math.cos(a5) * (75 + Math.random() * 65), vy: Math.sin(a5) * (85 + Math.random() * 65),
          size: 5.5 + Math.random() * 2.5, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 10,
          color: i5 % 3 === 0 ? '#4ADE80' : '#FACC15', gravity: 300, life: 0.62, maxLife: 0.62
        });
      }
    } else {
      // 🍊 卡皮巴拉：温泉水雾波纹 + 橘瓣与橘叶飞散
      ringList.push({ x: x, y: y, r: 7, maxR: 42 * power, color: '#FF922B', style: 'water', life: 0.4, maxLife: 0.4 });
      var c0 = Math.max(4, Math.round(10 * mult));
      for (var i0 = 0; i0 < c0; i0 += 1) {
        var a0 = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
        vfxList.push({
          kind: i0 % 3 === 0 ? 'leaf' : 'bubble',
          x: x + (Math.random() - 0.5) * 14, y: y - 4,
          vx: Math.cos(a0) * (65 + Math.random() * 55), vy: Math.sin(a0) * (68 + Math.random() * 55),
          size: 4.5 + Math.random() * 3, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 7,
          color: i0 % 3 === 0 ? '#22C55E' : (i0 % 2 === 0 ? '#FFA94D' : '#FFF3BF'), gravity: 220, life: 0.56, maxLife: 0.56
        });
      }
    }
  }

  function spawnCharAirTrail(vfxList, charId, x, y, reducedMotion) {
    if (reducedMotion && Math.random() > 0.35) return;
    var kind = 'bubble';
    var color = '#FFE0A3';
    var size = 3.5;
    if (charId === 'ragdoll') { kind = Math.random() < 0.5 ? 'heart' : 'star'; color = Math.random() < 0.5 ? '#FF85B3' : '#93C5FD'; size = 4.6; }
    else if (charId === 'shiba') { kind = 'spark'; color = Math.random() < 0.5 ? '#FF385C' : '#FFB72B'; size = 5; }
    else if (charId === 'panda') { kind = 'leaf'; color = '#34D399'; size = 4.8; }
    else if (charId === 'bunny') { kind = Math.random() < 0.45 ? 'boba' : 'bubble'; color = kind === 'boba' ? '#4A2511' : '#FBCFE8'; size = 3.6; }
    else if (charId === 'frog') { kind = Math.random() < 0.5 ? 'coin' : 'star'; color = '#FACC15'; size = 4.6; }
    else { kind = Math.random() < 0.35 ? 'leaf' : 'bubble'; color = kind === 'leaf' ? '#22C55E' : '#FFD166'; size = 3.8; }

    vfxList.push({
      kind: kind,
      x: x + (Math.random() - 0.5) * 10,
      y: y - 10 + (Math.random() - 0.5) * 10,
      vx: -25 + (Math.random() - 0.5) * 24,
      vy: 12 + (Math.random() - 0.5) * 20,
      size: size,
      rot: Math.random() * 6,
      vrot: (Math.random() - 0.5) * 8,
      color: color,
      gravity: 45,
      life: 0.38,
      maxLife: 0.38
    });
  }

  function spawnCharLanding(vfxList, ringList, charId, x, y, isPerfect, streak, reducedMotion) {
    var mult = (isPerfect ? 1.55 : 0.9) * (reducedMotion ? 0.5 : 1);
    var ringR = (isPerfect ? 58 + Math.min(28, (streak || 1) * 5) : 34);

    if (charId === 'ragdoll') {
      ringList.push({ x: x, y: y, r: 8, maxR: ringR, color: isPerfect ? '#FF4D8D' : '#FF9EBF', style: 'paw', life: 0.44, maxLife: 0.44 });
      // Floating cat paw stamp right at landing spot!
      vfxList.push({ kind: 'paw', x: x, y: y - 8, vx: 0, vy: -22, size: isPerfect ? 10 : 7.5, rot: 0, vrot: 0, color: '#FF7BA3', gravity: 0, life: 0.55, maxLife: 0.55 });
    } else if (charId === 'shiba') {
      ringList.push({ x: x, y: y, r: 10, maxR: ringR + 8, color: isPerfect ? '#FF385C' : '#F59E0B', style: 'burst', life: 0.4, maxLife: 0.4 });
    } else if (charId === 'panda') {
      ringList.push({ x: x, y: y, r: 8, maxR: ringR, color: isPerfect ? '#10B981' : '#34D399', style: 'double', life: 0.46, maxLife: 0.46 });
    } else if (charId === 'bunny') {
      ringList.push({ x: x, y: y, r: 8, maxR: ringR, color: isPerfect ? '#EC4899' : '#F9A8D4', style: 'milk', life: 0.44, maxLife: 0.44 });
    } else if (charId === 'frog') {
      ringList.push({ x: x, y: y, r: 10, maxR: ringR + 10, color: isPerfect ? '#FACC15' : '#4ADE80', style: 'double', life: 0.46, maxLife: 0.46 });
    } else {
      ringList.push({ x: x, y: y, r: 8, maxR: ringR, color: isPerfect ? '#FF922B' : '#FDBA74', style: 'water', life: 0.44, maxLife: 0.44 });
    }

    // Horizontal dust & themed celebration splash!
    var count = Math.max(4, Math.round(10 * mult));
    for (var i = 0; i < count; i += 1) {
      var side = i % 2 === 0 ? -1 : 1;
      var spdX = side * (45 + Math.random() * (isPerfect ? 115 : 70));
      var spdY = -(35 + Math.random() * (isPerfect ? 115 : 65));
      var kind = 'bubble';
      var col = '#FFE0A3';
      if (charId === 'ragdoll') { kind = i % 2 === 0 ? 'heart' : 'star'; col = i % 3 === 0 ? '#93C5FD' : '#FF7BA3'; }
      else if (charId === 'shiba') { kind = i % 2 === 0 ? 'spark' : 'star'; col = i % 2 === 0 ? '#FF385C' : '#FFB72B'; }
      else if (charId === 'panda') { kind = i % 3 === 0 ? 'star' : 'leaf'; col = i % 2 === 0 ? '#22C55E' : '#4ADE80'; }
      else if (charId === 'bunny') { kind = i % 2 === 0 ? 'boba' : 'heart'; col = i % 2 === 0 ? '#4A2511' : '#FF759F'; }
      else if (charId === 'frog') { kind = i % 2 === 0 ? 'coin' : 'star'; col = i % 3 === 0 ? '#4ADE80' : '#FACC15'; }
      else { kind = i % 3 === 0 ? 'leaf' : 'bubble'; col = i % 3 === 0 ? '#22C55E' : '#FFA94D'; }

      vfxList.push({
        kind: kind,
        x: x + side * 6,
        y: y - 2,
        vx: spdX,
        vy: spdY,
        size: (isPerfect ? 5.5 : 4.2) + Math.random() * 2.5,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 9,
        color: col,
        gravity: 320,
        life: 0.5 + Math.random() * 0.25,
        maxLife: 0.75
      });
    }
  }

  function updateAndDrawVfx(ctx, vfxList, ringList, dt, camX, camY) {
    // 1. Expanding Rings (perspective-squashed ground ripples + burst halos)
    for (var ri = ringList.length - 1; ri >= 0; ri -= 1) {
      var rg = ringList[ri];
      rg.life -= dt;
      if (rg.life <= 0) { ringList.splice(ri, 1); continue; }
      var frac = 1 - rg.life / rg.maxLife;
      var rad = rg.r + (rg.maxR - rg.r) * (1 - Math.pow(1 - frac, 2));
      var rx = rg.x - camX;
      var ry = rg.y - camY;
      ctx.save();
      ctx.globalAlpha = (1 - frac) * 0.9;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(1.2, 3.6 * (1 - frac));
      // Ground perspective ellipse ripple
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad, rad * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (rg.style === 'double' || rg.style === 'water') {
        ctx.globalAlpha = (1 - frac) * 0.55;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rad * 0.65, rad * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (rg.style === 'burst') {
        // Radial anime speed ticks
        for (var k = 0; k < 8; k += 1) {
          var ang = (Math.PI * 2 * k) / 8;
          ctx.beginPath();
          ctx.moveTo(rx + Math.cos(ang) * rad * 0.78, ry + Math.sin(ang) * rad * 0.34);
          ctx.lineTo(rx + Math.cos(ang) * rad * 1.12, ry + Math.sin(ang) * rad * 0.48);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2. Bespoke Particles
    for (var i = vfxList.length - 1; i >= 0; i -= 1) {
      var pt = vfxList[i];
      pt.life -= dt;
      if (pt.life <= 0) { vfxList.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity || 0) * dt;
      pt.rot = (pt.rot || 0) + (pt.vrot || 0) * dt;

      var alpha = Math.min(1, (pt.life / pt.maxLife) * 1.35);
      var px = pt.x - camX;
      var py = pt.y - camY;
      ctx.save();
      ctx.globalAlpha = alpha;

      if (pt.kind === 'heart') {
        drawHeart(ctx, px, py, pt.size, pt.color);
      } else if (pt.kind === 'star') {
        drawStar(ctx, px, py, pt.size, pt.size * 0.42, pt.color);
      } else if (pt.kind === 'leaf') {
        drawLeaf(ctx, px, py, pt.size, pt.rot, pt.color);
      } else if (pt.kind === 'paw') {
        drawPawPrint(ctx, px, py, pt.size, pt.color);
      } else if (pt.kind === 'coin') {
        ctx.translate(px, py);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 0.9, pt.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(-1.4, -1.4, 2.8, 2.8);
      } else if (pt.kind === 'boba') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(px, py, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(px - pt.size * 0.3, py - pt.size * 0.3, pt.size * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'spark') {
        ctx.translate(px, py);
        ctx.rotate(Math.atan2(pt.vy, pt.vx));
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-pt.size, 0);
        ctx.lineTo(pt.size, 0);
        ctx.stroke();
      } else {
        // Glossy pastel bubble / droplet
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(px, py, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(px - pt.size * 0.28, py - pt.size * 0.28, pt.size * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ===== Illustrated Cute Platforms =====
  function drawCutePlatform(ctx, pl, sx, sy, tick, hasIce, hasTimedPie) {
    var shakeX = 0;
    var lim = pl.collapseLimit;
    if (hasTimedPie && pl.index >= 1) {
      lim = lim > 0 ? Math.min(lim, 1.8) : 1.8;
    }
    if (lim > 0 && pl.standTimer > 0) {
      var urg = pl.standTimer / lim;
      if (urg > 0.3) shakeX = Math.sin(tick * 1.6) * urg * 4;
    }

    var left = sx - pl.w * 0.5 + shakeX;
    var top = sy;
    var w = pl.w;
    var h = pl.h;

    ctx.fillStyle = 'rgba(58, 38, 48, 0.11)';
    roundRect(ctx, left + 6, top + h - 4, w - 12, 420, 6);
    ctx.fill();

    var bodyCol = '#E8B87D';
    var topCol = '#FCE2BA';
    var badge = '';

    if (pl.kind === 'gold') {
      bodyCol = '#F59E0B'; topCol = '#FEF08A'; badge = '👑+250';
    } else if (pl.kind === 'spring') {
      bodyCol = '#10B981'; topCol = '#A7F3D0'; badge = '弹簧';
    } else if (pl.kind === 'fragile') {
      bodyCol = '#D97706'; topCol = '#FDE68A'; badge = '画大饼';
    } else if (pl.kind === 'rest') {
      bodyCol = '#38BDF8'; topCol = '#E0F2FE'; badge = '休息站';
    } else if (pl.kind === 'boss') {
      bodyCol = '#FF385C'; topCol = '#FFE4EA'; badge = 'BOSS';
    } else if (pl.themeId === 'milktea') {
      bodyCol = '#F7A8C0'; topCol = '#FFE6EE';
    } else if (pl.themeId === 'parcel') {
      bodyCol = '#D79E63'; topCol = '#F3CFA2';
    } else if (pl.themeId === 'bed') {
      bodyCol = '#8EC0F8'; topCol = '#DCF0FF';
    }

    if (pl.kind === 'spring') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx - 12 + shakeX, top + h);
      ctx.lineTo(sx + 12 + shakeX, top + h + 5);
      ctx.lineTo(sx - 12 + shakeX, top + h + 10);
      ctx.lineTo(sx + 12 + shakeX, top + h + 14);
      ctx.stroke();
    }

    roundRect(ctx, left, top, w, h, 10);
    ctx.fillStyle = bodyCol;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    roundRect(ctx, left + 2, top + 2, w - 4, 11, 7);
    ctx.fillStyle = topCol;
    ctx.fill();

    if (pl.kind === 'normal' || pl.kind === 'moving') {
      if (pl.themeId === 'milktea') {
        ctx.fillStyle = '#4A2C2A';
        for (var b = 0; b < 4; b += 1) {
          ctx.beginPath();
          ctx.arc(left + 12 + b * ((w - 24) / 3), top + h - 6, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pl.themeId === 'parcel') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(sx - 9 + shakeX, top + 12, 18, h - 14);
      } else if (pl.themeId === 'bed') {
        roundRect(ctx, left + 5, top + 3, 14, 7, 3.5);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
    } else if (pl.kind === 'fragile') {
      ctx.fillStyle = '#92400E';
      ctx.fillRect(sx - 14 + shakeX, top + 15, 3, 2);
      ctx.fillRect(sx + 11 + shakeX, top + 17, 3, 2);
      if (pl.standTimer > 0.2) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 4 + shakeX, top + 4);
        ctx.lineTo(sx + 2 + shakeX, top + 13);
        ctx.lineTo(sx - 3 + shakeX, top + 22);
        ctx.stroke();
      }
    } else if (pl.kind === 'rest') {
      ctx.fillStyle = '#FFFFFF';
      for (var sc = 0; sc < 4; sc += 1) {
        ctx.beginPath();
        ctx.arc(left + 9 + sc * ((w - 18) / 3), top + 13, 4.5, 0, Math.PI);
        ctx.fill();
      }
    } else if (pl.kind === 'gold') {
      drawStar(ctx, left + 8, top - 6, 4.5, 1.8, '#FFE066');
      drawStar(ctx, left + w - 8, top - 4, 3.8, 1.5, '#FFFFFF');
    }

    if (hasIce) {
      roundRect(ctx, left + 3, top + 2, w - 6, 5, 3);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.88)';
      ctx.fill();
    }

    ctx.fillStyle = '#FF385C';
    ctx.beginPath();
    ctx.ellipse(sx + shakeX, top + 7, Math.max(5.5, w * 0.13), 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(sx + shakeX, top + 7, 2.2, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '900 10.5px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = pl.kind === 'boss' ? '#FFFFFF' : INK;
    var labelTxt = badge || (pl.index > 0 ? (pl.index + 'F') : 'START');
    ctx.fillText(labelTxt, sx + shakeX, top + 22);

    if (lim > 0 && pl.standTimer > 0) {
      var remain = Math.max(0, 1 - pl.standTimer / lim);
      roundRect(ctx, left + 4, top - 10, w - 8, 6, 3);
      ctx.fillStyle = INK;
      ctx.fill();
      roundRect(ctx, left + 5, top - 9, (w - 10) * remain, 4, 2);
      ctx.fillStyle = remain < 0.35 ? '#FF385C' : '#FFB72B';
      ctx.fill();
    }
  }

  function renderMascotPortrait(canvas, charId, opts) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var W = canvas.width;
    var H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W * 0.5, H * 0.84);
    var sc = Math.min(W, H) / 48;
    ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(58, 38, 48, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 14.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMascot(ctx, charId, opts || { mood: 'idle', time: 0.4 });
    ctx.restore();
  }

  global.BungeeArt = {
    INK: INK,
    roundRect: roundRect,
    drawStar: drawStar,
    drawMascot: drawMascot,
    drawCutePlatform: drawCutePlatform,
    renderMascotPortrait: renderMascotPortrait,
    spawnCharTakeoff: spawnCharTakeoff,
    spawnCharAirTrail: spawnCharAirTrail,
    spawnCharLanding: spawnCharLanding,
    updateAndDrawVfx: updateAndDrawVfx
  };
}(window));
