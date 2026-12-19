(() => {
  "use strict";
  const KEY = "mythfall.audio.v5";
  const snap25 = v => Math.max(0, Math.min(1, Math.round((Number(v) || 0) * 4) / 4));
  const settings = { enabled: true, sfxVolume: 0.75, musicEnabled: true, musicVolume: 0.50 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem("mythfall.audio.v4") || "null");
    if (saved) {
      if (typeof saved.enabled === "boolean") settings.enabled = saved.enabled;
      if (typeof saved.sfxVolume === "number") settings.sfxVolume = snap25(saved.sfxVolume);
      if (typeof saved.musicEnabled === "boolean") settings.musicEnabled = saved.musicEnabled;
      if (typeof saved.musicVolume === "number") settings.musicVolume = snap25(saved.musicVolume);
    }
  } catch {}

  const BASE = "../public/assets/audio/";
  const MUSIC_FILES = {
    menu:   BASE + "music_menu.mp3",
    battle: BASE + "music_battle.mp3",
    boss:   BASE + "music_boss.mp3",
  };
  const SFX_FILES = {
    ui_click:    BASE + "sfx/ui_click.ogg",
    ui_tab:      BASE + "sfx/ui_tab.ogg",
    swing1:      BASE + "sfx/swing1.wav",
    swing2:      BASE + "sfx/swing2.wav",
    swing_heavy: BASE + "sfx/swing_heavy.ogg",
    shoot:       BASE + "sfx/shoot.wav",
    hit:         BASE + "sfx/hit.wav",
    hurt:        BASE + "sfx/hurt.wav",
    xp:          BASE + "sfx/xp_soft.wav",
    coin:        BASE + "sfx/coin.ogg",
    chest:       BASE + "sfx/chest.ogg",
    active:      BASE + "sfx/active.wav",
    heal:        BASE + "sfx/heal.wav",
  };

  // Strict anti-overload limits (works on both file:/// and https:// without CORS fetch!)
  const MAX_ACTIVE_SFX = 5;
  let activeSfxCount = 0;
  let unlocked = false;
  const sfxPools = new Map();
  const lastPlayed = new Map();
  let xpCombo = 0, lastXpAt = 0;

  // Real CC0 music players
  const tracks = {};
  let currentMode = "silent";
  let fadeTimer = null;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
  }

  function getTrack(mode) {
    if (!MUSIC_FILES[mode]) return null;
    if (!tracks[mode]) {
      const el = new Audio(MUSIC_FILES[mode]);
      el.loop = true;
      el.preload = "auto";
      el.volume = 0;
      tracks[mode] = el;
    }
    return tracks[mode];
  }

  function targetMusicVol() {
    return (settings.enabled && settings.musicEnabled && !document.hidden) ? settings.musicVolume * 0.55 : 0;
  }

  function syncMusic(immediate = false) {
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
    const wantTrack = (unlocked && currentMode !== "silent" && settings.enabled && settings.musicEnabled && settings.musicVolume > 0 && !document.hidden)
      ? getTrack(currentMode) : null;

    for (const el of Object.values(tracks)) {
      if (el !== wantTrack) {
        el.pause();
        el.volume = 0;
      }
    }
    if (!wantTrack) return;

    const goal = targetMusicVol();
    if (wantTrack.paused) {
      wantTrack.volume = immediate ? goal : 0.01;
      wantTrack.play().catch(() => {});
    }
    if (immediate) {
      wantTrack.volume = goal;
      return;
    }
    fadeTimer = setInterval(() => {
      if (!wantTrack || wantTrack.paused) { clearInterval(fadeTimer); fadeTimer = null; return; }
      const diff = goal - wantTrack.volume;
      if (Math.abs(diff) < 0.02) {
        wantTrack.volume = goal;
        clearInterval(fadeTimer); fadeTimer = null;
      } else {
        wantTrack.volume = Math.max(0, Math.min(1, wantTrack.volume + diff * 0.28));
      }
    }, 35);
  }

  function getPool(key) {
    let pool = sfxPools.get(key);
    if (!pool && SFX_FILES[key]) {
      pool = Array.from({ length: 2 }, () => {
        const a = new Audio(SFX_FILES[key]);
        a.preload = "auto";
        a.addEventListener("ended", () => { activeSfxCount = Math.max(0, activeSfxCount - 1); });
        return a;
      });
      sfxPools.set(key, pool);
    }
    return pool;
  }

  function preloadSfx() {
    for (const key of Object.keys(SFX_FILES)) getPool(key);
  }

  function allow(tag, minGapMs) {
    const now = performance.now();
    if (now - (lastPlayed.get(tag) || 0) < minGapMs) return false;
    lastPlayed.set(tag, now);
    return true;
  }

  function playSfx(key, { vol = 0.35, rate = 1, jitter = 0.05, minGap = 140, priority = false } = {}) {
    if (!settings.enabled || settings.sfxVolume <= 0.005 || document.hidden) return;
    if (!allow(key, minGap)) return;
    if (!priority && activeSfxCount >= MAX_ACTIVE_SFX) return;
    const pool = getPool(key);
    if (!pool) return;

    const el = pool.find(a => a.paused || a.ended) || (priority ? pool[0] : null);
    if (!el) return;
    try {
      if (!el.paused && !el.ended) {
        el.pause();
        activeSfxCount = Math.max(0, activeSfxCount - 1);
      }
      el.currentTime = 0;
      el.volume = Math.max(0, Math.min(1, vol * settings.sfxVolume));
      el.playbackRate = Math.max(0.55, Math.min(1.8, rate * (1 + (Math.random() * 2 - 1) * jitter)));
      activeSfxCount++;
      const p = el.play();
      if (p && p.catch) p.catch(() => { activeSfxCount = Math.max(0, activeSfxCount - 1); });
    } catch {
      activeSfxCount = Math.max(0, activeSfxCount - 1);
    }
  }

  const api = {
    settings,
    setEnabled(val) {
      settings.enabled = !!val;
      save();
      syncMusic(true);
    },
    setVolume(val) {
      settings.sfxVolume = snap25(val);
      save();
    },
    setMusicEnabled(val) {
      settings.musicEnabled = !!val;
      save();
      syncMusic(true);
    },
    setMusicVolume(val) {
      settings.musicVolume = snap25(val);
      save();
      syncMusic(true);
    },
    setMode(mode) {
      if (currentMode === mode) return;
      currentMode = mode;
      syncMusic(mode === "silent");
    },
    unlock() {
      if (!unlocked) {
        unlocked = true;
        preloadSfx();
      }
      syncMusic(false);
    },

    // Carefully balanced, soft, atmospheric RPG SFX (XP never drowns out combat or UI)
    uiClick() { playSfx("ui_click", { vol: 0.28, minGap: 65, jitter: 0.03, priority: true }); },
    uiTab()   { playSfx("ui_tab",   { vol: 0.26, minGap: 70, jitter: 0.03, priority: true }); },

    xp() {
      const now = performance.now();
      xpCombo = (now - lastXpAt < 700) ? Math.min(4, xpCombo + 1) : 0;
      lastXpAt = now;
      playSfx("xp", { vol: 0.09, rate: 0.86 + xpCombo * 0.025, jitter: 0.02, minGap: 260 });
    },
    coin() { playSfx("coin", { vol: 0.20, minGap: 220, jitter: 0.04 }); },
    spend() { playSfx("coin", { vol: 0.16, rate: 0.78, minGap: 140, jitter: 0.03, priority: true }); },

    swing(heavy = false) {
      if (heavy) playSfx("swing_heavy", { vol: 0.20, rate: 0.90, minGap: 300, jitter: 0.06 });
      else playSfx(Math.random() < 0.5 ? "swing1" : "swing2", { vol: 0.16, rate: 0.92, minGap: 320, jitter: 0.06 });
    },
    shoot() { playSfx("shoot", { vol: 0.16, rate: 0.92, minGap: 320, jitter: 0.06 }); },

    hit(crit = false) {
      if (crit) playSfx("hit", { vol: 0.20, rate: 1.12, minGap: 260, jitter: 0.05 });
      else playSfx("hit", { vol: 0.13, rate: 0.92, minGap: 290, jitter: 0.06 });
    },
    kill() {},
    pantheon() {},

    playerHurt() { playSfx("hurt",   { vol: 0.34, rate: 0.90, minGap: 340, jitter: 0.04, priority: true }); },
    heal()       { playSfx("heal",   { vol: 0.22, minGap: 360, jitter: 0.04 }); },
    active()     { playSfx("active", { vol: 0.34, minGap: 380, jitter: 0.03, priority: true }); },
    levelUp()    { playSfx("ui_tab", { vol: 0.22, rate: 0.85, minGap: 420, jitter: 0.02, priority: true }); },
    chest()      {
      playSfx("chest", { vol: 0.28, minGap: 420, jitter: 0.02, priority: true });
      setTimeout(() => playSfx("coin", { vol: 0.16, minGap: 140, jitter: 0.03, priority: true }), 190);
    },
    boss()       { playSfx("active", { vol: 0.30, rate: 0.64, minGap: 800, jitter: 0.02, priority: true }); },
    victory()    { playSfx("chest",  { vol: 0.26, rate: 1.04, minGap: 300, jitter: 0, priority: true }); },
    defeat()     { playSfx("hurt",   { vol: 0.30, rate: 0.78, minGap: 300, jitter: 0, priority: true }); },
    achievement(rare = false) {
      playSfx("chest", { vol: rare ? 0.24 : 0.18, rate: rare ? 1.12 : 1.0, minGap: 350, jitter: 0, priority: true });
      if (rare) setTimeout(() => playSfx("coin", { vol: 0.14, rate: 1.08, minGap: 140, jitter: 0, priority: true }), 150);
    },
  };

  if (typeof document !== "undefined") {
    const onGesture = () => api.unlock();
    window.addEventListener("pointerdown", onGesture, { passive: true });
    window.addEventListener("keydown", onGesture, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        for (const el of Object.values(tracks)) el.pause();
      } else {
        syncMusic(false);
      }
    });
  }

  globalThis.MythfallAudio = api;
})();
