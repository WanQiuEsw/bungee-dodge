/* 浏览器平台适配层（LocalStorage 存档 + Web Audio 合成音效 + 3:4 战报海报渲染与下载） */
(function (global) {
  'use strict';

  var memoryStore = {};
  var audioCtx = null;
  var soundEnabled = true;

  async function setLocalData(key, value) {
    memoryStore[key] = value;
    var serialized;
    try {
      serialized = JSON.stringify(value);
    } catch (err) {
      return false;
    }
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, serialized);
        return true;
      }
    } catch (err) {
      return false;
    }
    return false;
  }

  async function getLocalData(key, fallback) {
    try {
      if (global.localStorage) {
        var raw = global.localStorage.getItem(key);
        if (raw !== null && typeof raw !== 'undefined') {
          return JSON.parse(raw);
        }
      }
    } catch (err) { /* fallback to memory */ }
    return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : fallback;
  }

  function vibrate(type) {
    if (!global.navigator || typeof global.navigator.vibrate !== 'function') return;
    var ms = type === 'heavy' ? 28 : (type === 'medium' ? 16 : 8);
    try {
      global.navigator.vibrate(ms);
    } catch (err) { /* optional haptic */ }
  }

  function downloadPoster(dataUrl, filename) {
    if (!dataUrl) return { ok: false, reason: '战报图尚未生成' };
    try {
      var a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename || 'bungee-dodge-poster.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: '当前浏览器不支持直接下载，请右键保存图片' };
    }
  }

  async function copyText(text) {
    if (!text) return { ok: false, reason: '暂无可复制内容' };
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        await global.navigator.clipboard.writeText(text);
        return { ok: true };
      }
    } catch (err) { /* fallback below */ }
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      return ok ? { ok: true } : { ok: false, reason: '请手动长按复制战绩文案' };
    } catch (err) {
      return { ok: false, reason: '请手动长按复制战绩文案' };
    }
  }

  // ===== Web Audio 合成音效（±6% 变调防疲劳 + 五声音阶连击 + 自适应低音层）=====
  function ensureAudio() {
    if (!soundEnabled) return null;
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try { audioCtx = new Ctx(); } catch (err) { return null; }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type, volume, delay, endFreq) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var start = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(40, freq), start);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    }
    var safeVol = Math.min(0.22, volume || 0.12);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(safeVol, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.025);
  }

  var PENTATONIC = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  var sfx = {
    setEnabled: function (v) { soundEnabled = !!v; },
    isEnabled: function () { return soundEnabled; },
    chargeStart: function () {
      playTone(220, 0.08, 'sine', 0.06, 0, 290);
    },
    jump: function (charge) {
      var pitch = 260 + Math.min(1, charge || 0) * 190;
      playTone(pitch, 0.13, 'triangle', 0.13, 0, pitch * 1.65);
    },
    doubleJump: function () {
      playTone(460, 0.11, 'triangle', 0.14, 0, 760);
      playTone(690, 0.09, 'sine', 0.09, 0.04, 980);
    },
    land: function () {
      var pJitter = 0.94 + Math.random() * 0.12;
      var vJitter = 0.82 + Math.random() * 0.18;
      playTone(195 * pJitter, 0.075, 'triangle', 0.12 * vJitter, 0, 130 * pJitter);
    },
    perfect: function (streak) {
      var idx = Math.max(0, Math.min(PENTATONIC.length - 1, (streak || 1) - 1));
      var base = PENTATONIC[idx];
      playTone(base, 0.16, 'triangle', 0.16, 0);
      playTone(base * 1.5, 0.18, 'sine', 0.11, 0.04);
      if ((streak || 0) >= 3) {
        playTone(110 + Math.min(55, streak * 8), 0.19, 'triangle', 0.13, 0, 82);
      }
    },
    ledgeSnap: function () {
      playTone(523.25, 0.08, 'square', 0.08, 0, 659.25);
      playTone(783.99, 0.15, 'triangle', 0.13, 0.06, 1046.5);
    },
    spring: function () {
      playTone(280, 0.22, 'sine', 0.15, 0, 880);
      playTone(420, 0.18, 'triangle', 0.1, 0.05, 1120);
    },
    gold: function () {
      playTone(880, 0.09, 'sine', 0.13, 0);
      playTone(1174.66, 0.12, 'sine', 0.14, 0.05);
      playTone(1567.98, 0.18, 'triangle', 0.14, 0.1);
    },
    stomp: function () {
      playTone(180, 0.09, 'sawtooth', 0.12, 0, 85);
      playTone(620, 0.13, 'triangle', 0.14, 0.025, 980);
    },
    shockwave: function () {
      playTone(520, 0.22, 'sawtooth', 0.11, 0, 140);
      playTone(1046.5, 0.18, 'triangle', 0.13, 0.04, 1568);
    },
    shieldBreak: function () {
      playTone(740, 0.12, 'square', 0.1, 0, 320);
      playTone(460, 0.18, 'triangle', 0.12, 0.05, 210);
    },
    dash: function () {
      playTone(392, 0.1, 'triangle', 0.14, 0, 587.33);
      playTone(587.33, 0.12, 'triangle', 0.15, 0.07, 880);
      playTone(880, 0.22, 'sine', 0.16, 0.14, 1318.5);
    },
    collapse: function () {
      playTone(240, 0.14, 'sawtooth', 0.09, 0, 95);
    },
    perkPick: function () {
      playTone(523.25, 0.1, 'triangle', 0.13, 0);
      playTone(659.25, 0.1, 'triangle', 0.13, 0.06);
      playTone(1046.5, 0.2, 'triangle', 0.15, 0.12);
    },
    unlockChar: function () {
      playTone(523.25, 0.1, 'triangle', 0.14, 0);
      playTone(659.25, 0.1, 'triangle', 0.14, 0.07);
      playTone(783.99, 0.12, 'triangle', 0.15, 0.14);
      playTone(1046.5, 0.26, 'sine', 0.17, 0.21);
      playTone(1318.5, 0.26, 'triangle', 0.12, 0.28);
    },
    curseAlarm: function () {
      playTone(311.13, 0.15, 'sawtooth', 0.11, 0, 293.66);
      playTone(233.08, 0.22, 'sawtooth', 0.12, 0.14, 196);
    },
    death: function () {
      playTone(360, 0.14, 'triangle', 0.14, 0, 220);
      playTone(220, 0.18, 'sawtooth', 0.11, 0.12, 130);
      playTone(150, 0.28, 'triangle', 0.12, 0.24, 88);
    }
  };

  // ===== 3:4 战报海报渲染（600x800）=====
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    var chars = String(text || '').split('');
    var lines = [];
    var line = '';
    for (var i = 0; i < chars.length; i += 1) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line.length > 0) {
        lines.push(line);
        line = chars[i];
        if (lines.length >= maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (line) {
      if (lines.length >= maxLines - 1 && chars.length > 0) {
        var rest = text.slice(lines.join('').length);
        while (rest.length > 1 && ctx.measureText(rest + '…').width > maxW) {
          rest = rest.slice(0, -1);
        }
        lines.push(rest.length < text.slice(lines.join('').length).length ? rest + '…' : rest);
      } else {
        lines.push(line);
      }
    }
    return lines;
  }

  function renderRunPoster(canvas, info) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width;
    var H = canvas.height;
    var fontStack = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';

    ctx.fillStyle = '#FFF6E8';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(58,38,48,0.045)';
    for (var gy = 18; gy < H; gy += 28) {
      for (var gx = 18; gx < W; gx += 28) {
        ctx.beginPath();
        ctx.arc(gx, gy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    roundRectPath(ctx, 26, 22, W - 52, 96, 22);
    ctx.fillStyle = info.floor >= 20 ? '#16B877' : '#FF385C';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3A2630';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 30px ' + fontStack;
    ctx.textAlign = 'left';
    ctx.fillText('🚀 下班蹦极 · 躲锅大作战', 46, 66);

    ctx.font = '700 17px ' + fontStack;
    ctx.fillStyle = '#FFF0F2';
    var modeTag = info.isDaily ? ('每日同种挑战 ' + info.dailyDate) : (info.diffLabel + '难度');
    ctx.fillText(modeTag + '  ｜  种子 #' + info.seedCode + '  ｜  倍率 ×' + info.mult, 46, 100);

    roundRectPath(ctx, 26, 134, W - 52, 206, 22);
    ctx.fillStyle = '#2D243B';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#2D243B';
    ctx.stroke();

    if (global.BungeeArt && typeof global.BungeeArt.drawMascot === 'function') {
      ctx.save();
      ctx.fillStyle = '#FFF7EE';
      ctx.beginPath();
      ctx.arc(104, 244, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFB72B';
      ctx.stroke();
      ctx.translate(104, 276);
      ctx.scale(1.85, 1.85);
      global.BungeeArt.drawMascot(ctx, info.charId || 'capybara', { mood: info.floor >= 15 ? 'perfect' : 'idle', time: 0.3, streak: info.floor >= 15 ? 2 : 0 });
      ctx.restore();
    }

    roundRectPath(ctx, 46, 150, 236, 34, 17);
    ctx.fillStyle = '#FFB72B';
    ctx.fill();
    ctx.fillStyle = '#2D243B';
    ctx.font = '900 17px ' + fontStack;
    ctx.textAlign = 'left';
    ctx.fillText('称号：' + info.buildTitle, 60, 173);

    ctx.fillStyle = '#E0D9F2';
    ctx.font = '700 16px ' + fontStack;
    ctx.textAlign = 'right';
    ctx.fillText((info.charName || '橘顶卡皮巴拉') + ' · 连击×' + info.maxStreak, W - 46, 173);

    var statCx = 368;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFE4A3';
    ctx.font = '800 17px ' + fontStack;
    ctx.fillText('🏁 本局极限抵达', statCx, 218);

    ctx.fillStyle = '#FFB72B';
    ctx.font = '900 58px ' + fontStack;
    ctx.fillText('第 ' + info.floor + ' 层', statCx, 278);

    ctx.fillStyle = '#E6E2F0';
    ctx.font = '800 18px ' + fontStack;
    ctx.fillText('总分 ' + (Number(info.score) || 0).toLocaleString('en-US') + '  ·  赚币 +' + (info.coinsEarned || 0), statCx, 316);

    roundRectPath(ctx, 26, 356, W - 52, 114, 20);
    ctx.fillStyle = '#FFF0F4';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#3A2630';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FF385C';
    ctx.font = '900 17px ' + fontStack;
    ctx.fillText('💀 翻车现场实录', 46, 386);

    ctx.fillStyle = '#2D243B';
    ctx.font = '800 19px ' + fontStack;
    var lines = wrapLines(ctx, info.deathDetail || '差一毫米没赶上下班班车', W - 92, 2);
    for (var li = 0; li < lines.length; li += 1) {
      ctx.fillText(lines[li], 46, 420 + li * 30);
    }

    roundRectPath(ctx, 26, 486, W - 52, 174, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#3A2630';
    ctx.stroke();

    ctx.fillStyle = '#2D243B';
    ctx.font = '900 19px ' + fontStack;
    ctx.fillText('⚡ 携带词条 (' + info.perks.length + ')  &  ⚠️ Boss 诅咒 (' + info.curses.length + ')', 46, 520);

    var badges = [];
    for (var ci = 0; ci < info.curses.length; ci += 1) {
      badges.push({ text: info.curses[ci].icon + ' ' + info.curses[ci].name, bg: '#FFE5EA', fg: '#C8102E' });
    }
    for (var pi = 0; pi < info.perks.length; pi += 1) {
      badges.push({ text: info.perks[pi].icon + ' ' + info.perks[pi].name, bg: '#EAF5FF', fg: '#1D4ED8' });
    }
    if (badges.length === 0) {
      ctx.fillStyle = '#7A748E';
      ctx.font = '700 18px ' + fontStack;
      ctx.textAlign = 'center';
      ctx.fillText('裸装上阵纯手搓！还没撑到第 8 层休息站', W / 2, 594);
    } else {
      var show = badges.slice(0, 6);
      var cols = 3;
      var bw = 162;
      var bh = 44;
      var gx2 = 12;
      var gy2 = 12;
      var startX = Math.floor((W - (cols * bw + (cols - 1) * gx2)) / 2);
      var startY = 538;
      for (var bi = 0; bi < show.length; bi += 1) {
        var r = Math.floor(bi / 3);
        var c = bi % 3;
        var bx = startX + c * (bw + gx2);
        var by = startY + r * (bh + gy2);
        roundRectPath(ctx, bx, by, bw, bh, 12);
        ctx.fillStyle = show[bi].bg;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#3A2630';
        ctx.stroke();
        ctx.fillStyle = show[bi].fg;
        ctx.font = '800 16px ' + fontStack;
        ctx.textAlign = 'center';
        ctx.fillText(show[bi].text.slice(0, 9), bx + bw / 2, by + 28);
      }
    }

    roundRectPath(ctx, 26, 678, W - 52, 96, 20);
    ctx.fillStyle = '#2D243B';
    ctx.fill();

    ctx.fillStyle = '#FFB72B';
    ctx.font = '900 22px ' + fontStack;
    ctx.textAlign = 'center';
    ctx.fillText('🔥 Bungee Dodge · 同种挑战赛', W / 2, 718);

    ctx.fillStyle = '#E6E2F0';
    ctx.font = '700 16px ' + fontStack;
    ctx.fillText('同款种子 #' + info.seedCode + ' · 来比比谁能冲到更高层', W / 2, 750);

    ctx.textAlign = 'left';
    return canvas.toDataURL('image/png');
  }

  global.PlatformBridge = {
    setLocalData: setLocalData,
    getLocalData: getLocalData,
    vibrate: vibrate,
    downloadPoster: downloadPoster,
    copyText: copyText,
    sfx: sfx,
    renderRunPoster: renderRunPoster
  };
}(window));
