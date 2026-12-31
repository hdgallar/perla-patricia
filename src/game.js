// Main game engine, low-poly dachshund hero, physics, camera, and HUD for Salchicha 64
(function () {
  const S64 = (window.Salchicha64 = window.Salchicha64 || {});
  const Mat4 = S64.Mat4;

  // Physics constants (tuned for joyful N64 platforming)
  const GRAVITY = 34.0;
  const RUN_SPEED = 11.4;
  const ACCEL_GROUND = 58.0;
  const ACCEL_AIR = 30.0;
  const FRICTION_GROUND = 11.5;
  const FRICTION_AIR = 2.2;
  const JUMP_VY = 13.8;
  const DOUBLE_JUMP_VY = 12.6;
  const DASH_SPEED = 24.0;
  const DASH_DURATION = 0.22;
  const DASH_COOLDOWN = 0.95;
  const COYOTE_TIME = 0.13;
  const JUMP_BUFFER = 0.14;
  const DOG_RADIUS = 0.58;

  // Reusable matrix scratchpads
  const M_TMP = Mat4.create();
  const M_DOG = Mat4.create();
  const M_PART = Mat4.create();

  function cloneStage(stageDef) {
    return {
      id: stageDef.id,
      name: stageDef.name,
      atmosphere: stageDef.atmosphere,
      seaTex: stageDef.seaTex,
      seaY: stageDef.seaY,
      seaColor: stageDef.seaColor,
      spawn: stageDef.spawn.slice(),
      goal: { ...stageDef.goal },
      platforms: stageDef.platforms.map(p => ({
        ...p,
        baseX: p.x,
        baseY: p.y,
        baseZ: p.z,
        dx: 0,
        dy: 0,
        dz: 0,
        solid: true,
        alpha: 1.0
      })),
      spinners: stageDef.spinners.map(s => ({ ...s, angle: 0 })),
      bumpers: stageDef.bumpers.map(b => ({ ...b, bounceAnim: 0 })),
      bouncePads: stageDef.bouncePads.map(b => ({ ...b, squish: 0 })),
      boostPads: stageDef.boostPads.map(b => ({ ...b })),
      checkpoints: stageDef.checkpoints.map(c => ({ ...c, activated: false })),
      bones: stageDef.bones.map(b => ({ ...b, collected: false })),
      trees: stageDef.trees.map(t => ({ ...t }))
    };
  }

  function formatTime(sec) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const s = Math.floor(rem);
    const tenths = Math.floor((rem - s) * 10);
    return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
  }

  function loadBest(stageId) {
    try {
      const v = localStorage.getItem('salchicha64_best_' + stageId);
      return v ? parseFloat(v) : null;
    } catch (_) {
      return null;
    }
  }

  function saveBest(stageId, sec) {
    try {
      const prev = loadBest(stageId);
      if (prev === null || sec < prev) {
        localStorage.setItem('salchicha64_best_' + stageId, String(sec.toFixed(2)));
        return true;
      }
    } catch (_) {}
    return false;
  }

  function angleDiff(target, current) {
    let d = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  class Game {
    constructor() {
      this.canvas = document.getElementById('gl-canvas');
      this.renderer = new S64.Renderer(this.canvas);
      if (!this.renderer.ok) {
        document.getElementById('webgl-error').classList.remove('hidden');
        return;
      }

      this.ui = {
        hud: document.getElementById('hud'),
        stageNum: document.getElementById('hud-stage-num'),
        stageName: document.getElementById('hud-stage-name'),
        bones: document.getElementById('hud-bones'),
        lives: document.getElementById('hud-lives'),
        timer: document.getElementById('hud-timer'),
        dashFill: document.getElementById('dash-fill'),
        toast: document.getElementById('toast'),
        progressWrap: document.getElementById('progress-wrap'),
        progressFill: document.getElementById('progress-fill'),
        progressPaw: document.getElementById('progress-paw'),
        controlsBar: document.getElementById('controls-bar'),
        touchControls: document.getElementById('touch-controls'),
        titleScreen: document.getElementById('title-screen'),
        victoryScreen: document.getElementById('victory-screen'),
        winAllScreen: document.getElementById('win-all-screen'),
        gameoverScreen: document.getElementById('gameover-screen'),
        btnMute: document.getElementById('btn-mute')
      };

      this.mode = 'title'; // 'title' | 'playing' | 'victory' | 'winall' | 'gameover'
      this.selectedStageIdx = 0;
      this.stage = null;
      this.time = 0;
      this.stageTime = 0;
      this.lives = 3;
      this.bonesCollected = 0;
      this.boneCombo = 0;
      this.comboTimer = 0;
      this.toastTimer = 0;
      this.particles = [];
      this.clouds = [];
      this.fireflies = [];
      this.dashWasReady = true;
      this.shakeTimer = 0;
      this.shakePower = 0;

      this.dog = {
        x: 0, y: 1.5, z: 0,
        vx: 0, vy: 0, vz: 0,
        yaw: 0, // 0 faces -Z
        grounded: false,
        coyoteTimer: 0,
        jumpBuffer: 0,
        jumpsUsed: 0,
        dashTimer: 0,
        dashCooldown: 0,
        dashDirX: 0,
        dashDirZ: -1,
        spinAngle: 0,
        walkPhase: 0,
        squash: 1.0, // >1 stretch vertically, <1 squash
        invulnTimer: 0,
        earFlop: 0,
        wagPhase: 0,
        respawnX: 0, respawnY: 1.8, respawnZ: 0,
        standingPlat: null
      };

      this.cam = {
        yaw: 0,
        pitch: 0.34,
        dist: 11.2,
        fov: 54,
        eyeX: 0, eyeY: 5, eyeZ: 11,
        targetX: 0, targetY: 1, targetZ: 0
      };

      this.keys = {};
      this.touchMove = { up: false, down: false, left: false, right: false };
      this.dragging = false;
      this.lastDragX = 0;
      this.lastDragY = 0;

      this.initClouds();
      this.loadStage(0, true);
      this.refreshBestTimes();
      this.bindEvents();

      this.lastFrame = performance.now();
      requestAnimationFrame(this.loop.bind(this));
    }

    initClouds() {
      this.clouds = [];
      for (let i = 0; i < 18; i++) {
        this.clouds.push({
          x: (Math.random() - 0.5) * 90,
          y: 6.5 + Math.random() * 8.5,
          z: 10 - i * 9.0 + (Math.random() - 0.5) * 6,
          sx: 4.2 + Math.random() * 3.8,
          sy: 2.0 + Math.random() * 1.1,
          sz: 3.0 + Math.random() * 2.2,
          speed: 0.55 + Math.random() * 0.95
        });
      }
      this.fireflies = [];
      for (let i = 0; i < 28; i++) {
        this.fireflies.push({
          x: (Math.random() - 0.5) * 32,
          y: 1.5 + Math.random() * 11,
          z: 4 - Math.random() * 140,
          phase: Math.random() * Math.PI * 2,
          speed: 0.8 + Math.random() * 1.2
        });
      }
    }

    refreshBestTimes() {
      for (let i = 0; i < 3; i++) {
        const el = document.getElementById('best-' + i);
        if (!el) continue;
        const b = loadBest(i);
        el.textContent = 'Mejor: ' + (b !== null ? formatTime(b) : '—');
      }
    }

    showToast(msg, duration = 1.6) {
      this.ui.toast.textContent = msg;
      this.ui.toast.classList.remove('hidden');
      this.toastTimer = duration;
    }

    loadStage(idx, stayOnTitle = false) {
      this.selectedStageIdx = Math.max(0, Math.min(S64.STAGES.length - 1, idx));
      this.stage = cloneStage(S64.STAGES[this.selectedStageIdx]);
      this.renderer.setAtmosphere(this.stage.atmosphere, this.selectedStageIdx);

      this.stageTime = 0;
      this.lives = 3;
      this.bonesCollected = 0;
      this.boneCombo = 0;
      this.particles = [];

      const sp = this.stage.spawn;
      Object.assign(this.dog, {
        x: sp[0], y: sp[1], z: sp[2],
        vx: 0, vy: 0, vz: 0,
        yaw: 0,
        grounded: false,
        coyoteTimer: 0,
        jumpBuffer: 0,
        jumpsUsed: 0,
        dashTimer: 0,
        dashCooldown: 0,
        spinAngle: 0,
        squash: 1.0,
        invulnTimer: 0,
        respawnX: sp[0], respawnY: sp[1], respawnZ: sp[2],
        standingPlat: null
      });

      this.cam.yaw = 0;
      this.cam.pitch = 0.34;
      this.updateHUD();

      if (!stayOnTitle) {
        this.mode = 'playing';
        this.hideAllOverlays();
        this.ui.hud.classList.remove('hidden');
        this.ui.progressWrap.classList.remove('hidden');
        this.ui.controlsBar.classList.remove('hidden');
        if (this.isTouchDevice()) this.ui.touchControls.classList.remove('hidden');
        S64.audio.ensureContext();
        S64.audio.startMusic(this.selectedStageIdx);
        this.showToast(`¡VAMOS, PERLA PATRICIA! · ${this.stage.name.toUpperCase()}`, 2.2);
      }
    }

    isTouchDevice() {
      return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    }

    hideAllOverlays() {
      this.ui.titleScreen.classList.add('hidden');
      this.ui.victoryScreen.classList.add('hidden');
      this.ui.winAllScreen.classList.add('hidden');
      this.ui.gameoverScreen.classList.add('hidden');
    }

    goToMenu() {
      S64.audio.stopMusic();
      this.mode = 'title';
      this.hideAllOverlays();
      this.ui.hud.classList.add('hidden');
      this.ui.progressWrap.classList.add('hidden');
      this.ui.controlsBar.classList.add('hidden');
      this.ui.touchControls.classList.add('hidden');
      this.ui.titleScreen.classList.remove('hidden');
      this.loadStage(this.selectedStageIdx, true);
      this.refreshBestTimes();
    }

    updateHUD() {
      if (!this.stage) return;
      this.ui.stageNum.textContent = `${this.stage.id + 1}/${S64.STAGES.length}`;
      this.ui.stageName.textContent = this.stage.name;
      this.ui.bones.textContent = `${this.bonesCollected}/${this.stage.bones.length}`;
      this.ui.lives.textContent = '❤'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, 3 - this.lives));
      this.ui.timer.textContent = formatTime(this.stageTime);
      const ready = 1 - Math.min(1, this.dog.dashCooldown / DASH_COOLDOWN);
      this.ui.dashFill.style.width = `${Math.round(ready * 100)}%`;

      // Smooth live stage progress paw!
      if (this.stage.goal && this.ui.progressFill) {
        const startZ = this.stage.spawn[2];
        const endZ = this.stage.goal.z;
        const pct = Math.max(0, Math.min(1, (startZ - this.dog.z) / Math.max(1, startZ - endZ))) * 100;
        this.ui.progressFill.style.width = `${pct.toFixed(1)}%`;
        this.ui.progressPaw.style.left = `${pct.toFixed(1)}%`;
      }
    }

    spawnParticles(x, y, z, color, count = 8, speed = 5.5) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const up = 2.0 + Math.random() * speed;
        const h = 1.0 + Math.random() * speed * 0.7;
        this.particles.push({
          x, y, z,
          vx: Math.cos(a) * h,
          vy: up,
          vz: Math.sin(a) * h,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          size: 0.16 + Math.random() * 0.18,
          color: color.slice()
        });
      }
    }

    triggerJump() {
      if (this.mode !== 'playing') return;
      this.dog.jumpBuffer = JUMP_BUFFER;
    }

    triggerDash() {
      if (this.mode !== 'playing') return;
      const d = this.dog;
      if (d.dashCooldown > 0 || d.dashTimer > 0) return;
      d.dashTimer = DASH_DURATION;
      d.dashCooldown = DASH_COOLDOWN;
      d.dashDirX = -Math.sin(d.yaw);
      d.dashDirZ = -Math.cos(d.yaw);
      d.vy = Math.max(d.vy, 2.2);
      d.squash = 0.72;
      S64.audio.dash();
      this.spawnParticles(d.x, d.y + 0.35, d.z, [1.0, 0.92, 0.5], 7, 4.2);
    }

    respawnDog(loseLife) {
      const d = this.dog;
      if (loseLife) {
        this.lives -= 1;
        this.updateHUD();
        if (this.lives <= 0) {
          this.mode = 'gameover';
          S64.audio.stopMusic();
          this.ui.progressWrap.classList.add('hidden');
          this.ui.controlsBar.classList.add('hidden');
          this.ui.touchControls.classList.add('hidden');
          this.ui.gameoverScreen.classList.remove('hidden');
          return;
        }
      }
      d.x = d.respawnX;
      d.y = d.respawnY + 0.8;
      d.z = d.respawnZ;
      d.vx = 0;
      d.vy = 0;
      d.vz = 0;
      d.jumpsUsed = 0;
      d.dashTimer = 0;
      d.invulnTimer = 1.25;
      d.standingPlat = null;
      this.spawnParticles(d.x, d.y + 0.5, d.z, [1, 1, 0.7], 10, 4.5);
    }

    bindEvents() {
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }
        const wasDown = this.keys[code];
        this.keys[code] = true;

        if (!wasDown) {
          if (code === 'Space') {
            if (this.mode === 'title') {
              this.loadStage(this.selectedStageIdx, false);
            } else {
              this.triggerJump();
            }
          }
          if (code === 'ShiftLeft' || code === 'ShiftRight') {
            this.triggerDash();
          }
          if (code === 'KeyR' && this.mode === 'playing') {
            this.loadStage(this.selectedStageIdx, false);
          }
          if (code === 'Enter' && this.mode === 'title') {
            this.loadStage(this.selectedStageIdx, false);
          }
          if (code === 'KeyM') {
            const muted = S64.audio.toggleMute();
            this.ui.btnMute.textContent = muted ? '🔇' : '🔊';
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // Camera mouse drag
      this.canvas.addEventListener('pointerdown', (e) => {
        this.dragging = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      });
      window.addEventListener('pointermove', (e) => {
        if (!this.dragging || this.mode !== 'playing') return;
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.cam.yaw -= dx * 0.0075;
        this.cam.pitch = Math.max(0.16, Math.min(0.88, this.cam.pitch + dy * 0.005));
      });
      window.addEventListener('pointerup', () => {
        this.dragging = false;
      });

      // Stage select chips
      document.querySelectorAll('.stage-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          document.querySelectorAll('.stage-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          const idx = Number(chip.dataset.stage);
          this.loadStage(idx, true);
        });
      });

      document.getElementById('btn-play').addEventListener('click', () => {
        this.loadStage(this.selectedStageIdx, false);
      });
      document.getElementById('btn-restart').addEventListener('click', () => {
        this.loadStage(this.selectedStageIdx, false);
      });
      document.getElementById('btn-menu').addEventListener('click', () => {
        this.goToMenu();
      });
      this.ui.btnMute.addEventListener('click', () => {
        const muted = S64.audio.toggleMute();
        this.ui.btnMute.textContent = muted ? '🔇' : '🔊';
      });
      document.getElementById('btn-next-stage').addEventListener('click', () => {
        this.loadStage(this.selectedStageIdx + 1, false);
      });
      document.getElementById('btn-replay-stage').addEventListener('click', () => {
        this.loadStage(this.selectedStageIdx, false);
      });
      document.getElementById('btn-play-again').addEventListener('click', () => {
        this.loadStage(0, false);
      });
      document.getElementById('btn-back-menu').addEventListener('click', () => {
        this.goToMenu();
      });
      document.getElementById('btn-retry-gameover').addEventListener('click', () => {
        this.loadStage(this.selectedStageIdx, false);
      });
      document.getElementById('btn-gameover-menu').addEventListener('click', () => {
        this.goToMenu();
      });

      // Touch buttons
      document.querySelectorAll('.touch-dpad .t-btn').forEach(btn => {
        const dir = btn.dataset.dir;
        const set = (val) => { this.touchMove[dir] = val; };
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); set(true); });
        btn.addEventListener('pointerup', () => set(false));
        btn.addEventListener('pointercancel', () => set(false));
        btn.addEventListener('pointerleave', () => set(false));
      });
      document.getElementById('t-jump').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.triggerJump();
      });
      document.getElementById('t-dash').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.triggerDash();
      });
    }

    updateWorld(dt) {
      const s = this.stage;
      const t = this.time;

      // Drifting clouds
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x > 55) c.x = -55;
      }

      // Platforms (moving & blinking)
      for (const p of s.platforms) {
        const ox = p.x, oy = p.y, oz = p.z;
        if (p.moveX) {
          p.x = p.baseX + Math.sin(t * p.moveSpeed + (p.movePhase || 0)) * p.moveX;
        }
        if (p.moveY) {
          p.y = p.baseY + Math.sin(t * p.moveSpeed + (p.movePhase || 0)) * p.moveY;
        }
        p.dx = p.x - ox;
        p.dy = p.y - oy;
        p.dz = p.z - oz;

        if (p.blinkPeriod) {
          const phase = ((t + (p.blinkOffset || 0)) % p.blinkPeriod) / p.blinkPeriod;
          if (phase < 0.56) {
            p.solid = true;
            p.alpha = 1.0;
          } else if (phase < 0.74) {
            // Telegraph flash warning!
            p.solid = true;
            p.alpha = 0.48 + 0.45 * Math.sin(t * 28);
          } else {
            p.solid = false;
            p.alpha = 0.14;
          }
        } else {
          p.solid = true;
          p.alpha = 1.0;
        }
      }

      // Spinners
      for (const sp of s.spinners) {
        sp.angle += sp.speed * dt;
      }

      // Bumpers
      for (const b of s.bumpers) {
        if (b.moveX) {
          b.x = b.baseX + Math.sin(t * b.speed + b.phase) * b.moveX;
        }
        b.bounceAnim = Math.max(0, b.bounceAnim - dt * 5);
      }

      // Bounce pad squish recover
      for (const bp of s.bouncePads) {
        bp.squish = Math.max(0, bp.squish - dt * 4.5);
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.vy -= 18 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
    }

    updateDog(dt) {
      const d = this.dog;
      const s = this.stage;

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.ui.toast.classList.add('hidden');
      }

      if (this.mode !== 'playing') {
        // Happy idle tail wag on title / victory!
        d.wagPhase += dt * (this.mode === 'victory' || this.mode === 'winall' ? 18 : 9);
        d.earFlop = Math.sin(this.time * 4) * 0.08;
        if (this.mode === 'victory' || this.mode === 'winall') {
          d.yaw += dt * 4.2;
          d.y = this.stage.goal.y - 0.1 + Math.abs(Math.sin(this.time * 6)) * 0.8;
        }
        return;
      }

      this.stageTime += dt;
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.boneCombo = 0;
      }
      if (d.invulnTimer > 0) d.invulnTimer -= dt;
      if (d.dashCooldown > 0) {
        d.dashCooldown -= dt;
        this.dashWasReady = false;
      } else if (!this.dashWasReady) {
        this.dashWasReady = true;
        S64.audio.dashReady();
      }
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (d.jumpBuffer > 0) d.jumpBuffer -= dt;

      // Keyboard camera rotation
      if (this.keys['KeyQ']) this.cam.yaw += dt * 1.9;
      if (this.keys['KeyE']) this.cam.yaw -= dt * 1.9;

      // Ride moving platform
      if (d.grounded && d.standingPlat && d.standingPlat.solid) {
        d.x += d.standingPlat.dx;
        d.y += d.standingPlat.dy;
        d.z += d.standingPlat.dz;
      }

      // Compute camera-relative movement input
      let inX = 0, inZ = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp'] || this.touchMove.up) inZ += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown'] || this.touchMove.down) inZ -= 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.touchMove.left) inX -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight'] || this.touchMove.right) inX += 1;

      const inputLen = Math.hypot(inX, inZ);
      let moveX = 0, moveZ = 0;
      if (inputLen > 0.01) {
        inX /= inputLen;
        inZ /= inputLen;
        const fwdX = -Math.sin(this.cam.yaw);
        const fwdZ = -Math.cos(this.cam.yaw);
        const rightX = Math.cos(this.cam.yaw);
        const rightZ = -Math.sin(this.cam.yaw);
        moveX = fwdX * inZ + rightX * inX;
        moveZ = fwdZ * inZ + rightZ * inX;
      }

      // Horizontal acceleration & dash
      if (d.dashTimer > 0) {
        d.dashTimer -= dt;
        d.vx = d.dashDirX * DASH_SPEED;
        d.vz = d.dashDirZ * DASH_SPEED;
        if (Math.random() < 0.65) {
          this.spawnParticles(d.x, d.y + 0.35, d.z, [1.0, 0.85, 0.35], 1, 2.0);
        }
      } else {
        const accel = d.grounded ? ACCEL_GROUND : ACCEL_AIR;
        if (inputLen > 0.01) {
          d.vx += moveX * accel * dt;
          d.vz += moveZ * accel * dt;
          const speed = Math.hypot(d.vx, d.vz);
          if (speed > RUN_SPEED) {
            d.vx = (d.vx / speed) * RUN_SPEED;
            d.vz = (d.vz / speed) * RUN_SPEED;
          }
          // Smoothly rotate dog toward movement direction (yaw=0 faces -Z)
          const targetYaw = Math.atan2(-moveX, -moveZ);
          d.yaw += angleDiff(targetYaw, d.yaw) * Math.min(1, dt * 13);
        } else {
          const fric = d.grounded ? FRICTION_GROUND : FRICTION_AIR;
          const damp = Math.max(0, 1 - fric * dt);
          d.vx *= damp;
          d.vz *= damp;
        }
      }

      // Coyote time & buffered Jump / Double Jump
      if (d.grounded) {
        d.coyoteTimer = COYOTE_TIME;
      } else {
        d.coyoteTimer = Math.max(0, d.coyoteTimer - dt);
      }

      if (d.jumpBuffer > 0) {
        if (d.coyoteTimer > 0) {
          d.vy = JUMP_VY;
          d.grounded = false;
          d.coyoteTimer = 0;
          d.jumpBuffer = 0;
          d.jumpsUsed = 1;
          d.squash = 1.32;
          S64.audio.jump();
          this.spawnParticles(d.x, d.y + 0.1, d.z, [1, 1, 1], 5, 3.0);
        } else if (d.jumpsUsed < 2) {
          d.vy = DOUBLE_JUMP_VY;
          d.jumpBuffer = 0;
          d.jumpsUsed = 2;
          d.spinAngle = Math.PI * 2;
          d.squash = 1.28;
          S64.audio.doubleJump();
          this.spawnParticles(d.x, d.y + 0.2, d.z, [1.0, 0.9, 0.4], 7, 4.0);
        }
      }

      // Gravity
      const prevY = d.y;
      d.vy -= GRAVITY * dt;

      // Integrate position
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;

      // Platform landing & soft wall push-out
      const wasGrounded = d.grounded;
      d.grounded = false;
      d.standingPlat = null;
      let landedTop = -999;

      for (const p of s.platforms) {
        if (!p.solid) continue;
        const hw = p.w * 0.5 + DOG_RADIUS * 0.72;
        const hd = p.d * 0.5 + DOG_RADIUS * 0.72;
        const top = p.y + p.h * 0.5;
        const bot = p.y - p.h * 0.5;

        const insideXZ = Math.abs(d.x - p.x) <= hw && Math.abs(d.z - p.z) <= hd;
        if (insideXZ) {
          if (d.vy <= 0 && prevY >= top - 0.55 && d.y <= top + 0.12 && top > landedTop) {
            landedTop = top;
            d.standingPlat = p;
          } else if (d.y < top - 0.35 && d.y + 0.9 > bot) {
            // Soft side separation so dog doesn't pass inside sides of tall blocks
            const dx = d.x - p.x;
            const dz = d.z - p.z;
            const ox = hw - Math.abs(dx);
            const oz = hd - Math.abs(dz);
            if (ox < oz) {
              d.x += dx >= 0 ? ox : -ox;
              d.vx *= 0.2;
            } else {
              d.z += dz >= 0 ? oz : -oz;
              d.vz *= 0.2;
            }
          }
        }
      }

      if (d.standingPlat) {
        d.y = landedTop;
        if (!wasGrounded && d.vy < -5) {
          d.squash = 0.68;
          this.spawnParticles(d.x, d.y + 0.08, d.z, [0.95, 0.92, 0.85], 4, 2.2);
        }
        d.vy = 0;
        d.grounded = true;
        d.jumpsUsed = 0;
      }

      // Subtle Switch-style sprint dust puffs behind Perla's paws!
      if (d.grounded && Math.hypot(d.vx, d.vz) > 7.5 && Math.random() < 0.24) {
        this.spawnParticles(d.x, d.y + 0.08, d.z, [0.96, 0.96, 0.94], 1, 1.3);
      }

      // Bounce Pads (bouncy mushrooms!)
      for (const bp of s.bouncePads) {
        const dist = Math.hypot(d.x - bp.x, d.z - bp.z);
        if (dist < bp.r + DOG_RADIUS * 0.6 && Math.abs(d.y - bp.y) < 1.15 && d.vy <= 2) {
          d.vy = bp.power;
          d.grounded = false;
          d.jumpsUsed = 1;
          d.squash = 1.45;
          bp.squish = 1.0;
          this.shakeTimer = 0.14;
          this.shakePower = 0.16;
          S64.audio.bounce();
          this.spawnParticles(bp.x, bp.y + 0.5, bp.z, [1.0, 0.4, 0.3], 10, 5.5);
        }
      }

      // Boost Pads
      for (const bo of s.boostPads) {
        if (
          Math.abs(d.x - bo.x) < bo.w * 0.5 + 0.35 &&
          Math.abs(d.z - bo.z) < bo.d * 0.5 + 0.35 &&
          Math.abs(d.y - bo.y) < 1.0
        ) {
          d.vx = bo.dirX * bo.speed;
          d.vz = bo.dirZ * bo.speed;
          d.yaw = Math.atan2(-bo.dirX, -bo.dirZ);
          d.squash = 0.8;
          if (Math.random() < 0.35) {
            this.spawnParticles(d.x, d.y + 0.2, d.z, [0.2, 0.9, 1.0], 2, 3.0);
          }
        }
      }

      // Spinners collision (point to rotating segment)
      if (d.invulnTimer <= 0) {
        for (const sp of s.spinners) {
          if (Math.abs((d.y + 0.5) - (sp.y + sp.yHeight)) < 0.85) {
            const dx = d.x - sp.x;
            const dz = d.z - sp.z;
            const cos = Math.cos(sp.angle);
            const sin = Math.sin(sp.angle);
            // Rotate into bar's local frame
            const lx = dx * cos + dz * sin;
            const lz = -dx * sin + dz * cos;
            if (Math.abs(lx) < sp.radius && Math.abs(lz) < sp.armThickness * 0.5 + DOG_RADIUS * 0.65) {
              // Bonk away!
              const pushSign = lz >= 0 ? 1 : -1;
              d.vx = sin * pushSign * 14.5;
              d.vz = cos * pushSign * 14.5;
              d.vy = 10.5;
              d.grounded = false;
              d.invulnTimer = 0.85;
              d.squash = 0.6;
              this.shakeTimer = 0.22;
              this.shakePower = 0.28;
              S64.audio.bonk();
              this.spawnParticles(d.x, d.y + 0.6, d.z, [1.0, 0.35, 0.2], 12, 6.0);
              this.showToast('¡OUCH, PERLA PATRICIA!', 0.9);
            }
          }
        }
      }

      // Bumpers collision (bouncy playful knockback)
      for (const b of s.bumpers) {
        const dx = d.x - b.x;
        const dz = d.z - b.z;
        const dist = Math.hypot(dx, dz);
        if (dist < b.radius + DOG_RADIUS && Math.abs(d.y - b.y) < 1.35) {
          const nx = dist > 0.01 ? dx / dist : 0;
          const nz = dist > 0.01 ? dz / dist : 1;
          d.x = b.x + nx * (b.radius + DOG_RADIUS + 0.08);
          d.z = b.z + nz * (b.radius + DOG_RADIUS + 0.08);
          d.vx = nx * 13.5;
          d.vz = nz * 13.5;
          d.vy = 8.2;
          d.grounded = false;
          b.bounceAnim = 1.0;
          S64.audio.bonk();
          this.spawnParticles(b.x + nx * b.radius, b.y, b.z + nz * b.radius, [1.0, 0.85, 0.2], 8, 5.0);
        }
      }

      // Collect Golden Bones!
      for (const bone of s.bones) {
        if (bone.collected) continue;
        const dist = Math.hypot(d.x - bone.x, d.y + 0.55 - bone.y, d.z - bone.z);
        if (dist < 1.35) {
          bone.collected = true;
          this.bonesCollected += 1;
          S64.audio.bone(this.boneCombo);
          this.boneCombo += 1;
          this.comboTimer = 2.6;
          this.spawnParticles(bone.x, bone.y, bone.z, [1.0, 0.9, 0.25], 11, 5.2);
          if (this.bonesCollected % 3 === 0) {
            const cheers = [
              '¡ESO ES, PERLA PATRICIA!',
              '¡MUY BIEN, PERLA PATRICIA!',
              '¡IMPARABLE, PERLA PATRICIA!'
            ];
            this.showToast(cheers[(this.bonesCollected / 3 - 1) % cheers.length], 1.15);
          }
        }
      }

      // Checkpoints
      for (const cp of s.checkpoints) {
        if (cp.activated) continue;
        const dist = Math.hypot(d.x - cp.x, d.z - cp.z);
        if (dist < 2.2 && Math.abs(d.y - cp.y) < 2.4) {
          cp.activated = true;
          d.respawnX = cp.x;
          d.respawnY = cp.y + 0.5;
          d.respawnZ = cp.z;
          S64.audio.checkpoint();
          this.spawnParticles(cp.x, cp.y + 1.8, cp.z, [1.0, 0.88, 0.2], 16, 6.0);
          this.showToast('¡CHECKPOINT, PERLA PATRICIA!', 1.6);
        }
      }

      // Goal Golden Sausage Trophy!
      const g = s.goal;
      if (Math.hypot(d.x - g.x, d.z - g.z) < 2.35 && Math.abs(d.y - g.y) < 3.0) {
        S64.audio.win();
        this.spawnParticles(g.x, g.y + 1.6, g.z, [1.0, 0.9, 0.2], 28, 9.0);
        this.spawnParticles(g.x, g.y + 1.6, g.z, [0.3, 0.9, 1.0], 18, 8.0);
        saveBest(s.id, this.stageTime);
        const best = loadBest(s.id);
        this.ui.progressWrap.classList.add('hidden');
        this.ui.controlsBar.classList.add('hidden');
        this.ui.touchControls.classList.add('hidden');

        if (s.id < S64.STAGES.length - 1) {
          this.mode = 'victory';
          document.getElementById('victory-title').textContent = `¡GUAU, PERLA PATRICIA! ¡${s.name.toUpperCase()} SUPERADA!`;
          document.getElementById('v-time').textContent = formatTime(this.stageTime);
          document.getElementById('v-bones').textContent = `${this.bonesCollected}/${s.bones.length}`;
          document.getElementById('v-best').textContent = best !== null ? formatTime(best) : formatTime(this.stageTime);
          this.ui.victoryScreen.classList.remove('hidden');
        } else {
          this.mode = 'winall';
          document.getElementById('va-time').textContent = formatTime(this.stageTime);
          document.getElementById('va-bones').textContent = `${this.bonesCollected}/${s.bones.length}`;
          this.ui.winAllScreen.classList.remove('hidden');
        }
        return;
      }

      // Fall into sea / lava / abyss
      if (d.y < s.seaY + 0.5) {
        S64.audio.fall();
        this.respawnDog(true);
      }

      // Animation parameters
      const horizSpeed = Math.hypot(d.vx, d.vz);
      d.walkPhase += horizSpeed * dt * 1.9;
      d.wagPhase += dt * (8 + horizSpeed * 1.4);
      d.squash += (1.0 - d.squash) * Math.min(1, dt * 12);
      if (d.spinAngle > 0.01) {
        d.spinAngle = Math.max(0, d.spinAngle - dt * 15);
      }
      const targetEar = d.grounded ? Math.sin(d.walkPhase) * 0.16 : Math.max(-0.55, Math.min(0.65, -d.vy * 0.04));
      d.earFlop += (targetEar - d.earFlop) * Math.min(1, dt * 14);

      this.updateHUD();
    }

    updateCamera(dt) {
      const c = this.cam;
      const d = this.dog;

      if (this.mode === 'title') {
        const orbit = this.time * 0.46;
        const dist = 6.2;
        c.eyeX = d.x + Math.sin(orbit) * dist;
        c.eyeY = d.y + 2.35;
        c.eyeZ = d.z + Math.cos(orbit) * dist;
        c.targetX = d.x;
        c.targetY = d.y - 0.15; // pushes Perla gracefully into upper half above the docked card!
        c.targetZ = d.z;
        c.fov += (48 - c.fov) * Math.min(1, dt * 6);
        return;
      }

      // Dynamic Nintendo Switch FOV boost on Dash / high speed!
      const hSpeed = Math.hypot(d.vx, d.vz);
      const targetFov = d.dashTimer > 0 ? 63 : (hSpeed > 15 ? 60 : 54);
      c.fov += (targetFov - c.fov) * Math.min(1, dt * 8);

      const speedPull = Math.min(1.6, hSpeed * 0.08);
      const desiredEyeX = d.x + Math.sin(c.yaw) * Math.cos(c.pitch) * (c.dist + speedPull);
      const desiredEyeY = d.y + 1.45 + Math.sin(c.pitch) * (c.dist + speedPull * 0.6);
      const desiredEyeZ = d.z + Math.cos(c.yaw) * Math.cos(c.pitch) * (c.dist + speedPull);

      const lerp = Math.min(1, dt * 8.5);
      c.eyeX += (desiredEyeX - c.eyeX) * lerp;
      c.eyeY += (desiredEyeY - c.eyeY) * lerp;
      c.eyeZ += (desiredEyeZ - c.eyeZ) * lerp;

      c.targetX += (d.x - c.targetX) * lerp;
      c.targetY += (d.y + 1.1 - c.targetY) * lerp;
      c.targetZ += (d.z - c.targetZ) * lerp;
    }

    drawBoxAt(x, y, z, sx, sy, sz, color, tex = 'white', emissive = 0, uvScale = [1, 1], rotY = 0) {
      Mat4.identity(M_TMP);
      Mat4.translate(M_TMP, M_TMP, x, y, z);
      if (rotY) Mat4.rotateY(M_TMP, M_TMP, rotY);
      Mat4.scale(M_TMP, M_TMP, sx, sy, sz);
      this.renderer.drawMesh(this.renderer.meshes.box, M_TMP, color, tex, emissive, uvScale);
    }

    drawDachshund() {
      const r = this.renderer;
      const d = this.dog;

      // Invulnerability blink
      if (d.invulnTimer > 0 && Math.floor(this.time * 18) % 2 === 0) return;

      // Grounded crisp blob shadow straight down on highest surface beneath Salchi!
      let shadowY = null;
      for (const p of this.stage.platforms) {
        if (!p.solid) continue;
        const top = p.y + p.h * 0.5;
        if (
          Math.abs(d.x - p.x) <= p.w * 0.5 + 0.25 &&
          Math.abs(d.z - p.z) <= p.d * 0.5 + 0.25 &&
          top <= d.y + 0.2
        ) {
          if (shadowY === null || top > shadowY) shadowY = top;
        }
      }
      if (shadowY !== null) {
        const h = Math.max(0, d.y - shadowY);
        const sScale = Math.max(0.55, 1.55 - h * 0.14);
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, d.x, shadowY + 0.04, d.z);
        Mat4.scale(M_TMP, M_TMP, sScale * 1.15, 1, sScale * 1.75);
        r.drawMesh(r.meshes.plane, M_TMP, [1, 1, 1, Math.max(0.22, 0.85 - h * 0.11)], 'shadow', 1);
      }

      const stretchY = d.squash;
      const stretchXZ = 1 / Math.sqrt(Math.max(0.5, stretchY));
      const dashStretch = d.dashTimer > 0 ? 1.48 : 1.0;

      // Colors inspired directly by Perla's photos:
      // Glossy dark espresso-black coat + fluffy peach-pink coral sweater + blush collar & taupe rose flower!
      const furDark = [0.14, 0.12, 0.11];
      const furSheen = [0.22, 0.18, 0.16];
      const noseBlack = [0.05, 0.05, 0.06];
      const sweater = [1.0, 1.0, 1.0]; // uses procedural fuzzy 'fleece' peach-pink texture
      const sweaterTrim = [0.95, 0.67, 0.57];
      const strapPink = [0.86, 0.58, 0.55];
      const collarBlush = [0.90, 0.80, 0.76];
      const flowerTaupe = [0.64, 0.52, 0.44];
      const flowerDark = [0.46, 0.36, 0.30];
      const silver = [0.86, 0.88, 0.92];
      const eyeAmber = [0.56, 0.30, 0.14];
      const white = [0.98, 0.98, 1.0];

      // Root dog matrix
      Mat4.identity(M_DOG);
      Mat4.translate(M_DOG, M_DOG, d.x, d.y + 0.46, d.z);
      Mat4.rotateY(M_DOG, M_DOG, d.yaw);
      if (d.spinAngle > 0.01) {
        Mat4.rotateX(M_DOG, M_DOG, -d.spinAngle);
      }
      const speed = Math.hypot(d.vx, d.vz);
      const bob = d.grounded ? Math.abs(Math.sin(d.walkPhase)) * Math.min(0.09, speed * 0.012) : 0;
      Mat4.translate(M_DOG, M_DOG, 0, bob, 0);
      Mat4.scale(M_DOG, M_DOG, stretchXZ, stretchY, stretchXZ * dashStretch);

      const drawPart = (mesh, tx, ty, tz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, emissive = 0, tex = 'white', uvScale = [1, 1], spec = 0.28, rim = 0.48) => {
        Mat4.copy(M_PART, M_DOG);
        Mat4.translate(M_PART, M_PART, tx, ty, tz);
        if (ry) Mat4.rotateY(M_PART, M_PART, ry);
        if (rx) Mat4.rotateX(M_PART, M_PART, rx);
        if (rz) Mat4.rotateZ(M_PART, M_PART, rz);
        Mat4.scale(M_PART, M_PART, sx, sy, sz);
        r.drawMesh(mesh, M_PART, color, tex, emissive, uvScale, [0, 0], spec, rim);
      };

      // --- Fluffy Peach-Pink Coral Sweater (Perla's signature outfit!) ---
      drawPart(r.meshes.cylinder, 0, 0.12, 0.02, 0.64, 1.14, 0.62, sweater, Math.PI / 2, 0, 0, 0.08, 'fleece', [3.2, 1.6], 0.06, 0.36);
      // Rounded cozy chest & rump under sweater (wraps cleanly past hem!)
      drawPart(r.meshes.sphere, 0, 0.12, -0.52, 0.65, 0.62, 0.56, sweater, 0, 0, 0, 0.08, 'fleece', [2.4, 2.0], 0.06, 0.36);
      drawPart(r.meshes.sphere, 0, 0.11, 0.55, 0.63, 0.59, 0.52, sweater, 0, 0, 0, 0.08, 'fleece', [2.4, 2.0], 0.06, 0.36);
      // Soft rolled fluffy hem rim at back of sweater
      drawPart(r.meshes.cylinder, 0, 0.11, 0.49, 0.67, 0.14, 0.63, sweaterTrim, Math.PI / 2, 0, 0, 0.09, 'fleece', [2.5, 0.7], 0.06, 0.38);
      // Soft rolled fluffy neck opening
      drawPart(r.meshes.cylinder, 0, 0.25, -0.56, 0.56, 0.15, 0.52, sweaterTrim, 0.52, 0, 0, 0.09, 'fleece', [2.5, 0.7], 0.06, 0.38);

      // Iconic back harness strap + shiny silver D-ring (clearly visible from gameplay camera!)
      drawPart(r.meshes.box, 0, 0.44, -0.02, 0.14, 0.06, 0.34, strapPink, 0, 0, 0, 0.05);
      drawPart(r.meshes.sphere, 0, 0.45, 0.18, 0.18, 0.07, 0.18, silver, 0, 0, 0, 0.35);
      drawPart(r.meshes.sphere, 0, 0.46, 0.18, 0.10, 0.09, 0.10, sweaterTrim, 0, 0, 0, 0.04, 'fleece');

      // --- Graceful dark slender neck rising from sweater ---
      drawPart(r.meshes.cylinder, 0, 0.44, -0.68, 0.34, 0.54, 0.34, furDark, 0.22);

      // --- Pale Blush Collar + Silver Buckle (back) + Ruffled Taupe Rose Flower (front/side!) ---
      drawPart(r.meshes.cylinder, 0, 0.35, -0.64, 0.42, 0.11, 0.42, collarBlush, 0.26, 0, 0, 0.06);
      // Silver buckle visible at the back of the neck
      drawPart(r.meshes.box, 0, 0.37, -0.43, 0.13, 0.12, 0.06, silver, 0.26, 0, 0, 0.28);
      // Ruffled mocha-taupe flower charm on the right side of the collar
      drawPart(r.meshes.sphere, 0.19, 0.34, -0.80, 0.22, 0.20, 0.13, flowerTaupe, 0, 0.5, 0, 0.05);
      drawPart(r.meshes.sphere, 0.24, 0.39, -0.78, 0.12, 0.12, 0.10, flowerDark, 0, 0.4, 0);
      drawPart(r.meshes.sphere, 0.14, 0.29, -0.83, 0.12, 0.12, 0.10, flowerDark, 0, 0.4, 0);
      drawPart(r.meshes.sphere, 0.20, 0.35, -0.84, 0.07, 0.07, 0.07, silver, 0, 0, 0, 0.4);

      // --- Cute Sleek Head (Perla's delicate dark coat) ---
      drawPart(r.meshes.sphere, 0, 0.69, -0.78, 0.50, 0.44, 0.50, furDark);
      // Subtle glossy sheen on crown
      drawPart(r.meshes.sphere, 0, 0.78, -0.76, 0.34, 0.22, 0.36, furSheen);
      // Slender tapered snout + shiny black nose
      drawPart(r.meshes.cylinder, 0, 0.62, -1.14, 0.24, 0.44, 0.21, furDark, Math.PI / 2);
      drawPart(r.meshes.sphere, 0, 0.63, -1.36, 0.14, 0.12, 0.13, noseBlack, 0, 0, 0, 0.12);

      // Big warm amber-brown expressive eyes + tiny sparkle highlight!
      drawPart(r.meshes.sphere, -0.15, 0.72, -0.97, 0.14, 0.15, 0.11, eyeAmber, 0, 0, 0, 0.12);
      drawPart(r.meshes.sphere, 0.15, 0.72, -0.97, 0.14, 0.15, 0.11, eyeAmber, 0, 0, 0, 0.12);
      drawPart(r.meshes.sphere, -0.15, 0.72, -1.02, 0.08, 0.09, 0.07, noseBlack);
      drawPart(r.meshes.sphere, 0.15, 0.72, -1.02, 0.08, 0.09, 0.07, noseBlack);
      drawPart(r.meshes.sphere, -0.18, 0.76, -1.03, 0.04, 0.04, 0.04, white, 0, 0, 0, 0.85);
      drawPart(r.meshes.sphere, 0.12, 0.76, -1.03, 0.04, 0.04, 0.04, white, 0, 0, 0, 0.85);

      // Adorable wide folded/floppy ears sticking out slightly like Perla's!
      const earLift = d.earFlop;
      drawPart(r.meshes.box, -0.32, 0.66 + earLift * 0.18, -0.74, 0.24, 0.11, 0.24, furDark, 0.12, 0.15, 0.45 + earLift);
      drawPart(r.meshes.box, 0.32, 0.66 + earLift * 0.18, -0.74, 0.24, 0.11, 0.24, furDark, 0.12, -0.15, -0.45 - earLift);
      // Hanging triangular tips
      drawPart(r.meshes.box, -0.41, 0.52 + earLift * 0.22, -0.72, 0.10, 0.28, 0.22, furSheen, 0.1, 0, -0.22 - earLift);
      drawPart(r.meshes.box, 0.41, 0.52 + earLift * 0.22, -0.72, 0.10, 0.28, 0.22, furSheen, 0.1, 0, 0.22 + earLift);

      // --- 4 Slender Dark Legs with Fuzzy Peach Front Sleeves! ---
      const legSwing = d.grounded ? Math.sin(d.walkPhase) * Math.min(0.65, speed * 0.11) : 0.42;
      // Front fuzzy sweater sleeves covering upper front legs
      drawPart(r.meshes.cylinder, -0.22, -0.10, -0.42, 0.25, 0.28, 0.25, sweater, legSwing, 0, 0, 0.04, 'fleece', [1.5, 1.5]);
      drawPart(r.meshes.cylinder, 0.22, -0.10, -0.42, 0.25, 0.28, 0.25, sweater, -legSwing, 0, 0, 0.04, 'fleece', [1.5, 1.5]);

      // Slender dark legs
      drawPart(r.meshes.cylinder, -0.22, -0.26, -0.42, 0.13, 0.38, 0.13, furDark, legSwing);
      drawPart(r.meshes.cylinder, 0.22, -0.26, -0.42, 0.13, 0.38, 0.13, furDark, -legSwing);
      drawPart(r.meshes.cylinder, -0.19, -0.22, 0.46, 0.14, 0.42, 0.14, furDark, -legSwing);
      drawPart(r.meshes.cylinder, 0.19, -0.22, 0.46, 0.14, 0.42, 0.14, furDark, legSwing);
      // Tiny dark paws
      drawPart(r.meshes.sphere, -0.22, -0.41, -0.45, 0.16, 0.10, 0.20, furSheen);
      drawPart(r.meshes.sphere, 0.22, -0.41, -0.45, 0.16, 0.10, 0.20, furSheen);
      drawPart(r.meshes.sphere, -0.19, -0.40, 0.43, 0.16, 0.10, 0.20, furSheen);
      drawPart(r.meshes.sphere, 0.19, -0.40, 0.43, 0.16, 0.10, 0.20, furSheen);

      // --- Sleek Dark Wagging Tail peeking under the peach sweater hem! ---
      const wag = Math.sin(d.wagPhase) * 0.48;
      drawPart(r.meshes.cylinder, 0, 0.22, 0.88, 0.10, 0.62, 0.10, furDark, 1.05, wag, 0);
    }

    drawScene() {
      const r = this.renderer;
      const s = this.stage;
      const t = this.time;

      const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakePower : 0;
      const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakePower : 0;
      r.beginFrame(
        [this.cam.eyeX + shakeX, this.cam.eyeY + shakeY, this.cam.eyeZ],
        [this.cam.targetX, this.cam.targetY, this.cam.targetZ],
        this.cam.fov,
        t
      );

      // Shimmering endless Switch-style water / lava / cloud sea
      Mat4.identity(M_TMP);
      Mat4.translate(M_TMP, M_TMP, this.dog.x * 0.4, s.seaY, this.dog.z * 0.4 - 40);
      Mat4.scale(M_TMP, M_TMP, 460, 1, 480);
      const seaEmissive = s.seaTex === 'lava' ? 0.72 : 0.22;
      r.drawMesh(r.meshes.plane, M_TMP, s.seaColor, s.seaTex, seaEmissive, [48, 52], [t * 0.05, t * 0.035], 0.55, 0.08);

      // Soft multi-puff Switch-style clouds!
      for (const c of this.clouds) {
        const puffOffsets = [
          [0, 0, 0, 1.0, 0.95, 1.0],
          [-c.sx * 0.34, -c.sy * 0.12, 0.2, 0.72, 0.75, 0.8],
          [c.sx * 0.36, -c.sy * 0.10, -0.2, 0.68, 0.72, 0.78]
        ];
        for (const [ox, oy, oz, kx, ky, kz] of puffOffsets) {
          Mat4.identity(M_TMP);
          Mat4.translate(M_TMP, M_TMP, c.x + ox, c.y + oy, c.z + oz);
          Mat4.scale(M_TMP, M_TMP, c.sx * kx, c.sy * ky, c.sz * kz);
          r.drawMesh(r.meshes.sphere, M_TMP, [1, 1, 1, 0.92], 'white', 0.55, [1, 1], [0, 0], 0.05, 0.35);
        }
      }

      // Ambient drifting sunlit motes / fireflies!
      for (const f of this.fireflies) {
        const fy = f.y + Math.sin(t * f.speed + f.phase) * 0.85;
        const fx = f.x + Math.cos(t * f.speed * 0.6 + f.phase) * 1.1;
        const fCol = s.id === 2 ? [1.0, 0.92, 0.65, 0.85] : (s.id === 1 ? [1.0, 0.82, 0.38, 0.82] : [1.0, 1.0, 0.82, 0.78]);
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, fx, fy, f.z);
        Mat4.scale(M_TMP, M_TMP, 0.20, 0.20, 0.20);
        r.drawMesh(r.meshes.sphere, M_TMP, fCol, 'white', 0.95, [1, 1], [0, 0], 0, 0);
      }

      // Platforms
      for (const p of s.platforms) {
        const uvS = [Math.max(1, p.w / 3.5), Math.max(1, p.d / 3.5)];
        const col = p.alpha < 0.99 ? [p.color[0], p.color[1], p.color[2], p.alpha] : p.color;
        this.drawBoxAt(p.x, p.y, p.z, p.w, p.h, p.d, col, p.tex, p.alpha < 0.99 ? 0.2 : 0, uvS);

        // Decorative grassy lip rim on grass islands
        if (p.sideTex && p.alpha >= 0.99) {
          this.drawBoxAt(p.x, p.y - p.h * 0.5 - 0.65, p.z, p.w * 0.92, 1.3, p.d * 0.92, p.sideColor || [0.75, 0.6, 0.4], p.sideTex, 0, [Math.max(1, p.w / 4), 1]);
        }
      }

      // Lush rounded Nintendo Switch / Kirby-style canopy trees!
      for (const tr of s.trees) {
        const sc = tr.scale;
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, tr.x, tr.y + 0.95 * sc, tr.z);
        Mat4.scale(M_TMP, M_TMP, 0.56 * sc, 1.9 * sc, 0.56 * sc);
        r.drawMesh(r.meshes.cylinder, M_TMP, [0.64, 0.40, 0.22], 'wood', 0, [1, 1], [0, 0], 0.08, 0.16);

        const leafCol = s.id === 2 ? [0.74, 0.56, 0.98] : (s.id === 1 ? [0.46, 0.78, 0.36] : [0.28, 0.80, 0.34]);
        const leafHi = [Math.min(1, leafCol[0] * 1.18), Math.min(1, leafCol[1] * 1.14), Math.min(1, leafCol[2] * 1.08)];

        // Fluffy rounded triple-puff crown
        const sway = Math.sin(t * 1.4 + tr.x) * 0.08 * sc;
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, tr.x + sway, tr.y + 2.35 * sc, tr.z);
        Mat4.scale(M_TMP, M_TMP, 2.35 * sc, 1.85 * sc, 2.35 * sc);
        r.drawMesh(r.meshes.sphere, M_TMP, leafCol, 'white', 0.04, [1, 1], [0, 0], 0.10, 0.28);

        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, tr.x - 0.58 * sc + sway, tr.y + 2.0 * sc, tr.z + 0.42 * sc);
        Mat4.scale(M_TMP, M_TMP, 1.45 * sc, 1.25 * sc, 1.45 * sc);
        r.drawMesh(r.meshes.sphere, M_TMP, leafHi, 'white', 0.04, [1, 1], [0, 0], 0.10, 0.28);

        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, tr.x + 0.62 * sc + sway, tr.y + 2.05 * sc, tr.z - 0.35 * sc);
        Mat4.scale(M_TMP, M_TMP, 1.4 * sc, 1.25 * sc, 1.4 * sc);
        r.drawMesh(r.meshes.sphere, M_TMP, leafHi, 'white', 0.04, [1, 1], [0, 0], 0.10, 0.28);

        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, tr.x + sway * 1.2, tr.y + 3.05 * sc, tr.z);
        Mat4.scale(M_TMP, M_TMP, 1.55 * sc, 1.3 * sc, 1.55 * sc);
        r.drawMesh(r.meshes.sphere, M_TMP, leafHi, 'white', 0.06, [1, 1], [0, 0], 0.12, 0.32);
      }

      // Spinning Hazard Log Sweepers
      for (const sp of s.spinners) {
        // Central hub post
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, sp.x, sp.y + 0.6, sp.z);
        Mat4.scale(M_TMP, M_TMP, 1.25, 1.25, 1.25);
        r.drawMesh(r.meshes.cylinder, M_TMP, [0.95, 0.8, 0.2], 'stone');

        // Rotating striped warning bar
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, sp.x, sp.y + sp.yHeight, sp.z);
        Mat4.rotateY(M_TMP, M_TMP, sp.angle);
        Mat4.scale(M_TMP, M_TMP, sp.radius * 2, sp.armThickness, sp.armThickness);
        r.drawMesh(r.meshes.box, M_TMP, [1, 1, 1], 'hazard', 0.15, [4, 1]);
      }

      // Bouncy Hazard Bumpers
      for (const b of s.bumpers) {
        const pop = 1 + b.bounceAnim * 0.35;
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, b.x, b.y, b.z);
        Mat4.scale(M_TMP, M_TMP, b.radius * 2 * pop, 1.35 * pop, b.radius * 2 * pop);
        r.drawMesh(r.meshes.cylinder, M_TMP, [1.0, 0.25, 0.25], 'hazard', 0.15, [2, 1]);
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, b.x, b.y + 0.72 * pop, b.z);
        Mat4.scale(M_TMP, M_TMP, b.radius * 1.4 * pop, 0.32, b.radius * 1.4 * pop);
        r.drawMesh(r.meshes.cylinder, M_TMP, [1.0, 0.9, 0.2], 'white', 0.25);
      }

      // Bounce Mushroom Pads
      for (const bp of s.bouncePads) {
        const sq = bp.squish;
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, bp.x, bp.y + 0.32, bp.z);
        Mat4.scale(M_TMP, M_TMP, 0.9, 0.65, 0.9);
        r.drawMesh(r.meshes.cylinder, M_TMP, [0.98, 0.94, 0.85]);

        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, bp.x, bp.y + 0.68 - sq * 0.22, bp.z);
        Mat4.scale(M_TMP, M_TMP, bp.r * 2.0 * (1 + sq * 0.2), 0.72 * (1 - sq * 0.35), bp.r * 2.0 * (1 + sq * 0.2));
        r.drawMesh(r.meshes.sphere, M_TMP, [1.0, 0.22, 0.22], 'white', 0.2);

        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, bp.x, bp.y + 0.95 - sq * 0.22, bp.z);
        Mat4.scale(M_TMP, M_TMP, bp.r * 0.8, 0.22, bp.r * 0.8);
        r.drawMesh(r.meshes.sphere, M_TMP, [1.0, 0.96, 0.78], 'white', 0.3);
      }

      // Boost Pads (scrolling cyan chevrons!)
      for (const bo of s.boostPads) {
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, bo.x, bo.y, bo.z);
        Mat4.scale(M_TMP, M_TMP, bo.w, 0.16, bo.d);
        r.drawMesh(r.meshes.box, M_TMP, [1, 1, 1], 'boost', 0.55, [1, 1], [0, -t * 1.8]);
      }

      // Checkpoints
      for (const cp of s.checkpoints) {
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, cp.x, cp.y + 1.4, cp.z);
        Mat4.scale(M_TMP, M_TMP, 0.18, 2.8, 0.18);
        r.drawMesh(r.meshes.cylinder, M_TMP, [0.9, 0.9, 0.95]);

        const flagCol = cp.activated ? [1.0, 0.86, 0.16] : [0.98, 0.24, 0.24];
        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, cp.x + 0.65, cp.y + 2.3 + Math.sin(t * 5) * 0.05, cp.z);
        Mat4.rotateY(M_TMP, M_TMP, Math.sin(t * 4) * 0.15);
        Mat4.scale(M_TMP, M_TMP, 1.25, 0.75, 0.12);
        r.drawMesh(r.meshes.box, M_TMP, flagCol, 'white', cp.activated ? 0.55 : 0.1);
      }

      // Collectible Golden Bones!
      for (const bone of s.bones) {
        if (bone.collected) continue;
        const bobY = bone.y + Math.sin(t * 3.4 + bone.z * 0.4) * 0.24;
        const rot = t * 2.4 + bone.x;
        const goldCol = [1.0, 0.90, 0.30];

        Mat4.identity(M_TMP);
        Mat4.translate(M_TMP, M_TMP, bone.x, bobY, bone.z);
        Mat4.rotateY(M_TMP, M_TMP, rot);
        Mat4.scale(M_TMP, M_TMP, 0.95, 0.26, 0.26);
        r.drawMesh(r.meshes.box, M_TMP, goldCol, 'white', 0.55);

        [-0.45, 0.45].forEach(ex => {
          [-0.18, 0.18].forEach(ey => {
            Mat4.identity(M_TMP);
            Mat4.translate(M_TMP, M_TMP, bone.x, bobY, bone.z);
            Mat4.rotateY(M_TMP, M_TMP, rot);
            Mat4.translate(M_TMP, M_TMP, ex, ey, 0);
            Mat4.scale(M_TMP, M_TMP, 0.32, 0.30, 0.30);
            r.drawMesh(r.meshes.sphere, M_TMP, goldCol, 'white', 0.55);
          });
        });
      }

      // Goal Gate + Giant Spinning Golden Sausage Trophy!
      const g = s.goal;
      this.drawBoxAt(g.x - 3.0, g.y + 2.4, g.z, 0.55, 5.2, 0.55, [1.0, 0.85, 0.25], 'white', 0.25);
      this.drawBoxAt(g.x + 3.0, g.y + 2.4, g.z, 0.55, 5.2, 0.55, [1.0, 0.85, 0.25], 'white', 0.25);
      this.drawBoxAt(g.x, g.y + 4.9, g.z, 6.8, 0.85, 0.85, [1, 1, 1], 'goal', 0.2, [3, 1]);

      // Trophy pedestal
      Mat4.identity(M_TMP);
      Mat4.translate(M_TMP, M_TMP, g.x, g.y + 0.35, g.z);
      Mat4.scale(M_TMP, M_TMP, 2.2, 0.7, 2.2);
      r.drawMesh(r.meshes.cylinder, M_TMP, [0.95, 0.22, 0.22]);

      // Giant spinning Golden Sausage Trophy!
      const trY = g.y + 1.95 + Math.sin(t * 2.8) * 0.28;
      Mat4.identity(M_TMP);
      Mat4.translate(M_TMP, M_TMP, g.x, trY, g.z);
      Mat4.rotateY(M_TMP, M_TMP, t * 2.1);
      Mat4.rotateZ(M_TMP, M_TMP, 0.35);
      Mat4.scale(M_TMP, M_TMP, 0.95, 2.1, 0.95);
      r.drawMesh(r.meshes.cylinder, M_TMP, [1.0, 0.86, 0.16], 'white', 0.65);

      Mat4.identity(M_TMP);
      Mat4.translate(M_TMP, M_TMP, g.x, trY, g.z);
      Mat4.rotateY(M_TMP, M_TMP, t * 2.1);
      Mat4.rotateZ(M_TMP, M_TMP, 0.35);
      Mat4.translate(M_TMP, M_TMP, 0, 1.05, 0);
      Mat4.scale(M_TMP, M_TMP, 0.95, 0.95, 0.95);
      r.drawMesh(r.meshes.sphere, M_TMP, [1.0, 0.92, 0.35], 'white', 0.7);

      Mat4.identity(M_TMP);
      Mat4.translate(M_TMP, M_TMP, g.x, trY, g.z);
      Mat4.rotateY(M_TMP, M_TMP, t * 2.1);
      Mat4.rotateZ(M_TMP, M_TMP, 0.35);
      Mat4.translate(M_TMP, M_TMP, 0, -1.05, 0);
      Mat4.scale(M_TMP, M_TMP, 0.95, 0.95, 0.95);
      r.drawMesh(r.meshes.sphere, M_TMP, [1.0, 0.92, 0.35], 'white', 0.7);

      // Draw Hero: Salchi the Dachshund!
      this.drawDachshund();

      // Particle cubes (chunky N64 confetti / sparkles!)
      for (const pt of this.particles) {
        const sc = pt.size * Math.max(0.2, pt.life / pt.maxLife);
        this.drawBoxAt(pt.x, pt.y, pt.z, sc, sc, sc, pt.color, 'white', 0.65);
      }
    }

    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.time += dt;

      this.updateWorld(dt);
      this.updateDog(dt);
      this.updateCamera(dt);
      this.drawScene();

      requestAnimationFrame(this.loop.bind(this));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    S64.game = new Game();
  });
})();
