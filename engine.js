/* 《下班蹦极：躲锅大作战》纯函数固定步长物理与肉鸽关卡引擎 (ES2017 / Chrome 61 / Node UMD) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BungeeEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SAVE_VERSION = 2;
  var TICK_RATE = 60;
  var FIXED_DT = 1 / TICK_RATE;
  var MAX_STEPS_PER_FRAME = 4;

  // Derived via jump_tuner.py (--height 8.5 --apex-time 0.36 --tile 16 --fall-mult 1.8 --max-fall 45 --tick 60 --integrator half)
  var TILE = 16;
  var RISE_GRAVITY = 2098.7654;
  var FALL_GRAVITY = 3777.7778; // 1.8x rise gravity
  var APEX_HANG_MULT = 0.5;
  var APEX_THRESHOLD_RATIO = 0.4;
  var MAX_FALL_SPEED = 720; // 12 px/tick < half platform height (13 px)
  var PLAT_H = 26;
  var PLAYER_W = 28;
  var PLAYER_H = 34;
  var PLAYER_RADIUS = 13;

  // Tick-stamped grace windows (platformer Pattern 1)
  var COYOTE_TICKS = 6; // 0.10s at 60Hz
  var BUFFER_TICKS = 7; // 0.12s at 60Hz
  var NEVER_TICK = -1000000;

  // Launch charge curve
  var CHARGE_RATE = 1.12; // seconds to full = ~0.89s
  var VX_MIN = 135;
  var VX_SPAN = 265; // max vx = 400
  var VY_MIN = 490;
  var VY_SPAN = 265.5556; // max vy = 755.5556
  var DOUBLE_JUMP_VY = -560;
  var DOUBLE_JUMP_VX_BOOST = 45;
  var SPRING_BOOST_VY = -790;
  var SPRING_BOOST_VX = 245;

  var DIFFICULTIES = [
    {
      id: 'casual',
      name: '休闲摸鱼',
      badge: '🟢',
      scoreMult: 0.8,
      guideJumps: 5,
      bossEvery: 12,
      startShield: 1,
      hazardRate: 0.72,
      movingFrom: 4,
      fragileFrom: 5,
      widthBonus: 8,
      desc: '前5跳辅助线 · 开局护盾 · 每12层诅咒'
    },
    {
      id: 'standard',
      name: '标准狂飙',
      badge: '🟠',
      scoreMult: 1.0,
      guideJumps: 3,
      bossEvery: 10,
      startShield: 0,
      hazardRate: 1.0,
      movingFrom: 3,
      fragileFrom: 4,
      widthBonus: 0,
      desc: '前3跳辅助线 · 每10层Boss诅咒'
    },
    {
      id: 'hell',
      name: '炼狱跑酷',
      badge: '🔴',
      scoreMult: 1.6,
      guideJumps: 1,
      bossEvery: 8,
      startShield: 0,
      hazardRate: 1.35,
      movingFrom: 1,
      fragileFrom: 3,
      widthBonus: -6,
      desc: '仅首跳辅助线 · 开局移台 · 每8层诅咒'
    }
  ];

  var PLATFORM_THEMES = [
    { id: 'desk', name: '工位桌', color: '#E8B87D', top: '#F7D7A8', accent: '#8B5E3C', icon: '💻' },
    { id: 'milktea', name: '奶茶杯', color: '#F5B8C8', top: '#FFE0E9', accent: '#D64F77', icon: '🧋' },
    { id: 'parcel', name: '快递盒', color: '#D9A066', top: '#F0C592', accent: '#8F5A2B', icon: '📦' },
    { id: 'bed', name: '软大床', color: '#9CC5F8', top: '#CFE4FF', accent: '#3B78C8', icon: '🛏️' }
  ];

  // 6 Cute Unlockable Characters (purely cosmetic + bespoke jump/air/land VFX, earned with in-game points)
  var CHARACTERS = [
    {
      id: 'capybara',
      name: '橘顶卡皮巴拉',
      role: '情绪最稳摸鱼员',
      vfxDesc: '起跳橘叶飞散 · 落地温泉水纹',
      cost: 0,
      accent: '#FF9F43',
      trailColor: '#FFE0A3',
      badge: '初始伙伴'
    },
    {
      id: 'ragdoll',
      name: '脆皮布偶猫',
      role: '自带美式续命Buff',
      vfxDesc: '落地粉嫩肉垫印 · 爱心星尘拖尾',
      cost: 280,
      accent: '#FF85A1',
      trailColor: '#FFD6E0',
      badge: '甜妹首选'
    },
    {
      id: 'shiba',
      name: '准点小柴犬',
      role: '五点五十九已背好包',
      vfxDesc: '热血速度线爆裂 · 橙金冲刺火花',
      cost: 580,
      accent: '#F59E0B',
      trailColor: '#FDE68A',
      badge: '热血社畜'
    },
    {
      id: 'panda',
      name: '熬夜大熊猫',
      role: '黑眼圈是打工勋章',
      vfxDesc: '翠绿竹叶旋风 · 双环清风涟漪',
      cost: 980,
      accent: '#10B981',
      trailColor: '#A7F3D0',
      badge: '国宝摸鱼'
    },
    {
      id: 'bunny',
      name: '奶茶垂耳兔',
      role: '耳朵会跟着跳跃扑腾',
      vfxDesc: '黑糖波霸飞溅 · 草莓奶盖泡泡',
      cost: 1500,
      accent: '#EC4899',
      trailColor: '#FBCFE8',
      badge: '软萌人气'
    },
    {
      id: 'frog',
      name: '暴富小青蛙',
      role: '头顶元宝自带金光',
      vfxDesc: '荷叶招财波纹 · 漫天金币喷泉',
      cost: 2200,
      accent: '#22C55E',
      trailColor: '#FDE047',
      badge: '欧皇限定'
    }
  ];

  var CHARACTER_MAP = {};
  for (var chi = 0; chi < CHARACTERS.length; chi += 1) CHARACTER_MAP[CHARACTERS[chi].id] = CHARACTERS[chi];

  // 12 Positive Perks (3-pick-1 at rest stations)
  var PERKS = [
    { id: 'thick_skin', name: '职场厚脸皮', icon: '🛡️', tag: '保命', desc: '立刻获1层护盾，每10层再生1层（上限2）' },
    { id: 'air_kick', name: '空中蹬腿', icon: '👟', tag: '操作', desc: '解锁空中二段跳，起跳后再点屏幕蹬腿救命' },
    { id: 'wide_feet', name: '落地生根', icon: '🦶', tag: '容错', desc: '平台落脚判定拓宽 20%，踩边更稳' },
    { id: 'bullet_time', name: '摸鱼子弹时间', icon: '⏳', tag: '容错', desc: '按住蓄力时，空中障碍与移动台减速 60%' },
    { id: 'pan_stomp', name: '反手接锅', icon: '🍳', tag: '暴力', desc: '空中从上方踩中障碍自动弹跳粉碎 +150 分' },
    { id: 'shockwave', name: '震荡波', icon: '💥', tag: '暴力', desc: '每次 Perfect 精准落地自动震碎全屏障碍' },
    { id: 'dash_turbo', name: '准点光速', icon: '🚀', tag: '冲刺', desc: '无敌冲刺充能 +45%，冲刺额外多跨 1 层' },
    { id: 'thorns_shield', name: '甩锅反弹', icon: '⚡', tag: '保命', desc: '护盾破碎时清空全屏障碍并附带 1.2s 无敌' },
    { id: 'perfect_mania', name: '精准狂魔', icon: '🎯', tag: '冲榜', desc: '连续 Perfect 倍率无上限叠加（每连 +0.35x）' },
    { id: 'edge_dancer', name: '危险边缘', icon: '🔥', tag: '冲榜', desc: '边缘极限苟活得分 ×3，且苟活吸附区放宽' },
    { id: 'gold_magnet', name: '带薪摸鱼', icon: '💰', tag: '冲榜', desc: '弹簧台与金币台得分翻倍，额外 +25% 冲刺能' },
    { id: 'high_roller', name: '带病冲榜', icon: '👑', tag: '冲榜', desc: '每背负 1 道 Boss 诅咒，额外 +0.25x 全局倍率' }
  ];

  // 6 Mandatory Boss Curses (2-pick-1 at Boss milestones)
  var CURSES = [
    { id: 'side_wind', name: '侧风乱吹', icon: '🌬️', multBonus: 0.5, desc: '空中受周期横向侧风推偏（风向粒子实时预告）' },
    { id: 'office_fog', name: '职场迷雾', icon: '🌫️', multBonus: 0.6, desc: '迷雾降临，仅清晰可见眼前 2 个平台' },
    { id: 'fast_charge', name: '极速蓄力', icon: '⚡', multBonus: 0.5, desc: '蓄力速度 ×1.45，手速党的极限试炼' },
    { id: 'pan_rain', name: '锅雨连绵', icon: '🍳', multBonus: 0.6, desc: '老板甩锅与红点弹幕刷新率翻倍' },
    { id: 'ice_slide', name: '冰面打滑', icon: '🧊', multBonus: 0.5, desc: '落地附带惯性滑行，站稳前会向前滑一小段' },
    { id: 'timed_pie', name: '限时画大饼', icon: '⏱️', multBonus: 0.7, desc: '所有平台停留超过 1.8 秒后强制塌陷' }
  ];

  var PERK_MAP = {};
  for (var pi = 0; pi < PERKS.length; pi += 1) PERK_MAP[PERKS[pi].id] = PERKS[pi];
  var CURSE_MAP = {};
  for (var ci = 0; ci < CURSES.length; ci += 1) CURSE_MAP[CURSES[ci].id] = CURSES[ci];
  var DIFF_MAP = {};
  for (var di = 0; di < DIFFICULTIES.length; di += 1) DIFF_MAP[DIFFICULTIES[di].id] = DIFFICULTIES[di];

  // ===== Deterministic PRNG (Mulberry32) =====
  function createRng(seed) {
    var s = (Number(seed) >>> 0) || 1;
    function nextU32() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    }
    return {
      nextU32: nextU32,
      next: function () { return nextU32() / 4294967296; },
      range: function (min, max) { return min + (nextU32() / 4294967296) * (max - min); },
      intInclusive: function (min, max) {
        return min + (nextU32() % (max - min + 1));
      },
      pick: function (arr) {
        return arr[nextU32() % arr.length];
      },
      shuffle: function (arr) {
        var copy = arr.slice();
        for (var i = copy.length - 1; i > 0; i -= 1) {
          var j = nextU32() % (i + 1);
          var tmp = copy[i];
          copy[i] = copy[j];
          copy[j] = tmp;
        }
        return copy;
      },
      getState: function () { return s; }
    };
  }

  function hashSeed(baseSeed, salt) {
    var h = ((baseSeed >>> 0) ^ ((salt >>> 0) * 2654435761)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    return (h ^ (h >>> 16)) >>> 0 || 1;
  }

  function formatSeedCode(seed) {
    var hex = ((seed >>> 0) & 0xFFFF).toString(16).toUpperCase();
    while (hex.length < 4) hex = '0' + hex;
    return hex;
  }

  function getDailySeedInfo(dateObj) {
    var now = dateObj || new Date();
    // Beijing UTC+8 calendar day
    var utcMs = now.getTime() + now.getTimezoneOffset() * 60000 + 8 * 3600000;
    var bj = new Date(utcMs);
    var y = bj.getUTCFullYear();
    var m = bj.getUTCMonth() + 1;
    var d = bj.getUTCDate();
    var dateStr = y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
    var seed = hashSeed(y * 10000 + m * 100 + d, 202602);
    return { dateStr: dateStr, seed: seed, seedCode: formatSeedCode(seed) };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  // ===== Measure real jump reach using the exact fixed-step integrator (level-design Pattern 1) =====
  function launchVelocityForCharge(charge) {
    var c = clamp(charge, 0, 1);
    return {
      vx: VX_MIN + VX_SPAN * c,
      vy: -(VY_MIN + VY_SPAN * c)
    };
  }

  function stepVerticalHalfStep(y, vy, launchVyAbs, dt) {
    var g = vy > 0 ? FALL_GRAVITY : RISE_GRAVITY;
    if (Math.abs(vy) < launchVyAbs * APEX_THRESHOLD_RATIO) {
      g *= APEX_HANG_MULT;
    }
    var vyHalf = vy + 0.5 * g * dt;
    if (vyHalf > MAX_FALL_SPEED) vyHalf = MAX_FALL_SPEED;
    var nextY = y + vyHalf * dt;
    var g2 = vyHalf > 0 ? FALL_GRAVITY : RISE_GRAVITY;
    if (Math.abs(vyHalf) < launchVyAbs * APEX_THRESHOLD_RATIO) {
      g2 *= APEX_HANG_MULT;
    }
    var nextVy = vyHalf + 0.5 * g2 * dt;
    if (nextVy > MAX_FALL_SPEED) nextVy = MAX_FALL_SPEED;
    return { y: nextY, vy: nextVy };
  }

  function simulateJumpMetrics(charge, targetDy, windAx) {
    var vel = launchVelocityForCharge(charge);
    var x = 0;
    var y = 0;
    var vx = vel.vx;
    var vy = vel.vy;
    var launchVyAbs = Math.abs(vy);
    var ax = windAx || 0;
    var apex = 0;
    var apexTick = 0;
    var dy = targetDy || 0;
    var samples = [{ t: 0, x: 0, y: 0 }];
    for (var tick = 1; tick <= 240; tick += 1) {
      var prevX = x;
      var prevY = y;
      var vxHalf = vx + 0.5 * ax * FIXED_DT;
      x += vxHalf * FIXED_DT;
      vx = vxHalf + 0.5 * ax * FIXED_DT;

      var vStep = stepVerticalHalfStep(y, vy, launchVyAbs, FIXED_DT);
      y = vStep.y;
      vy = vStep.vy;

      if (-y > apex) {
        apex = -y;
        apexTick = tick;
      }
      samples.push({ t: tick * FIXED_DT, x: x, y: y });
      if (vy > 0 && prevY <= dy && y >= dy) {
        var frac = y === prevY ? 0 : clamp((dy - prevY) / (y - prevY), 0, 1);
        return {
          reachable: true,
          distance: prevX + (x - prevX) * frac,
          apex: apex,
          apexTime: apexTick * FIXED_DT,
          airtime: (tick - 1 + frac) * FIXED_DT,
          landingSpeed: vy,
          samples: samples
        };
      }
    }
    return { reachable: false, distance: x, apex: apex, apexTime: apexTick * FIXED_DT, airtime: 4, landingSpeed: vy, samples: samples };
  }

  var MEASURED_FLAT_FULL = simulateJumpMetrics(1.0, 0, 0);
  var MEASURED_MAX_REACH = MEASURED_FLAT_FULL.distance; // Measured directly from controller

  // Compute trajectory preview dots for the first N tutorial jumps
  function computePreviewArc(startX, startY, charge, windAx, maxPoints) {
    var vel = launchVelocityForCharge(charge);
    var x = startX;
    var y = startY;
    var vx = vel.vx;
    var vy = vel.vy;
    var launchVyAbs = Math.abs(vy);
    var ax = windAx || 0;
    var pts = [];
    var count = maxPoints || 18;
    for (var tick = 1; tick <= count * 2; tick += 1) {
      var vxHalf = vx + 0.5 * ax * FIXED_DT;
      x += vxHalf * FIXED_DT;
      vx = vxHalf + 0.5 * ax * FIXED_DT;
      var vStep = stepVerticalHalfStep(y, vy, launchVyAbs, FIXED_DT);
      y = vStep.y;
      vy = vStep.vy;
      if (tick % 2 === 0) {
        pts.push({ x: x, y: y });
      }
      if (y > startY + 120) break;
    }
    return pts;
  }

  // ===== Continuous Swept Collision Helpers (physics-tuning Pattern 2) =====
  function sweptPlatformCheck(prevX, prevY, currX, currY, plat, widthMult, ledgeRatio) {
    if (plat.collapsed) return null;
    if (currY < prevY) return null; // rising
    var pTop = plat.y;
    // Allow small snap epsilon when starting slightly on/above top
    if (prevY > pTop + 4 || currY < pTop - 0.5) return null;

    var dy = currY - prevY;
    var tHit = dy > 0.0001 ? clamp((pTop - prevY) / dy, 0, 1) : 0;
    var hitX = prevX + (currX - prevX) * tHit;
    var platHitX = plat.prevX + (plat.x - plat.prevX) * tHit;

    var baseHalf = plat.w * 0.5;
    var halfW = baseHalf * (widthMult || 1.0) + 6;
    var dist = Math.abs(hitX - platHitX);

    if (dist <= halfW) {
      var isPerfect = dist <= plat.w * 0.2;
      return {
        hit: true,
        ledgeSnap: false,
        perfect: isPerfect,
        t: tHit,
        landX: hitX,
        landY: pTop
      };
    }

    var snapMargin = plat.w * (ledgeRatio || 0.18);
    if (dist <= halfW + snapMargin) {
      var dir = hitX < platHitX ? -1 : 1;
      return {
        hit: true,
        ledgeSnap: true,
        perfect: false,
        t: tHit,
        landX: platHitX + dir * (baseHalf * 0.84),
        landY: pTop
      };
    }
    return null;
  }

  function segmentPointDistSq(ax, ay, bx, by, px, py) {
    var abx = bx - ax;
    var aby = by - ay;
    var lenSq = abx * abx + aby * aby;
    var t = lenSq > 1e-8 ? clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1) : 0;
    var cx = ax + abx * t;
    var cy = ay + aby * t;
    var dx = px - cx;
    var dy = py - cy;
    return dx * dx + dy * dy;
  }

  function sweptCircleOverlap(pPrevX, pPrevY, pCurrX, pCurrY, pR, oPrevX, oPrevY, oCurrX, oCurrY, oR) {
    // Relative motion of obstacle center relative to player center
    var relStartX = oPrevX - pPrevX;
    var relStartY = oPrevY - pPrevY;
    var relEndX = oCurrX - pCurrX;
    var relEndY = oCurrY - pCurrY;
    var sumR = pR + oR;
    return segmentPointDistSq(relStartX, relStartY, relEndX, relEndY, 0, 0) <= sumR * sumR;
  }

  // ===== Level & Sawtooth Pacing Generator =====
  function getFloorBeat(floorIdx, diffCfg) {
    if (floorIdx === 0) return { type: 'start', intensity: 0.05 };
    var mod10 = floorIdx % 10;
    if (floorIdx % diffCfg.bossEvery === 0) {
      return { type: 'climax', intensity: 0.95 };
    }
    if (floorIdx % diffCfg.bossEvery === diffCfg.bossEvery - 1) {
      return { type: 'rest', intensity: 0.15 };
    }
    if (mod10 === 8) {
      return { type: 'rest', intensity: 0.15 };
    }
    if (floorIdx <= 2) {
      return { type: 'teach', intensity: 0.15 };
    }
    // Sawtooth wave: alternate medium/high so never >2 high beats in a row
    var local = floorIdx % 5;
    if (local === 0 || local === 3) {
      return { type: 'spike', intensity: 0.72 };
    }
    return { type: 'flow', intensity: 0.45 };
  }

  function createPlatform(index, prevPlat, rng, diffCfg) {
    var beat = getFloorBeat(index, diffCfg);
    var theme = PLATFORM_THEMES[index % PLATFORM_THEMES.length];

    // Base platform width shrinks gently with depth, widened on teach/rest/boss floors
    var rawW = 76 - Math.min(20, Math.floor(index / 4) * 2) + diffCfg.widthBonus;
    if (beat.type === 'teach' || beat.type === 'rest') rawW += 12;
    if (beat.type === 'climax') rawW += 8;
    var w = clamp(rawW, 50, 96);

    // Elevation variation stays within comfortable viewport band [295, 435]
    var dy = 0;
    if (index >= 2) {
      var rawDy = Math.round(rng.range(-36, 32));
      var targetY = clamp(prevPlat.baseY + rawDy, 300, 430);
      dy = targetY - prevPlat.baseY;
    }

    // Measure exact reach at this dy so critical path is ALWAYS <= 0.72 * measured reach
    var reachAtDy = simulateJumpMetrics(1.0, dy, 0).distance;
    var maxSafeDx = Math.floor(reachAtDy * 0.72);
    var minSafeDx = Math.max(92, Math.floor((prevPlat.w + w) * 0.5 + 34));
    if (minSafeDx > maxSafeDx - 12) minSafeDx = maxSafeDx - 12;

    var dx;
    if (beat.type === 'teach') {
      dx = Math.round(rng.range(minSafeDx, Math.min(maxSafeDx, minSafeDx + 42)));
    } else if (beat.type === 'rest') {
      dx = Math.round(rng.range(minSafeDx, Math.min(maxSafeDx, minSafeDx + 48)));
    } else {
      dx = Math.round(rng.range(minSafeDx, maxSafeDx));
    }

    // Platform mechanic type
    var kind = 'normal';
    if (beat.type === 'rest') {
      kind = 'rest';
    } else if (beat.type === 'climax') {
      kind = 'boss';
    } else if (index >= diffCfg.movingFrom && beat.type !== 'teach') {
      var roll = rng.next();
      if (index >= diffCfg.fragileFrom && roll < 0.24) {
        kind = 'fragile';
      } else if (roll < 0.48) {
        kind = 'moving';
      } else if (roll < 0.64) {
        kind = 'spring';
      }
    }

    // If moving horizontally, shrink oscillation so worst-case distance STILL stays <= 0.72 * reach
    var moveAmp = 0;
    var moveSpeed = 0;
    var moveAxis = 'x';
    var movePhase = 0;
    if (kind === 'moving') {
      moveAxis = rng.next() < 0.65 ? 'x' : 'y';
      moveSpeed = rng.range(1.6, 2.5) + Math.min(0.8, index * 0.015);
      movePhase = rng.range(0, Math.PI * 2);
      if (moveAxis === 'x') {
        var maxAmp = Math.max(10, Math.min(26, Math.floor((maxSafeDx - dx) * 0.8)));
        if (maxAmp < 12) {
          dx = Math.max(minSafeDx, dx - 18);
          maxAmp = 18;
        }
        moveAmp = maxAmp;
      } else {
        moveAmp = 18;
      }
    }

    var baseX = prevPlat.baseX + dx;
    var baseY = prevPlat.baseY + dy;

    return {
      index: index,
      kind: kind, // 'normal' | 'moving' | 'fragile' | 'spring' | 'rest' | 'boss' | 'gold'
      isBonus: false,
      themeId: theme.id,
      themeIcon: theme.icon,
      beat: beat,
      baseX: baseX,
      baseY: baseY,
      x: baseX,
      y: baseY,
      prevX: baseX,
      prevY: baseY,
      w: w,
      h: PLAT_H,
      moveAxis: moveAxis,
      moveAmp: moveAmp,
      moveSpeed: moveSpeed,
      movePhase: movePhase,
      moveTime: 0,
      standTimer: 0,
      collapseLimit: kind === 'fragile' ? 1.5 : 0,
      collapsed: false,
      visited: false
    };
  }

  function maybeCreateBonusGold(prevPlat, nextPlat, rng) {
    // Optional floating gold platform on mid-act floors (3..7, 13..17, etc.)
    if (nextPlat.index < 3 || nextPlat.kind === 'rest' || nextPlat.kind === 'boss') return null;
    if (rng.next() > 0.28) return null;
    var dy = -58;
    var reach = simulateJumpMetrics(1.0, dy, 0).distance;
    var dx = Math.round(clamp(reach * rng.range(0.76, 0.88), prevPlat.w + 50, reach * 0.91));
    // Ensure it sits visually distinct from nextPlat
    var bx = prevPlat.baseX + dx;
    var by = clamp(prevPlat.baseY + dy, 240, 355);
    if (Math.abs(bx - nextPlat.baseX) < 42 && Math.abs(by - nextPlat.baseY) < 42) {
      bx = nextPlat.baseX + 26;
      by = nextPlat.baseY - 62;
    }
    return {
      index: nextPlat.index,
      kind: 'gold',
      isBonus: true,
      themeId: 'gold',
      themeIcon: '👑',
      beat: { type: 'bonus', intensity: 0.6 },
      baseX: bx,
      baseY: by,
      x: bx,
      y: by,
      prevX: bx,
      prevY: by,
      w: 52,
      h: 22,
      moveAxis: 'y',
      moveAmp: 6,
      moveSpeed: 2.2,
      movePhase: 0,
      moveTime: 0,
      standTimer: 0,
      collapseLimit: 2.2,
      collapsed: false,
      visited: false
    };
  }

  // ===== Run State Factory =====
  function createRun(opts) {
    var options = opts || {};
    var diffId = DIFF_MAP[options.diffId] ? options.diffId : 'standard';
    var diffCfg = DIFF_MAP[diffId];
    var seed = (Number(options.seed) >>> 0) || hashSeed(Date.now() & 0xFFFFFFFF, 1337);

    var levelRng = createRng(hashSeed(seed, 101));
    var hazardRng = createRng(hashSeed(seed, 202));
    var cardRng = createRng(hashSeed(seed, 303));

    var startPlat = {
      index: 0,
      kind: 'normal',
      isBonus: false,
      themeId: 'desk',
      themeIcon: '💻',
      beat: { type: 'start', intensity: 0.05 },
      baseX: 88,
      baseY: 400,
      x: 88,
      y: 400,
      prevX: 88,
      prevY: 400,
      w: 88,
      h: PLAT_H,
      moveAxis: 'x',
      moveAmp: 0,
      moveSpeed: 0,
      movePhase: 0,
      moveTime: 0,
      standTimer: 0,
      collapseLimit: 0,
      collapsed: false,
      visited: true
    };

    var platforms = [startPlat];
    var bonusPlatforms = [];
    var prev = startPlat;
    for (var i = 1; i <= 8; i += 1) {
      var p = createPlatform(i, prev, levelRng, diffCfg);
      platforms.push(p);
      var b = maybeCreateBonusGold(prev, p, levelRng);
      if (b) bonusPlatforms.push(b);
      prev = p;
    }

    return {
      schemaVersion: SAVE_VERSION,
      seed: seed,
      seedCode: formatSeedCode(seed),
      isDaily: !!options.isDaily,
      dailyDate: options.dailyDate || '',
      diffId: diffId,
      diffCfg: diffCfg,
      levelRng: levelRng,
      hazardRng: hazardRng,
      cardRng: cardRng,

      phase: 'play', // 'play' | 'perk_choice' | 'curse_choice' | 'dead'
      tick: 0,
      floor: 0,
      maxFloor: 0,
      score: 0,
      perfectStreak: 0,
      maxPerfectStreak: 0,
      jumpsMade: 0,
      stompCount: 0,
      ledgeSnapCount: 0,
      goldCollected: 0,

      dashMeter: 0, // 0..100
      dashActive: false,
      dashTargetFloor: 0,
      dashStartX: 0,
      dashStartY: 0,
      dashEndX: 0,
      dashEndY: 0,
      dashProgress: 0,

      shields: diffCfg.startShield,
      invincibleTicks: 0,
      bossFrenzyFloorsLeft: 0,

      perks: [],
      curses: [],
      pendingChoices: [],
      lastPerkFloor: -1,
      lastCurseFloor: -1,

      player: {
        x: startPlat.x,
        y: startPlat.y,
        prevX: startPlat.x,
        prevY: startPlat.y,
        vx: 0,
        vy: 0,
        launchVyAbs: VY_MIN,
        onGround: true,
        platRef: startPlat,
        charging: false,
        charge: 0,
        airJumpUsed: false,
        lastGroundTick: 0,
        lastPressTick: NEVER_TICK,
        inputHeld: false,
        scaleX: 1,
        scaleY: 1,
        slideVx: 0,
        facing: 1,
        jumpedFromIndex: 0
      },

      platforms: platforms,
      bonusPlatforms: bonusPlatforms,
      obstacles: [],
      hazardCooldown: 2.2,
      nextObstacleId: 1,
      windAx: 0,
      windPhase: 0,

      cameraX: startPlat.x - 88,
      cameraY: startPlat.y - 400,
      prevCameraX: startPlat.x - 88,
      prevCameraY: startPlat.y - 400,

      // Game-feel visual timers (managed cleanly, never desyncing physics)
      trauma: 0,
      hitStopRemaining: 0,
      hitStopId: 0,
      deathCause: '',
      deathDetail: '',
      deathTargetName: '',
      events: []
    };
  }

  function hasPerk(run, perkId) {
    return run.perks.indexOf(perkId) !== -1;
  }

  function hasCurse(run, curseId) {
    return run.curses.indexOf(curseId) !== -1;
  }

  function getScoreMultiplier(run) {
    var base = run.diffCfg.scoreMult;
    var curseBonus = 0;
    for (var i = 0; i < run.curses.length; i += 1) {
      var c = CURSE_MAP[run.curses[i]];
      if (c) curseBonus += c.multBonus;
    }
    var highRoller = hasPerk(run, 'high_roller') ? run.curses.length * 0.25 : 0;
    var streakMult = 0;
    if (run.perfectStreak > 0) {
      var perStreak = hasPerk(run, 'perfect_mania') ? 0.35 : 0.2;
      var capped = hasPerk(run, 'perfect_mania') ? run.perfectStreak : Math.min(5, run.perfectStreak);
      streakMult = capped * perStreak;
    }
    return +(base + curseBonus + highRoller + streakMult).toFixed(2);
  }

  function pushEvent(run, evt) {
    run.events.push(evt);
  }

  function addTrauma(run, amount) {
    run.trauma = clamp(run.trauma + amount, 0, 1);
  }

  function stepTrauma(trauma, decay, dt) {
    return Math.max(0, trauma - (decay || 1.6) * dt);
  }

  function triggerHitStop(run, durationSec) {
    run.hitStopId += 1;
    if (durationSec > run.hitStopRemaining) {
      run.hitStopRemaining = durationSec;
    }
    return run.hitStopId;
  }

  // ===== Input Handlers (called from pointer/key events, consumed in fixed tick) =====
  function onPressDown(run) {
    if (run.phase !== 'play' || run.dashActive) return;
    var p = run.player;
    p.inputHeld = true;
    p.lastPressTick = run.tick;

    // Grounded or within Coyote Time -> begin charging immediately!
    if (p.onGround || (run.tick - p.lastGroundTick <= COYOTE_TICKS && !p.charging && p.vy >= 0)) {
      if (!p.onGround) {
        // Coyote rescue: arrest fall slightly while charging for a micro-hop or instant launch
        p.lastGroundTick = NEVER_TICK;
        launchPlayer(run, 0.42);
        return;
      }
      p.charging = true;
      p.charge = 0;
      pushEvent(run, { type: 'charge_start', x: p.x, y: p.y });
      return;
    }

    // Airborne double jump (【空中蹬腿】)
    if (!p.onGround && hasPerk(run, 'air_kick') && !p.airJumpUsed) {
      p.airJumpUsed = true;
      p.vy = DOUBLE_JUMP_VY;
      p.vx = Math.max(p.vx, 190) + DOUBLE_JUMP_VX_BOOST;
      p.launchVyAbs = Math.abs(DOUBLE_JUMP_VY);
      p.scaleX = 0.78;
      p.scaleY = 1.26;
      addTrauma(run, 0.14);
      pushEvent(run, { type: 'double_jump', x: p.x, y: p.y });
    }
  }

  function onPressUp(run) {
    var p = run.player;
    p.inputHeld = false;
    if (run.phase !== 'play' || run.dashActive) return;
    if (p.charging) {
      var c = p.charge;
      p.charging = false;
      p.charge = 0;
      launchPlayer(run, c);
    }
  }

  function launchPlayer(run, charge) {
    var p = run.player;
    var vel = launchVelocityForCharge(charge);
    p.onGround = false;
    p.platRef = null;
    p.lastGroundTick = NEVER_TICK;
    p.lastPressTick = NEVER_TICK;
    p.vx = vel.vx;
    p.vy = vel.vy;
    p.launchVyAbs = Math.abs(vel.vy);
    p.slideVx = 0;
    p.airJumpUsed = false;
    p.scaleX = 0.78;
    p.scaleY = 1.28;
    p.jumpedFromIndex = run.floor;
    run.jumpsMade += 1;
    pushEvent(run, { type: 'jump', x: p.x, y: p.y, charge: charge });
  }

  // ===== Choice Resolution (Perks & Mandatory Curses) =====
  function rollPerkChoices(run) {
    var pool = [];
    for (var i = 0; i < PERKS.length; i += 1) {
      if (!hasPerk(run, PERKS[i].id)) pool.push(PERKS[i]);
    }
    if (pool.length === 0) return [];
    var shuffled = run.cardRng.shuffle(pool);
    return shuffled.slice(0, Math.min(3, shuffled.length));
  }

  function rollCurseChoices(run) {
    var pool = [];
    for (var i = 0; i < CURSES.length; i += 1) {
      if (!hasCurse(run, CURSES[i].id)) pool.push(CURSES[i]);
    }
    if (pool.length === 0) return [];
    var shuffled = run.cardRng.shuffle(pool);
    return shuffled.slice(0, Math.min(2, shuffled.length));
  }

  function chooseCard(run, cardId) {
    if (run.phase === 'perk_choice') {
      if (!PERK_MAP[cardId]) return false;
      if (!hasPerk(run, cardId)) {
        run.perks.push(cardId);
      }
      if (cardId === 'thick_skin') {
        run.shields = Math.min(2, run.shields + 1);
      }
      run.pendingChoices = [];
      run.phase = 'play';
      run.invincibleTicks = Math.max(run.invincibleTicks, 45);
      pushEvent(run, { type: 'perk_picked', id: cardId });
      return true;
    }
    if (run.phase === 'curse_choice') {
      if (!CURSE_MAP[cardId]) return false;
      if (!hasCurse(run, cardId)) {
        run.curses.push(cardId);
      }
      run.pendingChoices = [];
      run.phase = 'play';
      run.bossFrenzyFloorsLeft = 2;
      run.invincibleTicks = Math.max(run.invincibleTicks, 50);
      run.obstacles = [];
      run.hazardCooldown = 0.7;
      addTrauma(run, 0.35);
      pushEvent(run, { type: 'curse_picked', id: cardId });
      return true;
    }
    return false;
  }

  // ===== World Generation Maintenance =====
  function ensureAheadPlatforms(run) {
    var last = run.platforms[run.platforms.length - 1];
    while (last.index < run.floor + 8) {
      var nextP = createPlatform(last.index + 1, last, run.levelRng, run.diffCfg);
      run.platforms.push(nextP);
      var bonus = maybeCreateBonusGold(last, nextP, run.levelRng);
      if (bonus) run.bonusPlatforms.push(bonus);
      last = nextP;
    }
    // Trim old platforms behind camera
    while (run.platforms.length > 14 && run.platforms[0].index < run.floor - 3) {
      run.platforms.shift();
    }
    while (run.bonusPlatforms.length > 8 && run.bonusPlatforms[0].index < run.floor - 2) {
      run.bonusPlatforms.shift();
    }
  }

  function findPlatformByIndex(run, idx) {
    for (var i = 0; i < run.platforms.length; i += 1) {
      if (run.platforms[i].index === idx) return run.platforms[i];
    }
    return null;
  }

  // ===== Invincible Dash ("准点下班冲刺") =====
  function startInvincibleDash(run) {
    var span = hasPerk(run, 'dash_turbo') ? 4 : 3;
    run.dashMeter = 0;
    run.dashActive = true;
    run.dashTargetFloor = run.floor + span;
    ensureAheadPlatforms(run);
    var target = findPlatformByIndex(run, run.dashTargetFloor);
    if (!target) {
      run.dashActive = false;
      return;
    }
    run.dashStartX = run.player.x;
    run.dashStartY = run.player.y;
    run.dashEndX = target.baseX;
    run.dashEndY = target.baseY;
    run.dashProgress = 0;
    run.player.onGround = false;
    run.player.charging = false;
    run.player.charge = 0;
    run.player.platRef = null;
    addTrauma(run, 0.45);
    pushEvent(run, { type: 'dash_start', fromFloor: run.floor, toFloor: run.dashTargetFloor });
  }

  // ===== Flying Obstacles Spawner & Updater =====
  function spawnObstacle(run) {
    var nextPlat = findPlatformByIndex(run, run.floor + 1);
    var curPlat = findPlatformByIndex(run, run.floor);
    if (!nextPlat || !curPlat) return;

    // Rest stations and tutorial floors 0..2 are hazard-free
    if (run.floor < 2 || curPlat.kind === 'rest' || nextPlat.kind === 'rest') return;

    var roll = run.hazardRng.next();
    var kind = roll < 0.52 ? 'pan' : (roll < 0.8 ? 'reddot' : 'alarm');
    var spawnX = run.cameraX + 410;
    var midY = (curPlat.baseY + nextPlat.baseY) * 0.5;
    // Place obstacles cleanly in jump arc band so player can jump over, duck/wait, or stomp
    var laneOffset = run.hazardRng.range(-105, -36);
    var baseY = clamp(midY + laneOffset, 185, 360);
    var speed = (kind === 'pan' ? 175 : (kind === 'alarm' ? 148 : 132)) + Math.min(85, run.floor * 2.4);
    if (run.bossFrenzyFloorsLeft > 0) speed *= 1.16;

    run.obstacles.push({
      id: run.nextObstacleId++,
      kind: kind, // 'pan' | 'reddot' | 'alarm'
      x: spawnX,
      y: baseY,
      prevX: spawnX,
      prevY: baseY,
      baseY: baseY,
      vx: -speed,
      r: kind === 'pan' ? 16 : 14,
      bobAmp: kind === 'pan' ? 0 : (kind === 'reddot' ? 20 : 14),
      bobFreq: kind === 'reddot' ? 4.2 : 5.5,
      age: 0,
      telegraph: 0.65, // 0.65s warning arrow at right edge before entering playfield
      smashed: false
    });
  }

  function getObstacleLabel(kind) {
    if (kind === 'pan') return '老板黑锅';
    if (kind === 'reddot') return '紧急微信红点';
    return '周一早会闹钟';
  }

  function die(run, cause, targetName) {
    if (run.phase === 'dead') return;
    run.phase = 'dead';
    run.deathCause = cause;
    run.deathTargetName = targetName || '';
    run.deathDetail = buildDeathEpitaph(run);
    addTrauma(run, 0.92);
    triggerHitStop(run, 0.12);
    pushEvent(run, { type: 'death', cause: cause, floor: run.floor, score: run.score, detail: run.deathDetail });
  }

  function buildDeathEpitaph(run) {
    var cursePrefix = '';
    if (run.curses.length > 0) {
      var names = [];
      for (var i = 0; i < Math.min(2, run.curses.length); i += 1) {
        var c = CURSE_MAP[run.curses[i]];
        if (c) names.push(c.name);
      }
      cursePrefix = '背着【' + names.join('+') + '】';
    }
    var fl = '第 ' + run.floor + ' 层';
    if (run.deathCause === 'hit_obstacle') {
      return cursePrefix + '冲到' + fl + '，空中一头撞上「' + (run.deathTargetName || '老板黑锅') + '」直接下线';
    }
    if (run.deathCause === 'fall_collapse') {
      return cursePrefix + '在' + fl + '摸鱼太久，脚下画大饼原地塌陷';
    }
    if (run.deathCause === 'fall_ice') {
      return cursePrefix + '在' + fl + '冰面脚滑，优雅地滑进了加班深渊';
    }
    if (run.deathCause === 'fall_overshoot') {
      return cursePrefix + '在' + fl + '蓄力太猛，直接跃过工位飞向天台';
    }
    return cursePrefix + '在' + fl + '差一毫米踩空，与准点下班擦肩而过';
  }

  // ===== Landing Resolution =====
  function resolveLanding(run, plat, check) {
    var p = run.player;
    p.x = check.landX;
    p.y = check.landY;
    p.vx = 0;
    p.vy = 0;
    p.onGround = true;
    p.platRef = plat;
    p.lastGroundTick = run.tick;
    p.airJumpUsed = false;
    p.scaleX = 1.24;
    p.scaleY = 0.76;

    // Ice curse imparts brief landing slide momentum
    if (hasCurse(run, 'ice_slide') && !plat.visited) {
      p.slideVx = 92;
    } else {
      p.slideVx = 0;
    }

    var isNewFloor = !plat.visited;
    plat.visited = true;

    if (plat.isBonus) {
      if (isNewFloor) {
        run.goldCollected += 1;
        var goldMult = getScoreMultiplier(run) * (hasPerk(run, 'gold_magnet') ? 2 : 1);
        var goldPts = Math.round(250 * goldMult);
        run.score += goldPts;
        var dashAdd = hasPerk(run, 'gold_magnet') ? 65 : 45;
        run.dashMeter = Math.min(100, run.dashMeter + dashAdd);
        addTrauma(run, 0.32);
        pushEvent(run, { type: 'gold_land', x: p.x, y: p.y, pts: goldPts });
      }
      // Check buffered press
      if (p.inputHeld && run.tick - p.lastPressTick <= BUFFER_TICKS) {
        p.charging = true;
        p.charge = 0;
        p.lastPressTick = NEVER_TICK;
      }
      return;
    }

    var floorAdvanced = plat.index > run.floor;
    if (floorAdvanced) {
      var skipped = plat.index - run.floor - 1;
      run.floor = plat.index;
      if (run.floor > run.maxFloor) run.maxFloor = run.floor;
      if (run.bossFrenzyFloorsLeft > 0) run.bossFrenzyFloorsLeft -= 1;

      // Thick Skin regenerates 1 shield every 10 floors
      if (hasPerk(run, 'thick_skin') && run.floor > 0 && run.floor % 10 === 0 && run.shields < 2) {
        run.shields += 1;
        pushEvent(run, { type: 'shield_regen', x: p.x, y: p.y });
      }

      if (check.perfect) {
        run.perfectStreak += 1;
        if (run.perfectStreak > run.maxPerfectStreak) run.maxPerfectStreak = run.perfectStreak;
      } else {
        run.perfectStreak = 0;
      }

      var mult = getScoreMultiplier(run);
      var basePts = check.perfect ? 100 : 50;
      if (skipped > 0) basePts += skipped * 60;
      if (check.ledgeSnap) {
        run.ledgeSnapCount += 1;
        basePts *= hasPerk(run, 'edge_dancer') ? 3 : 2;
      }
      if (plat.kind === 'spring' && hasPerk(run, 'gold_magnet')) {
        basePts *= 2;
      }
      var gained = Math.round(basePts * mult);
      run.score += gained;

      // Dash meter charge
      var dashGain = check.perfect ? 34 : 12;
      if (plat.kind === 'spring' && hasPerk(run, 'gold_magnet')) dashGain += 25;
      if (hasPerk(run, 'dash_turbo')) dashGain = Math.round(dashGain * 1.45);
      run.dashMeter = Math.min(100, run.dashMeter + dashGain);

      // Shockwave perk clears all active obstacles on Perfect!
      if (check.perfect && hasPerk(run, 'shockwave') && run.obstacles.length > 0) {
        var cleared = run.obstacles.length;
        run.obstacles = [];
        run.stompCount += cleared;
        var wavePts = Math.round(cleared * 90 * mult);
        run.score += wavePts;
        addTrauma(run, 0.36);
        pushEvent(run, { type: 'shockwave', x: p.x, y: p.y, count: cleared, pts: wavePts });
      }

      addTrauma(run, check.perfect ? 0.24 : 0.1);
      pushEvent(run, {
        type: 'land',
        x: p.x,
        y: p.y,
        floor: run.floor,
        pts: gained,
        perfect: check.perfect,
        streak: run.perfectStreak,
        ledgeSnap: check.ledgeSnap,
        skipped: skipped
      });

      ensureAheadPlatforms(run);

      // Check Rest Station (Perk 3-pick-1) or Boss Milestone (Mandatory Curse 2-pick-1)
      if (plat.kind === 'rest' && run.lastPerkFloor !== plat.index) {
        var perkOpts = rollPerkChoices(run);
        if (perkOpts.length > 0) {
          run.lastPerkFloor = plat.index;
          run.pendingChoices = perkOpts;
          run.phase = 'perk_choice';
          run.obstacles = [];
          p.charging = false;
          p.inputHeld = false;
          pushEvent(run, { type: 'open_perk_choice', floor: run.floor, choices: perkOpts });
          return;
        }
      }

      if (plat.kind === 'boss' && run.lastCurseFloor !== plat.index) {
        var curseOpts = rollCurseChoices(run);
        if (curseOpts.length > 0) {
          run.lastCurseFloor = plat.index;
          run.pendingChoices = curseOpts;
          run.phase = 'curse_choice';
          run.obstacles = [];
          p.charging = false;
          p.inputHeld = false;
          addTrauma(run, 0.4);
          pushEvent(run, { type: 'open_curse_choice', floor: run.floor, choices: curseOpts });
          return;
        }
      }

      // Full Dash meter -> auto-launch Invincible Dash!
      if (run.dashMeter >= 100 && plat.kind !== 'spring') {
        startInvincibleDash(run);
        return;
      }

      // Spring platform -> instant joyous high bounce onto next platform!
      if (plat.kind === 'spring') {
        var nextP = findPlatformByIndex(run, run.floor + 1);
        p.onGround = false;
        p.platRef = null;
        p.lastGroundTick = NEVER_TICK;
        p.vy = SPRING_BOOST_VY;
        p.launchVyAbs = Math.abs(SPRING_BOOST_VY);
        if (nextP) {
          // Aim nicely toward next platform center
          var simAir = simulateJumpMetrics(1.0, nextP.baseY - p.y, 0).airtime;
          p.vx = clamp((nextP.baseX - p.x) / Math.max(0.45, simAir * 1.03), 160, 360);
        } else {
          p.vx = SPRING_BOOST_VX;
        }
        p.scaleX = 0.72;
        p.scaleY = 1.34;
        var springPts = Math.round(80 * mult);
        run.score += springPts;
        addTrauma(run, 0.25);
        pushEvent(run, { type: 'spring_bounce', x: p.x, y: p.y, pts: springPts });
        return;
      }
    } else {
      // Landed back on same platform
      pushEvent(run, { type: 'land_same', x: p.x, y: p.y });
    }

    // Consume Jump Buffer if player held before touching down!
    if (p.inputHeld && run.tick - p.lastPressTick <= BUFFER_TICKS) {
      p.charging = true;
      p.charge = 0;
      p.lastPressTick = NEVER_TICK;
      pushEvent(run, { type: 'charge_start', x: p.x, y: p.y, buffered: true });
    }
  }

  // ===== Single Fixed 60Hz Simulation Step (physics-tuning Pattern 1) =====
  function stepFixed(run) {
    if (run.phase !== 'play') return;
    run.tick += 1;

    var p = run.player;
    p.prevX = p.x;
    p.prevY = p.y;
    run.prevCameraX = run.cameraX;
    run.prevCameraY = run.cameraY;

    if (run.invincibleTicks > 0) run.invincibleTicks -= 1;

    // Bullet time slows world hazards & moving platforms while charging
    var worldScale = (p.charging && hasPerk(run, 'bullet_time')) ? 0.4 : 1.0;
    var worldDt = FIXED_DT * worldScale;

    // 1. Update wind curse
    if (hasCurse(run, 'side_wind')) {
      run.windPhase += FIXED_DT * 1.15;
      run.windAx = Math.sin(run.windPhase) * 128;
    } else {
      run.windAx = 0;
    }

    // 2. Update all platforms (record prevX/prevY for swept landing & clean rider carrying)
    var allPlats = run.platforms.concat(run.bonusPlatforms);
    for (var i = 0; i < allPlats.length; i += 1) {
      var pl = allPlats[i];
      pl.prevX = pl.x;
      pl.prevY = pl.y;
      if (pl.moveAmp > 0 && !pl.collapsed) {
        pl.moveTime += worldDt;
        var offset = Math.sin(pl.moveTime * pl.moveSpeed + pl.movePhase) * pl.moveAmp;
        if (pl.moveAxis === 'x') {
          pl.x = pl.baseX + offset;
        } else {
          pl.y = pl.baseY + offset;
        }
      }
    }

    // 3. Handle Invincible Dash flight
    if (run.dashActive) {
      run.dashProgress += FIXED_DT * 1.95;
      var t = clamp(run.dashProgress, 0, 1);
      var ease = 1 - Math.pow(1 - t, 3);
      p.x = run.dashStartX + (run.dashEndX - run.dashStartX) * ease;
      p.y = run.dashStartY + (run.dashEndY - run.dashStartY) * ease - Math.sin(t * Math.PI) * 115;
      p.scaleX = 1.25;
      p.scaleY = 0.8;

      // Smash any obstacles during dash
      for (var di = run.obstacles.length - 1; di >= 0; di -= 1) {
        var dob = run.obstacles[di];
        var ddx = dob.x - p.x;
        var ddy = dob.y - (p.y - PLAYER_H * 0.5);
        if (ddx * ddx + ddy * ddy <= 46 * 46) {
          run.obstacles.splice(di, 1);
          run.stompCount += 1;
          var dpts = Math.round(120 * getScoreMultiplier(run));
          run.score += dpts;
          addTrauma(run, 0.25);
          pushEvent(run, { type: 'stomp_obstacle', x: dob.x, y: dob.y, pts: dpts, kind: dob.kind });
        }
      }

      if (t >= 1) {
        run.dashActive = false;
        var dest = findPlatformByIndex(run, run.dashTargetFloor);
        if (dest) {
          resolveLanding(run, dest, { hit: true, ledgeSnap: false, perfect: true, t: 1, landX: dest.x, landY: dest.y });
        }
      }
      updateCamera(run);
      return;
    }

    // 4. Player grounded vs airborne physics
    if (p.onGround && p.platRef) {
      var curPl = p.platRef;
      // Carry player cleanly with platform delta (no double-velocity bug)
      p.x += (curPl.x - curPl.prevX);
      p.y = curPl.y;
      p.lastGroundTick = run.tick;

      // Ice slide curse decay
      if (Math.abs(p.slideVx) > 1) {
        p.x += p.slideVx * FIXED_DT;
        p.slideVx *= 0.88;
        if (Math.abs(p.slideVx) < 3) p.slideVx = 0;
        var halfSlide = curPl.w * 0.5 * (hasPerk(run, 'wide_feet') ? 1.2 : 1.0) + 6;
        if (Math.abs(p.x - curPl.x) > halfSlide) {
          // Slid off ice edge -> airborne (Coyote Time still gives 6 ticks to jump!)
          p.onGround = false;
          p.platRef = null;
          p.vx = p.slideVx * 0.6;
          p.vy = 20;
          p.slideVx = 0;
          p.deathHint = 'fall_ice';
        }
      }

      // Platform collapse timer (fragile platform or timed_pie curse on floors >= 1)
      var collapseLim = curPl.collapseLimit;
      if (hasCurse(run, 'timed_pie') && curPl.index >= 1) {
        collapseLim = collapseLim > 0 ? Math.min(collapseLim, 1.8) : 1.8;
      }
      if (collapseLim > 0 && p.onGround) {
        curPl.standTimer += FIXED_DT;
        if (curPl.standTimer >= collapseLim) {
          curPl.collapsed = true;
          p.onGround = false;
          p.platRef = null;
          p.vx = 0;
          p.vy = 30;
          p.deathHint = 'fall_collapse';
          addTrauma(run, 0.25);
          pushEvent(run, { type: 'platform_collapse', x: curPl.x, y: curPl.y });
        }
      }

      // Charging while on ground
      if (p.onGround && p.charging) {
        var cRate = CHARGE_RATE * (hasCurse(run, 'fast_charge') ? 1.45 : 1.0);
        p.charge = Math.min(1, p.charge + cRate * FIXED_DT);
        // Area-preserving squash (1.0 -> 1.28 x 0.72)
        p.scaleX = 1 + 0.28 * p.charge;
        p.scaleY = 1 - 0.28 * p.charge;
      } else if (p.onGround) {
        // Spring back smoothly to rest (1, 1)
        p.scaleX += (1 - p.scaleX) * 0.22;
        p.scaleY += (1 - p.scaleY) * 0.22;
        if (Math.abs(p.scaleX - 1) < 0.005) p.scaleX = 1;
        if (Math.abs(p.scaleY - 1) < 0.005) p.scaleY = 1;
      }
    } else {
      // Airborne half-step integration (exact match with jump_tuner.py --integrator half)
      var ax = run.windAx;
      var vxHalf = p.vx + 0.5 * ax * FIXED_DT;
      p.x += vxHalf * FIXED_DT;
      p.vx = vxHalf + 0.5 * ax * FIXED_DT;

      var vStep = stepVerticalHalfStep(p.y, p.vy, p.launchVyAbs, FIXED_DT);
      p.y = vStep.y;
      p.vy = vStep.vy;

      // Subtle velocity-based stretch while airborne
      p.scaleX += (1 - p.scaleX) * 0.14;
      p.scaleY += (1 - p.scaleY) * 0.14;

      // Swept AABB landing detection against all platforms (bonus + main)
      if (p.vy >= 0) {
        var widthMult = hasPerk(run, 'wide_feet') ? 1.2 : 1.0;
        var ledgeRatio = hasPerk(run, 'edge_dancer') ? 0.24 : 0.18;
        var bestHit = null;
        var bestPlat = null;
        for (var j = 0; j < allPlats.length; j += 1) {
          var cand = allPlats[j];
          var hit = sweptPlatformCheck(p.prevX, p.prevY, p.x, p.y, cand, widthMult, ledgeRatio);
          if (hit && (!bestHit || hit.t < bestHit.t)) {
            bestHit = hit;
            bestPlat = cand;
          }
        }
        if (bestHit && bestPlat) {
          p.deathHint = '';
          resolveLanding(run, bestPlat, bestHit);
        }
      }

      // Fall below kill plane
      if (run.phase === 'play' && !p.onGround && p.y > 560) {
        var nextPl = findPlatformByIndex(run, run.floor + 1);
        var cause = p.deathHint || (nextPl && p.x > nextPl.baseX + nextPl.w * 0.5 ? 'fall_overshoot' : 'fall_short');
        die(run, cause, '');
        return;
      }
    }

    // 5. Update & spawn flying obstacles (Swept Circle Collision)
    if (run.phase === 'play') {
      var rateMult = run.diffCfg.hazardRate * (hasCurse(run, 'pan_rain') ? 1.85 : 1.0) * (run.bossFrenzyFloorsLeft > 0 ? 1.45 : 1.0);
      run.hazardCooldown -= worldDt * rateMult;
      if (run.hazardCooldown <= 0) {
        spawnObstacle(run);
        var baseCd = Math.max(1.25, 2.7 - run.floor * 0.035);
        run.hazardCooldown = baseCd + run.hazardRng.range(-0.3, 0.45);
      }

      var pPrevCy = p.prevY - PLAYER_H * 0.5;
      var pCurrCy = p.y - PLAYER_H * 0.5;

      for (var oi = run.obstacles.length - 1; oi >= 0; oi -= 1) {
        var ob = run.obstacles[oi];
        ob.prevX = ob.x;
        ob.prevY = ob.y;
        if (ob.telegraph > 0) {
          ob.telegraph -= worldDt;
          // Keep anchored just off right screen edge while telegraphing
          ob.x = run.cameraX + 382;
          ob.prevX = ob.x;
          continue;
        }
        ob.age += worldDt;
        ob.x += ob.vx * worldDt;
        if (ob.bobAmp > 0) {
          ob.y = ob.baseY + Math.sin(ob.age * ob.bobFreq) * ob.bobAmp;
        }

        // Remove if far behind camera
        if (ob.x < run.cameraX - 80) {
          run.obstacles.splice(oi, 1);
          continue;
        }

        // Continuous swept collision against player body
        var collided = sweptCircleOverlap(
          p.prevX, pPrevCy, p.x, pCurrCy, PLAYER_RADIUS,
          ob.prevX, ob.prevY, ob.x, ob.y, ob.r
        );
        if (!collided) continue;

        // Check stomp from above (【反手接锅】)
        var isStomp = !p.onGround && p.vy > 0 && hasPerk(run, 'pan_stomp') && (p.prevY <= ob.y + ob.r * 0.55);
        if (isStomp) {
          run.obstacles.splice(oi, 1);
          p.vy = -565;
          p.launchVyAbs = 565;
          p.airJumpUsed = false; // stomping refreshes air jump!
          p.scaleX = 1.3;
          p.scaleY = 0.72;
          run.stompCount += 1;
          var stompPts = Math.round(150 * getScoreMultiplier(run));
          run.score += stompPts;
          run.dashMeter = Math.min(100, run.dashMeter + (hasPerk(run, 'dash_turbo') ? 36 : 25));
          addTrauma(run, 0.35);
          triggerHitStop(run, 0.045);
          pushEvent(run, { type: 'stomp_obstacle', x: ob.x, y: ob.y, pts: stompPts, kind: ob.kind });
          continue;
        }

        if (run.invincibleTicks > 0) {
          run.obstacles.splice(oi, 1);
          continue;
        }

        if (run.shields > 0) {
          run.shields -= 1;
          run.invincibleTicks = 72; // 1.2s i-frames
          run.obstacles.splice(oi, 1);
          if (hasPerk(run, 'thorns_shield')) {
            run.obstacles = [];
          }
          addTrauma(run, 0.55);
          triggerHitStop(run, 0.065);
          pushEvent(run, { type: 'shield_break', x: p.x, y: pCurrCy, thorns: hasPerk(run, 'thorns_shield') });
          break;
        }

        // Fatal obstacle hit
        die(run, 'hit_obstacle', getObstacleLabel(ob.kind));
        return;
      }
    }

    updateCamera(run);
  }

  function updateCamera(run) {
    var p = run.player;
    var anchorPlat = findPlatformByIndex(run, run.floor);
    var targetX = Math.max(run.cameraX, (p.onGround && anchorPlat ? anchorPlat.baseX : p.x) - 82);
    run.cameraX += (targetX - run.cameraX) * 0.14;
    var targetY = clamp((p.y - 385) * 0.25, -45, 45);
    run.cameraY += (targetY - run.cameraY) * 0.08;
  }

  // ===== Variable-Frame-Rate Accumulator Driver (physics-tuning Pattern 1) =====
  function createLoopDriver() {
    return { accumulator: 0, alpha: 0 };
  }

  function advanceRealTime(run, driver, rawDt) {
    var dt = clamp(rawDt, 0, 0.1);
    // Real-time trauma decay & hit-stop countdown (game-feel Pattern 1 & 2)
    run.trauma = stepTrauma(run.trauma, 1.65, dt);
    if (run.hitStopRemaining > 0) {
      run.hitStopRemaining = Math.max(0, run.hitStopRemaining - dt);
      return 0;
    }
    if (run.phase !== 'play') {
      driver.accumulator = 0;
      driver.alpha = 1;
      return 0;
    }

    driver.accumulator += dt;
    var steps = 0;
    while (driver.accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      stepFixed(run);
      driver.accumulator -= FIXED_DT;
      steps += 1;
      if (run.phase !== 'play') {
        driver.accumulator = 0;
        break;
      }
    }
    if (steps === MAX_STEPS_PER_FRAME && driver.accumulator > FIXED_DT) {
      driver.accumulator = 0;
    }
    driver.alpha = driver.accumulator / FIXED_DT;
    return steps;
  }

  function getInterpolatedPlayerPos(run, alpha) {
    var a = clamp(alpha, 0, 1);
    var p = run.player;
    return {
      x: p.prevX + (p.x - p.prevX) * a,
      y: p.prevY + (p.y - p.prevY) * a
    };
  }

  function getBuildTitle(run) {
    if (run.curses.length >= 4 && run.floor >= 25) return '天选抗压战神';
    if (hasPerk(run, 'pan_stomp') && run.stompCount >= 4) return '反手碎锅宗师';
    if (run.maxPerfectStreak >= 5 || hasPerk(run, 'perfect_mania')) return '像素级精准狂魔';
    if (run.ledgeSnapCount >= 3 || hasPerk(run, 'edge_dancer')) return '悬崖舞步苟活王';
    if (run.goldCollected >= 2) return '带薪摸鱼大亨';
    if (run.floor >= 20) return '准点下班传奇';
    if (run.floor >= 10) return '高空逃班达人';
    return '摸鱼起跳萌新';
  }

  // ===== Coin Earning & Character Exchange Economy =====
  function computeRunCoins(run) {
    if (!run) return 0;
    var fromScore = Math.floor((Number(run.score) || 0) / 8);
    var fromFloor = (Number(run.floor) || 0) * 6;
    var fromStomps = (Number(run.stompCount) || 0) * 10;
    var fromGold = (Number(run.goldCollected) || 0) * 20;
    var base = fromScore + fromFloor + fromStomps + fromGold;
    return Math.max(run.jumpsMade > 0 ? 15 : 0, base);
  }

  function unlockCharacter(profile, charId) {
    var ch = CHARACTER_MAP[charId];
    if (!ch) return { ok: false, reason: 'invalid_character' };
    if (!profile.unlockedChars) profile.unlockedChars = { capybara: true };
    if (profile.unlockedChars[charId]) {
      profile.selectedChar = charId;
      return { ok: true, alreadyOwned: true, spent: 0 };
    }
    var balance = Number(profile.coins) || 0;
    if (balance < ch.cost) {
      return { ok: false, reason: 'insufficient_coins', need: ch.cost - balance };
    }
    profile.coins = balance - ch.cost;
    profile.unlockedChars[charId] = true;
    profile.selectedChar = charId;
    return { ok: true, alreadyOwned: false, spent: ch.cost };
  }

  function equipCharacter(profile, charId) {
    if (!CHARACTER_MAP[charId]) return false;
    if (!profile.unlockedChars || !profile.unlockedChars[charId]) return false;
    profile.selectedChar = charId;
    return true;
  }

  function hasAffordableLockedChar(profile) {
    var balance = Number(profile && profile.coins) || 0;
    var owned = (profile && profile.unlockedChars) || { capybara: true };
    for (var i = 0; i < CHARACTERS.length; i += 1) {
      var ch = CHARACTERS[i];
      if (!owned[ch.id] && balance >= ch.cost) return true;
    }
    return false;
  }

  // ===== Versioned Profile Save Migration (save-systems v1 -> v2) =====
  function defaultProfile() {
    return {
      schemaVersion: SAVE_VERSION,
      bestScore: 0,
      bestFloor: 0,
      totalRuns: 0,
      totalStomps: 0,
      coins: 0,
      selectedChar: 'capybara',
      unlockedChars: { capybara: true },
      unlockedPerks: {},
      unlockedCurses: {},
      soundEnabled: true,
      reducedMotion: false
    };
  }

  function migrateProfile(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: true, migrated: false, data: defaultProfile() };
    }
    var ver = Number(raw.schemaVersion) || 0;
    if (ver > SAVE_VERSION) {
      return { ok: false, error: 'newer_version', data: defaultProfile() };
    }
    var base = defaultProfile();
    base.bestScore = Math.max(0, Number(raw.bestScore) || 0);
    base.bestFloor = Math.max(0, Number(raw.bestFloor) || 0);
    base.totalRuns = Math.max(0, Number(raw.totalRuns) || 0);
    base.totalStomps = Math.max(0, Number(raw.totalStomps) || 0);
    base.coins = Math.max(0, Math.floor(Number(raw.coins) || 0));
    if (raw.unlockedChars && typeof raw.unlockedChars === 'object') {
      var uc = Object.keys(raw.unlockedChars);
      for (var u = 0; u < uc.length; u += 1) {
        if (CHARACTER_MAP[uc[u]] && raw.unlockedChars[uc[u]]) base.unlockedChars[uc[u]] = true;
      }
    }
    if (raw.selectedChar && CHARACTER_MAP[raw.selectedChar] && base.unlockedChars[raw.selectedChar]) {
      base.selectedChar = raw.selectedChar;
    }
    if (raw.unlockedPerks && typeof raw.unlockedPerks === 'object') {
      var pk = Object.keys(raw.unlockedPerks);
      for (var i = 0; i < pk.length; i += 1) {
        if (PERK_MAP[pk[i]]) base.unlockedPerks[pk[i]] = true;
      }
    }
    if (raw.unlockedCurses && typeof raw.unlockedCurses === 'object') {
      var ck = Object.keys(raw.unlockedCurses);
      for (var j = 0; j < ck.length; j += 1) {
        if (CURSE_MAP[ck[j]]) base.unlockedCurses[ck[j]] = true;
      }
    }
    if (typeof raw.soundEnabled === 'boolean') base.soundEnabled = raw.soundEnabled;
    if (typeof raw.reducedMotion === 'boolean') base.reducedMotion = raw.reducedMotion;
    return { ok: true, migrated: ver < SAVE_VERSION, data: base };
  }

  return {
    SAVE_VERSION: SAVE_VERSION,
    TICK_RATE: TICK_RATE,
    FIXED_DT: FIXED_DT,
    MAX_STEPS_PER_FRAME: MAX_STEPS_PER_FRAME,
    TILE: TILE,
    RISE_GRAVITY: RISE_GRAVITY,
    FALL_GRAVITY: FALL_GRAVITY,
    MAX_FALL_SPEED: MAX_FALL_SPEED,
    PLAT_H: PLAT_H,
    PLAYER_W: PLAYER_W,
    PLAYER_H: PLAYER_H,
    PLAYER_RADIUS: PLAYER_RADIUS,
    COYOTE_TICKS: COYOTE_TICKS,
    BUFFER_TICKS: BUFFER_TICKS,
    MEASURED_MAX_REACH: MEASURED_MAX_REACH,
    DIFFICULTIES: DIFFICULTIES,
    DIFF_MAP: DIFF_MAP,
    PLATFORM_THEMES: PLATFORM_THEMES,
    CHARACTERS: CHARACTERS,
    CHARACTER_MAP: CHARACTER_MAP,
    PERKS: PERKS,
    PERK_MAP: PERK_MAP,
    CURSES: CURSES,
    CURSE_MAP: CURSE_MAP,

    createRng: createRng,
    hashSeed: hashSeed,
    formatSeedCode: formatSeedCode,
    getDailySeedInfo: getDailySeedInfo,
    launchVelocityForCharge: launchVelocityForCharge,
    simulateJumpMetrics: simulateJumpMetrics,
    computePreviewArc: computePreviewArc,
    sweptPlatformCheck: sweptPlatformCheck,
    sweptCircleOverlap: sweptCircleOverlap,
    getFloorBeat: getFloorBeat,
    createPlatform: createPlatform,

    createRun: createRun,
    hasPerk: hasPerk,
    hasCurse: hasCurse,
    getScoreMultiplier: getScoreMultiplier,
    addTrauma: addTrauma,
    stepTrauma: stepTrauma,
    triggerHitStop: triggerHitStop,
    onPressDown: onPressDown,
    onPressUp: onPressUp,
    launchPlayer: launchPlayer,
    chooseCard: chooseCard,
    stepFixed: stepFixed,
    createLoopDriver: createLoopDriver,
    advanceRealTime: advanceRealTime,
    getInterpolatedPlayerPos: getInterpolatedPlayerPos,
    getBuildTitle: getBuildTitle,
    computeRunCoins: computeRunCoins,
    unlockCharacter: unlockCharacter,
    equipCharacter: equipCharacter,
    hasAffordableLockedChar: hasAffordableLockedChar,
    defaultProfile: defaultProfile,
    migrateProfile: migrateProfile
  };
}));
