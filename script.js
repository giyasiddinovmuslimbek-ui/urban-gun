'use strict';

// ─────────────────────────────────────────────
// TELEGRAM MINI APP INIT
// ─────────────────────────────────────────────
(function () {
  if (window.Telegram && window.Telegram.WebApp) {
    Telegram.WebApp.ready();
    Telegram.WebApp.expand();
    Telegram.WebApp.disableClosingConfirmation();
    if (Telegram.WebApp.setHeaderColor) Telegram.WebApp.setHeaderColor('#0a0a0f');
    if (Telegram.WebApp.setBackgroundColor) Telegram.WebApp.setBackgroundColor('#0a0a0f');
  }
})();

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const WORLD_W = 3200;
const WORLD_H = 3200;
const TILE = 64;
const MAX_PARTICLES = 300;
const MAX_BULLETS = 200;

// ─────────────────────────────────────────────
// SAVE MANAGER
// ─────────────────────────────────────────────
class SaveManager {
  static KEY = 'surge_save_v2';
  static defaults() {
    return {
      bestWave: 0, bestKills: 0, totalKills: 0, totalWaves: 0,
      unlockedSkins: ['soldier'], selectedSkin: 'soldier',
      achievements: {}, settings: { sound: true, vibration: true },
      dailyStreak: 0, lastDaily: 0
    };
  }
  static load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) return this.defaults();
      return Object.assign(this.defaults(), JSON.parse(raw));
    } catch { return this.defaults(); }
  }
  static save(data) {
    try { localStorage.setItem(this.KEY, JSON.stringify(data)); } catch {}
  }
}

// ─────────────────────────────────────────────
// ACHIEVEMENT MANAGER
// ─────────────────────────────────────────────
class AchievementManager {
  static DEFS = [
    { id: 'kills_100', name: 'Hundred Fallen', desc: 'Kill 100 enemies', icon: '💀', goal: 100, type: 'kills' },
    { id: 'kills_500', name: 'Mass Destruction', desc: 'Kill 500 enemies', icon: '☠️', goal: 500, type: 'kills' },
    { id: 'kills_1000', name: 'Unstoppable', desc: 'Kill 1000 enemies', icon: '🔥', goal: 1000, type: 'kills' },
    { id: 'wave_10', name: 'Survivor I', desc: 'Reach wave 10', icon: '🌊', goal: 10, type: 'wave' },
    { id: 'wave_25', name: 'Survivor II', desc: 'Reach wave 25', icon: '🌊', goal: 25, type: 'wave' },
    { id: 'wave_50', name: 'Legendary Run', desc: 'Reach wave 50', icon: '🏆', goal: 50, type: 'wave' },
  ];
  constructor(saveData) { this.saveData = saveData; }
  check(type, value) {
    const unlocked = [];
    for (const def of AchievementManager.DEFS) {
      if (def.type === type && value >= def.goal && !this.saveData.achievements[def.id]) {
        this.saveData.achievements[def.id] = true;
        unlocked.push(def);
      }
    }
    return unlocked;
  }
}

// ─────────────────────────────────────────────
// SKIN MANAGER
// ─────────────────────────────────────────────
class SkinManager {
  static SKINS = [
    { id: 'soldier', name: 'Soldier', rarity: 'common', req: null, reqLabel: 'Default', body: '#4a7c59', helm: '#2d5a3d', armor: '#3a6248', accent: '#a3d977', visor: '#88cc66' },
    { id: 'commando', name: 'Commando', rarity: 'common', req: { kills: 50 }, reqLabel: '50 kills', body: '#5a4a2a', helm: '#3d3015', armor: '#4a3c1e', accent: '#d4a843', visor: '#c8962a' },
    { id: 'cyber', name: 'Cyber Warrior', rarity: 'rare', req: { kills: 100 }, reqLabel: '100 kills', body: '#1a2a4a', helm: '#0f1a2e', armor: '#152238', accent: '#00d4ff', visor: '#00aadd' },
    { id: 'ninja', name: 'Ninja', rarity: 'rare', req: { kills: 200 }, reqLabel: '200 kills', body: '#1a1a1a', helm: '#0d0d0d', armor: '#151515', accent: '#cc2233', visor: '#ff2244' },
    { id: 'desert', name: 'Desert Ranger', rarity: 'epic', req: { wave: 10 }, reqLabel: 'Wave 10', body: '#c4a882', helm: '#a08060', armor: '#b39570', accent: '#e8c888', visor: '#d4aa60' },
    { id: 'arctic', name: 'Arctic Trooper', rarity: 'epic', req: { wave: 15 }, reqLabel: 'Wave 15', body: '#dce8f0', helm: '#b8ccd8', armor: '#ccdae6', accent: '#88ccff', visor: '#66aaee' },
    { id: 'zombie', name: 'Zombie Hunter', rarity: 'epic', req: { kills: 500 }, reqLabel: '500 kills', body: '#3a5c2a', helm: '#2a4a1a', armor: '#2f5023', accent: '#88ff44', visor: '#66dd22' },
    { id: 'shadow', name: 'Shadow Agent', rarity: 'legendary', req: { wave: 25 }, reqLabel: 'Wave 25', body: '#1e0a2e', helm: '#120618', armor: '#180820', accent: '#cc44ff', visor: '#aa22dd' },
    { id: 'space', name: 'Space Marine', rarity: 'legendary', req: { kills: 1000 }, reqLabel: '1000 kills', body: '#2a2a4a', helm: '#1a1a32', armor: '#222240', accent: '#ff8844', visor: '#ff6622' },
    { id: 'golden', name: 'Golden Elite', rarity: 'mythic', req: { wave: 50 }, reqLabel: 'Wave 50', body: '#c8940a', helm: '#a07808', armor: '#b48610', accent: '#ffe066', visor: '#ffd700' },
  ];

  static isUnlocked(skin, saveData) {
    return saveData.unlockedSkins.includes(skin.id);
  }

  static checkUnlocks(saveData, kills, wave) {
    const newlyUnlocked = [];
    for (const skin of this.SKINS) {
      if (saveData.unlockedSkins.includes(skin.id)) continue;
      if (!skin.req) { saveData.unlockedSkins.push(skin.id); newlyUnlocked.push(skin); continue; }
      if (skin.req.kills && kills >= skin.req.kills) { saveData.unlockedSkins.push(skin.id); newlyUnlocked.push(skin); }
      if (skin.req.wave && wave >= skin.req.wave) { saveData.unlockedSkins.push(skin.id); newlyUnlocked.push(skin); }
    }
    return newlyUnlocked;
  }

  static getSkin(id) {
    return this.SKINS.find(s => s.id === id) || this.SKINS[0];
  }

  static drawPlayer(ctx, x, y, angle, skin, size = 22) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const s = skin;
    // Body
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.55, size * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Armor chest plate
    ctx.fillStyle = s.armor;
    ctx.beginPath();
    ctx.roundRect(-size * 0.35, -size * 0.25, size * 0.7, size * 0.45, 4);
    ctx.fill();
    // Accent stripe
    ctx.fillStyle = s.accent;
    ctx.beginPath();
    ctx.roundRect(-size * 0.1, -size * 0.22, size * 0.2, size * 0.4, 2);
    ctx.fill();
    // Helmet
    ctx.fillStyle = s.helm;
    ctx.beginPath();
    ctx.arc(0, -size * 0.35, size * 0.38, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = s.helm;
    ctx.beginPath();
    ctx.roundRect(-size * 0.38, -size * 0.38, size * 0.76, size * 0.22, [0, 0, 4, 4]);
    ctx.fill();
    // Visor
    ctx.fillStyle = s.visor;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.roundRect(-size * 0.25, -size * 0.42, size * 0.5, size * 0.16, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Gun barrel
    ctx.fillStyle = '#333';
    ctx.beginPath();
    ctx.roundRect(size * 0.35, -size * 0.07, size * 0.55, size * 0.14, 3);
    ctx.fill();
    // Special visual per rarity
    if (s.rarity === 'legendary' || s.rarity === 'mythic') {
      ctx.strokeStyle = s.accent;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.75, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (s.rarity === 'mythic') {
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

// ─────────────────────────────────────────────
// AUDIO MANAGER (Web Audio API synth sounds)
// ─────────────────────────────────────────────
class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._init();
  }
  _init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { this.enabled = false; }
  }
  _resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  _play(freq, type, duration, vol = 0.25, decay = true) {
    if (!this.enabled || !this.ctx) return;
    this._resume();
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      if (decay) gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + duration);
    } catch {}
  }
  shoot(weapon) {
    if (!this.enabled) return;
    const map = {
      pistol: [800, 'square', 0.08],
      auto: [600, 'square', 0.06],
      shotgun: [300, 'sawtooth', 0.12],
      sniper: [1200, 'sine', 0.15]
    };
    const [f, t, d] = map[weapon] || map.pistol;
    this._play(f, t, d, 0.2);
    if (weapon === 'shotgun') { this._play(200, 'sawtooth', 0.1, 0.15); this._play(400, 'square', 0.07, 0.1); }
  }
  hit() { this._play(220, 'sawtooth', 0.08, 0.15); }
  enemyDie() { this._play(180, 'sawtooth', 0.12, 0.2); this._play(120, 'square', 0.08, 0.15); }
  pickup() { this._play(880, 'sine', 0.15, 0.2); this._play(1100, 'sine', 0.1, 0.15); }
  bossAlert() {
    if (!this.enabled || !this.ctx) return;
    this._resume();
    [300, 200, 150].forEach((f, i) => {
      setTimeout(() => this._play(f, 'sawtooth', 0.3, 0.35), i * 200);
    });
  }
  levelUp() {
    [440, 550, 660, 880].forEach((f, i) => {
      setTimeout(() => this._play(f, 'sine', 0.18, 0.25), i * 80);
    });
  }
  playerDie() {
    [300, 200, 150, 100].forEach((f, i) => {
      setTimeout(() => this._play(f, 'sawtooth', 0.25, 0.3), i * 120);
    });
  }
}

// ─────────────────────────────────────────────
// CAMERA
// ─────────────────────────────────────────────
class Camera {
  constructor(vw, vh) {
    this.x = 0; this.y = 0;
    this.vw = vw; this.vh = vh;
    this.shakeAmt = 0;
    this.shakeX = 0; this.shakeY = 0;
  }
  follow(tx, ty) {
    this.x = Math.max(0, Math.min(WORLD_W - this.vw, tx - this.vw / 2));
    this.y = Math.max(0, Math.min(WORLD_H - this.vh, ty - this.vh / 2));
  }
  shake(amt) { this.shakeAmt = Math.max(this.shakeAmt, amt); }
  update() {
    if (this.shakeAmt > 0.2) {
      this.shakeX = (Math.random() - 0.5) * this.shakeAmt;
      this.shakeY = (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt *= 0.85;
    } else { this.shakeX = 0; this.shakeY = 0; this.shakeAmt = 0; }
  }
  toScreen(wx, wy) {
    return { x: wx - this.x + this.shakeX, y: wy - this.y + this.shakeY };
  }
  inView(wx, wy, r = 32) {
    const sx = wx - this.x; const sy = wy - this.y;
    return sx + r > 0 && sx - r < this.vw && sy + r > 0 && sy - r < this.vh;
  }
}

// ─────────────────────────────────────────────
// WEAPONS
// ─────────────────────────────────────────────
class Weapon {
  static DEFS = {
    pistol:  { name: 'PISTOL',  icon: '🔫', damage: 25, fireRate: 400,  speed: 600, spread: 0.05, bulletCount: 1, bulletColor: '#ffd700', range: 600, size: 5 },
    auto:    { name: 'AUTO',    icon: '🔫', damage: 15, fireRate: 120,  speed: 700, spread: 0.12, bulletCount: 1, bulletColor: '#ff8844', range: 550, size: 4 },
    shotgun: { name: 'SHOTGUN', icon: '🔫', damage: 18, fireRate: 700,  speed: 500, spread: 0.35, bulletCount: 6, bulletColor: '#ff4444', range: 380, size: 4 },
    sniper:  { name: 'SNIPER',  icon: '🔫', damage: 80, fireRate: 1200, speed: 1100, spread: 0.01, bulletCount: 1, bulletColor: '#44aaff', range: 900, size: 6 },
  };
  constructor(type) {
    this.type = type;
    Object.assign(this, Weapon.DEFS[type]);
    this.lastFire = 0;
    // upgrades
    this.damageMult = 1;
    this.fireRateMult = 1;
  }
  canFire(now) { return now - this.lastFire >= this.fireRate * this.fireRateMult; }
  fire(now) { this.lastFire = now; }
  get effectiveDamage() { return this.damage * this.damageMult; }
}

// ─────────────────────────────────────────────
// BULLET POOL
// ─────────────────────────────────────────────
class Bullet {
  constructor() { this.active = false; }
  init(x, y, vx, vy, damage, color, range, size, isEnemy = false) {
    this.active = true; this.x = x; this.y = y;
    this.vx = vx; this.vy = vy; this.damage = damage;
    this.color = color; this.range = range; this.size = size;
    this.isEnemy = isEnemy;
    this.distTraveled = 0;
    this.trail = [];
  }
  update(dt) {
    const dx = this.vx * dt; const dy = this.vy * dt;
    this.x += dx; this.y += dy;
    this.distTraveled += Math.hypot(dx, dy);
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 5) this.trail.shift();
    if (this.distTraveled >= this.range || this.x < 0 || this.x > WORLD_W || this.y < 0 || this.y > WORLD_H)
      this.active = false;
  }
  draw(ctx, cam) {
    if (!cam.inView(this.x, this.y, this.size + 4)) return;
    const { x, y } = cam.toScreen(this.x, this.y);
    // trail
    for (let i = 0; i < this.trail.length - 1; i++) {
      const { x: tx, y: ty } = cam.toScreen(this.trail[i].x, this.trail[i].y);
      const alpha = (i / this.trail.length) * 0.4;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(tx, ty, this.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // glow
    const grad = ctx.createRadialGradient(x, y, 0, x, y, this.size * 2.5);
    grad.addColorStop(0, this.color);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, this.size * 2.5, 0, Math.PI * 2);
    ctx.fill();
    // core
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, this.size * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

class BulletPool {
  constructor() {
    this.pool = Array.from({ length: MAX_BULLETS }, () => new Bullet());
    this.active = [];
  }
  spawn(x, y, vx, vy, damage, color, range, size, isEnemy = false) {
    let b = this.pool.find(b => !b.active);
    if (!b) { b = new Bullet(); this.pool.push(b); }
    b.init(x, y, vx, vy, damage, color, range, size, isEnemy);
    this.active.push(b);
  }
  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      this.active[i].update(dt);
      if (!this.active[i].active) this.active.splice(i, 1);
    }
  }
  draw(ctx, cam) { for (const b of this.active) b.draw(ctx, cam); }
  clear() { this.active.forEach(b => b.active = false); this.active.length = 0; }
}

// ─────────────────────────────────────────────
// PARTICLE POOL
// ─────────────────────────────────────────────
class Particle {
  constructor() { this.active = false; }
  init(x, y, vx, vy, color, life, size, gravity = 0) {
    this.active = true; this.x = x; this.y = y;
    this.vx = vx; this.vy = vy; this.color = color;
    this.life = life; this.maxLife = life;
    this.size = size; this.gravity = gravity;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.vy += this.gravity * dt;
    this.vx *= 0.97; this.vy *= 0.97;
    this.life -= dt;
    if (this.life <= 0) this.active = false;
  }
  draw(ctx, cam) {
    if (!cam.inView(this.x, this.y, this.size)) return;
    const { x, y } = cam.toScreen(this.x, this.y);
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(x, y, this.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class ParticlePool {
  constructor() {
    this.pool = Array.from({ length: MAX_PARTICLES }, () => new Particle());
    this.active = [];
  }
  spawn(x, y, vx, vy, color, life, size, gravity = 0) {
    if (this.active.length >= MAX_PARTICLES) return;
    let p = this.pool.find(p => !p.active);
    if (!p) { p = new Particle(); this.pool.push(p); }
    p.init(x, y, vx, vy, color, life, size, gravity);
    this.active.push(p);
  }
  burst(x, y, color, count = 8, speed = 120, life = 0.5, size = 4, gravity = 80) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.5 + Math.random() * 0.5);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, color, life * (0.5 + Math.random()), size * (0.5 + Math.random()), gravity);
    }
  }
  muzzleFlash(x, y, angle, color) {
    for (let i = 0; i < 5; i++) {
      const a = angle + (Math.random() - 0.5) * 0.6;
      const s = 150 + Math.random() * 100;
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, color, 0.12, 3 + Math.random() * 2);
    }
  }
  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      this.active[i].update(dt);
      if (!this.active[i].active) this.active.splice(i, 1);
    }
  }
  draw(ctx, cam) { for (const p of this.active) p.draw(ctx, cam); }
  clear() { this.active.forEach(p => p.active = false); this.active.length = 0; }
}

// ─────────────────────────────────────────────
// POWER-UP DROP
// ─────────────────────────────────────────────
class PowerUp {
  static TYPES = [
    { id: 'health', color: '#ef4444', label: '❤️', icon: '+HP' },
    { id: 'xp', color: '#a855f7', label: '✨', icon: '+XP' },
    { id: 'speed', color: '#22d3ee', label: '💨', icon: 'SPD' },
    { id: 'damage', color: '#f97316', label: '🔥', icon: 'DMG' },
    { id: 'firerate', color: '#fbbf24', label: '⚡', icon: 'RoF' },
    { id: 'shield', color: '#3b82f6', label: '🛡️', icon: 'SLD' },
  ];
  constructor(x, y, type) {
    this.x = x; this.y = y;
    this.type = type;
    this.active = true;
    this.radius = 14;
    this.bob = Math.random() * Math.PI * 2;
    this.bobSpeed = 2 + Math.random();
    this.lifetime = 15;
  }
  update(dt) {
    this.bob += this.bobSpeed * dt;
    this.lifetime -= dt;
    if (this.lifetime <= 0) this.active = false;
  }
  draw(ctx, cam) {
    if (!cam.inView(this.x, this.y, this.radius + 8)) return;
    const { x, y } = cam.toScreen(this.x, this.y);
    const bobY = Math.sin(this.bob) * 4;
    const alpha = this.lifetime < 3 ? this.lifetime / 3 : 1;
    ctx.globalAlpha = alpha;
    // glow
    const grad = ctx.createRadialGradient(x, y + bobY, 0, x, y + bobY, this.radius * 2);
    grad.addColorStop(0, this.type.color + '88');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y + bobY, this.radius * 2, 0, Math.PI * 2); ctx.fill();
    // circle
    ctx.fillStyle = this.type.color;
    ctx.beginPath(); ctx.arc(x, y + bobY, this.radius, 0, Math.PI * 2); ctx.fill();
    // border
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y + bobY, this.radius, 0, Math.PI * 2); ctx.stroke();
    // label
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(this.type.icon, x, y + bobY);
    ctx.globalAlpha = 1;
  }
}

// ─────────────────────────────────────────────
// PLAYER
// ─────────────────────────────────────────────
class Player {
  constructor(skin) {
    this.x = WORLD_W / 2; this.y = WORLD_H / 2;
    this.skin = skin;
    this.radius = 20;
    this.maxHp = 100; this.hp = 100;
    this.speed = 220;
    this.angle = 0;
    this.dead = false;
    this.invincible = 0;
    this.shield = 0;
    this.shieldMax = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 100;
    this.kills = 0;
    this.speedMult = 1;
    this.weapons = [new Weapon('pistol'), new Weapon('auto'), new Weapon('shotgun'), new Weapon('sniper')];
    this.weaponIdx = 0;
    this.moveX = 0; this.moveY = 0;
    this.aimX = 0; this.aimY = 0;
    this.walkCycle = 0;
  }
  get weapon() { return this.weapons[this.weaponIdx]; }
  heal(amt) { this.hp = Math.min(this.maxHp, this.hp + amt); }
  takeDamage(amt) {
    if (this.invincible > 0) return false;
    if (this.shield > 0) {
      this.shield -= amt;
      if (this.shield < 0) { this.hp += this.shield; this.shield = 0; }
    } else { this.hp -= amt; }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    this.invincible = 0.15;
    return true;
  }
  gainXP(amt) {
    this.xp += amt;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = Math.floor(this.xpToNext * 1.3 + 20);
      return true; // level up!
    }
    return false;
  }
  update(dt, walls) {
    if (this.invincible > 0) this.invincible -= dt;
    let mx = this.moveX; let my = this.moveY;
    const len = Math.hypot(mx, my);
    if (len > 0) { mx /= len; my /= len; }
    const spd = this.speed * this.speedMult;
    let nx = this.x + mx * spd * dt;
    let ny = this.y + my * spd * dt;
    nx = Math.max(this.radius, Math.min(WORLD_W - this.radius, nx));
    ny = Math.max(this.radius, Math.min(WORLD_H - this.radius, ny));
    // Wall collision
    for (const w of walls) {
      if (w.solid) {
        const cx = Math.max(w.x, Math.min(w.x + w.w, nx));
        const cy = Math.max(w.y, Math.min(w.y + w.h, ny));
        const dx = nx - cx; const dy = ny - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < this.radius) {
          const pen = this.radius - dist;
          if (dist === 0) { nx += w.h > w.w ? 0 : pen; ny += w.h > w.w ? pen : 0; }
          else { nx += (dx / dist) * pen; ny += (dy / dist) * pen; }
        }
      }
    }
    this.x = nx; this.y = ny;
    if (len > 0) { this.walkCycle += dt * 8; }
    if (this.aimX !== 0 || this.aimY !== 0) {
      this.angle = Math.atan2(this.aimY - this.y, this.aimX - this.x);
    } else if (len > 0) {
      this.angle = Math.atan2(my, mx);
    }
  }
  draw(ctx, cam) {
    const { x, y } = cam.toScreen(this.x, this.y);
    // shield bubble
    if (this.shield > 0) {
      const alpha = 0.3 + 0.2 * Math.sin(Date.now() * 0.005);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, this.radius + 8, 0, Math.PI * 2); ctx.stroke();
      const grad = ctx.createRadialGradient(x, y, this.radius, x, y, this.radius + 10);
      grad.addColorStop(0, 'rgba(59,130,246,0.3)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, this.radius + 10, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // invincibility flash
    if (this.invincible > 0 && Math.floor(this.invincible * 10) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }
    SkinManager.drawPlayer(ctx, x, y, this.angle, this.skin, this.radius);
    ctx.globalAlpha = 1;
    // HP bar above
    if (this.hp < this.maxHp) {
      const bw = 40; const bh = 4;
      ctx.fillStyle = '#333';
      ctx.beginPath(); ctx.roundRect(x - bw/2, y - this.radius - 10, bw, bh, 2); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.roundRect(x - bw/2, y - this.radius - 10, bw * (this.hp / this.maxHp), bh, 2); ctx.fill();
    }
  }
}

// ─────────────────────────────────────────────
// ENEMY (and Boss)
// ─────────────────────────────────────────────
class Enemy {
  static TYPES = {
    normal:  { color: '#ef4444', outline: '#ff6666', hp: 60, speed: 100, damage: 10, xp: 15, size: 18, score: 10 },
    fast:    { color: '#f97316', outline: '#ffaa44', hp: 30, speed: 200, damage: 7, xp: 20, size: 14, score: 15 },
    tank:    { color: '#7c3aed', outline: '#a855f7', hp: 200, speed: 60, damage: 20, xp: 40, size: 28, score: 30 },
    shooter: { color: '#0891b2', outline: '#06b6d4', hp: 50, speed: 80, damage: 12, xp: 30, size: 18, score: 25, ranged: true },
    boss:    { color: '#dc2626', outline: '#ff4444', hp: 1200, speed: 70, damage: 25, xp: 200, size: 42, score: 200, isBoss: true },
  };
  constructor(x, y, type, wave) {
    this.x = x; this.y = y;
    this.typeName = type;
    const def = Enemy.TYPES[type];
    this.maxHp = def.hp * (1 + wave * 0.15);
    this.hp = this.maxHp;
    this.speed = def.speed * (1 + wave * 0.04);
    this.damage = def.damage * (1 + wave * 0.05);
    this.xp = def.xp;
    this.size = def.size;
    this.color = def.color;
    this.outline = def.outline;
    this.score = def.score;
    this.isBoss = !!def.isBoss;
    this.ranged = !!def.ranged;
    this.active = true;
    this.angle = 0;
    this.shootCooldown = 0;
    this.phase = 0; // boss phase
    this.walkCycle = Math.random() * Math.PI * 2;
    this.bobOffset = Math.random() * Math.PI * 2;
    this.stunTime = 0;
    this.targetX = 0; this.targetY = 0;
    this.attackAnims = 0;
    this.specialTimer = 0;
  }
  update(dt, player, bullets) {
    if (!this.active) return;
    if (this.stunTime > 0) { this.stunTime -= dt; return; }
    this.walkCycle += dt * 6;
    this.bobOffset += dt * 2;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    this.angle = Math.atan2(dy, dx);

    if (this.isBoss) {
      this.specialTimer -= dt;
      this.phase = this.hp < this.maxHp * 0.5 ? 1 : 0;
      if (this.specialTimer <= 0) {
        this._bossSpecial(player, bullets);
        this.specialTimer = this.phase === 1 ? 2.5 : 4;
      }
    }
    if (this.ranged) {
      const stopDist = 220;
      if (dist > stopDist) {
        this.x += (dx / dist) * this.speed * dt;
        this.y += (dy / dist) * this.speed * dt;
      }
      this.shootCooldown -= dt;
      if (this.shootCooldown <= 0 && dist < 400) {
        this.shootCooldown = 2;
        const spd = 280;
        bullets.spawn(this.x, this.y, Math.cos(this.angle) * spd, Math.sin(this.angle) * spd,
          this.damage, '#06b6d4', 420, 5, true);
      }
    } else {
      if (dist > this.size) {
        this.x += (dx / dist) * this.speed * dt;
        this.y += (dy / dist) * this.speed * dt;
      }
      if (dist < this.size + player.radius + 5) {
        if (player.takeDamage(this.damage * dt * 2.5)) {
          this.attackAnims = 0.15;
        }
      }
    }
    this.x = Math.max(this.size, Math.min(WORLD_W - this.size, this.x));
    this.y = Math.max(this.size, Math.min(WORLD_H - this.size, this.y));
    if (this.attackAnims > 0) this.attackAnims -= dt;
  }
  _bossSpecial(player, bullets) {
    const count = this.phase === 1 ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 / count) * i;
      bullets.spawn(this.x, this.y, Math.cos(a) * 220, Math.sin(a) * 220,
        this.damage * 0.7, '#ff4444', 500, 6, true);
    }
    if (this.phase === 1) {
      const a2 = Math.atan2(player.y - this.y, player.x - this.x);
      for (let i = -2; i <= 2; i++) {
        const a = a2 + i * 0.18;
        bullets.spawn(this.x, this.y, Math.cos(a) * 320, Math.sin(a) * 320,
          this.damage * 1.2, '#ff0000', 600, 7, true);
      }
    }
  }
  takeDamage(amt) {
    this.hp -= amt;
    if (this.hp <= 0) { this.hp = 0; this.active = false; return true; }
    return false;
  }
  draw(ctx, cam) {
    if (!cam.inView(this.x, this.y, this.size + 12)) return;
    const { x, y } = cam.toScreen(this.x, this.y);
    const bob = Math.sin(this.bobOffset) * 2;
    const r = this.size;

    if (this.isBoss) {
      // Boss glow
      const pct = this.phase === 1 ? 1 : 0.6;
      ctx.globalAlpha = 0.2 + 0.1 * Math.sin(Date.now() * 0.003);
      const ggrad = ctx.createRadialGradient(x, y + bob, r * 0.5, x, y + bob, r * 2.5);
      ggrad.addColorStop(0, '#ff4444');
      ggrad.addColorStop(1, 'transparent');
      ctx.fillStyle = ggrad;
      ctx.beginPath(); ctx.arc(x, y + bob, r * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      // Spikes
      const spikes = 8;
      ctx.fillStyle = this.outline;
      for (let i = 0; i < spikes; i++) {
        const a = (Math.PI * 2 / spikes) * i + this.walkCycle * 0.3;
        const ir = r * 0.85; const or = r * 1.35;
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.2) * ir, Math.sin(a - 0.2) * ir);
        ctx.lineTo(Math.cos(a) * or, Math.sin(a) * or);
        ctx.lineTo(Math.cos(a + 0.2) * ir, Math.sin(a + 0.2) * ir);
        ctx.fill();
        ctx.restore();
      }
      // Body
      ctx.fillStyle = this.color;
      ctx.beginPath(); ctx.arc(x, y + bob, r, 0, Math.PI * 2); ctx.fill();
      // Armor ring
      ctx.strokeStyle = this.outline; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y + bob, r * 0.7, 0, Math.PI * 2); ctx.stroke();
      // Eyes
      for (let e = -1; e <= 1; e += 2) {
        ctx.fillStyle = '#ff0000';
        ctx.beginPath(); ctx.arc(x + e * r * 0.32 + Math.cos(this.angle) * 5, y + bob - r * 0.2 + Math.sin(this.angle) * 5, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(x + e * r * 0.32 + Math.cos(this.angle) * 6, y + bob - r * 0.2 + Math.sin(this.angle) * 6, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      // BOSS label
      ctx.fillStyle = '#ff4444'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('BOSS', x, y + bob - r - 12);

    } else if (this.typeName === 'tank') {
      ctx.fillStyle = this.outline;
      ctx.beginPath(); ctx.arc(x, y + bob, r + 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = this.color;
      ctx.beginPath(); ctx.arc(x, y + bob, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y + bob, r * 0.6, 0, Math.PI * 2); ctx.stroke();
      // bolts
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i;
        ctx.fillStyle = '#888';
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.75, y + bob + Math.sin(a) * r * 0.75, 3, 0, Math.PI * 2); ctx.fill();
      }

    } else if (this.typeName === 'fast') {
      ctx.fillStyle = this.color;
      ctx.save(); ctx.translate(x, y + bob); ctx.rotate(this.walkCycle * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 / 5) * i - Math.PI / 2;
        const ri = i % 2 === 0 ? r : r * 0.5;
        ctx.lineTo(Math.cos(a) * ri, Math.sin(a) * ri);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();

    } else if (this.typeName === 'shooter') {
      ctx.fillStyle = this.outline;
      ctx.beginPath();
      ctx.roundRect(x - r, y + bob - r, r * 2, r * 2, 6);
      ctx.fill();
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.roundRect(x - r + 3, y + bob - r + 3, r * 2 - 6, r * 2 - 6, 4);
      ctx.fill();
      // gun
      const ga = this.angle;
      ctx.fillStyle = '#0e7490'; ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y + bob);
      ctx.lineTo(x + Math.cos(ga) * (r + 10), y + bob + Math.sin(ga) * (r + 10));
      ctx.stroke();

    } else {
      // normal
      ctx.fillStyle = this.outline;
      ctx.beginPath(); ctx.arc(x, y + bob, r + 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = this.color;
      ctx.beginPath(); ctx.arc(x, y + bob, r, 0, Math.PI * 2); ctx.fill();
      // simple face
      ctx.fillStyle = '#fff';
      for (let e = -1; e <= 1; e += 2) {
        ctx.beginPath(); ctx.arc(x + e * r * 0.3, y + bob - r * 0.15, r * 0.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#111';
      for (let e = -1; e <= 1; e += 2) {
        ctx.beginPath(); ctx.arc(x + e * r * 0.3 + Math.cos(this.angle) * 2, y + bob - r * 0.15 + Math.sin(this.angle) * 2, r * 0.1, 0, Math.PI * 2); ctx.fill();
      }
    }

    // HP bar
    const bw = r * 2 + 8;
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.roundRect(x - bw / 2, y + bob - r - 8, bw, 4, 2); ctx.fill();
    const hpColor = this.isBoss ? '#ff4444' : '#ef4444';
    ctx.fillStyle = hpColor;
    ctx.beginPath(); ctx.roundRect(x - bw / 2, y + bob - r - 8, bw * (this.hp / this.maxHp), 4, 2); ctx.fill();

    if (this.attackAnims > 0) {
      ctx.globalAlpha = this.attackAnims / 0.15 * 0.3;
      ctx.fillStyle = '#ff4444';
      ctx.beginPath(); ctx.arc(x, y + bob, r * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

// ─────────────────────────────────────────────
// WAVE MANAGER
// ─────────────────────────────────────────────
class WaveManager {
  constructor() {
    this.wave = 0;
    this.enemies = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnInterval = 0.6;
    this.betweenWave = false;
    this.betweenTimer = 0;
    this.waveComplete = false;
    this.onWaveStart = null;
  }
  startWave() {
    this.wave++;
    this.waveComplete = false;
    this.betweenWave = false;
    this._buildQueue();
    if (this.onWaveStart) this.onWaveStart(this.wave);
  }
  _buildQueue() {
    this.spawnQueue = [];
    const w = this.wave;
    const isBossWave = w % 10 === 0;
    if (isBossWave) {
      this.spawnQueue.push('boss');
      for (let i = 0; i < 5 + w / 2; i++) this.spawnQueue.push(this._pickType(w, true));
    } else {
      const count = Math.min(8 + w * 2.5, 60);
      for (let i = 0; i < Math.floor(count); i++) this.spawnQueue.push(this._pickType(w, false));
    }
    // shuffle
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
  }
  _pickType(w, excludeBoss) {
    const pool = ['normal', 'normal', 'normal'];
    if (w >= 3) pool.push('fast', 'fast');
    if (w >= 5) pool.push('tank');
    if (w >= 7) pool.push('shooter', 'shooter');
    if (!excludeBoss && w >= 15 && Math.random() < 0.05) pool.push('boss');
    return pool[Math.floor(Math.random() * pool.length)];
  }
  spawnEnemy(type, playerX, playerY) {
    const margin = 60;
    const vw = 800; const vh = 600;
    let x, y;
    const side = Math.floor(Math.random() * 4);
    if (side === 0) { x = playerX - vw / 2 - margin - Math.random() * 100; y = playerY + (Math.random() - 0.5) * (vh + 200); }
    else if (side === 1) { x = playerX + vw / 2 + margin + Math.random() * 100; y = playerY + (Math.random() - 0.5) * (vh + 200); }
    else if (side === 2) { y = playerY - vh / 2 - margin - Math.random() * 100; x = playerX + (Math.random() - 0.5) * (vw + 200); }
    else { y = playerY + vh / 2 + margin + Math.random() * 100; x = playerX + (Math.random() - 0.5) * (vw + 200); }
    x = Math.max(50, Math.min(WORLD_W - 50, x));
    y = Math.max(50, Math.min(WORLD_H - 50, y));
    return new Enemy(x, y, type, this.wave);
  }
  update(dt, playerX, playerY) {
    // Remove dead
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].active) this.enemies.splice(i, 1);
    }
    if (this.betweenWave) {
      this.betweenTimer -= dt;
      if (this.betweenTimer <= 0) this.startWave();
      return false;
    }
    // Spawn from queue
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const type = this.spawnQueue.shift();
        this.enemies.push(this.spawnEnemy(type, playerX, playerY));
        this.spawnTimer = this.spawnInterval;
      }
    }
    // Wave complete?
    if (this.spawnQueue.length === 0 && this.enemies.length === 0 && !this.waveComplete) {
      this.waveComplete = true;
      this.betweenWave = true;
      this.betweenTimer = 3;
      return true; // wave cleared
    }
    return false;
  }
  queueNextWave(delay = 3) {
    this.betweenWave = true;
    this.betweenTimer = delay;
  }
}

// ─────────────────────────────────────────────
// MAP / WORLD GENERATOR
// ─────────────────────────────────────────────
class WorldMap {
  constructor() {
    this.walls = [];
    this.decor = [];
    this._generate();
  }
  _generate() {
    // Border walls
    const thickness = 40;
    this.walls.push({ x: 0, y: 0, w: WORLD_W, h: thickness, solid: true, color: '#2a2a3a' });
    this.walls.push({ x: 0, y: WORLD_H - thickness, w: WORLD_W, h: thickness, solid: true, color: '#2a2a3a' });
    this.walls.push({ x: 0, y: 0, w: thickness, h: WORLD_H, solid: true, color: '#2a2a3a' });
    this.walls.push({ x: WORLD_W - thickness, y: 0, w: thickness, h: WORLD_H, solid: true, color: '#2a2a3a' });

    // Internal obstacles
    const obstacles = [
      { x: 600, y: 400, w: 200, h: 60 }, { x: 1100, y: 700, w: 60, h: 250 },
      { x: 1500, y: 300, w: 300, h: 60 }, { x: 800, y: 1100, w: 60, h: 300 },
      { x: 2000, y: 800, w: 250, h: 60 }, { x: 400, y: 1600, w: 60, h: 200 },
      { x: 1200, y: 1400, w: 200, h: 60 }, { x: 1700, y: 1200, w: 60, h: 200 },
      { x: 900, y: 1900, w: 300, h: 60 }, { x: 2200, y: 1600, w: 60, h: 250 },
      { x: 1400, y: 2100, w: 250, h: 60 }, { x: 600, y: 2400, w: 200, h: 60 },
      { x: 2500, y: 400, w: 60, h: 300 }, { x: 700, y: 2800, w: 300, h: 60 },
      { x: 1900, y: 2600, w: 60, h: 200 }, { x: 2700, y: 1800, w: 200, h: 60 },
      { x: 300, y: 900, w: 150, h: 150 }, { x: 2800, y: 2800, w: 150, h: 150 },
      { x: 1600, y: 1600, w: 100, h: 100 }, // center obstacle
      { x: 500, y: 2200, w: 60, h: 180 }, { x: 2400, y: 2200, w: 180, h: 60 },
    ];
    for (const o of obstacles) {
      this.walls.push({ ...o, solid: true, color: '#1e2030' });
    }

    // Decorative objects (barrels, crates) — not solid but drawn
    const decorTypes = ['barrel', 'crate', 'lamp', 'rock'];
    for (let i = 0; i < 80; i++) {
      this.decor.push({
        x: 100 + Math.random() * (WORLD_W - 200),
        y: 100 + Math.random() * (WORLD_H - 200),
        type: decorTypes[Math.floor(Math.random() * decorTypes.length)],
        r: 14 + Math.random() * 8,
        color: this._decorColor(),
        rot: Math.random() * Math.PI * 2,
      });
    }
  }
  _decorColor() {
    const cols = ['#4a3a2a', '#3a4a2a', '#2a3a4a', '#4a2a2a', '#3a3a3a'];
    return cols[Math.floor(Math.random() * cols.length)];
  }
  drawBackground(ctx, cam) {
    // Floor tiles
    const tileColors = ['#13141a', '#141520', '#131418'];
    const startX = Math.floor(cam.x / TILE) * TILE;
    const startY = Math.floor(cam.y / TILE) * TILE;
    const endX = startX + cam.vw + TILE;
    const endY = startY + cam.vh + TILE;
    for (let ty = startY; ty < endY; ty += TILE) {
      for (let tx = startX; tx < endX; tx += TILE) {
        const ci = ((Math.floor(tx / TILE) + Math.floor(ty / TILE)) % 2);
        ctx.fillStyle = ci === 0 ? '#13141a' : '#141520';
        const sx = tx - cam.x + cam.shakeX; const sy = ty - cam.y + cam.shakeY;
        ctx.fillRect(sx, sy, TILE, TILE);
      }
    }
    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.025)'; ctx.lineWidth = 0.5;
    for (let ty = startY; ty < endY; ty += TILE) {
      const sy = ty - cam.y + cam.shakeY;
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(cam.vw, sy); ctx.stroke();
    }
    for (let tx = startX; tx < endX; tx += TILE) {
      const sx = tx - cam.x + cam.shakeX;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, cam.vh); ctx.stroke();
    }
  }
  drawDecor(ctx, cam) {
    for (const d of this.decor) {
      if (!cam.inView(d.x, d.y, d.r + 4)) continue;
      const { x, y } = cam.toScreen(d.x, d.y);
      ctx.save(); ctx.translate(x, y); ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      if (d.type === 'barrel') {
        ctx.beginPath(); ctx.ellipse(0, 0, d.r * 0.7, d.r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#555'; ctx.lineWidth = 2;
        [-d.r * 0.35, 0, d.r * 0.35].forEach(dy => {
          ctx.beginPath(); ctx.moveTo(-d.r * 0.65, dy); ctx.lineTo(d.r * 0.65, dy); ctx.stroke();
        });
      } else if (d.type === 'crate') {
        ctx.beginPath(); ctx.roundRect(-d.r, -d.r, d.r * 2, d.r * 2, 3); ctx.fill();
        ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-d.r, -d.r); ctx.lineTo(d.r, d.r); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(d.r, -d.r); ctx.lineTo(-d.r, d.r); ctx.stroke();
      } else if (d.type === 'lamp') {
        ctx.fillStyle = '#888';
        ctx.beginPath(); ctx.rect(-2, -d.r, 4, d.r * 1.8); ctx.fill();
        ctx.fillStyle = 'rgba(255,220,100,0.6)';
        ctx.beginPath(); ctx.arc(0, -d.r, 6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#3a3a3a';
        ctx.beginPath();
        ctx.moveTo(-d.r, d.r * 0.5); ctx.lineTo(0, -d.r); ctx.lineTo(d.r, d.r * 0.5);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  drawWalls(ctx, cam) {
    for (const w of this.walls) {
      if (!cam.inView(w.x + w.w / 2, w.y + w.h / 2, Math.max(w.w, w.h) / 2 + 10)) continue;
      const sx = w.x - cam.x + cam.shakeX; const sy = w.y - cam.y + cam.shakeY;
      ctx.fillStyle = w.color;
      ctx.fillRect(sx, sy, w.w, w.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
      ctx.strokeRect(sx, sy, w.w, w.h);
    }
  }
}

// ─────────────────────────────────────────────
// JOYSTICK
// ─────────────────────────────────────────────
class Joystick {
  constructor() {
    this.active = false;
    this.startX = 0; this.startY = 0;
    this.dx = 0; this.dy = 0;
    this.touchId = null;
    this.knobEl = document.getElementById('joystick-knob');
    this.baseEl = document.getElementById('joystick-base');
    this.maxRadius = 38;
    this._setupTouch();
  }
  _setupTouch() {
    const zone = document.getElementById('joystick-zone');
    zone.addEventListener('touchstart', e => { e.preventDefault(); this._start(e.changedTouches[0]); }, { passive: false });
    zone.addEventListener('touchmove', e => { e.preventDefault(); this._move(e.changedTouches[0]); }, { passive: false });
    zone.addEventListener('touchend', e => { e.preventDefault(); this._end(e.changedTouches[0]); }, { passive: false });
    zone.addEventListener('touchcancel', e => { this._end(e.changedTouches[0]); }, { passive: false });
  }
  _start(t) {
    this.active = true;
    this.touchId = t.identifier;
    const rect = this.baseEl.getBoundingClientRect();
    this.startX = rect.left + rect.width / 2;
    this.startY = rect.top + rect.height / 2;
    this.dx = 0; this.dy = 0;
  }
  _move(t) {
    if (!this.active) return;
    const dx = t.clientX - this.startX;
    const dy = t.clientY - this.startY;
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(len, this.maxRadius);
    if (len > 0) { this.dx = (dx / len) * (clamped / this.maxRadius); this.dy = (dy / len) * (clamped / this.maxRadius); }
    else { this.dx = 0; this.dy = 0; }
    const kx = (dx / len || 0) * Math.min(len, this.maxRadius);
    const ky = (dy / len || 0) * Math.min(len, this.maxRadius);
    this.knobEl.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
  }
  _end() {
    this.active = false; this.dx = 0; this.dy = 0; this.touchId = null;
    this.knobEl.style.transform = 'translate(-50%, -50%)';
  }
  get inputX() { return this.dx; }
  get inputY() { return this.dy; }
}

// ─────────────────────────────────────────────
// UI MANAGER
// ─────────────────────────────────────────────
class UIManager {
  constructor() {
    this.healthBar = document.getElementById('hud-health-bar');
    this.healthVal = document.getElementById('hud-health-val');
    this.waveVal = document.getElementById('hud-wave-val');
    this.killsEl = document.getElementById('hud-kills');
    this.fpsEl = document.getElementById('hud-fps');
    this.xpBar = document.getElementById('hud-xp-bar');
    this.levelEl = document.getElementById('hud-level');
    this.weaponName = document.getElementById('hud-weapon-name');
    this.weaponIcon = document.getElementById('hud-weapon-icon');
    this.damageFlash = document.getElementById('damage-flash');
    this.bossAlert = null;
    this.waveAnnounce = null;
  }
  update(player, wave, fps) {
    const hpPct = Math.max(0, player.hp / player.maxHp * 100);
    this.healthBar.style.width = hpPct + '%';
    this.healthBar.style.background = hpPct > 50 ? 'linear-gradient(90deg,#ef4444,#f97316)' : hpPct > 25 ? '#f97316' : '#ef4444';
    this.healthVal.textContent = Math.ceil(player.hp);
    this.waveVal.textContent = wave;
    this.killsEl.textContent = '💀 ' + player.kills;
    this.fpsEl.textContent = fps + ' FPS';
    const xpPct = Math.min(100, player.xp / player.xpToNext * 100);
    this.xpBar.style.width = xpPct + '%';
    this.levelEl.textContent = 'LVL ' + player.level;
    const w = player.weapon;
    this.weaponName.textContent = w.name;
    this.weaponIcon.textContent = w.icon;
    // Weapon switch buttons
    document.querySelectorAll('.btn-weapon-switch').forEach((btn, i) => {
      btn.classList.toggle('active-weapon', i === player.weaponIdx);
    });
  }
  flashDamage() {
    if (!this.damageFlash) return;
    this.damageFlash.style.background = 'rgba(239,68,68,0.35)';
    setTimeout(() => { if (this.damageFlash) this.damageFlash.style.background = 'rgba(239,68,68,0)'; }, 120);
  }
  showBossAlert(wave) {
    if (this.bossAlert) this.bossAlert.remove();
    this.bossAlert = document.createElement('div');
    this.bossAlert.id = 'boss-alert';
    this.bossAlert.textContent = `⚠ BOSS WAVE ${wave} ⚠`;
    document.getElementById('screen-game').appendChild(this.bossAlert);
    setTimeout(() => { if (this.bossAlert) { this.bossAlert.remove(); this.bossAlert = null; } }, 3000);
  }
  showWaveAnnounce(wave, enemyCount) {
    this._clearWaveAnnounce();
    this.waveAnnounce = document.createElement('div');
    this.waveAnnounce.id = 'wave-announce';
    const isBoss = wave % 10 === 0;
    this.waveAnnounce.innerHTML = `<div class="wa-wave">${isBoss ? '⚠ BOSS ' : ''}WAVE</div><div class="wa-num">${wave}</div><div class="wa-enemies">${enemyCount} enemies incoming</div>`;
    document.getElementById('screen-game').appendChild(this.waveAnnounce);
    this.waveAnnounce.style.opacity = '1'; this.waveAnnounce.style.transition = 'opacity 0.5s';
    setTimeout(() => { if (this.waveAnnounce) { this.waveAnnounce.style.opacity = '0'; setTimeout(() => this._clearWaveAnnounce(), 500); } }, 2500);
  }
  _clearWaveAnnounce() { if (this.waveAnnounce) { this.waveAnnounce.remove(); this.waveAnnounce = null; } }
}

// ─────────────────────────────────────────────
// UPGRADE SYSTEM
// ─────────────────────────────────────────────
class UpgradeSystem {
  static ALL = [
    { id: 'dmg',   icon: '🔥', name: '+25% Damage',    desc: 'All weapons deal more damage', apply: p => p.weapons.forEach(w => w.damageMult *= 1.25) },
    { id: 'spd',   icon: '💨', name: '+20% Speed',      desc: 'Move faster', apply: p => p.speedMult *= 1.2 },
    { id: 'hp',    icon: '❤️', name: '+30 Max HP',       desc: 'Increase max health and heal', apply: p => { p.maxHp += 30; p.hp = Math.min(p.hp + 30, p.maxHp); } },
    { id: 'rofm',  icon: '⚡', name: '+30% Fire Rate',   desc: 'Shoot faster with all weapons', apply: p => p.weapons.forEach(w => w.fireRateMult *= 0.7) },
    { id: 'shld',  icon: '🛡️', name: 'Energy Shield',   desc: '+50 shield points', apply: p => { p.shieldMax += 50; p.shield = p.shieldMax; } },
    { id: 'heal',  icon: '💊', name: 'Full Restore',     desc: 'Restore all health', apply: p => { p.hp = p.maxHp; } },
    { id: 'xp',    icon: '✨', name: '+50% XP Gain',    desc: 'Gain more experience (passive)', apply: p => {} },
    { id: 'dmg2',  icon: '💥', name: 'Explosive Rounds', desc: '+40% damage, bigger bullets', apply: p => p.weapons.forEach(w => { w.damageMult *= 1.4; }) },
  ];
  static getRandom(count = 3) {
    const shuffled = [...this.ALL].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }
}

// ─────────────────────────────────────────────
// MAIN GAME CLASS
// ─────────────────────────────────────────────
class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.saveData = SaveManager.load();
    this.audio = new AudioManager();
    this.joystick = null;
    this.ui = null;
    this.running = false;
    this.paused = false;
    this.lastTime = 0;
    this.fpsSmooth = 60;
    this.fpsCounter = 0; this.fpsTimer = 0;
    this.currentScreen = 'menu';
    this.keys = {};
    this.mouse = { x: 0, y: 0, down: false };
    this.touchFireActive = false;

    this._setupScreens();
    this._setupKeys();
    this._setupMouse();
    this._showScreen('menu');
    this._updateMenuStats();
    this._renderShopUI();
    this._renderAchievementsUI();
  }

  _setupScreens() {
    document.getElementById('btn-play').addEventListener('click', () => this.startGame());
    document.getElementById('btn-skins').addEventListener('click', () => { this._renderSkinsUI(); this._showScreen('skins'); });
    document.getElementById('btn-shop').addEventListener('click', () => this._showScreen('shop'));
    document.getElementById('btn-achievements').addEventListener('click', () => this._showScreen('achievements'));
    document.getElementById('btn-skins-back').addEventListener('click', () => this._showScreen('menu'));
    document.getElementById('btn-shop-back').addEventListener('click', () => this._showScreen('menu'));
    document.getElementById('btn-ach-back').addEventListener('click', () => this._showScreen('menu'));
    document.getElementById('btn-restart').addEventListener('click', () => this.startGame());
    document.getElementById('btn-menu').addEventListener('click', () => { this._stopGame(); this._showScreen('menu'); this._updateMenuStats(); });
    document.getElementById('btn-pause-game').addEventListener('click', () => this.pause());
    document.getElementById('btn-resume').addEventListener('click', () => this.resume());
    document.getElementById('btn-pause-menu').addEventListener('click', () => { this._stopGame(); this._showScreen('menu'); this._updateMenuStats(); });
    // Fire button
    const fireBtn = document.getElementById('btn-fire');
    fireBtn.addEventListener('touchstart', e => { e.preventDefault(); this.touchFireActive = true; this.audio._resume(); }, { passive: false });
    fireBtn.addEventListener('touchend', e => { e.preventDefault(); this.touchFireActive = false; }, { passive: false });
    // Weapon switch
    document.querySelectorAll('.btn-weapon-switch').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.player) this.player.weaponIdx = parseInt(btn.dataset.idx);
      });
    });
  }
  _setupKeys() {
    document.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (e.code === 'Escape' && this.running) { this.paused ? this.resume() : this.pause(); }
      if (e.code === 'Digit1') { if (this.player) this.player.weaponIdx = 0; }
      if (e.code === 'Digit2') { if (this.player) this.player.weaponIdx = 1; }
      if (e.code === 'Digit3') { if (this.player) this.player.weaponIdx = 2; }
      if (e.code === 'Digit4') { if (this.player) this.player.weaponIdx = 3; }
    });
    document.addEventListener('keyup', e => { this.keys[e.code] = false; });
  }
  _setupMouse() {
    const canvas = this.canvas;
    canvas.addEventListener('mousemove', e => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    });
    canvas.addEventListener('mousedown', e => { this.mouse.down = true; this.audio._resume(); });
    canvas.addEventListener('mouseup', e => { this.mouse.down = false; });
    canvas.addEventListener('touchstart', e => { this.audio._resume(); }, { passive: true });
    canvas.addEventListener('touchmove', e => {
      // Aiming with touch on canvas right side
      for (const t of e.touches) {
        if (t.clientX > window.innerWidth / 2) {
          this.mouse.x = t.clientX; this.mouse.y = t.clientY;
        }
      }
    }, { passive: true });
  }

  _showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.remove('active');
      if (!s.classList.contains('overlay')) s.classList.add('hidden');
    });
    const el = document.getElementById('screen-' + name);
    if (el) { el.classList.remove('hidden'); el.classList.add('active'); }
    this.currentScreen = name;
  }
  _showOverlay(name, show) {
    const el = document.getElementById('screen-' + name);
    if (!el) return;
    if (show) { el.classList.remove('hidden'); } else { el.classList.add('hidden'); }
  }
  _updateMenuStats() {
    document.getElementById('menu-best-wave').textContent = this.saveData.bestWave;
    document.getElementById('menu-best-kills').textContent = this.saveData.bestKills;
  }

  _renderSkinsUI() {
    const grid = document.getElementById('skin-grid');
    grid.innerHTML = '';
    for (const skin of SkinManager.SKINS) {
      const unlocked = SkinManager.isUnlocked(skin, this.saveData);
      const isActive = this.saveData.selectedSkin === skin.id;
      const card = document.createElement('div');
      card.className = `skin-card rarity-${skin.rarity}${unlocked ? '' : ' locked'}${isActive ? ' active' : ''}`;
      // Canvas preview
      const previewCanvas = document.createElement('canvas');
      previewCanvas.width = 80; previewCanvas.height = 80;
      previewCanvas.className = 'skin-preview';
      const pctx = previewCanvas.getContext('2d');
      SkinManager.drawPlayer(pctx, 40, 40, 0, skin, 28);
      card.innerHTML = `<div class="skin-rarity-bar"></div>`;
      card.appendChild(previewCanvas);
      card.innerHTML += `
        <div class="skin-name">${skin.name}</div>
        <div class="skin-rarity-label">${skin.rarity.toUpperCase()}</div>
        ${unlocked ? (isActive ? '<div class="skin-selected-badge">✓ SELECTED</div>' : '') : `<div class="skin-unlock-req">${skin.reqLabel}</div>`}
      `;
      if (unlocked && !isActive) {
        card.addEventListener('click', () => {
          this.saveData.selectedSkin = skin.id;
          SaveManager.save(this.saveData);
          this._renderSkinsUI();
        });
      }
      grid.appendChild(card);
    }
  }

  _renderShopUI() {
    // Daily rewards
    const dailyGrid = document.getElementById('shop-daily');
    dailyGrid.innerHTML = '';
    const dailyItems = [
      { icon: '❤️', name: 'Health Pack', price: '50 ⭐' },
      { icon: '⚡', name: 'XP Boost', price: '80 ⭐' },
      { icon: '🛡️', name: 'Shield', price: '60 ⭐' },
    ];
    dailyItems.forEach(item => {
      const el = document.createElement('div');
      el.className = 'shop-item';
      el.innerHTML = `<span class="shop-item-icon">${item.icon}</span><div class="shop-item-name">${item.name}</div><div class="shop-item-price">${item.price}</div>`;
      dailyGrid.appendChild(el);
    });
    // Boosters
    const boosterGrid = document.getElementById('shop-boosters');
    boosterGrid.innerHTML = '';
    const boosters = [
      { icon: '🔥', name: '2x DMG (1h)', price: '100 ⭐' },
      { icon: '💨', name: '2x Speed (1h)', price: '100 ⭐' },
      { icon: '💰', name: '2x XP (1h)', price: '120 ⭐' },
    ];
    boosters.forEach(b => {
      const el = document.createElement('div');
      el.className = 'shop-item';
      el.innerHTML = `<span class="shop-item-icon">${b.icon}</span><div class="shop-item-name">${b.name}</div><div class="shop-item-price">${b.price}</div>`;
      boosterGrid.appendChild(el);
    });
    // Battle Pass
    const bp = document.getElementById('shop-bp');
    bp.innerHTML = `<div class="shop-bp-title">⚔ BATTLE PASS</div><div class="shop-bp-desc">Unlock 50 exclusive rewards, skins, boosters and more. Resets monthly.</div><div class="shop-item-price">500 ⭐ / month</div>`;
  }

  _renderAchievementsUI() {
    const list = document.getElementById('ach-list');
    list.innerHTML = '';
    for (const ach of AchievementManager.DEFS) {
      const unlocked = this.saveData.achievements[ach.id];
      const el = document.createElement('div');
      el.className = `ach-item${unlocked ? ' unlocked' : ''}`;
      el.innerHTML = `<div class="ach-icon">${ach.icon}</div><div class="ach-info"><div class="ach-name">${ach.name}</div><div class="ach-desc">${ach.desc}</div></div><div class="ach-status">${unlocked ? '✅' : '🔒'}</div>`;
      list.appendChild(el);
    }
  }

  startGame() {
    this._stopGame();
    this._initGame();
    this._showScreen('game');
    this._showOverlay('levelup', false);
    this._showOverlay('pause', false);
    document.getElementById('screen-gameover').classList.add('hidden');
    document.getElementById('damage-flash') || this._createDamageFlash();
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    requestAnimationFrame(ts => this._loop(ts));
    // Start first wave after 2s
    this.waveManager.queueNextWave(2);
  }

  _createDamageFlash() {
    const el = document.createElement('div');
    el.id = 'damage-flash';
    document.getElementById('screen-game').appendChild(el);
  }

  _initGame() {
    const skin = SkinManager.getSkin(this.saveData.selectedSkin);
    this.player = new Player(skin);
    this.waveManager = new WaveManager();
    this.bullets = new BulletPool();
    this.particles = new ParticlePool();
    this.powerUps = [];
    this.worldMap = new WorldMap();
    this.joystick = new Joystick();
    this.ui = new UIManager();
    this.achManager = new AchievementManager(this.saveData);
    this._resizeCanvas();
    this.camera = new Camera(this.canvas.width, this.canvas.height);
    this.camera.follow(this.player.x, this.player.y);
    this.waveManager.onWaveStart = (wave) => {
      this.ui.showWaveAnnounce(wave, this.waveManager.spawnQueue.length);
      if (wave % 10 === 0) { this.audio.bossAlert(); this.ui.showBossAlert(wave); this.camera.shake(12); }
    };
    this.levelUpPending = false;
    this.pendingUpgrades = [];
    window.addEventListener('resize', () => this._resizeCanvas());
    this._renderAchievementsUI();
  }

  _resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    if (this.camera) { this.camera.vw = this.canvas.width; this.camera.vh = this.canvas.height; }
  }

  _stopGame() {
    this.running = false;
    if (this.bullets) this.bullets.clear();
    if (this.particles) this.particles.clear();
  }

  pause() {
    if (!this.running) return;
    this.paused = true;
    this._showOverlay('pause', true);
  }
  resume() {
    if (!this.running) return;
    this.paused = false;
    this._showOverlay('pause', false);
    this.lastTime = performance.now();
    requestAnimationFrame(ts => this._loop(ts));
  }

  _loop(timestamp) {
    if (!this.running) return;
    if (this.paused) return;

    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    // FPS
    this.fpsCounter++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.fpsSmooth = Math.round(this.fpsCounter / this.fpsTimer);
      this.fpsCounter = 0; this.fpsTimer = 0;
    }

    this._update(dt);
    this._render();

    if (this.running && !this.paused) requestAnimationFrame(ts => this._loop(ts));
  }

  _update(dt) {
    if (this.levelUpPending) return;

    const p = this.player;
    // Input
    let mx = 0; let my = 0;
    if (this.joystick && (this.joystick.inputX !== 0 || this.joystick.inputY !== 0)) {
      mx = this.joystick.inputX; my = this.joystick.inputY;
    } else {
      if (this.keys['KeyW'] || this.keys['ArrowUp']) my -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) my += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    }
    p.moveX = mx; p.moveY = my;

    // Aiming
    const screenCenterX = this.canvas.width / 2;
    const screenCenterY = this.canvas.height / 2;
    const worldMouseX = this.mouse.x - screenCenterX + p.x;
    const worldMouseY = this.mouse.y - screenCenterY + p.y;
    p.aimX = worldMouseX; p.aimY = worldMouseY;

    p.update(dt, this.worldMap.walls);

    // Camera
    this.camera.follow(p.x, p.y);
    this.camera.update();

    // Shooting
    const firing = this.mouse.down || this.touchFireActive || this.keys['Space'];
    const now = Date.now();
    if (firing && p.weapon.canFire(now) && !p.dead) {
      p.weapon.fire(now);
      this._shoot();
    }

    // Bullets update
    this.bullets.update(dt);

    // Enemy update and bullet collision
    const toKill = [];
    for (const e of this.waveManager.enemies) {
      if (!e.active) continue;
      e.update(dt, p, this.bullets);

      // Player bullet → enemy
      for (const b of this.bullets.active) {
        if (b.isEnemy) continue;
        const dx = e.x - b.x; const dy = e.y - b.y;
        if (Math.hypot(dx, dy) < e.size + b.size) {
          b.active = false;
          const killed = e.takeDamage(b.damage);
          this.particles.burst(b.x, b.y, b.color, 5, 100, 0.3, 3, 40);
          this.audio.hit();
          if (killed) {
            toKill.push(e);
            this.particles.burst(e.x, e.y, e.color, 14, 140, 0.6, 5, 60);
            this.audio.enemyDie();
            if (e.isBoss) { this.camera.shake(20); this.particles.burst(e.x, e.y, '#ff4444', 30, 200, 1.0, 7, 80); }
            this._dropLoot(e);
          }
        }
      }

      // Enemy bullet → player
      for (const b of this.bullets.active) {
        if (!b.isEnemy) continue;
        const dx = p.x - b.x; const dy = p.y - b.y;
        if (Math.hypot(dx, dy) < p.radius + b.size) {
          b.active = false;
          if (p.takeDamage(b.damage)) {
            this.ui.flashDamage();
            this.camera.shake(6);
            this.particles.burst(p.x, p.y, '#ef4444', 6, 80, 0.25, 3);
          }
        }
      }
    }

    // Process kills
    for (const e of toKill) {
      p.kills++;
      this.saveData.totalKills++;
      const leveled = p.gainXP(e.xp);
      if (leveled) {
        this.levelUpPending = true;
        this.pendingUpgrades = UpgradeSystem.getRandom(3);
        this._showLevelUpScreen();
        this.audio.levelUp();
      }
    }

    // PowerUps
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.update(dt);
      if (!pu.active) { this.powerUps.splice(i, 1); continue; }
      const dx = p.x - pu.x; const dy = p.y - pu.y;
      if (Math.hypot(dx, dy) < p.radius + pu.radius) {
        this._applyPowerUp(pu.type, p);
        this.audio.pickup();
        this.particles.burst(pu.x, pu.y, pu.type.color, 8, 100, 0.4, 4);
        pu.active = false;
        this.powerUps.splice(i, 1);
      }
    }

    // Particles
    this.particles.update(dt);

    // Wave
    const waveCleared = this.waveManager.update(dt, p.x, p.y);

    // Achievements
    const achUnlocked = [
      ...this.achManager.check('kills', this.saveData.totalKills),
      ...this.achManager.check('wave', this.waveManager.wave)
    ];
    if (achUnlocked.length > 0) { SaveManager.save(this.saveData); this._renderAchievementsUI(); }

    // Skin unlocks
    const newSkins = SkinManager.checkUnlocks(this.saveData, this.saveData.totalKills, this.waveManager.wave);
    if (newSkins.length > 0) SaveManager.save(this.saveData);

    // Save best stats
    if (p.kills > this.saveData.bestKills || this.waveManager.wave > this.saveData.bestWave) {
      this.saveData.bestKills = Math.max(this.saveData.bestKills, p.kills);
      this.saveData.bestWave = Math.max(this.saveData.bestWave, this.waveManager.wave);
      this.saveData.totalWaves = Math.max(this.saveData.totalWaves || 0, this.waveManager.wave);
      SaveManager.save(this.saveData);
    }

    // Player death
    if (p.dead) { this._gameOver(); return; }

    // HUD
    this.ui.update(p, this.waveManager.wave, this.fpsSmooth);
  }

  _shoot() {
    const p = this.player;
    const w = p.weapon;
    const angle = p.angle;
    const barrelDist = 32;
    const bx = p.x + Math.cos(angle) * barrelDist;
    const by = p.y + Math.sin(angle) * barrelDist;
    for (let i = 0; i < w.bulletCount; i++) {
      const spread = (Math.random() - 0.5) * w.spread * 2;
      const a = angle + spread;
      this.bullets.spawn(bx, by, Math.cos(a) * w.speed, Math.sin(a) * w.speed,
        w.effectiveDamage, w.bulletColor, w.range, w.size);
    }
    this.particles.muzzleFlash(bx, by, angle, w.bulletColor);
    if (w.type === 'sniper' || w.type === 'shotgun') this.camera.shake(w.type === 'sniper' ? 5 : 3);
    this.audio.shoot(w.type);
  }

  _dropLoot(enemy) {
    const rng = Math.random();
    if (enemy.isBoss || rng < 0.12) {
      // Health
      const type = PowerUp.TYPES[0];
      this.powerUps.push(new PowerUp(enemy.x + (Math.random() - 0.5) * 40, enemy.y + (Math.random() - 0.5) * 40, type));
    }
    if (rng < 0.6) {
      // XP orb
      const type = PowerUp.TYPES[1];
      this.powerUps.push(new PowerUp(enemy.x + (Math.random() - 0.5) * 30, enemy.y + (Math.random() - 0.5) * 30, type));
    }
    if (enemy.isBoss || rng < 0.04) {
      // Power-up
      const type = PowerUp.TYPES[2 + Math.floor(Math.random() * (PowerUp.TYPES.length - 2))];
      this.powerUps.push(new PowerUp(enemy.x, enemy.y, type));
    }
  }

  _applyPowerUp(type, player) {
    switch (type.id) {
      case 'health': player.heal(30); break;
      case 'xp':
        const leveled = player.gainXP(40);
        if (leveled) { this.levelUpPending = true; this.pendingUpgrades = UpgradeSystem.getRandom(3); this._showLevelUpScreen(); this.audio.levelUp(); }
        break;
      case 'speed': player.speedMult = Math.min(player.speedMult * 1.15, 3); break;
      case 'damage': player.weapons.forEach(w => w.damageMult *= 1.2); break;
      case 'firerate': player.weapons.forEach(w => w.fireRateMult *= 0.85); break;
      case 'shield': player.shieldMax += 30; player.shield = Math.min(player.shield + 30, player.shieldMax); break;
    }
  }

  _showLevelUpScreen() {
    const container = document.getElementById('upgrade-cards');
    container.innerHTML = '';
    for (const upg of this.pendingUpgrades) {
      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `<div class="upgrade-card-icon">${upg.icon}</div><div class="upgrade-card-info"><div class="upgrade-card-name">${upg.name}</div><div class="upgrade-card-desc">${upg.desc}</div></div>`;
      card.addEventListener('click', () => {
        upg.apply(this.player);
        this.levelUpPending = false;
        this._showOverlay('levelup', false);
      });
      container.appendChild(card);
    }
    this._showOverlay('levelup', true);
  }

  _gameOver() {
    this.running = false;
    this.audio.playerDie();
    const goScreen = document.getElementById('screen-gameover');
    goScreen.classList.remove('hidden');
    const stats = document.getElementById('go-stats');
    const isNewBestWave = this.waveManager.wave >= this.saveData.bestWave;
    const isNewBestKills = this.player.kills >= this.saveData.bestKills;
    stats.innerHTML = `
      <div class="go-stat"><span class="go-stat-label">Wave Reached</span><span class="go-stat-val">${this.waveManager.wave}${isNewBestWave ? ' 🏆' : ''}</span></div>
      <div class="go-stat"><span class="go-stat-label">Enemies Killed</span><span class="go-stat-val">${this.player.kills}${isNewBestKills ? ' 🏆' : ''}</span></div>
      <div class="go-stat"><span class="go-stat-label">Level Reached</span><span class="go-stat-val">${this.player.level}</span></div>
      <div class="go-stat"><span class="go-stat-label">Best Wave</span><span class="go-stat-val">${this.saveData.bestWave}</span></div>
      <div class="go-stat"><span class="go-stat-label">All-time Kills</span><span class="go-stat-val">${this.saveData.totalKills}</span></div>
    `;
  }

  _render() {
    const ctx = this.ctx;
    const cam = this.camera;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // World
    this.worldMap.drawBackground(ctx, cam);
    this.worldMap.drawDecor(ctx, cam);
    this.worldMap.drawWalls(ctx, cam);

    // Power-ups
    for (const pu of this.powerUps) pu.draw(ctx, cam);

    // Particles (under enemies)
    this.particles.draw(ctx, cam);

    // Enemies
    for (const e of this.waveManager.enemies) e.draw(ctx, cam);

    // Player
    this.player.draw(ctx, cam);

    // Bullets
    this.bullets.draw(ctx, cam);

    // Minimap
    this._drawMinimap(ctx);
  }

  _drawMinimap(ctx) {
    const mw = 100; const mh = 100;
    const mx = this.canvas.width - mw - 10;
    const my = this.canvas.height - mh - 150;
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 6); ctx.stroke();
    // Enemies
    for (const e of this.waveManager.enemies) {
      const ex = mx + (e.x / WORLD_W) * mw;
      const ey = my + (e.y / WORLD_H) * mh;
      ctx.fillStyle = e.isBoss ? '#ff4444' : '#ef4444';
      ctx.beginPath(); ctx.arc(ex, ey, e.isBoss ? 3 : 1.5, 0, Math.PI * 2); ctx.fill();
    }
    // Player
    const px = mx + (this.player.x / WORLD_W) * mw;
    const py = my + (this.player.y / WORLD_H) * mh;
    ctx.fillStyle = '#a855f7';
    ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
    // Camera viewport rect
    ctx.strokeStyle = 'rgba(168,85,247,0.4)'; ctx.lineWidth = 0.5;
    const cvx = mx + (this.camera.x / WORLD_W) * mw;
    const cvy = my + (this.camera.y / WORLD_H) * mh;
    const cvw = (this.camera.vw / WORLD_W) * mw;
    const cvh = (this.camera.vh / WORLD_H) * mh;
    ctx.strokeRect(cvx, cvy, cvw, cvh);
    ctx.globalAlpha = 1;
  }
}

// ─────────────────────────────────────────────
// BOOT
// ─────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  window._game = new Game();
});
