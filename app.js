/* 《下班蹦极：躲锅大作战》Canvas 2D 软萌渲染 + 实时首页舞台 + 积分角色商店 (Pure Web H5) */
(function (global) {
  'use strict';

  var E = global.BungeeEngine;
  var ART = global.BungeeArt;
  var PLAT = global.PlatformBridge;
  var PROFILE_KEY = 'bungee_dodge_profile_v1';

  var LOGICAL_W = 360;
  var LOGICAL_H = 560;

  var state = {
    screen: 'home',
    diffId: 'standard',
    profile: E.defaultProfile(),
    run: null,
    driver: E.createLoopDriver(),
    rafId: 0,
    homeRafId: 0,
    homeAnimT: 0,
    homeHopVy: 0,
    homeHopY: 0,
    homeWasAir: false,
    homeMoodTimer: 0,
    homeVfx: [],
    homeRings: [],
    shopRafId: 0,
    shopCharId: 'capybara',
    shopAnimT: 0,
    shopHopY: 0,
    shopHopVy: 0,
    shopWasAir: false,
    shopAutoTimer: 0,
    shopScaleX: 1,
    shopScaleY: 1,
    shopVfx: [],
    shopRings: [],
    trailTimer: 0,
    lastFrameTs: 0,
    shakeT: 0,
    particles: [],
    floats: [],
    rings: [],
    windStreaks: [],
    lastPosterUrl: '',
    toastTimer: 0
  };

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2400);
  }

  function getSelectedChar() {
    var id = state.profile.selectedChar || 'capybara';
    return E.CHARACTER_MAP[id] || E.CHARACTERS[0];
  }

  function switchScreen(name) {
    state.screen = name;
    var map = { home: 'screen-home', play: 'screen-play', result: 'screen-result' };
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i += 1) {
      var el = $(map[keys[i]]);
      if (el) {
        if (keys[i] === name) el.classList.add('is-active');
        else el.classList.remove('is-active');
      }
    }
    if (name === 'play') {
      stopHomeLoop();
      resizeCanvas();
      startLoop();
    } else if (name === 'home') {
      stopLoop();
      resizeHomeCanvas();
      startHomeLoop();
    } else {
      stopLoop();
      stopHomeLoop();
    }
  }

  function resizeCanvas() {
    var wrap = $('stage-wrap');
    var canvas = $('game-canvas');
    if (!wrap || !canvas) return;
    var rect = wrap.getBoundingClientRect();
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var w = Math.max(280, Math.floor(rect.width));
    var h = Math.max(320, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }

  function resizeHomeCanvas() {
    var canvas = $('home-canvas');
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
  }

  function updateHomeMeta() {
    var p = state.profile;
    var ch = getSelectedChar();
    $('home-coins').textContent = '🪙 ' + (p.coins || 0) + ' 摸鱼币';
    $('home-best-badge').textContent = '最高 ' + p.bestFloor + ' 层 · ' + p.bestScore + '分';
    $('home-char-name').textContent = ch.name;
    $('home-char-role').textContent = ch.role + ' · 点我互动';

    var ownedCount = Object.keys(p.unlockedChars || { capybara: true }).length;
    $('home-char-count').textContent = ownedCount + '/' + E.CHARACTERS.length;
    $('char-red-dot').hidden = !E.hasAffordableLockedChar(p);

    var unlocked = Object.keys(p.unlockedPerks).length + Object.keys(p.unlockedCurses).length;
    $('codex-count').textContent = unlocked + '/' + (E.PERKS.length + E.CURSES.length);
    $('btn-sound-home').textContent = p.soundEnabled ? '🔊 音效' : '🔇 静音';
    $('btn-sound').textContent = p.soundEnabled ? '🔊' : '🔇';
    $('btn-motion-home').textContent = p.reducedMotion ? '🧊 省电' : '✨ 动效';
    var daily = E.getDailySeedInfo();
    $('daily-date-tag').textContent = daily.dateStr.slice(5) + ' #' + daily.seedCode;
  }

  function persistProfile() {
    PLAT.setLocalData(PROFILE_KEY, state.profile);
  }

  // ===== Live Animated Home Stage =====
  function renderHomeStage(dt) {
    var canvas = $('home-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    state.homeAnimT += dt;
    if (state.homeMoodTimer > 0) state.homeMoodTimer = Math.max(0, state.homeMoodTimer - dt);
    var ch = getSelectedChar();
    if (state.homeHopY < 0 || state.homeHopVy !== 0) {
      state.homeWasAir = true;
      state.homeHopVy += 960 * dt;
      state.homeHopY += state.homeHopVy * dt;
      if (Math.random() < 0.45) {
        ART.spawnCharAirTrail(state.homeVfx, ch.id, 160, (canvas.height / (canvas.width / 320)) - 40 + state.homeHopY, state.profile.reducedMotion);
      }
      if (state.homeHopY >= 0) {
        state.homeHopY = 0;
        state.homeHopVy = 0;
        if (state.homeWasAir) {
          state.homeWasAir = false;
          var landY = (canvas.height / (canvas.width / 320)) - 40;
          ART.spawnCharLanding(state.homeVfx, state.homeRings, ch.id, 160, landY, true, 2, state.profile.reducedMotion);
        }
      }
    }

    var LW = 320;
    var scale = canvas.width / LW;
    var LH = canvas.height / scale;

    ctx.save();
    ctx.scale(scale, scale);

    var grad = ctx.createLinearGradient(0, 0, 0, LH);
    grad.addColorStop(0, '#FFA085');
    grad.addColorStop(0.55, '#FFD9A8');
    grad.addColorStop(1, '#FFF5E1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LW, LH);

    ctx.fillStyle = 'rgba(255, 252, 232, 0.85)';
    ctx.beginPath();
    ctx.arc(266, Math.min(46, LH * 0.25), 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    var c1x = ((state.homeAnimT * 14) % (LW + 70)) - 35;
    var c2x = ((state.homeAnimT * 10 + 170) % (LW + 70)) - 35;
    ART.roundRect(ctx, c1x, LH * 0.14, 48, 13, 6.5); ctx.fill();
    ART.roundRect(ctx, c2x, LH * 0.28, 38, 11, 5.5); ctx.fill();

    var panX = LW + 30 - ((state.homeAnimT * 46) % (LW + 90));
    var panY = LH * 0.24 + Math.sin(state.homeAnimT * 3.5) * 6;
    ctx.save();
    ctx.translate(panX, panY);
    ctx.rotate(state.homeAnimT * 4.5);
    ctx.fillStyle = '#4B5563';
    ctx.strokeStyle = ART.INK;
    ctx.lineWidth = 1.6;
    ART.roundRect(ctx, 8, -2.5, 10, 5, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2D243B';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFB72B'; ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('锅', 0, 3.5);
    ctx.restore();

    var baseY = LH - 34;
    var pLeft = { index: 0, kind: 'normal', themeId: 'desk', w: 72, h: 24, standTimer: 0, collapseLimit: 0 };
    var pMid = { index: 1, kind: 'normal', themeId: 'milktea', w: 86, h: 26, standTimer: 0, collapseLimit: 0 };
    var pRight = { index: 2, kind: 'gold', themeId: 'gold', w: 66, h: 22, standTimer: 0, collapseLimit: 0 };
    ART.drawCutePlatform(ctx, pLeft, 54, baseY + 4, state.homeAnimT * 60, false, false);
    ART.drawCutePlatform(ctx, pMid, 160, baseY - 6, state.homeAnimT * 60, false, false);
    ART.drawCutePlatform(ctx, pRight, 268, baseY - 14 + Math.sin(state.homeAnimT * 2.5) * 3, state.homeAnimT * 60, false, false);

    ctx.save();
    ctx.strokeStyle = 'rgba(45, 36, 59, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(160, baseY - 26);
    ctx.quadraticCurveTo(214, baseY - 76, 268, baseY - 24);
    ctx.stroke();
    ctx.restore();

    var heroScale = 1.48;
    ctx.save();
    ctx.translate(160, baseY - 6 + state.homeHopY);
    ctx.scale(heroScale, heroScale);
    if (state.homeHopY >= -1) {
      ctx.fillStyle = 'rgba(58, 38, 48, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    var mood = state.homeHopY < -2 ? 'jump' : (state.homeMoodTimer > 0 ? 'perfect' : 'idle');
    ART.drawMascot(ctx, ch.id, {
      mood: mood,
      time: state.homeAnimT,
      vy: state.homeHopVy,
      streak: state.homeMoodTimer > 0 ? 3 : 0
    });
    ctx.restore();

    ART.updateAndDrawVfx(ctx, state.homeVfx, state.homeRings, dt, 0, 0);
    ctx.restore();
  }

  function homeTick(ts) {
    if (state.screen !== 'home') return;
    if (!state.lastFrameTs) state.lastFrameTs = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - state.lastFrameTs) / 1000));
    state.lastFrameTs = ts;
    renderHomeStage(dt);
    state.homeRafId = global.requestAnimationFrame(homeTick);
  }

  function startHomeLoop() {
    stopHomeLoop();
    state.lastFrameTs = 0;
    state.homeRafId = global.requestAnimationFrame(homeTick);
  }

  function stopHomeLoop() {
    if (state.homeRafId) {
      global.cancelAnimationFrame(state.homeRafId);
      state.homeRafId = 0;
    }
  }

  // ===== Character Points Exchange Shop Modal + Live VFX Showcase =====
  function triggerShopPreviewJump(charId) {
    if (charId && E.CHARACTER_MAP[charId]) state.shopCharId = charId;
    var ch = E.CHARACTER_MAP[state.shopCharId] || E.CHARACTERS[0];
    $('shop-prev-name').textContent = ch.name;
    $('shop-prev-vfx').textContent = ch.vfxDesc || ch.role;
    state.shopHopY = -1;
    state.shopHopVy = -220;
    state.shopWasAir = true;
    state.shopScaleX = 0.78;
    state.shopScaleY = 1.24;
    state.shopAutoTimer = 1.65;
    ART.spawnCharTakeoff(state.shopVfx, state.shopRings, ch.id, 160, 88, 0.85, state.profile.reducedMotion);
    PLAT.sfx.jump(0.55);
  }

  function renderShopPreview(dt) {
    var cv = $('shop-preview-canvas');
    if (!cv || $('modal-chars').hidden) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    state.shopAnimT += dt;
    state.shopAutoTimer -= dt;
    state.shopScaleX += (1 - state.shopScaleX) * 0.18;
    state.shopScaleY += (1 - state.shopScaleY) * 0.18;

    if (state.shopHopY < 0 || state.shopHopVy !== 0) {
      state.shopHopVy += 960 * dt;
      state.shopHopY += state.shopHopVy * dt;
      if (Math.random() < 0.55) {
        ART.spawnCharAirTrail(state.shopVfx, state.shopCharId, 160, 88 + state.shopHopY, state.profile.reducedMotion);
      }
      if (state.shopHopY >= 0) {
        state.shopHopY = 0;
        state.shopHopVy = 0;
        if (state.shopWasAir) {
          state.shopWasAir = false;
          state.shopScaleX = 1.26;
          state.shopScaleY = 0.76;
          ART.spawnCharLanding(state.shopVfx, state.shopRings, state.shopCharId, 160, 88, true, 3, state.profile.reducedMotion);
        }
      }
    } else if (state.shopAutoTimer <= 0) {
      triggerShopPreviewJump(state.shopCharId);
    }

    var LW = 320;
    var LH = 106;
    ctx.save();
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.scale(cv.width / LW, cv.height / LH);

    var g = ctx.createLinearGradient(0, 0, 0, LH);
    g.addColorStop(0, '#FFB59E');
    g.addColorStop(0.65, '#FFE4BA');
    g.addColorStop(1, '#FFF7E8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LW, LH);

    var ped = { index: 1, kind: 'normal', themeId: 'milktea', w: 120, h: 22, standTimer: 0, collapseLimit: 0 };
    ART.drawCutePlatform(ctx, ped, 160, 88, state.shopAnimT * 60, false, false);

    ctx.save();
    ctx.translate(160, 88 + state.shopHopY);
    ctx.scale(1.16, 1.16);
    var mMood = state.shopHopY < -2 ? 'jump' : (state.shopAutoTimer < 0.45 ? 'charge' : 'perfect');
    ART.drawMascot(ctx, state.shopCharId, {
      mood: mMood,
      time: state.shopAnimT,
      vy: state.shopHopVy,
      scaleX: state.shopScaleX,
      scaleY: state.shopScaleY,
      streak: 2
    });
    ctx.restore();

    ART.updateAndDrawVfx(ctx, state.shopVfx, state.shopRings, dt, 0, 0);
    ctx.restore();
  }

  function shopTick(ts) {
    if ($('modal-chars').hidden) { state.shopRafId = 0; return; }
    if (!state.shopLastTs) state.shopLastTs = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - state.shopLastTs) / 1000));
    state.shopLastTs = ts;
    renderShopPreview(dt);
    state.shopRafId = global.requestAnimationFrame(shopTick);
  }

  function openCharShop() {
    state.shopCharId = state.profile.selectedChar || 'capybara';
    state.shopVfx = [];
    state.shopRings = [];
    state.shopLastTs = 0;
    renderCharShopGrid();
    $('modal-chars').hidden = false;
    var cv = $('shop-preview-canvas');
    if (cv) {
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      cv.width = Math.floor(320 * dpr);
      cv.height = Math.floor(106 * dpr);
    }
    triggerShopPreviewJump(state.shopCharId);
    if (state.shopRafId) global.cancelAnimationFrame(state.shopRafId);
    state.shopRafId = global.requestAnimationFrame(shopTick);
  }

  function closeCharShop() {
    $('modal-chars').hidden = true;
    if (state.shopRafId) {
      global.cancelAnimationFrame(state.shopRafId);
      state.shopRafId = 0;
    }
  }

  function renderCharShopGrid() {
    var p = state.profile;
    var balance = p.coins || 0;
    $('shop-coins-val').textContent = '🪙 ' + balance + ' 摸鱼币';
    var grid = $('char-grid');
    grid.innerHTML = '';

    for (var i = 0; i < E.CHARACTERS.length; i += 1) {
      (function (ch) {
        var owned = !!(p.unlockedChars && p.unlockedChars[ch.id]);
        var equipped = p.selectedChar === ch.id;
        var canBuy = !owned && balance >= ch.cost;
        var isPrev = state.shopCharId === ch.id;

        var card = document.createElement('div');
        card.className = 'char-card' + (equipped ? ' is-equipped' : '') + (isPrev && !equipped ? ' is-previewing' : '');
        card.addEventListener('click', function () {
          triggerShopPreviewJump(ch.id);
          renderCharShopGrid();
        });

        var badge = document.createElement('span');
        badge.className = 'char-badge';
        badge.textContent = ch.badge;

        var thumbWrap = document.createElement('div');
        thumbWrap.className = 'char-thumb';
        var cv = document.createElement('canvas');
        cv.width = 144;
        cv.height = 144;
        ART.renderMascotPortrait(cv, ch.id, { mood: equipped ? 'perfect' : 'idle', time: 0.4, streak: equipped ? 2 : 0 });
        thumbWrap.appendChild(cv);

        var nameEl = document.createElement('strong');
        nameEl.textContent = ch.name;

        var descEl = document.createElement('p');
        descEl.textContent = ch.vfxDesc || ch.role;

        var btn = document.createElement('button');
        btn.type = 'button';
        if (equipped) {
          btn.className = 'char-act-btn is-active';
          btn.textContent = '✓ 出战中';
        } else if (owned) {
          btn.className = 'char-act-btn is-equip';
          btn.textContent = '换上它';
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            E.equipCharacter(state.profile, ch.id);
            persistProfile();
            PLAT.sfx.perkPick();
            PLAT.vibrate('light');
            updateHomeMeta();
            triggerShopPreviewJump(ch.id);
            renderCharShopGrid();
            showToast('已切换萌宠：' + ch.name);
          });
        } else if (canBuy) {
          btn.className = 'char-act-btn is-buy';
          btn.textContent = '🪙 ' + ch.cost + ' 兑换';
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var res = E.unlockCharacter(state.profile, ch.id);
            if (res.ok) {
              persistProfile();
              PLAT.sfx.unlockChar();
              PLAT.vibrate('medium');
              updateHomeMeta();
              triggerShopPreviewJump(ch.id);
              renderCharShopGrid();
              showToast('🎉 兑换成功！「' + ch.name + '」已上阵！');
            }
          });
        } else {
          btn.className = 'char-act-btn is-locked';
          btn.textContent = '🪙 ' + ch.cost + ' (差' + (ch.cost - balance) + ')';
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            triggerShopPreviewJump(ch.id);
            renderCharShopGrid();
            showToast('已试看「' + ch.name + '」专属特效，攒够 ' + ch.cost + ' 币即可免费换！');
          });
        }

        card.appendChild(badge);
        card.appendChild(thumbWrap);
        card.appendChild(nameEl);
        card.appendChild(descEl);
        card.appendChild(btn);
        grid.appendChild(card);
      }(E.CHARACTERS[i]));
    }
  }

  // ===== Event-Driven HUD =====
  function syncHud() {
    var run = state.run;
    if (!run) return;
    $('hud-floor').textContent = '第 ' + run.floor + ' 层';
    $('hud-seed').textContent = '#' + run.seedCode;
    $('hud-score').textContent = String(run.score);
    $('hud-mult').textContent = '×' + E.getScoreMultiplier(run).toFixed(1);

    var sh = $('hud-shield');
    if (run.shields > 0) {
      sh.hidden = false;
      sh.textContent = '🛡️×' + run.shields;
    } else {
      sh.hidden = true;
    }

    var pct = Math.min(100, Math.round(run.dashMeter));
    $('dash-fill').style.width = pct + '%';
    $('dash-pct').textContent = pct + '%';

    var box = $('hud-badges');
    var html = '';
    if (E.hasCurse(run, 'side_wind')) {
      var arrow = run.windAx > 15 ? '顺风→' : (run.windAx < -15 ? '←逆风' : '微风');
      html += '<span class="mini-badge is-wind">🌬️' + arrow + '</span>';
    }
    if (run.curses.length > 0) {
      html += '<span class="mini-badge is-curse">⚠️咒' + run.curses.length + '</span>';
    }
    if (E.hasPerk(run, 'air_kick')) {
      html += '<span class="mini-badge is-perk">👟二段</span>';
    }
    box.innerHTML = html;

    var hint = $('stage-hint');
    if (run.floor === 0 && run.jumpsMade === 0) {
      hint.hidden = false;
      hint.textContent = '👆 按住屏幕或空格蓄力 · 松手跃向下一个工位';
    } else if (E.hasPerk(run, 'air_kick') && run.jumpsMade <= 2) {
      hint.hidden = false;
      hint.textContent = '👟 空中再次点击可触发二段蹬腿！';
    } else {
      hint.hidden = true;
    }
  }

  function spawnBurst(x, y, color, count, speed) {
    if (state.profile.reducedMotion) count = Math.min(4, count);
    for (var i = 0; i < count; i += 1) {
      var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      var spd = (speed || 130) * (0.45 + Math.random() * 0.75);
      state.particles.push({
        kind: i % 2 === 0 ? 'star' : 'bubble',
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 3 + Math.random() * 3.5,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 8,
        color: color,
        gravity: 360,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function spawnFloat(x, y, text, color, scale) {
    state.floats.push({
      x: x,
      y: y,
      vy: -55,
      text: text,
      color: color || '#2D243B',
      scale: scale || 1,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function spawnRing(x, y, color, maxR) {
    state.rings.push({
      x: x,
      y: y,
      r: 8,
      maxR: maxR || 56,
      color: color || '#FFB72B',
      life: 0.42,
      maxLife: 0.42
    });
  }

  function consumeEngineEvents() {
    var run = state.run;
    if (!run || run.events.length === 0) return;
    var ch = getSelectedChar();
    while (run.events.length > 0) {
      var ev = run.events.shift();
      if (ev.type === 'charge_start') {
        PLAT.sfx.chargeStart();
      } else if (ev.type === 'jump') {
        PLAT.sfx.jump(ev.charge);
        ART.spawnCharTakeoff(state.particles, state.rings, ch.id, ev.x, ev.y, ev.charge, state.profile.reducedMotion);
      } else if (ev.type === 'double_jump') {
        PLAT.sfx.doubleJump();
        PLAT.vibrate('light');
        ART.spawnCharTakeoff(state.particles, state.rings, ch.id, ev.x, ev.y, 0.75, state.profile.reducedMotion);
        spawnFloat(ev.x, ev.y - 24, '👟 空中蹬腿!', '#2563EB', 1.05);
      } else if (ev.type === 'land') {
        if (ev.ledgeSnap) {
          PLAT.sfx.ledgeSnap();
          PLAT.vibrate('medium');
          ART.spawnCharLanding(state.particles, state.rings, ch.id, ev.x, ev.y, true, 3, state.profile.reducedMotion);
          spawnFloat(ev.x, ev.y - 46, '🔥 极限苟活 +' + ev.pts, '#FF3B5C', 1.18);
        } else if (ev.perfect) {
          PLAT.sfx.perfect(ev.streak);
          PLAT.vibrate('light');
          ART.spawnCharLanding(state.particles, state.rings, ch.id, ev.x, ev.y, true, ev.streak, state.profile.reducedMotion);
          spawnFloat(ev.x, ev.y - 44, 'PERFECT ×' + ev.streak + ' +' + ev.pts, '#D97706', 1.15);
        } else {
          PLAT.sfx.land();
          ART.spawnCharLanding(state.particles, state.rings, ch.id, ev.x, ev.y, false, 0, state.profile.reducedMotion);
          spawnFloat(ev.x, ev.y - 34, '+' + ev.pts, '#2D243B', 0.95);
        }
        if (ev.skipped > 0) {
          spawnFloat(ev.x, ev.y - 68, '⚡ 跨层飞跃!', '#7C3AED', 1.05);
        }
        syncHud();
      } else if (ev.type === 'gold_land') {
        PLAT.sfx.gold();
        PLAT.vibrate('medium');
        spawnRing(ev.x, ev.y, '#FFB72B', 70);
        spawnBurst(ev.x, ev.y, '#FFB72B', 18, 170);
        spawnFloat(ev.x, ev.y - 48, '👑 贪心金台 +' + ev.pts, '#D97706', 1.25);
        syncHud();
      } else if (ev.type === 'spring_bounce') {
        PLAT.sfx.spring();
        PLAT.vibrate('medium');
        spawnRing(ev.x, ev.y, '#16B877', 60);
        spawnFloat(ev.x, ev.y - 42, '🌀 弹簧起飞 +' + ev.pts, '#16B877', 1.12);
        syncHud();
      } else if (ev.type === 'stomp_obstacle') {
        PLAT.sfx.stomp();
        PLAT.vibrate('medium');
        spawnBurst(ev.x, ev.y, '#FF3B5C', 16, 175);
        spawnFloat(ev.x, ev.y - 28, '🍳 碎锅 +' + ev.pts, '#FF3B5C', 1.18);
        syncHud();
      } else if (ev.type === 'shockwave') {
        PLAT.sfx.shockwave();
        spawnRing(ev.x, ev.y, '#7C3AED', 130);
        spawnFloat(ev.x, ev.y - 68, '💥 震荡清屏 +' + ev.pts, '#7C3AED', 1.2);
        syncHud();
      } else if (ev.type === 'shield_break') {
        PLAT.sfx.shieldBreak();
        PLAT.vibrate('heavy');
        spawnRing(ev.x, ev.y, '#38BDF8', 80);
        spawnFloat(ev.x, ev.y - 42, ev.thorns ? '⚡ 甩锅反震!' : '🛡️ 护盾格挡!', '#0284C7', 1.18);
        syncHud();
      } else if (ev.type === 'shield_regen') {
        spawnFloat(ev.x, ev.y - 60, '🛡️ 厚脸皮再生!', '#0284C7', 1.05);
        syncHud();
      } else if (ev.type === 'dash_start') {
        PLAT.sfx.dash();
        PLAT.vibrate('medium');
        spawnFloat(run.player.x, run.player.y - 54, '🚀 准点下班无敌冲刺!', '#FF3B5C', 1.25);
        syncHud();
      } else if (ev.type === 'platform_collapse') {
        PLAT.sfx.collapse();
        spawnBurst(ev.x, ev.y, '#D97706', 10, 110);
      } else if (ev.type === 'open_perk_choice') {
        openChoiceModal(false, ev.floor, ev.choices);
      } else if (ev.type === 'open_curse_choice') {
        PLAT.sfx.curseAlarm();
        PLAT.vibrate('heavy');
        openChoiceModal(true, ev.floor, ev.choices);
      } else if (ev.type === 'death') {
        PLAT.sfx.death();
        PLAT.vibrate('heavy');
        spawnBurst(run.player.x, Math.min(run.player.y, 500), '#FF3B5C', 24, 200);
        setTimeout(function () {
          if (state.run === run && run.phase === 'dead') {
            showResultScreen();
          }
        }, 480);
      }
    }
  }

  function openChoiceModal(isCurse, floor, choices) {
    var mask = $('modal-choice');
    var pill = $('choice-pill');
    var title = $('choice-title');
    var sub = $('choice-sub');
    var list = $('choice-list');

    if (isCurse) {
      pill.textContent = '🚨 第 ' + floor + ' 层 Boss 暴走';
      pill.className = 'choice-pill is-curse';
      title.textContent = '必接 1 道职场诅咒';
      sub.textContent = '风险越高倍率越炸！接完立刻触发 2 层高压弹幕';
    } else {
      pill.textContent = '⛺ 第 ' + floor + ' 层安全休息站';
      pill.className = 'choice-pill';
      title.textContent = '流派词条三选一';
      sub.textContent = '本层无障碍喘息，挑一张强化你的逃班构筑';
    }

    list.innerHTML = '';
    for (var i = 0; i < choices.length; i += 1) {
      (function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-card' + (isCurse ? ' is-curse' : '');
        var tagTxt = isCurse ? ('+' + item.multBonus + 'x 倍率') : item.tag;
        btn.innerHTML =
          '<span class="choice-icon">' + item.icon + '</span>' +
          '<div class="choice-info">' +
            '<div class="choice-row">' +
              '<strong class="choice-name">' + item.name + '</strong>' +
              '<span class="choice-tag' + (isCurse ? ' is-curse' : '') + '">' + tagTxt + '</span>' +
            '</div>' +
            '<p class="choice-desc">' + item.desc + '</p>' +
          '</div>';
        btn.addEventListener('click', function () {
          if (!state.run) return;
          E.chooseCard(state.run, item.id);
          if (isCurse) {
            state.profile.unlockedCurses[item.id] = true;
            PLAT.sfx.curseAlarm();
          } else {
            state.profile.unlockedPerks[item.id] = true;
            PLAT.sfx.perkPick();
          }
          persistProfile();
          mask.hidden = true;
          syncHud();
        });
        list.appendChild(btn);
      }(choices[i]));
    }
    mask.hidden = false;
  }

  function startRun(opts) {
    var options = opts || {};
    var seed = options.isDaily ? E.getDailySeedInfo().seed : (Math.floor(Math.random() * 0xFFFFFFFE) + 1);
    var daily = options.isDaily ? E.getDailySeedInfo() : null;
    state.run = E.createRun({
      seed: seed,
      diffId: options.isDaily ? 'standard' : state.diffId,
      isDaily: !!options.isDaily,
      dailyDate: daily ? daily.dateStr : ''
    });
    state.driver = E.createLoopDriver();
    state.particles = [];
    state.floats = [];
    state.rings = [];
    state.windStreaks = [];
    for (var i = 0; i < 14; i += 1) {
      state.windStreaks.push({ x: Math.random() * LOGICAL_W, y: 60 + Math.random() * 420, len: 18 + Math.random() * 26 });
    }
    $('modal-choice').hidden = true;
    closeCharShop();
    switchScreen('play');
    syncHud();
  }

  function showResultScreen() {
    var run = state.run;
    if (!run) return;
    var prof = state.profile;
    var coinsEarned = E.computeRunCoins(run);
    prof.coins = (prof.coins || 0) + coinsEarned;
    prof.totalRuns += 1;
    prof.totalStomps += run.stompCount;
    if (run.score > prof.bestScore) prof.bestScore = run.score;
    if (run.floor > prof.bestFloor) prof.bestFloor = run.floor;
    persistProfile();
    updateHomeMeta();

    var ch = getSelectedChar();
    var buildTitle = E.getBuildTitle(run);
    var mult = E.getScoreMultiplier(run).toFixed(2);
    $('res-stamp').textContent = buildTitle;
    $('res-title').textContent = run.floor >= 20 ? '🏆 高空逃班大成功！' : '下班受阻 · 翻车结算';
    $('res-sub').textContent = (run.isDaily ? '每日同种挑战' : run.diffCfg.name) + ' · 第 ' + run.floor + ' 层 · 种子 #' + run.seedCode;
    $('res-coins-earned').textContent = '🪙 本局赚取 +' + coinsEarned + ' 摸鱼币';
    $('res-coins-total').textContent = '当前余额 ' + prof.coins + ' 币';
    $('res-char-cta').textContent = E.hasAffordableLockedChar(prof) ? '🎉 可兑换新萌宠!' : '🎀 萌宠衣橱';

    $('res-floor').textContent = run.floor + ' 层';
    $('res-score').textContent = run.score.toLocaleString('en-US');
    $('res-meta').textContent = '×' + run.maxPerfectStreak + ' / ' + run.curses.length + '咒';
    $('res-quote').textContent = '💀 ' + run.deathDetail;

    var perkObjs = [];
    for (var i = 0; i < run.perks.length; i += 1) {
      if (E.PERK_MAP[run.perks[i]]) perkObjs.push(E.PERK_MAP[run.perks[i]]);
    }
    var curseObjs = [];
    for (var j = 0; j < run.curses.length; j += 1) {
      if (E.CURSE_MAP[run.curses[j]]) curseObjs.push(E.CURSE_MAP[run.curses[j]]);
    }

    var posterCanvas = $('poster-canvas');
    state.lastPosterUrl = PLAT.renderRunPoster(posterCanvas, {
      charId: ch.id,
      charName: ch.name,
      coinsEarned: coinsEarned,
      floor: run.floor,
      score: run.score,
      mult: mult,
      maxStreak: run.maxPerfectStreak,
      stompCount: run.stompCount,
      ledgeSnapCount: run.ledgeSnapCount,
      buildTitle: buildTitle,
      deathDetail: run.deathDetail,
      seedCode: run.seedCode,
      diffLabel: run.diffCfg.name,
      isDaily: run.isDaily,
      dailyDate: run.dailyDate,
      perks: perkObjs,
      curses: curseObjs
    });

    switchScreen('result');
  }

  // ===== Gameplay Canvas 2D Renderer =====
  function getActPalette(floor) {
    var act = Math.floor(floor / 10) % 4;
    if (act === 0) return { top: '#FF987A', mid: '#FFD4A3', bot: '#FFF4DF', city: '#D98E79', cloud: 'rgba(255,255,255,0.75)' };
    if (act === 1) return { top: '#5B3A96', mid: '#A86EE8', bot: '#FBB4C8', city: '#3B226B', cloud: 'rgba(255,228,248,0.38)' };
    if (act === 2) return { top: '#182452', mid: '#2E4E8E', bot: '#7AA3D6', city: '#111A3D', cloud: 'rgba(200,228,255,0.26)' };
    return { top: '#241E42', mid: '#F05972', bot: '#FFCB7D', city: '#1A1530', cloud: 'rgba(255,240,200,0.36)' };
  }

  function drawSkyAndParallax(ctx, run, camX, viewH, skyPadTop) {
    var pal = getActPalette(run.floor);
    var grad = ctx.createLinearGradient(0, -skyPadTop, 0, viewH - skyPadTop);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(0.58, pal.mid);
    grad.addColorStop(1, pal.bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, -skyPadTop, LOGICAL_W, viewH);

    ctx.fillStyle = 'rgba(255, 250, 226, 0.8)';
    ctx.beginPath();
    ctx.arc(286, 84 - skyPadTop * 0.4, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.cloud;
    for (var ci = 0; ci < 5; ci += 1) {
      var cx = ((ci * 110 - camX * 0.14) % (LOGICAL_W + 90) + (LOGICAL_W + 90)) % (LOGICAL_W + 90) - 45;
      var cy = 54 + (ci % 3) * 42 - skyPadTop * 0.35;
      ART.roundRect(ctx, cx, cy, 56, 16, 8);
      ctx.fill();
    }

    var floorBottom = viewH - skyPadTop;
    ctx.fillStyle = pal.city;
    ctx.globalAlpha = 0.25;
    for (var bi = 0; bi < 10; bi += 1) {
      var bx = ((bi * 54 - camX * 0.28) % (LOGICAL_W + 64) + (LOGICAL_W + 64)) % (LOGICAL_W + 64) - 48;
      var bh = 88 + ((bi * 37) % 92);
      ART.roundRect(ctx, bx, floorBottom - bh, 42, bh + 12, 6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlatform(ctx, pl, camX, camY, run) {
    if (pl.collapsed) return;
    var sx = pl.x - camX;
    var sy = pl.y - camY;
    if (sx + pl.w < -40 || sx - pl.w > LOGICAL_W + 40) return;

    if (pl.moveAmp > 0 && !pl.isBonus) {
      ctx.save();
      ctx.strokeStyle = 'rgba(45, 36, 59, 0.34)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (pl.moveAxis === 'x') {
        ctx.moveTo(pl.baseX - pl.moveAmp - camX, sy + 12);
        ctx.lineTo(pl.baseX + pl.moveAmp - camX, sy + 12);
      } else {
        ctx.moveTo(sx, pl.baseY - pl.moveAmp - camY + 12);
        ctx.lineTo(sx, pl.baseY + pl.moveAmp - camY + 12);
      }
      ctx.stroke();
      ctx.restore();
    }

    ART.drawCutePlatform(ctx, pl, sx, sy, run.tick, E.hasCurse(run, 'ice_slide'), E.hasCurse(run, 'timed_pie'));
  }

  function drawPlayer(ctx, run, alpha, camX, camY) {
    var pos = E.getInterpolatedPlayerPos(run, alpha);
    var px = pos.x - camX;
    var py = pos.y - camY;
    var p = run.player;
    var ch = getSelectedChar();

    if (run.invincibleTicks > 0 && Math.floor(run.tick / 4) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    if (run.dashActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 183, 43, 0.5)';
      ctx.beginPath();
      ctx.ellipse(px - 22, py - 16, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(px, py);

    if (p.onGround) {
      ctx.fillStyle = 'rgba(45, 36, 59, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15 * p.scaleX, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    var mood = 'idle';
    if (run.phase === 'dead') mood = 'hurt';
    else if (run.dashActive) mood = 'dash';
    else if (p.charging) mood = 'charge';
    else if (!p.onGround) mood = 'jump';
    else if (run.perfectStreak >= 2) mood = 'perfect';

    ART.drawMascot(ctx, ch.id, {
      mood: mood,
      time: run.tick / 60,
      vy: p.vy,
      scaleX: p.scaleX * 1.12,
      scaleY: p.scaleY * 1.12,
      streak: run.perfectStreak
    });

    ctx.restore();
    ctx.globalAlpha = 1;

    if (run.shields > 0) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py - 19, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (p.charging) {
      var barW = 50;
      var bx = px - barW / 2;
      var by = py - 52;
      ART.roundRect(ctx, bx, by, barW, 9, 4.5);
      ctx.fillStyle = ART.INK;
      ctx.fill();
      ART.roundRect(ctx, bx + 1.5, by + 1.5, (barW - 3) * p.charge, 6, 3);
      ctx.fillStyle = p.charge > 0.85 ? '#FF3B5C' : '#FFB72B';
      ctx.fill();
    }
  }

  function drawObstacles(ctx, run, alpha, camX, camY) {
    for (var i = 0; i < run.obstacles.length; i += 1) {
      var ob = run.obstacles[i];
      if (ob.telegraph > 0) {
        var ty = ob.baseY - camY;
        var pulse = 0.72 + 0.28 * Math.sin(run.tick * 0.45);
        ctx.save();
        ctx.globalAlpha = pulse;
        ART.roundRect(ctx, LOGICAL_W - 46, ty - 14, 40, 28, 10);
        ctx.fillStyle = '#FF3B5C';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ART.INK;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        var ico = ob.kind === 'pan' ? '🍳' : (ob.kind === 'reddot' ? '🔴' : '⏰');
        ctx.fillText('!' + ico, LOGICAL_W - 26, ty + 5);
        ctx.restore();
        continue;
      }

      var ox = ob.prevX + (ob.x - ob.prevX) * alpha - camX;
      var oy = ob.prevY + (ob.y - ob.prevY) * alpha - camY;

      ctx.save();
      ctx.translate(ox, oy);
      if (ob.kind === 'pan') {
        ctx.rotate(ob.age * 7);
        ctx.fillStyle = '#52525B';
        ctx.strokeStyle = ART.INK;
        ctx.lineWidth = 2;
        ART.roundRect(ctx, 10, -3.5, 13, 7, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2D243B';
        ctx.beginPath();
        ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFB72B';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('锅', 0, 5);
      } else if (ob.kind === 'reddot') {
        ctx.fillStyle = '#FF3B5C';
        ctx.strokeStyle = ART.INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('99+', 0, 4);
      } else {
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = ART.INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ART.INK;
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⏰', 0, 5);
      }
      ctx.restore();
    }
  }

  function renderFrame(dt) {
    var canvas = $('game-canvas');
    var run = state.run;
    if (!canvas || !run) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var alpha = state.driver.alpha;
    var camX = run.prevCameraX + (run.cameraX - run.prevCameraX) * alpha;
    var camY = run.prevCameraY + (run.cameraY - run.prevCameraY) * alpha;

    var shakeOffX = 0;
    var shakeOffY = 0;
    if (run.trauma > 0 && !state.profile.reducedMotion) {
      state.shakeT += dt * 32;
      var sh = run.trauma * run.trauma;
      shakeOffX = 11 * sh * Math.sin(state.shakeT * 1.7);
      shakeOffY = 8 * sh * Math.sin(state.shakeT * 2.3);
    }

    var scale = canvas.width / LOGICAL_W;
    var viewH = canvas.height / scale;
    var skyPadTop = Math.max(0, (viewH - LOGICAL_H) * 0.48);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(shakeOffX, shakeOffY + skyPadTop);

    drawSkyAndParallax(ctx, run, camX, viewH, skyPadTop);

    if (E.hasCurse(run, 'side_wind')) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      for (var wi = 0; wi < state.windStreaks.length; wi += 1) {
        var ws = state.windStreaks[wi];
        ws.x += run.windAx * dt * 1.8;
        if (ws.x > LOGICAL_W + 30) ws.x = -30;
        if (ws.x < -30) ws.x = LOGICAL_W + 30;
        ctx.beginPath();
        ctx.moveTo(ws.x, ws.y);
        ctx.lineTo(ws.x + (run.windAx >= 0 ? ws.len : -ws.len), ws.y);
        ctx.stroke();
      }
    }

    for (var i = 0; i < run.platforms.length; i += 1) {
      drawPlatform(ctx, run.platforms[i], camX, camY, run);
    }
    for (var b = 0; b < run.bonusPlatforms.length; b += 1) {
      drawPlatform(ctx, run.bonusPlatforms[b], camX, camY, run);
    }

    if (run.player.charging && run.jumpsMade < run.diffCfg.guideJumps) {
      var pts = E.computePreviewArc(run.player.x, run.player.y, run.player.charge, run.windAx, 16);
      for (var ai = 0; ai < pts.length; ai += 1) {
        ctx.fillStyle = ai === pts.length - 1 ? '#FF3B5C' : 'rgba(45,36,59,0.58)';
        ctx.beginPath();
        ctx.arc(pts[ai].x - camX, pts[ai].y - camY, ai === pts.length - 1 ? 4.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (run.phase === 'play') {
      state.trailTimer += dt;
      var trailRate = run.dashActive ? 0.022 : (!run.player.onGround ? 0.045 : (run.player.charging ? 0.11 : 99));
      if (state.trailTimer >= trailRate) {
        state.trailTimer = 0;
        var posNow = E.getInterpolatedPlayerPos(run, alpha);
        ART.spawnCharAirTrail(state.particles, getSelectedChar().id, posNow.x, posNow.y, state.profile.reducedMotion);
      }
    }

    drawPlayer(ctx, run, alpha, camX, camY);
    drawObstacles(ctx, run, alpha, camX, camY);
    ART.updateAndDrawVfx(ctx, state.particles, state.rings, dt, camX, camY);

    if (E.hasCurse(run, 'office_fog')) {
      var focusX = (run.player.x - camX) + 74;
      var focusY = (run.player.y - camY) - 24;
      var fog = ctx.createRadialGradient(focusX, focusY, 125, focusX, focusY, 260);
      fog.addColorStop(0, 'rgba(25, 19, 38, 0)');
      fog.addColorStop(0.7, 'rgba(25, 19, 38, 0.72)');
      fog.addColorStop(1, 'rgba(25, 19, 38, 0.94)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, -skyPadTop, LOGICAL_W, viewH);
    }

    ctx.textAlign = 'center';
    for (var fi = state.floats.length - 1; fi >= 0; fi -= 1) {
      var fl = state.floats[fi];
      fl.life -= dt;
      if (fl.life <= 0) { state.floats.splice(fi, 1); continue; }
      fl.y += fl.vy * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (fl.life / fl.maxLife) * 1.4);
      ctx.font = '900 ' + Math.round(15 * fl.scale) + 'px -apple-system, "PingFang SC", sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(fl.text, fl.x - camX, fl.y - camY);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x - camX, fl.y - camY);
      ctx.restore();
    }

    ctx.restore();
  }

  function tickLoop(ts) {
    if (state.screen !== 'play') return;
    if (!state.lastFrameTs) state.lastFrameTs = ts;
    var rawDt = Math.min(0.1, Math.max(0, (ts - state.lastFrameTs) / 1000));
    state.lastFrameTs = ts;

    if (state.run) {
      E.advanceRealTime(state.run, state.driver, rawDt);
      consumeEngineEvents();
      renderFrame(rawDt);
    }
    state.rafId = global.requestAnimationFrame(tickLoop);
  }

  function startLoop() {
    stopLoop();
    state.lastFrameTs = 0;
    state.rafId = global.requestAnimationFrame(tickLoop);
  }

  function stopLoop() {
    if (state.rafId) {
      global.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  }

  function openCodex() {
    $('panel-title').textContent = '📖 词条与诅咒图鉴';
    var body = $('panel-body');
    var p = state.profile;
    var html = '<h4 class="codex-sec-title">⚡ 正面流派词条 (' + Object.keys(p.unlockedPerks).length + '/' + E.PERKS.length + ')</h4>';
    for (var i = 0; i < E.PERKS.length; i += 1) {
      var pk = E.PERKS[i];
      var unlocked = !!p.unlockedPerks[pk.id];
      html += '<div class="codex-item' + (unlocked ? '' : ' is-locked') + '">' +
        '<span class="codex-ico">' + pk.icon + '</span>' +
        '<div class="codex-txt"><strong>' + pk.name + ' · ' + pk.tag + (unlocked ? ' ✓' : ' (未解锁)') + '</strong><p>' + pk.desc + '</p></div></div>';
    }
    html += '<h4 class="codex-sec-title">⚠️ Boss 必选诅咒 (' + Object.keys(p.unlockedCurses).length + '/' + E.CURSES.length + ')</h4>';
    for (var j = 0; j < E.CURSES.length; j += 1) {
      var cr = E.CURSES[j];
      var cUnlocked = !!p.unlockedCurses[cr.id];
      html += '<div class="codex-item' + (cUnlocked ? '' : ' is-locked') + '">' +
        '<span class="codex-ico">' + cr.icon + '</span>' +
        '<div class="codex-txt"><strong>' + cr.name + ' (+' + cr.multBonus + 'x)' + (cUnlocked ? ' ✓' : ' (未遭遇)') + '</strong><p>' + cr.desc + '</p></div></div>';
    }
    body.innerHTML = html;
    $('modal-panel').hidden = false;
  }

  function bindEvents() {
    var diffPicker = $('diff-picker');
    diffPicker.addEventListener('click', function (e) {
      var btn = e.target;
      while (btn && btn !== diffPicker && !btn.getAttribute('data-diff')) btn = btn.parentNode;
      if (!btn || !btn.getAttribute('data-diff')) return;
      state.diffId = btn.getAttribute('data-diff');
      var all = diffPicker.querySelectorAll('.diff-btn');
      for (var i = 0; i < all.length; i += 1) {
        if (all[i] === btn) all[i].classList.add('is-selected');
        else all[i].classList.remove('is-selected');
      }
      PLAT.vibrate('light');
    });

    $('home-canvas').addEventListener('click', function () {
      if (state.homeHopY >= -1) {
        state.homeHopVy = -280;
        state.homeWasAir = true;
        state.homeMoodTimer = 1.25;
        var hc = $('home-canvas');
        var landY = (hc.height / (hc.width / 320)) - 40;
        ART.spawnCharTakeoff(state.homeVfx, state.homeRings, getSelectedChar().id, 160, landY, 0.75, state.profile.reducedMotion);
        PLAT.sfx.jump(0.45);
        PLAT.vibrate('light');
      }
    });

    $('shop-preview-canvas').addEventListener('click', function () {
      triggerShopPreviewJump(state.shopCharId);
    });

    $('btn-chars').addEventListener('click', openCharShop);
    $('btn-res-chars').addEventListener('click', openCharShop);
    $('btn-close-chars').addEventListener('click', closeCharShop);

    $('btn-start').addEventListener('click', function () { startRun({ isDaily: false }); });
    $('btn-daily').addEventListener('click', function () { startRun({ isDaily: true }); });
    $('btn-codex').addEventListener('click', openCodex);
    $('btn-close-panel').addEventListener('click', function () { $('modal-panel').hidden = true; });

    function toggleSound() {
      state.profile.soundEnabled = !state.profile.soundEnabled;
      PLAT.sfx.setEnabled(state.profile.soundEnabled);
      persistProfile();
      updateHomeMeta();
    }
    $('btn-sound-home').addEventListener('click', toggleSound);
    $('btn-sound').addEventListener('click', toggleSound);

    $('btn-motion-home').addEventListener('click', function () {
      state.profile.reducedMotion = !state.profile.reducedMotion;
      persistProfile();
      updateHomeMeta();
      showToast(state.profile.reducedMotion ? '已开启低震动省电模式' : '已开启完整果冻动效');
    });

    $('btn-back').addEventListener('click', function () {
      switchScreen('home');
    });

    var stage = $('stage-wrap');
    function handleDown(e) {
      if (state.screen !== 'play' || !state.run) return;
      if (e.cancelable) e.preventDefault();
      E.onPressDown(state.run);
    }
    function handleUp(e) {
      if (!state.run) return;
      if (e && e.cancelable) e.preventDefault();
      E.onPressUp(state.run);
    }
    if (global.PointerEvent) {
      stage.addEventListener('pointerdown', handleDown);
      global.addEventListener('pointerup', handleUp);
      global.addEventListener('pointercancel', handleUp);
    } else {
      stage.addEventListener('touchstart', handleDown, { passive: false });
      global.addEventListener('touchend', handleUp);
      global.addEventListener('touchcancel', handleUp);
      stage.addEventListener('mousedown', handleDown);
      global.addEventListener('mouseup', handleUp);
    }

    global.addEventListener('keydown', function (e) {
      if (state.screen !== 'play' || !state.run) return;
      if ((e.code === 'Space' || e.keyCode === 32) && !e.repeat) {
        e.preventDefault();
        E.onPressDown(state.run);
      }
    });
    global.addEventListener('keyup', function (e) {
      if (!state.run) return;
      if (e.code === 'Space' || e.keyCode === 32) {
        e.preventDefault();
        E.onPressUp(state.run);
      }
    });

    $('btn-retry').addEventListener('click', function () {
      startRun({ isDaily: state.run ? state.run.isDaily : false });
    });
    $('btn-home-res').addEventListener('click', function () {
      switchScreen('home');
    });
    $('btn-save-poster').addEventListener('click', function () {
      var res = PLAT.downloadPoster(state.lastPosterUrl, 'bungee-dodge-' + (state.run ? state.run.seedCode : 'run') + '.png');
      showToast(res.ok ? '✅ 3:4 战报海报已开始下载' : res.reason);
    });
    $('btn-copy-summary').addEventListener('click', async function () {
      var run = state.run;
      var ch = getSelectedChar();
      var txt = '我带着【' + ch.name + '】在《下班蹦极：躲锅大作战》冲到第' + run.floor + '层（' + run.score + '分，种子#' + run.seedCode + '），' + run.deathDetail + '！';
      var res = await PLAT.copyText(txt);
      showToast(res.ok ? '📋 战绩文案已复制到剪贴板' : res.reason);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (state.run && state.run.player.charging) E.onPressUp(state.run);
        stopLoop();
        stopHomeLoop();
      } else if (state.screen === 'play') {
        startLoop();
      } else if (state.screen === 'home') {
        startHomeLoop();
      }
    });

    global.addEventListener('resize', function () {
      if (state.screen === 'play') resizeCanvas();
      else if (state.screen === 'home') resizeHomeCanvas();
    });
  }

  async function boot() {
    var statusEl = $('startup-status');
    try {
      bindEvents();
      var saved = await PLAT.getLocalData(PROFILE_KEY, null);
      var mig = E.migrateProfile(saved);
      if (mig.ok) state.profile = mig.data;
      PLAT.sfx.setEnabled(state.profile.soundEnabled);
      updateHomeMeta();
      resizeHomeCanvas();
      startHomeLoop();
      if (statusEl) statusEl.textContent = '点萌宠互动 · 玩游戏攒币解锁全部 6 只萌宠';
    } catch (err) {
      if (statusEl) statusEl.textContent = '初始化遇到小插曲，可直接点击开始游戏';
    }
  }

  boot();
}(window));
