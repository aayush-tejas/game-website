// games/dino/game.js - Rebuilt: single RAF loop, smooth animations, reliable UI
(() => {
    'use strict';

    const $ = (id) => document.getElementById(id);

    // DOM
    const canvas = $('game-canvas');
    const ctx = canvas.getContext('2d', { alpha: false });

    const scoreEl = $('score');
    const highScoreEl = $('high-score');
    const speedEl = $('speed');
    const distanceEl = $('distance');

    const totalGamesEl = $('total-games');
    const totalJumpsEl = $('total-jumps');
    const totalCoinsEl = $('total-coins');
    const bestDistanceEl = $('best-distance');

    const finalDistanceEl = $('final-distance');
    const finalScoreEl = $('final-score');
    const finalSpeedEl = $('final-speed');

    const hudScoreEl = $('hud-score');
    const hudDistanceEl = $('hud-distance');
    const hudSpeedEl = $('hud-speed');
    const hudCoinsEl = $('hud-coins');

    const startScreen = $('start-screen');
    const gameOverScreen = $('game-over-screen');

    const startBtn = $('start-game-btn');
    const restartBtn = $('restart-btn');
    const menuBtn = $('menu-btn');
    const pauseBtn = $('pause-btn');
    const soundBtn = $('sound-btn');
    const fullscreenBtn = $('fullscreen-btn');
    const shareBtn = $('share-btn');

    const characterButtons = document.querySelectorAll('.pick');

    // Storage
    const LS = {
        highScore: 'dinoHighScore',
        totalGames: 'dinoTotalGames',
        totalJumps: 'dinoTotalJumps',
        totalCoins: 'dinoTotalCoins',
        bestDistance: 'dinoBestDistance'
    };

    const readInt = (k, fallback = 0) => {
        const v = localStorage.getItem(k);
        const n = v == null ? NaN : parseInt(v, 10);
        return Number.isFinite(n) ? n : fallback;
    };

    const writeInt = (k, v) => localStorage.setItem(k, String(Math.floor(v)));

    // Game config
    const CHAR = {
        dino:   { color: '#4cc9f0', shadow: '#3a86ff', jump: 980,  speed: 1.0 },
        robot:  { color: '#ff6b6b', shadow: '#e63946', jump: 900,  speed: 1.08 },
        unicorn:{ color: '#ffd166', shadow: '#ff9e00', jump: 1100, speed: 0.95 },
        ninja:  { color: '#2a9d8f', shadow: '#264653', jump: 1040, speed: 1.03 }
    };

    // Logical coordinate space (do not depend on CSS size)
    const W = canvas.width;
    const H = canvas.height;

    // State
    let selectedChar = 'dino';
    let running = false;
    let paused = false;
    let soundEnabled = true;
    let rafId = 0;
    let lastTs = 0;

    let score = 0;
    let coins = 0;
    let distance = 0;
    let highScore = readInt(LS.highScore, 0);

    let stats = {
        totalGames: readInt(LS.totalGames, 0),
        totalJumps: readInt(LS.totalJumps, 0),
        totalCoins: readInt(LS.totalCoins, 0),
        bestDistance: readInt(LS.bestDistance, 0)
    };

    // World
    const groundY = H - 54;
    const gravity = 2600; // px/s^2

    const player = {
        x: 110,
        y: groundY - 72,
        w: 56,
        h: 72,
        vy: 0,
        onGround: true,
        duck: false,
        animT: 0
    };

    let worldSpeed = 380; // px/s
    let speedMult = 1;
    let spawnT = 0;
    let coinSpawnT = 0;
    let groundOffset = 0;
    let skyT = 0;

    /** @type {{x:number,y:number,w:number,h:number,type:'cactus'|'bird',phase:number}[]} */
    let obstacles = [];
    /** @type {{x:number,y:number,r:number,spin:number}[]} */
    let coinItems = [];
    /** @type {{x:number,y:number,dx:number,dy:number,life:number,color:string}[]} */
    let particles = [];

    function resizeCanvasForDPI() {
        // Keep drawing in logical W/H, but make canvas sharp on HiDPI
        const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
        const rect = canvas.getBoundingClientRect();
        const cssW = rect.width;
        const cssH = rect.height;
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);

        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function clamp(v, a, b) {
        return Math.max(a, Math.min(b, v));
    }

    function rectsOverlap(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function showScreen(which) {
        startScreen.style.display = 'none';
        gameOverScreen.style.display = 'none';

        if (which === 'start') startScreen.style.display = 'grid';
        if (which === 'gameOver') gameOverScreen.style.display = 'grid';
    }

    function resetRun() {
        const c = CHAR[selectedChar];

        running = false;
        paused = false;
        cancelAnimationFrame(rafId);
        rafId = 0;

        score = 0;
        coins = 0;
        distance = 0;
        speedMult = c.speed;
        worldSpeed = 380 * speedMult;

        player.y = groundY - player.h;
        player.vy = 0;
        player.onGround = true;
        player.duck = false;
        player.animT = 0;

        spawnT = 0;
        coinSpawnT = 0;
        groundOffset = 0;
        skyT = 0;

        obstacles = [];
        coinItems = [];
        particles = [];

        updateUI();
        showScreen('start');
        drawFrame(0);
    }

    function startRun() {
        if (running) return;
        running = true;
        paused = false;

        stats.totalGames += 1;
        writeInt(LS.totalGames, stats.totalGames);

        showScreen('none');
        lastTs = 0;
        rafId = requestAnimationFrame(loop);
    }

    function pauseToggle() {
        if (!running) return;
        paused = !paused;
        pauseBtn.innerHTML = paused
            ? '<i class="fas fa-play"></i> Resume'
            : '<i class="fas fa-pause"></i> Pause';

        if (!paused) {
            lastTs = 0;
        }
    }

    function makeParticles(x, y, color, count = 10) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 120 + Math.random() * 220;
            particles.push({
                x,
                y,
                dx: Math.cos(a) * s,
                dy: Math.sin(a) * s,
                life: 0.35 + Math.random() * 0.25,
                color
            });
        }
    }

    function jump() {
        if (!running || paused) return;
        if (!player.onGround) return;

        const c = CHAR[selectedChar];
        player.vy = -c.jump;
        player.onGround = false;
        stats.totalJumps += 1;
        writeInt(LS.totalJumps, stats.totalJumps);
        makeParticles(player.x + player.w * 0.4, groundY, 'rgba(255,255,255,0.55)', 12);
    }

    function duck(on) {
        if (!running) return;
        player.duck = on;
    }

    function loop(ts) {
        if (!running) return;
        if (!lastTs) lastTs = ts;
        const dt = clamp((ts - lastTs) / 1000, 0, 0.033);
        lastTs = ts;

        if (!paused) {
            step(dt);
        }
        drawFrame(dt);
        rafId = requestAnimationFrame(loop);
    }

    function step(dt) {
        skyT += dt;
        player.animT += dt;

        // speed ramps up with distance
        const target = 380 * speedMult + (distance / 1200) * 60;
        worldSpeed = Math.min(680, target);

        distance += worldSpeed * dt * 0.06; // meters-ish
        score += dt * 10 + worldSpeed * dt * 0.02;

        // physics
        player.vy += gravity * dt;
        player.y += player.vy * dt;

        const ph = player.duck ? 46 : 72;
        const py = player.y + (player.h - ph);

        if (py + ph >= groundY) {
            player.y = groundY - player.h;
            player.vy = 0;
            player.onGround = true;
        }

        // scrolling ground pattern
        groundOffset = (groundOffset + worldSpeed * dt) % 120;

        // spawns
        spawnT -= dt;
        if (spawnT <= 0) {
            spawnObstacle();
            // shorter gaps as speed increases
            const gap = 0.9 - (worldSpeed - 380) / 600 * 0.25;
            spawnT = 0.75 + Math.random() * clamp(gap, 0.45, 0.9);
        }

        coinSpawnT -= dt;
        if (coinSpawnT <= 0) {
            spawnCoin();
            coinSpawnT = 0.65 + Math.random() * 1.2;
        }

        // move obstacles
        for (const o of obstacles) {
            o.x -= worldSpeed * dt;
            o.phase += dt;
        }
        obstacles = obstacles.filter(o => o.x + o.w > -40);

        // move coins
        for (const c of coinItems) {
            c.x -= worldSpeed * dt;
            c.spin += dt * 8;
        }
        coinItems = coinItems.filter(c => c.x + c.r > -40);

        // particles
        for (const p of particles) {
            p.life -= dt;
            p.x += p.dx * dt;
            p.y += p.dy * dt;
            p.dy += 900 * dt;
        }
        particles = particles.filter(p => p.life > 0);

        // collisions
        const playerRect = {
            x: player.x + 6,
            y: py + 6,
            w: player.w - 12,
            h: ph - 10
        };

        for (const o of obstacles) {
            if (rectsOverlap(playerRect, o)) {
                endRun();
                return;
            }
        }

        for (let i = coinItems.length - 1; i >= 0; i--) {
            const c = coinItems[i];
            const hit = {
                x: c.x - c.r,
                y: c.y - c.r,
                w: c.r * 2,
                h: c.r * 2
            };
            if (rectsOverlap(playerRect, hit)) {
                coinItems.splice(i, 1);
                coins += 1;
                score += 25;
                stats.totalCoins += 1;
                writeInt(LS.totalCoins, stats.totalCoins);
                makeParticles(c.x, c.y, 'rgba(255, 209, 102, 0.85)', 16);
            }
        }

        updateUI();
    }

    function spawnObstacle() {
        const isBird = Math.random() < 0.25 && distance > 120;
        if (!isBird) {
            const size = Math.random();
            const w = size < 0.5 ? 26 : size < 0.85 ? 36 : 48;
            const h = size < 0.5 ? 54 : size < 0.85 ? 70 : 86;
            obstacles.push({
                x: W + 40,
                y: groundY - h,
                w,
                h,
                type: 'cactus',
                phase: Math.random() * 10
            });
            return;
        }

        const flyH = Math.random() < 0.5 ? 58 : 86;
        obstacles.push({
            x: W + 40,
            y: groundY - flyH,
            w: 56,
            h: 30,
            type: 'bird',
            phase: Math.random() * 10
        });
    }

    function spawnCoin() {
        if (Math.random() < 0.35) return;
        const y = groundY - (70 + Math.random() * 120);
        coinItems.push({
            x: W + 40,
            y,
            r: 10,
            spin: Math.random() * Math.PI * 2
        });
    }

    function endRun() {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;

        const finalScore = Math.floor(score);
        const finalDist = Math.floor(distance);
        const finalSpd = (worldSpeed / 380).toFixed(1);

        if (finalScore > highScore) {
            highScore = finalScore;
            writeInt(LS.highScore, highScore);
        }

        if (finalDist > stats.bestDistance) {
            stats.bestDistance = finalDist;
            writeInt(LS.bestDistance, stats.bestDistance);
        }

        finalDistanceEl.textContent = String(finalDist);
        finalScoreEl.textContent = String(finalScore);
        finalSpeedEl.textContent = String(finalSpd);

        updateUI();
        showScreen('gameOver');
    }

    function updateUI() {
        const s = Math.floor(score);
        const d = Math.floor(distance);
        const sp = (worldSpeed / 380).toFixed(1);

        scoreEl.textContent = String(s);
        highScoreEl.textContent = String(highScore);
        speedEl.textContent = String(sp);
        distanceEl.textContent = String(d);

        hudScoreEl.textContent = String(s);
        hudDistanceEl.textContent = String(d);
        hudSpeedEl.textContent = String(sp);
        hudCoinsEl.textContent = String(coins);

        totalGamesEl.textContent = String(stats.totalGames);
        totalJumpsEl.textContent = String(stats.totalJumps);
        totalCoinsEl.textContent = String(stats.totalCoins);
        bestDistanceEl.textContent = String(stats.bestDistance);
    }

    function drawFrame(dt) {
        // Background (fast, no heavy gradients each frame)
        const t = skyT;
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0b1630');
        g.addColorStop(0.55, '#10224a');
        g.addColorStop(1, '#162b55');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Sun
        const sunX = W - 110;
        const sunY = 82;
        const pulse = 6 + Math.sin(t * 2.2) * 3;
        const glow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 60 + pulse);
        glow.addColorStop(0, 'rgba(255, 209, 102, 0.85)');
        glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 60 + pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(sunX, sunY, 28, 0, Math.PI * 2);
        ctx.fill();

        // Distant hills
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        hill(0, 260, 90, 0.6);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        hill(120, 290, 70, 0.5);

        // Coins
        for (const c of coinItems) {
            drawCoin(c);
        }

        // Ground
        drawGround();

        // Obstacles
        for (const o of obstacles) {
            if (o.type === 'cactus') drawCactus(o);
            else drawBird(o);
        }

        // Player
        drawPlayer();

        // Particles
        for (const p of particles) {
            const a = clamp(p.life / 0.6, 0, 1);
            ctx.fillStyle = p.color.replace(/\)$/, `,${a})`).replace('rgba(', 'rgba(');
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function hill(x0, y, amp, scale) {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = -40; x <= W + 40; x += 40) {
            const yy = y + Math.sin((x + x0) * 0.015) * amp * scale;
            ctx.lineTo(x, yy);
        }
        ctx.lineTo(W + 40, H);
        ctx.closePath();
        ctx.fill();
    }

    function drawGround() {
        const grd = ctx.createLinearGradient(0, groundY, 0, H);
        grd.addColorStop(0, '#5b21b6');
        grd.addColorStop(1, '#c77dff');
        ctx.fillStyle = grd;
        ctx.fillRect(0, groundY, W, H - groundY);

        // Pattern lines
        ctx.strokeStyle = 'rgba(255,255,255,0.20)';
        ctx.lineWidth = 2;
        for (let x = -groundOffset; x < W + 120; x += 120) {
            ctx.beginPath();
            ctx.moveTo(x, groundY + 10);
            ctx.lineTo(x + 50, groundY + 10);
            ctx.stroke();
        }
        // Top shadow
        ctx.fillStyle = 'rgba(0,0,0,0.20)';
        ctx.fillRect(0, groundY, W, 6);
    }

    function drawPlayer() {
        const c = CHAR[selectedChar];
        const ph = player.duck ? 46 : 72;
        const py = player.y + (player.h - ph);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(player.x + player.w * 0.52, groundY + 8, player.w * 0.45, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body gradient
        const g = ctx.createLinearGradient(player.x, py, player.x, py + ph);
        g.addColorStop(0, c.color);
        g.addColorStop(1, c.shadow);
        ctx.fillStyle = g;
        roundRect(player.x, py, player.w, ph, 10);
        ctx.fill();

        // Eye
        ctx.fillStyle = '#fff';
        const blink = Math.sin(player.animT * 3.5) > 0.97;
        const eh = blink ? 2 : 6;
        roundRect(player.x + player.w * 0.62, py + ph * 0.28, 8, eh, 4);
        ctx.fill();

        // Legs (simple run cycle)
        if (player.onGround && !player.duck) {
            const phase = (player.animT * 10) % 1;
            const lift = phase < 0.5 ? phase : 1 - phase;
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(player.x + 12, py + ph - 10 - lift * 6, 10, 14);
            ctx.fillRect(player.x + 34, py + ph - 10 - (6 - lift * 6), 10, 14);
        }
    }

    function drawCactus(o) {
        const g = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
        g.addColorStop(0, 'rgba(42, 157, 143, 0.95)');
        g.addColorStop(1, 'rgba(29, 107, 94, 0.95)');
        ctx.fillStyle = g;
        roundRect(o.x, o.y, o.w, o.h, 8);
        ctx.fill();

        // Arms
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        const ax = o.x + o.w * 0.15;
        const ay = o.y + o.h * 0.35;
        ctx.fillRect(ax - 10, ay, 12, 10);
        ctx.fillRect(o.x + o.w * 0.75, ay + 10, 12, 10);
    }

    function drawBird(o) {
        const flap = Math.sin(o.phase * 10) * 6;
        ctx.fillStyle = 'rgba(230, 57, 70, 0.95)';
        roundRect(o.x, o.y, o.w, o.h, 10);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(o.x + 10, o.y + o.h / 2);
        ctx.lineTo(o.x + o.w / 2, o.y + o.h / 2 - flap);
        ctx.lineTo(o.x + o.w - 10, o.y + o.h / 2);
        ctx.stroke();
    }

    function drawCoin(c) {
        const wobble = Math.sin(c.spin) * 3;
        const r = c.r;
        const glow = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, 22);
        glow.addColorStop(0, 'rgba(255, 209, 102, 0.9)');
        glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, r + wobble * 0.25, r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.ellipse(c.x + 2, c.y + 1, r * 0.55, r * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    function roundRect(x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }

    // UI handlers
    startBtn.addEventListener('click', () => startRun());
    restartBtn.addEventListener('click', () => { resetRun(); startRun(); });
    menuBtn.addEventListener('click', () => resetRun());
    pauseBtn.addEventListener('click', () => pauseToggle());
    soundBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundBtn.innerHTML = soundEnabled
            ? '<i class="fas fa-volume-up"></i> Sound'
            : '<i class="fas fa-volume-mute"></i> Sound';
    });

    fullscreenBtn.addEventListener('click', async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch {
            // ignore
        }
    });

    shareBtn.addEventListener('click', async () => {
        const payload = {
            title: 'Dino Runner',
            text: `I scored ${Math.floor(score)} and ran ${Math.floor(distance)}m in Dino Runner!`,
            url: location.href
        };

        try {
            if (navigator.share) {
                await navigator.share(payload);
            } else {
                await navigator.clipboard.writeText(`${payload.text}`);
            }
        } catch {
            // ignore
        }
    });

    characterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            characterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const c = btn.getAttribute('data-char');
            if (c && CHAR[c]) {
                selectedChar = c;
                resetRun();
            }
        });
    });

    // Input
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code === 'ArrowUp') {
            e.preventDefault();
            if (!running) startRun();
            else jump();
        }
        if (e.code === 'ArrowDown') {
            e.preventDefault();
            duck(true);
        }
        if (e.code === 'KeyP') {
            pauseToggle();
        }
    }, { passive: false });

    document.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowDown') {
            duck(false);
        }
    });

    canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!running) startRun();
        else jump();
    });

    // Prevent page scroll on Space
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') e.preventDefault();
    }, { passive: false });

    // Init
    highScoreEl.textContent = String(highScore);
    totalGamesEl.textContent = String(stats.totalGames);
    totalJumpsEl.textContent = String(stats.totalJumps);
    totalCoinsEl.textContent = String(stats.totalCoins);
    bestDistanceEl.textContent = String(stats.bestDistance);

    // Ensure first paint
    resetRun();

    // Keep canvas crisp if layout changes
    window.addEventListener('resize', () => {
        // no-op, canvas uses logical size in this game
    });
})();
// games/dino/game.js - Enhanced with better graphics and animations
document.addEventListener('DOMContentLoaded', function() {
    // Game elements
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const highScoreElement = document.getElementById('high-score');
    const speedElement = document.getElementById('speed');
    const distanceElement = document.getElementById('distance');
    const totalGamesElement = document.getElementById('total-games');
    const totalJumpsElement = document.getElementById('total-jumps');
    const totalCoinsElement = document.getElementById('total-coins');
    const bestDistanceElement = document.getElementById('best-distance');
    const finalDistanceElement = document.getElementById('final-distance');
    const finalScoreElement = document.getElementById('final-score');
    const finalSpeedElement = document.getElementById('final-speed');
    const hudScoreElement = document.getElementById('hud-score');
    const hudDistanceElement = document.getElementById('hud-distance');
    const hudSpeedElement = document.getElementById('hud-speed');
    const hudCoinsElement = document.getElementById('hud-coins');
    
    // Overlay screens
    const startScreen = document.getElementById('start-screen');
    const gameOverScreen = document.getElementById('game-over-screen');
    
    // Buttons
    const startGameBtn = document.getElementById('start-game-btn');
    const restartBtn = document.getElementById('restart-btn');
    const menuBtn = document.getElementById('menu-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const soundBtn = document.getElementById('sound-btn');
    const fullscreenBtn = document.getElementById('fullscreen-btn');
    const shareBtn = document.getElementById('share-btn');
    const characterButtons = document.querySelectorAll('.char-btn');
    
    // Game variables
    let gameRunning = false;
    let gamePaused = false;
    let soundEnabled = true;
    let isFullscreen = false;
    let score = 0;
    let highScore = localStorage.getItem('dinoHighScore') ? parseInt(localStorage.getItem('dinoHighScore')) : 0;
    let distance = 0;
    let speed = 1;
    let gameSpeed = 5;
    let coinsCollected = 0;
    let selectedCharacter = 'dino';
    let lastTime = 0;
    let frameCount = 0;
    
    // Animation variables
    let dinoFrame = 0;
    let dinoFrameTime = 0;
    let cloudFrame = 0;
    let coinFrame = 0;
    let birdFrame = 0;
    let backgroundOffset = 0;
    let groundOffset = 0;
    
    // Game statistics
    let stats = {
        totalGames: localStorage.getItem('dinoTotalGames') ? parseInt(localStorage.getItem('dinoTotalGames')) : 0,
        totalJumps: localStorage.getItem('dinoTotalJumps') ? parseInt(localStorage.getItem('dinoTotalJumps')) : 0,
        totalCoins: localStorage.getItem('dinoTotalCoins') ? parseInt(localStorage.getItem('dinoTotalCoins')) : 0,
        bestDistance: localStorage.getItem('dinoBestDistance') ? parseInt(localStorage.getItem('dinoBestDistance')) : 0
    };
    
    // Game objects
    let dino = {
        x: 80,
        y: canvas.height - 120,
        width: 60,
        height: 80,
        color: '#4cc9f0',
        jumping: false,
        ducking: false,
        jumpVelocity: 0,
        jumpPower: 18,
        gravity: 0.8,
        frame: 0,
        maxFrames: 2
    };
    
    let ground = {
        y: canvas.height - 40,
        height: 40,
        color: '#7209b7'
    };
    
    let obstacles = [];
    let coins = [];
    let clouds = [];
    let stars = [];
    let particles = [];
    let powerUps = [];
    
    // Character properties
    const characterProps = {
        dino: { 
            jumpPower: 18, 
            speedMultiplier: 1.0, 
            color: '#4cc9f0',
            darkColor: '#3a86ff'
        },
        robot: { 
            jumpPower: 16, 
            speedMultiplier: 1.1, 
            color: '#ff6b6b',
            darkColor: '#e63946'
        },
        unicorn: { 
            jumpPower: 22, 
            speedMultiplier: 0.9, 
            color: '#ffd166',
            darkColor: '#ff9e00'
        },
        ninja: { 
            jumpPower: 20, 
            speedMultiplier: 1.05, 
            color: '#2a9d8f',
            darkColor: '#264653'
        }
    };
    
    // Obstacle types with better graphics
    const obstacleTypes = [
        { 
            width: 25, 
            height: 50, 
            color: '#2a9d8f', 
            darkColor: '#1d6b5e',
            type: 'cactus',
            variant: 'small'
        },
        { 
            width: 35, 
            height: 70, 
            color: '#2a9d8f', 
            darkColor: '#1d6b5e',
            type: 'cactus',
            variant: 'medium'
        },
        { 
            width: 45, 
            height: 90, 
            color: '#2a9d8f', 
            darkColor: '#1d6b5e',
            type: 'cactus',
            variant: 'large'
        },
        { 
            width: 60, 
            height: 25, 
            color: '#e63946', 
            darkColor: '#b5179e',
            type: 'bird',
            yOffset: 100,
            variant: 'bird'
        },
        { 
            width: 40, 
            height: 40, 
            color: '#9d4edd', 
            darkColor: '#7209b7',
            type: 'alien',
            yOffset: 120,
            variant: 'alien'
        }
    ];
    
    // Initialize the game
    function initGame() {
        // Reset game objects
        dino = {
            x: 80,
            y: canvas.height - 120,
            width: 60,
            height: 80,
            color: characterProps[selectedCharacter].color,
            darkColor: characterProps[selectedCharacter].darkColor,
            jumping: false,
            ducking: false,
            jumpVelocity: 0,
            jumpPower: characterProps[selectedCharacter].jumpPower,
            gravity: 0.8,
            frame: 0,
            maxFrames: 2
        };
        
        ground = {
            y: canvas.height - 40,
            height: 40,
            color: '#7209b7'
        };
        
        // Reset arrays
        obstacles = [];
        coins = [];
        clouds = [];
        stars = [];
        particles = [];
        powerUps = [];
        
        // Create initial clouds
        for (let i = 0; i < 8; i++) {
            clouds.push({
                x: Math.random() * canvas.width,
                y: Math.random() * 150 + 30,
                width: Math.random() * 80 + 40,
                height: 25,
                speed: Math.random() * 0.3 + 0.2,
                type: Math.random() > 0.5 ? 'big' : 'small'
            });
        }
        
        // Create stars for background
        for (let i = 0; i < 50; i++) {
            stars.push({
                x: Math.random() * canvas.width,
                y: Math.random() * 200 + 30,
                size: Math.random() * 2 + 1,
                brightness: Math.random() * 0.5 + 0.5,
                speed: Math.random() * 0.1 + 0.05
            });
        }
        
        // Reset game variables
        score = 0;
        distance = 0;
        coinsCollected = 0;
        speed = 1;
        gameSpeed = 5 * characterProps[selectedCharacter].speedMultiplier;
        backgroundOffset = 0;
        groundOffset = 0;
        
        // Reset animation frames
        dinoFrame = 0;
        cloudFrame = 0;
        coinFrame = 0;
        birdFrame = 0;
        
        // Update UI
        updateUI();
        
        // Show start screen
        showScreen('start');
        
        // Draw initial frame
        draw();
    }
    
    // Draw game objects
    function draw(timestamp) {
        if (!gameRunning && gamePaused) return;
        
        // Calculate delta time for smooth animations
        const deltaTime = timestamp ? (timestamp - lastTime) / 16.67 : 1;
        lastTime = timestamp;
        frameCount++;
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw background gradient
        drawBackground();
        
        // Draw stars
        drawStars(deltaTime);
        
        // Draw clouds
        drawClouds(deltaTime);
        
        // Draw ground
        drawGround(deltaTime);
        
        // Draw coins
        drawCoins(deltaTime);
        
        // Draw obstacles
        drawObstacles(deltaTime);
        
        // Draw dino
        drawDino(deltaTime);
        
        // Draw particles
        drawParticles(deltaTime);
        
        // Draw power-ups
        drawPowerUps(deltaTime);
        
        // Draw sun
        drawSun();
        
        // Draw game info on canvas
        drawGameInfo();
        
        // Continue animation loop
        if (gameRunning && !gamePaused) {
            requestAnimationFrame(draw);
        }
    }
    
    // Draw background
    function drawBackground() {
        // Sky gradient
        const skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        skyGradient.addColorStop(0, '#0d1b2a');
        skyGradient.addColorStop(0.5, '#1b263b');
        skyGradient.addColorStop(1, '#415a77');
        ctx.fillStyle = skyGradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Distant mountains
        drawMountains();
    }
    
    // Draw mountains in background
    function drawMountains() {
        // Far mountains (dark)
        ctx.fillStyle = 'rgba(13, 27, 42, 0.8)';
        drawMountainRange(0, 200, 300, 5, 80);
        
        // Middle mountains (medium)
        ctx.fillStyle = 'rgba(27, 38, 59, 0.7)';
        drawMountainRange(50, 250, 250, 4, 60);
        
        // Close mountains (light)
        ctx.fillStyle = 'rgba(65, 90, 119, 0.6)';
        drawMountainRange(100, 300, 200, 3, 40);
    }
    
    // Draw a range of mountains
    function drawMountainRange(startX, startY, width, count, height) {
        const mountainWidth = width / count;
        
        for (let i = 0; i < count; i++) {
            const x = startX + (i * mountainWidth) + (backgroundOffset * 0.1);
            const y = startY;
            
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + mountainWidth / 2, y - height);
            ctx.lineTo(x + mountainWidth, y);
            ctx.closePath();
            ctx.fill();
        }
    }
    
    // Draw stars
    function drawStars(deltaTime) {
        for (let star of stars) {
            // Update star position
            star.x -= star.speed * deltaTime * (gameSpeed / 10);
            
            // Wrap star around
            if (star.x < -10) {
                star.x = canvas.width + 10;
                star.y = Math.random() * 200 + 30;
            }
            
            // Draw star with twinkling effect
            const twinkle = Math.sin(frameCount * 0.1 + star.x) * 0.3 + 0.7;
            const brightness = star.brightness * twinkle;
            
            ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
            
            // Add glow effect
            if (star.size > 1.5) {
                ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
                ctx.shadowBlur = 5;
                ctx.fill();
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
            }
        }
    }
    
    // Draw clouds
    function drawClouds(deltaTime) {
        cloudFrame += deltaTime * 0.5;
        
        for (let i = clouds.length - 1; i >= 0; i--) {
            const cloud = clouds[i];
            
            // Update cloud position with parallax effect
            cloud.x -= cloud.speed * deltaTime * (gameSpeed / 15);
            
            // Remove cloud if off screen
            if (cloud.x + cloud.width < 0) {
                clouds.splice(i, 1);
                continue;
            }
            
            // Draw cloud
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.beginPath();
            
            // Draw fluffy cloud shape
            const segments = cloud.type === 'big' ? 5 : 4;
            const segmentWidth = cloud.width / segments;
            
            for (let j = 0; j < segments; j++) {
                const segmentX = cloud.x + (j * segmentWidth);
                const segmentY = cloud.y + Math.sin(cloudFrame + j) * 3; // Gentle floating
                
                ctx.arc(
                    segmentX + segmentWidth / 2,
                    segmentY,
                    cloud.height / 2,
                    0,
                    Math.PI * 2
                );
            }
            
            ctx.fill();
            
            // Cloud shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
            ctx.beginPath();
            
            for (let j = 0; j < segments; j++) {
                const segmentX = cloud.x + (j * segmentWidth) + 2;
                const segmentY = cloud.y + Math.sin(cloudFrame + j) * 3 + 2;
                
                ctx.arc(
                    segmentX + segmentWidth / 2,
                    segmentY,
                    cloud.height / 2,
                    0,
                    Math.PI * 2
                );
            }
            
            ctx.fill();
        }
        
        // Add new clouds occasionally
        if (clouds.length < 8 && Math.random() < 0.01 * deltaTime) {
            clouds.push({
                x: canvas.width,
                y: Math.random() * 150 + 30,
                width: Math.random() * 80 + 40,
                height: 25,
                speed: Math.random() * 0.3 + 0.2,
                type: Math.random() > 0.5 ? 'big' : 'small'
            });
        }
    }
    
    // Draw sun
    function drawSun() {
        const sunX = canvas.width - 100;
        const sunY = 80;
        const sunRadius = 40;
        const pulse = Math.sin(frameCount * 0.05) * 5;
        
        // Sun glow
        const glowGradient = ctx.createRadialGradient(
            sunX, sunY, sunRadius,
            sunX, sunY, sunRadius + 30 + pulse
        );
        glowGradient.addColorStop(0, 'rgba(255, 158, 0, 0.8)');
        glowGradient.addColorStop(1, 'rgba(255, 158, 0, 0)');
        
        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunRadius + 30 + pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // Sun body
        const sunGradient = ctx.createRadialGradient(
            sunX - 10, sunY - 10, 0,
            sunX, sunY, sunRadius
        );
        sunGradient.addColorStop(0, '#ffffff');
        sunGradient.addColorStop(0.5, '#ffd166');
        sunGradient.addColorStop(1, '#ff9e00');
        
        ctx.fillStyle = sunGradient;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Sun rays
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
        ctx.lineWidth = 3;
        
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            const rayLength = 20 + pulse;
            const startX = sunX + Math.cos(angle) * sunRadius;
            const startY = sunY + Math.sin(angle) * sunRadius;
            const endX = sunX + Math.cos(angle) * (sunRadius + rayLength);
            const endY = sunY + Math.sin(angle) * (sunRadius + rayLength);
            
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
        }
    }
    
    // Draw ground
    function drawGround(deltaTime) {
        // Update ground offset for parallax scrolling
        groundOffset += gameSpeed * deltaTime;
        if (groundOffset > 100) groundOffset = 0;
        
        // Ground with gradient
        const groundGradient = ctx.createLinearGradient(0, ground.y, 0, ground.y + ground.height);
        groundGradient.addColorStop(0, '#7209b7');
        groundGradient.addColorStop(0.5, '#9d4edd');
        groundGradient.addColorStop(1, '#c77dff');
        ctx.fillStyle = groundGradient;
        ctx.fillRect(0, ground.y, canvas.width, ground.height);
        
        // Ground pattern (repeating lines)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        
        for (let x = -groundOffset; x < canvas.width; x += 100) {
            ctx.beginPath();
            ctx.moveTo(x, ground.y);
            ctx.lineTo(x + 50, ground.y + 10);
            ctx.stroke();
        }
        
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(0, ground.y, canvas.width, 5);
    }
    
    // Draw dino with animations
    function drawDino(deltaTime) {
        // Update dino animation frame
        if (!dino.jumping && !dino.ducking) {
            dinoFrameTime += deltaTime;
            if (dinoFrameTime > 5) {
                dinoFrame = (dinoFrame + 1) % dino.maxFrames;
                dinoFrameTime = 0;
            }
        }
        
        // Calculate dino dimensions based on state
        const dinoHeight = dino.ducking ? dino.height * 0.6 : dino.height;
        const dinoY = dino.ducking ? dino.y + dino.height * 0.4 : dino.y;
        
        // Draw dino shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(
            dino.x + dino.width / 2 + 3,
            dinoY + dinoHeight + 5,
            dino.width / 2,
            dinoHeight / 6,
            0, 0, Math.PI * 2
        );
        ctx.fill();
        
        // Draw dino body with gradient
        const bodyGradient = ctx.createLinearGradient(
            dino.x, dinoY,
            dino.x, dinoY + dinoHeight
        );
        bodyGradient.addColorStop(0, dino.color);
        bodyGradient.addColorStop(1, dino.darkColor);
        
        ctx.fillStyle = bodyGradient;
        ctx.fillRect(dino.x, dinoY, dino.width, dinoHeight);
        
        // Draw dino body details
        drawDinoDetails(dino.x, dinoY, dino.width, dinoHeight);
        
        // Draw dino limbs based on animation frame
        drawDinoLimbs(dino.x, dinoY, dino.width, dinoHeight, dinoFrame);
        
        // Draw dino eyes (blinking animation)
        drawDinoEyes(dino.x, dinoY, dino.width, dinoHeight);
        
        // Draw character-specific features
        drawCharacterFeatures(dino.x, dinoY, dino.width, dinoHeight);
    }
    
    // Draw dino body details
    function drawDinoDetails(x, y, width, height) {
        // Body shading
        ctx.fillStyle = dino.darkColor;
        ctx.fillRect(x + width * 0.7, y, width * 0.3, height);
        
        // Belly
        const bellyGradient = ctx.createLinearGradient(
            x, y + height * 0.6,
            x, y + height
        );
        bellyGradient.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
        bellyGradient.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
        
        ctx.fillStyle = bellyGradient;
        ctx.fillRect(x + width * 0.2, y + height * 0.6, width * 0.6, height * 0.4);
    }
    
    // Draw dino limbs with animation
    function drawDinoLimbs(x, y, width, height, frame) {
        if (dino.jumping || dino.ducking) return;
        
        const legHeight = height * 0.3;
        const legWidth = width * 0.15;
        
        // Front legs
        const frontLegY = y + height - legHeight;
        let frontLegX1, frontLegX2;
        
        if (frame === 0) {
            frontLegX1 = x + width * 0.2;
            frontLegX2 = x + width * 0.6;
        } else {
            frontLegX1 = x + width * 0.1;
            frontLegX2 = x + width * 0.5;
        }
        
        // Back legs
        const backLegY = y + height - legHeight * 0.7;
        let backLegX1, backLegX2;
        
        if (frame === 0) {
            backLegX1 = x + width * 0.4;
            backLegX2 = x + width * 0.8;
        } else {
            backLegX1 = x + width * 0.3;
            backLegX2 = x + width * 0.7;
        }
        
        // Draw legs
        ctx.fillStyle = dino.darkColor;
        
        // Front legs
        ctx.fillRect(frontLegX1, frontLegY, legWidth, legHeight);
        ctx.fillRect(frontLegX2, frontLegY, legWidth, legHeight);
        
        // Back legs
        ctx.fillRect(backLegX1, backLegY, legWidth, legHeight);
        ctx.fillRect(backLegX2, backLegY, legWidth, legHeight);
        
        // Feet
        ctx.fillStyle = '#333';
        ctx.fillRect(frontLegX1, frontLegY + legHeight, legWidth, 5);
        ctx.fillRect(frontLegX2, frontLegY + legHeight, legWidth, 5);
        ctx.fillRect(backLegX1, backLegY + legHeight * 0.7, legWidth, 5);
        ctx.fillRect(backLegX2, backLegY + legHeight * 0.7, legWidth, 5);
    }
    
    // Draw dino eyes with blinking animation
    function drawDinoEyes(x, y, width, height) {
        const eyeSize = width * 0.1;
        const leftEyeX = x + width * 0.3;
        const rightEyeX = x + width * 0.7;
        const eyeY = y + height * 0.3;
        
        // Blink every 3 seconds
        const shouldBlink = Math.sin(frameCount * 0.01) > 0.99;
        const eyeHeight = shouldBlink ? 2 : eyeSize;
        
        // Draw eyes
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.ellipse(leftEyeX, eyeY, eyeSize, eyeHeight, 0, 0, Math.PI * 2);
        ctx.ellipse(rightEyeX, eyeY, eyeSize, eyeHeight, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw pupils
        if (!shouldBlink) {
            ctx.fillStyle = '#333';
            ctx.beginPath();
            ctx.arc(leftEyeX, eyeY, eyeSize * 0.5, 0, Math.PI * 2);
            ctx.arc(rightEyeX, eyeY, eyeSize * 0.5, 0, Math.PI * 2);
            ctx.fill();
            
            // Draw eye shine
            ctx.fillStyle = 'white';
            ctx.beginPath();
            ctx.arc(leftEyeX - eyeSize * 0.2, eyeY - eyeSize * 0.2, eyeSize * 0.2, 0, Math.PI * 2);
            ctx.arc(rightEyeX - eyeSize * 0.2, eyeY - eyeSize * 0.2, eyeSize * 0.2, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Draw character-specific features
    function drawCharacterFeatures(x, y, width, height) {
        switch (selectedCharacter) {
            case 'dino':
                drawDinoSpikes(x, y, width, height);
                break;
            case 'robot':
                drawRobotDetails(x, y, width, height);
                break;
            case 'unicorn':
                drawUnicornHorn(x, y, width, height);
                drawUnicornMane(x, y, width, height);
                break;
            case 'ninja':
                drawNinjaMask(x, y, width, height);
                break;
        }
    }
    
    // Draw dino spikes
    function drawDinoSpikes(x, y, width, height) {
        const spikeCount = 5;
        const spikeWidth = width / spikeCount;
        
        ctx.fillStyle = dino.darkColor;
        ctx.beginPath();
        
        for (let i = 0; i < spikeCount; i++) {
            const spikeX = x + i * spikeWidth + spikeWidth / 2;
            const spikeY = y - 5;
            
            ctx.moveTo(spikeX - spikeWidth / 3, y);
            ctx.lineTo(spikeX, spikeY);
            ctx.lineTo(spikeX + spikeWidth / 3, y);
        }
        
        ctx.closePath();
        ctx.fill();
    }
    
    // Draw robot details
    function drawRobotDetails(x, y, width, height) {
        // Robot chest panel
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(x + width * 0.3, y + height * 0.3, width * 0.4, height * 0.4);
        
        // Robot lights
        ctx.fillStyle = '#ff9e00';
        ctx.beginPath();
        ctx.arc(x + width * 0.4, y + height * 0.4, 3, 0, Math.PI * 2);
        ctx.arc(x + width * 0.6, y + height * 0.4, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Antenna
        ctx.strokeStyle = dino.darkColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + width * 0.5, y);
        ctx.lineTo(x + width * 0.5, y - 15);
        ctx.stroke();
        
        ctx.fillStyle = '#ff9e00';
        ctx.beginPath();
        ctx.arc(x + width * 0.5, y - 15, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Draw unicorn horn
    function drawUnicornHorn(x, y, width, height) {
        const hornX = x + width * 0.5;
        const hornY = y - 10;
        
        // Horn gradient
        const hornGradient = ctx.createLinearGradient(
            hornX, hornY,
            hornX, hornY - 30
        );
        hornGradient.addColorStop(0, '#ffd166');
        hornGradient.addColorStop(1, '#ffffff');
        
        ctx.fillStyle = hornGradient;
        ctx.beginPath();
        ctx.moveTo(hornX - 5, hornY);
        ctx.lineTo(hornX, hornY - 30);
        ctx.lineTo(hornX + 5, hornY);
        ctx.closePath();
        ctx.fill();
        
        // Horn spiral
        ctx.strokeStyle = '#ff9e00';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
            const angle = i * Math.PI;
            const spiralX = hornX + Math.cos(angle) * 3;
            const spiralY = hornY - 5 - i * 8;
            if (i === 0) ctx.moveTo(spiralX, spiralY);
            else ctx.lineTo(spiralX, spiralY);
        }
        ctx.stroke();
    }
    
    // Draw unicorn mane
    function drawUnicornMane(x, y, width, height) {
        const maneColors = ['#ff9e00', '#ffd166', '#ffffff', '#ff9e00'];
        
        for (let i = 0; i < 4; i++) {
            const maneX = x + width * 0.7 + i * 3;
            const maneStartY = y + height * 0.2;
            const maneEndY = y + height * 0.6;
            
            ctx.strokeStyle = maneColors[i];
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(maneX, maneStartY);
            ctx.quadraticCurveTo(maneX + 10, (maneStartY + maneEndY) / 2, maneX, maneEndY);
            ctx.stroke();
        }
    }
    
    // Draw ninja mask
    function drawNinjaMask(x, y, width, height) {
        // Mask
        ctx.fillStyle = '#333';
        ctx.fillRect(x + width * 0.2, y + height * 0.1, width * 0.6, height * 0.3);
        
        // Eye slit
        ctx.fillStyle = '#ff6b6b';
        ctx.fillRect(x + width * 0.35, y + height * 0.15, width * 0.3, 3);
        
        // Headband knot
        ctx.fillStyle = '#e63946';
        ctx.beginPath();
        ctx.arc(x + width * 0.8, y + height * 0.05, 8, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Draw obstacles with animations
    function drawObstacles(deltaTime) {
        birdFrame += deltaTime * 0.3;
        
        for (let obstacle of obstacles) {
            // Update obstacle position
            obstacle.x -= gameSpeed * deltaTime;
            
            // Draw obstacle based on type
            switch (obstacle.type) {
                case 'cactus':
                    drawCactus(obstacle);
                    break;
                case 'bird':
                    drawBird(obstacle);
                    break;
                case 'alien':
                    drawAlien(obstacle);
                    break;
            }
            
            // Draw obstacle shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.ellipse(
                obstacle.x + obstacle.width / 2 + 2,
                obstacle.y + obstacle.height + 3,
                obstacle.width / 2,
                obstacle.height / 6,
                0, 0, Math.PI * 2
            );
            ctx.fill();
        }
    }
    
    // Draw cactus
    function drawCactus(cactus) {
        // Cactus main body
        const cactusGradient = ctx.createLinearGradient(
            cactus.x, cactus.y,
            cactus.x, cactus.y + cactus.height
        );
        cactusGradient.addColorStop(0, cactus.color);
        cactusGradient.addColorStop(1, cactus.darkColor);
        
        ctx.fillStyle = cactusGradient;
        ctx.fillRect(cactus.x, cactus.y, cactus.width, cactus.height);
        
        // Cactus details
        ctx.fillStyle = '#1d6b5e';
        
        // Cactus ridges
        for (let i = 0; i < 3; i++) {
            const ridgeY = cactus.y + i * (cactus.height / 3) + 5;
            ctx.fillRect(cactus.x - 3, ridgeY, cactus.width + 6, 3);
        }
        
        // Cactus arms based on variant
        if (cactus.variant === 'medium' || cactus.variant === 'large') {
            // Left arm
            ctx.fillRect(cactus.x - 15, cactus.y + cactus.height * 0.3, 15, 8);
            // Right arm
            ctx.fillRect(cactus.x + cactus.width, cactus.y + cactus.height * 0.6, 15, 8);
        }
        
        if (cactus.variant === 'large') {
            // Additional arms
            ctx.fillRect(cactus.x - 10, cactus.y + cactus.height * 0.7, 10, 8);
            ctx.fillRect(cactus.x + cactus.width, cactus.y + cactus.height * 0.2, 10, 8);
        }
        
        // Cactus spikes
        ctx.strokeStyle = '#1d6b5e';
        ctx.lineWidth = 1;
        
        for (let i = 0; i < 5; i++) {
            const spikeY = cactus.y + i * (cactus.height / 5) + 10;
            
            // Left spikes
            ctx.beginPath();
            ctx.moveTo(cactus.x, spikeY);
            ctx.lineTo(cactus.x - 5, spikeY);
            ctx.stroke();
            
            // Right spikes
            ctx.beginPath();
            ctx.moveTo(cactus.x + cactus.width, spikeY);
            ctx.lineTo(cactus.x + cactus.width + 5, spikeY);
            ctx.stroke();
        }
    }
    
    // Draw bird with flapping animation
    function drawBird(bird) {
        // Calculate wing position based on animation
        const wingFlap = Math.sin(birdFrame) * 5;
        const wingY = bird.y + bird.height / 2 + wingFlap;
        
        // Bird body
        const birdGradient = ctx.createRadialGradient(
            bird.x + bird.width / 2, bird.y + bird.height / 2, 0,
            bird.x + bird.width / 2, bird.y + bird.height / 2, bird.width / 2
        );
        birdGradient.addColorStop(0, bird.color);
        birdGradient.addColorStop(1, bird.darkColor);
        
        ctx.fillStyle = birdGradient;
        ctx.beginPath();
        ctx.ellipse(
            bird.x + bird.width / 2,
            bird.y + bird.height / 2,
            bird.width / 2,
            bird.height / 2,
            0, 0, Math.PI * 2
        );
        ctx.fill();
        
        // Bird wings
        ctx.fillStyle = bird.darkColor;
        ctx.beginPath();
        ctx.ellipse(
            bird.x + bird.width / 2,
            wingY,
            bird.width / 3,
            bird.height / 3,
            0, 0, Math.PI * 2
        );
        ctx.fill();
        
        // Bird eye
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(bird.x + bird.width * 0.7, bird.y + bird.height * 0.4, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(bird.x + bird.width * 0.7, bird.y + bird.height * 0.4, 1.5, 0, Math.PI * 2);
        ctx.fill();
        
        // Bird beak
        ctx.fillStyle = '#ff9e00';
        ctx.beginPath();
        ctx.moveTo(bird.x + bird.width, bird.y + bird.height / 2);
        ctx.lineTo(bird.x + bird.width + 8, bird.y + bird.height / 2);
        ctx.lineTo(bird.x + bird.width, bird.y + bird.height / 2 + 4);
        ctx.closePath();
        ctx.fill();
    }
    
    // Draw alien
    function drawAlien(alien) {
        // Alien body
        const alienGradient = ctx.createRadialGradient(
            alien.x + alien.width / 2, alien.y + alien.height / 2, 0,
            alien.x + alien.width / 2, alien.y + alien.height / 2, alien.width / 2
        );
        alienGradient.addColorStop(0, alien.color);
        alienGradient.addColorStop(1, alien.darkColor);
        
        ctx.fillStyle = alienGradient;
        ctx.beginPath();
        ctx.arc(
            alien.x + alien.width / 2,
            alien.y + alien.height / 2,
            alien.width / 2,
            0, Math.PI * 2
        );
        ctx.fill();
        
        // Alien antenna
        ctx.strokeStyle = alien.darkColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(alien.x + alien.width / 2, alien.y);
        ctx.lineTo(alien.x + alien.width / 2, alien.y - 10);
        ctx.stroke();
        
        ctx.fillStyle = '#4cc9f0';
        ctx.beginPath();
        ctx.arc(alien.x + alien.width / 2, alien.y - 10, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Alien eyes
        ctx.fillStyle = '#4cc9f0';
        ctx.beginPath();
        ctx.arc(alien.x + alien.width * 0.3, alien.y + alien.height * 0.4, 4, 0, Math.PI * 2);
        ctx.arc(alien.x + alien.width * 0.7, alien.y + alien.height * 0.4, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Alien mouth
        ctx.strokeStyle = '#4cc9f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
            alien.x + alien.width / 2,
            alien.y + alien.height * 0.7,
            6,
            0, Math.PI
        );
        ctx.stroke();
    }
    
    // Draw coins with animation
    function drawCoins(deltaTime) {
        coinFrame += deltaTime * 0.2;
        
        for (let coin of coins) {
            // Update coin position
            coin.x -= gameSpeed * deltaTime;
            
            // Calculate coin properties
            const coinSize = 20;
            const coinX = coin.x;
            const coinY = coin.y + Math.sin(coinFrame + coin.x * 0.01) * 5; // Floating animation
            const rotation = coinFrame * 0.5;
            
            // Coin glow
            const glowSize = coinSize + 10 + Math.sin(coinFrame * 2) * 3;
            const glowGradient = ctx.createRadialGradient(
                coinX + coinSize / 2, coinY + coinSize / 2, 0,
                coinX + coinSize / 2, coinY + coinSize / 2, glowSize
            );
            glowGradient.addColorStop(0, 'rgba(255, 209, 102, 0.6)');
            glowGradient.addColorStop(1, 'rgba(255, 209, 102, 0)');
            
            ctx.fillStyle = glowGradient;
            ctx.beginPath();
            ctx.arc(coinX + coinSize / 2, coinY + coinSize / 2, glowSize, 0, Math.PI * 2);
            ctx.fill();
            
            // Save context for rotation
            ctx.save();
            ctx.translate(coinX + coinSize / 2, coinY + coinSize / 2);
            ctx.rotate(rotation);
            
            // Coin body with gradient
            const coinGradient = ctx.createRadialGradient(
                0, 0, 0,
                0, 0, coinSize / 2
            );
            coinGradient.addColorStop(0, '#ffffff');
            coinGradient.addColorStop(0.3, '#ffd166');
            coinGradient.addColorStop(1, '#ff9e00');
            
            ctx.fillStyle = coinGradient;
            ctx.beginPath();
            ctx.arc(0, 0, coinSize / 2, 0, Math.PI * 2);
            ctx.fill();
            
            // Coin edge
            ctx.strokeStyle = '#ff9e00';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // Coin design (dollar sign)
            ctx.fillStyle = '#ff9e00';
            ctx.font = 'bold 14px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', 0, 0);
            
            // Restore context
            ctx.restore();
            
            // Coin shine (animated)
            const shineAngle = coinFrame * 2;
            const shineX = Math.cos(shineAngle) * (coinSize / 4);
            const shineY = Math.sin(shineAngle) * (coinSize / 4);
            
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.beginPath();
            ctx.arc(coinX + coinSize / 2 + shineX, coinY + coinSize / 2 + shineY, coinSize / 6, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Draw particles
    function drawParticles(deltaTime) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const particle = particles[i];
            
            // Update particle
            particle.x += particle.vx * deltaTime;
            particle.y += particle.vy * deltaTime;
            particle.vy += 0.1 * deltaTime; // Gravity
            particle.life -= deltaTime;
            
            // Remove dead particles
            if (particle.life <= 0) {
                particles.splice(i, 1);
                continue;
            }
            
            // Draw particle
            const alpha = particle.life / 50;
            ctx.fillStyle = `rgba(${particle.color}, ${alpha})`;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Draw power-ups
    function drawPowerUps(deltaTime) {
        // Not implemented in this version
    }
    
    // Draw game info on canvas
    function drawGameInfo() {
        // Score in top-right corner
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(canvas.width - 200, 10, 190, 100);
        
        ctx.fillStyle = 'white';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'right';
        ctx.fillText(`SCORE: ${score}`, canvas.width - 20, 35);
        ctx.fillText(`DISTANCE: ${Math.floor(distance)}m`, canvas.width - 20, 60);
        ctx.fillText(`SPEED: ${speed.toFixed(1)}x`, canvas.width - 20, 85);
        ctx.fillText(`COINS: ${coinsCollected}`, canvas.width - 20, 110);
        
        // Character name
        ctx.fillStyle = dino.color;
        ctx.font = 'italic bold 14px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(selectedCharacter.toUpperCase(), 20, 30);
        
        // Speed indicator
        const speedBarWidth = 150;
        const speedBarHeight = 10;
        const speedBarX = 20;
        const speedBarY = 50;
        const speedPercentage = Math.min(speed / 5, 1);
        
        // Speed bar background
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(speedBarX, speedBarY, speedBarWidth, speedBarHeight);
        
        // Speed bar fill
        const speedGradient = ctx.createLinearGradient(
            speedBarX, speedBarY,
            speedBarX + speedBarWidth, speedBarY
        );
        speedGradient.addColorStop(0, '#2ecc71');
        speedGradient.addColorStop(0.5, '#f39c12');
        speedGradient.addColorStop(1, '#e74c3c');
        
        ctx.fillStyle = speedGradient;
        ctx.fillRect(speedBarX, speedBarY, speedBarWidth * speedPercentage, speedBarHeight);
        
        // Speed bar border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(speedBarX, speedBarY, speedBarWidth, speedBarHeight);
    }
    
    // Update game state
    function update(timestamp) {
        if (!gameRunning || gamePaused) return;
        
        const deltaTime = timestamp ? (timestamp - lastTime) / 16.67 : 1;
        lastTime = timestamp;
        
        // Update distance and speed
        distance += (gameSpeed / 10) * deltaTime;
        speed = 1 + Math.floor(distance / 100) * 0.1;
        gameSpeed = 5 * characterProps[selectedCharacter].speedMultiplier * speed;
        
        // Update background offset for parallax
        backgroundOffset += gameSpeed * deltaTime * 0.1;
        
        // Update dino
        updateDino(deltaTime);
        
        // Update obstacles
        updateObstacles(deltaTime);
        
        // Update coins
        updateCoins(deltaTime);
        
        // Update particles
        updateParticles(deltaTime);
        
        // Generate new obstacles
        if (Math.random() < 0.02 * speed * deltaTime) {
            generateObstacle();
        }
        
        // Generate new coins
        if (Math.random() < 0.01 * deltaTime) {
            generateCoin();
        }
        
        // Check collisions
        checkCollisions();
        
        // Update UI
        updateUI();
    }
    
    // Update dino
    function updateDino(deltaTime) {
        // Apply gravity if jumping
        if (dino.jumping) {
            dino.y -= dino.jumpVelocity * deltaTime;
            dino.jumpVelocity -= dino.gravity * deltaTime;
            
            // Create jump particles
            if (frameCount % 3 === 0) {
                particles.push({
                    x: dino.x + dino.width / 2,
                    y: dino.y + dino.height,
                    vx: (Math.random() - 0.5) * 2,
                    vy: Math.random() * -2,
                    size: Math.random() * 3 + 1,
                    color: '255, 209, 102',
                    life: 30
                });
            }
            
            // If dino hits the ground
            if (dino.y >= canvas.height - 120) {
                dino.y = canvas.height - 120;
                dino.jumping = false;
                dino.jumpVelocity = 0;
                
                // Create landing particles
                for (let i = 0; i < 10; i++) {
                    particles.push({
                        x: dino.x + dino.width / 2,
                        y: dino.y + dino.height,
                        vx: (Math.random() - 0.5) * 4,
                        vy: Math.random() * -3,
                        size: Math.random() * 4 + 2,
                        color: '128, 128, 128',
                        life: 40
                    });
                }
            }
        }
        
        // Apply ducking
        if (dino.ducking && !dino.jumping) {
            dino.height = 80 * 0.6;
        } else {
            dino.height = 80;
        }
    }
    
    // Update obstacles
    function updateObstacles(deltaTime) {
        for (let i = obstacles.length - 1; i >= 0; i--) {
            const obstacle = obstacles[i];
            
            // Move obstacle
            obstacle.x -= gameSpeed * deltaTime;
            
            // If obstacle is off screen, remove it
            if (obstacle.x + obstacle.width < 0) {
                obstacles.splice(i, 1);
            }
        }
    }
    
    // Update coins
    function updateCoins(deltaTime) {
        for (let i = coins.length - 1; i >= 0; i--) {
            const coin = coins[i];
            
            // Move coin
            coin.x -= gameSpeed * deltaTime;
            
            // If coin is off screen, remove it
            if (coin.x + 20 < 0) {
                coins.splice(i, 1);
            }
        }
    }
    
    // Update particles
    function updateParticles(deltaTime) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const particle = particles[i];
            
            // Update particle
            particle.x += particle.vx * deltaTime;
            particle.y += particle.vy * deltaTime;
            particle.vy += 0.1 * deltaTime; // Gravity
            particle.life -= deltaTime;
            
            // Remove dead particles
            if (particle.life <= 0) {
                particles.splice(i, 1);
            }
        }
    }
    
    // Generate a new obstacle
    function generateObstacle() {
        // Ensure minimum distance between obstacles
        if (obstacles.length > 0) {
            const lastObstacle = obstacles[obstacles.length - 1];
            if (canvas.width - lastObstacle.x < 300) return;
        }
        
        const typeIndex = Math.floor(Math.random() * obstacleTypes.length);
        const obstacleType = obstacleTypes[typeIndex];
        
        let y = ground.y - obstacleType.height;
        
        // Adjust y for flying obstacles
        if (obstacleType.yOffset) {
            y = ground.y - obstacleType.yOffset;
        }
        
        obstacles.push({
            x: canvas.width,
            y: y,
            width: obstacleType.width,
            height: obstacleType.height,
            color: obstacleType.color,
            darkColor: obstacleType.darkColor,
            type: obstacleType.type,
            variant: obstacleType.variant
        });
    }
    
    // Generate a new coin
    function generateCoin() {
        // Ensure minimum distance between coins
        if (coins.length > 0) {
            const lastCoin = coins[coins.length - 1];
            if (canvas.width - lastCoin.x < 150) return;
        }
        
        const y = ground.y - 100 - Math.random() * 100;
        
        coins.push({
            x: canvas.width,
            y: y,
            size: 20
        });
    }
    
    // Check collisions
    function checkCollisions() {
        // Dino collision box (adjusted for ducking)
        const dinoBox = {
            x: dino.x + 10,
            y: dino.ducking ? dino.y + 30 : dino.y + 10,
            width: dino.width - 20,
            height: dino.ducking ? dino.height - 30 : dino.height - 20
        };
        
        // Check obstacle collisions
        for (let i = obstacles.length - 1; i >= 0; i--) {
            const obstacle = obstacles[i];
            
            // Obstacle collision box
            const obstacleBox = {
                x: obstacle.x + 5,
                y: obstacle.y + 5,
                width: obstacle.width - 10,
                height: obstacle.height - 10
            };
            
            // Check collision
            if (rectCollision(dinoBox, obstacleBox)) {
                // Create collision particles
                for (let j = 0; j < 20; j++) {
                    particles.push({
                        x: obstacle.x + obstacle.width / 2,
                        y: obstacle.y + obstacle.height / 2,
                        vx: (Math.random() - 0.5) * 10,
                        vy: (Math.random() - 0.5) * 10,
                        size: Math.random() * 5 + 2,
                        color: '255, 107, 107',
                        life: 50
                    });
                }
                
                gameOver();
                return;
            }
        }
        
        // Check coin collisions
        for (let i = coins.length - 1; i >= 0; i--) {
            const coin = coins[i];
            
            // Coin collision box (circle)
            const coinCenterX = coin.x + coin.size / 2;
            const coinCenterY = coin.y + coin.size / 2 + Math.sin(coinFrame + coin.x * 0.01) * 5;
            const coinRadius = coin.size / 2;
            
            // Find closest point on dino to coin center
            const closestX = Math.max(dinoBox.x, Math.min(coinCenterX, dinoBox.x + dinoBox.width));
            const closestY = Math.max(dinoBox.y, Math.min(coinCenterY, dinoBox.y + dinoBox.height));
            
            // Calculate distance
            const distanceX = coinCenterX - closestX;
            const distanceY = coinCenterY - closestY;
            const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
            
            // If distance is less than radius, collision
            if (distance < coinRadius) {
                // Collect coin
                coins.splice(i, 1);
                score += 100 * speed;
                coinsCollected++;
                
                // Create coin collection particles
                for (let j = 0; j < 15; j++) {
                    particles.push({
                        x: coinCenterX,
                        y: coinCenterY,
                        vx: (Math.random() - 0.5) * 6,
                        vy: (Math.random() - 0.5) * 6,
                        size: Math.random() * 3 + 1,
                        color: '255, 209, 102',
                        life: 40
                    });
                }
                
                // Update stats
                stats.totalCoins++;
                localStorage.setItem('dinoTotalCoins', stats.totalCoins);
                
                // Play sound if enabled
                if (soundEnabled) {
                    playCoinSound();
                }
            }
        }
    }
    
    // Rectangle collision detection
    function rectCollision(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width &&
               rect1.x + rect1.width > rect2.x &&
               rect1.y < rect2.y + rect2.height &&
               rect1.y + rect1.height > rect2.y;
    }
    
    // Dino jump
    function dinoJump() {
        if (!dino.jumping && !dino.ducking) {
            dino.jumping = true;
            dino.jumpVelocity = dino.jumpPower;
            
            // Update stats
            stats.totalJumps++;
            localStorage.setItem('dinoTotalJumps', stats.totalJumps);
            totalJumpsElement.textContent = stats.totalJumps;
            
            // Create jump particles
            for (let i = 0; i < 10; i++) {
                particles.push({
                    x: dino.x + dino.width / 2,
                    y: dino.y + dino.height,
                    vx: (Math.random() - 0.5) * 3,
                    vy: Math.random() * -2,
                    size: Math.random() * 3 + 1,
                    color: '76, 201, 240',
                    life: 30
                });
            }
            
            // Play sound if enabled
            if (soundEnabled) {
                playJumpSound();
            }
        }
    }
    
    // Dino duck
    function dinoDuck(isDucking) {
        if (!dino.jumping) {
            dino.ducking = isDucking;
        }
    }
    
    // Game over
    function gameOver() {
        gameRunning = false;
        
        // Update stats
        stats.totalGames++;
        localStorage.setItem('dinoTotalGames', stats.totalGames);
        
        // Update best distance
        if (distance > stats.bestDistance) {
            stats.bestDistance = Math.floor(distance);
            localStorage.setItem('dinoBestDistance', stats.bestDistance);
        }
        
        // Update high score
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('dinoHighScore', highScore);
        }
        
        // Update final scores
        finalDistanceElement.textContent = Math.floor(distance);
        finalScoreElement.textContent = score;
        finalSpeedElement.textContent = speed.toFixed(1);
        
        // Update UI
        updateUI();
        
        // Show game over screen
        showScreen('gameOver');
    }
    
    // Update UI
    function updateUI() {
        scoreElement.textContent = score;
        highScoreElement.textContent = highScore;
        speedElement.textContent = speed.toFixed(1);
        distanceElement.textContent = Math.floor(distance);
        totalGamesElement.textContent = stats.totalGames;
        totalJumpsElement.textContent = stats.totalJumps;
        totalCoinsElement.textContent = stats.totalCoins;
        bestDistanceElement.textContent = stats.bestDistance;
        
        // Update HUD
        hudScoreElement.textContent = score;
        hudDistanceElement.textContent = Math.floor(distance);
        hudSpeedElement.textContent = speed.toFixed(1);
        hudCoinsElement.textContent = coinsCollected;
    }
    
    // Show screen
    function showScreen(screen) {
        // Reset visibility + animation classes
        startScreen.style.display = 'none';
        gameOverScreen.style.display = 'none';
        startScreen.classList.remove('show');
        gameOverScreen.classList.remove('show');

        switch (screen) {
            case 'start':
                startScreen.style.display = 'flex';
                // Force reflow so CSS animations can restart reliably
                void startScreen.offsetWidth;
                startScreen.classList.add('show');
                break;
            case 'gameOver':
                gameOverScreen.style.display = 'flex';
                void gameOverScreen.offsetWidth;
                gameOverScreen.classList.add('show');
                break;
            default:
                // none
                break;
        }
    }
    
    // Start game
    function startGame() {
        gameRunning = true;
        gamePaused = false;
        showScreen('none');

        // Reset lastTime for delta calculations
        lastTime = performance.now();

        // Use a single RAF loop to keep animation timing consistent
        function loop(timestamp) {
            if (!gameRunning) return;
            if (!gamePaused) {
                update(timestamp);
                draw(timestamp);
            }
            requestAnimationFrame(loop);
        }

        requestAnimationFrame(loop);
    }
    
    // Pause game
    function pauseGame() {
        if (!gameRunning) return;
        
        gamePaused = !gamePaused;
        
        if (gamePaused) {
            pauseBtn.innerHTML = '<i class="fas fa-play"></i> Resume';
        } else {
            pauseBtn.innerHTML = '<i class="fas fa-pause"></i> Pause';
            // Reset delta so we don't jump after pause
            lastTime = performance.now();
        }
    }
    
    // Toggle sound
    function toggleSound() {
        soundEnabled = !soundEnabled;
        
        if (soundEnabled) {
            soundBtn.innerHTML = '<i class="fas fa-volume-up"></i> Sound';
        } else {
            soundBtn.innerHTML = '<i class="fas fa-volume-mute"></i> Sound';
        }
    }
    
    // Toggle fullscreen
    function toggleFullscreen() {
        const container = document.querySelector('.game-container');
        
        if (!isFullscreen) {
            if (container.requestFullscreen) {
                container.requestFullscreen();
            } else if (container.webkitRequestFullscreen) {
                container.webkitRequestFullscreen();
            } else if (container.msRequestFullscreen) {
                container.msRequestFullscreen();
            }
            fullscreenBtn.innerHTML = '<i class="fas fa-compress"></i> Exit Fullscreen';
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
            fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i> Fullscreen';
        }
        
        isFullscreen = !isFullscreen;
    }
    
    // Change character
    function changeCharacter(char) {
        selectedCharacter = char;
        
        // Update UI
        characterButtons.forEach(btn => {
            if (btn.dataset.char === char) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // Update dino properties
        dino.color = characterProps[char].color;
        dino.darkColor = characterProps[char].darkColor;
        dino.jumpPower = characterProps[char].jumpPower;
        
        // Reset game for new character
        initGame();
    }
    
    // Share score
    function shareScore() {
        const shareText = `I scored ${score} points and ran ${Math.floor(distance)}m in Dino Runner! Can you beat my score?`;
        
        if (navigator.share) {
            navigator.share({
                title: 'Dino Runner Score',
                text: shareText,
                url: window.location.href
            });
        } else {
            // Fallback: copy to clipboard
            navigator.clipboard.writeText(shareText).then(() => {
                alert('Score copied to clipboard! Share it with your friends.');
            });
        }
    }
    
    // Sound functions
    function playJumpSound() {
        // Create a simple jump sound using Web Audio API
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.3);
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.3);
        } catch (e) {
            console.log('Audio not supported');
        }
    }
    
    function playCoinSound() {
        // Create a simple coin sound
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(1200, audioContext.currentTime + 0.1);
            
            gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.2);
        } catch (e) {
            console.log('Audio not supported');
        }
    }
    
    // Keyboard controls
    document.addEventListener('keydown', function(e) {
        if (!gameRunning && e.key === ' ') {
            startGame();
            return;
        }
        
        if (!gameRunning) return;
        
        switch(e.key) {
            case ' ':
            case 'ArrowUp':
                dinoJump();
                e.preventDefault();
                break;
            case 'ArrowDown':
                dinoDuck(true);
                e.preventDefault();
                break;
            case 'p':
            case 'P':
                pauseGame();
                e.preventDefault();
                break;
            case 'Escape':
                if (gamePaused) pauseGame();
                break;
        }
    });
    
    document.addEventListener('keyup', function(e) {
        if (!gameRunning) return;
        
        if (e.key === 'ArrowDown') {
            dinoDuck(false);
            e.preventDefault();
        }
    });
    
    // Mouse and touch controls
    canvas.addEventListener('click', function(e) {
        if (!gameRunning) {
            startGame();
            return;
        }
        
        dinoJump();
    });
    
    canvas.addEventListener('touchstart', function(e) {
        if (!gameRunning) {
            startGame();
            return;
        }
        
        const touchY = e.touches[0].clientY;
        const canvasRect = canvas.getBoundingClientRect();
        const relativeY = touchY - canvasRect.top;
        
        // If touch is in lower 2/3 of canvas, jump
        if (relativeY > canvas.height / 3) {
            dinoJump();
        }
        
        e.preventDefault();
    });
    
    canvas.addEventListener('touchmove', function(e) {
        if (!gameRunning) return;
        
        const touchY = e.touches[0].clientY;
        const canvasRect = canvas.getBoundingClientRect();
        const relativeY = touchY - canvasRect.top;
        
        // Duck if touch moves to top of canvas
        dinoDuck(relativeY < canvas.height / 3);
        
        e.preventDefault();
    });
    
    canvas.addEventListener('touchend', function(e) {
        if (!gameRunning) return;
        
        dinoDuck(false);
        e.preventDefault();
    });
    
    // Event listeners
    startGameBtn.addEventListener('click', startGame);
    restartBtn.addEventListener('click', function() {
        initGame();
        startGame();
    });
    
    menuBtn.addEventListener('click', initGame);
    pauseBtn.addEventListener('click', pauseGame);
    soundBtn.addEventListener('click', toggleSound);
    fullscreenBtn.addEventListener('click', toggleFullscreen);
    shareBtn.addEventListener('click', shareScore);
    
    characterButtons.forEach(btn => {
        btn.addEventListener('click', () => changeCharacter(btn.dataset.char));
    });
    
    // Fullscreen change listener
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('msfullscreenchange', handleFullscreenChange);
    
    function handleFullscreenChange() {
        isFullscreen = !!(document.fullscreenElement || 
                         document.webkitFullscreenElement || 
                         document.msFullscreenElement);
        
        fullscreenBtn.innerHTML = isFullscreen ? 
            '<i class="fas fa-compress"></i> Exit Fullscreen' : 
            '<i class="fas fa-expand"></i> Fullscreen';
    }
    
    // Initialize the game on load
    initGame();
    updateUI();
    
    // Preload sprites
    function preloadSprites() {
        // This function would preload any external sprite images
        // For now, we're using SVG data URLs embedded in CSS
        console.log('Sprites preloaded');
    }
    
    // Start preloading
    preloadSprites();
});