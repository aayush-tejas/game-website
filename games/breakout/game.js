// games/breakout/game.js
document.addEventListener('DOMContentLoaded', function() {
    // Game elements
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');
    const livesElement = document.getElementById('lives');
    const highScoreElement = document.getElementById('high-score');
    const totalBricksElement = document.getElementById('total-bricks');
    const highestLevelElement = document.getElementById('highest-level');
    const totalGamesElement = document.getElementById('total-games');
    const finalScoreElement = document.getElementById('final-score');
    const levelScoreElement = document.getElementById('level-score');
    
    // Overlay screens
    const startScreen = document.getElementById('start-screen');
    const gameOverScreen = document.getElementById('game-over-screen');
    const levelCompleteScreen = document.getElementById('level-complete-screen');
    
    // Buttons
    const startGameBtn = document.getElementById('start-game-btn');
    const restartBtn = document.getElementById('restart-btn');
    const menuBtn = document.getElementById('menu-btn');
    const nextLevelBtn = document.getElementById('next-level-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const soundBtn = document.getElementById('sound-btn');
    const levelButtons = document.querySelectorAll('.level-btn');
    
    // Game variables
    let gameRunning = false;
    let gamePaused = false;
    let soundEnabled = true;
    let currentLevel = 1;
    let score = 0;
    let highScore = localStorage.getItem('breakoutHighScore') ? parseInt(localStorage.getItem('breakoutHighScore')) : 0;
    let lives = 3;
    let totalBricks = 0;
    let highestLevel = localStorage.getItem('breakoutHighestLevel') ? parseInt(localStorage.getItem('breakoutHighestLevel')) : 1;
    let gamesPlayed = localStorage.getItem('breakoutGamesPlayed') ? parseInt(localStorage.getItem('breakoutGamesPlayed')) : 0;
    
    // Game objects
    let paddle = {
        x: canvas.width / 2 - 60,
        y: canvas.height - 20,
        width: 120,
        height: 12,
        speed: 8,
        color: '#4cc9f0'
    };
    
    let ball = {
        x: canvas.width / 2,
        y: canvas.height - 35,
        radius: 10,
        speed: 5,
        dx: 5,
        dy: -5,
        color: '#f72585'
    };
    
    let bricks = [];
    const brickRowCount = 8;
    const brickColumnCount = 10;
    const brickWidth = 70;
    const brickHeight = 20;
    const brickPadding = 5;
    const brickOffsetTop = 60;
    const brickOffsetLeft = 20;
    
    // Brick colors by row (from top to bottom)
    const brickColors = ['#4361ee', '#3a0ca3', '#7209b7', '#f72585'];
    
    // Power-ups
    let powerUps = [];
    let activePowerUps = {
        doublePoints: false,
        widePaddle: false,
        extraLife: false
    };
    
    // Initialize the game
    function initGame() {
        // Reset game objects
        paddle = {
            x: canvas.width / 2 - 60,
            y: canvas.height - 20,
            width: 120,
            height: 12,
            speed: 8,
            color: '#4cc9f0'
        };
        
        ball = {
            x: canvas.width / 2,
            y: canvas.height - 35,
            radius: 10,
            speed: 5,
            dx: 5,
            dy: -5,
            color: '#f72585'
        };
        
        // Create bricks for current level
        createBricks();
        
        // Reset power-ups
        powerUps = [];
        activePowerUps = {
            doublePoints: false,
            widePaddle: false,
            extraLife: false
        };
        
        // Update UI
        score = 0;
        lives = 3;
        updateUI();
        
        // Show start screen
        showScreen('start');
    }
    
    // Create bricks based on level
    function createBricks() {
        bricks = [];
        
        // Different brick patterns for different levels
        for (let c = 0; c < brickColumnCount; c++) {
            bricks[c] = [];
            for (let r = 0; r < brickRowCount; r++) {
                // Calculate brick position
                const brickX = c * (brickWidth + brickPadding) + brickOffsetLeft;
                const brickY = r * (brickHeight + brickPadding) + brickOffsetTop;
                
                // Determine if brick should be present based on level pattern
                let present = true;
                
                // Level 1: Full grid
                // Level 2: Checkerboard pattern
                if (currentLevel === 2) {
                    present = (r + c) % 2 === 0;
                }
                // Level 3: Pyramid pattern
                else if (currentLevel === 3) {
                    const middle = Math.floor(brickColumnCount / 2);
                    present = c >= middle - r && c <= middle + r && r < 5;
                }
                
                // Determine brick strength and color based on row
                const strength = r < 2 ? 2 : 1; // Top rows are stronger
                const color = brickColors[r % brickColors.length];
                
                bricks[c][r] = {
                    x: brickX,
                    y: brickY,
                    width: brickWidth,
                    height: brickHeight,
                    color: color,
                    strength: strength,
                    present: present,
                    points: strength * 10
                };
            }
        }
    }
    
    // Draw game objects
    function draw() {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw background
        drawBackground();
        
        // Draw paddle
        drawPaddle();
        
        // Draw ball
        drawBall();
        
        // Draw bricks
        drawBricks();
        
        // Draw power-ups
        drawPowerUps();
        
        // Draw active power-up indicators
        drawPowerUpIndicators();
    }
    
    // Draw background
    function drawBackground() {
        // Gradient background
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#0d1b2a');
        gradient.addColorStop(1, '#1b263b');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw grid lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        
        // Vertical lines
        for (let x = 0; x <= canvas.width; x += 50) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        
        // Horizontal lines
        for (let y = 0; y <= canvas.height; y += 50) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    }
    
    // Draw paddle
    function drawPaddle() {
        // Paddle shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 5;
        
        // Paddle with gradient
        const gradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x, paddle.y + paddle.height);
        gradient.addColorStop(0, '#4cc9f0');
        gradient.addColorStop(1, '#3a86ff');
        ctx.fillStyle = gradient;
        ctx.fillRect(paddle.x, paddle.y, paddle.width, paddle.height);
        
        // Paddle border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(paddle.x, paddle.y, paddle.width, paddle.height);
        
        // Reset shadow
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
    }
    
    // Draw ball
    function drawBall() {
        // Ball shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 5;
        
        // Ball with gradient
        const gradient = ctx.createRadialGradient(
            ball.x, ball.y, 0,
            ball.x, ball.y, ball.radius
        );
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(0.5, '#f72585');
        gradient.addColorStop(1, '#b5179e');
        
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // Ball border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Reset shadow
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
    }
    
    // Draw bricks
    function drawBricks() {
        for (let c = 0; c < brickColumnCount; c++) {
            for (let r = 0; r < brickRowCount; r++) {
                const brick = bricks[c][r];
                
                if (brick.present) {
                    // Brick shadow
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
                    ctx.shadowBlur = 5;
                    ctx.shadowOffsetX = 0;
                    ctx.shadowOffsetY = 3;
                    
                    // Brick with gradient
                    const gradient = ctx.createLinearGradient(
                        brick.x, brick.y,
                        brick.x, brick.y + brick.height
                    );
                    gradient.addColorStop(0, lightenColor(brick.color, 30));
                    gradient.addColorStop(1, brick.color);
                    
                    ctx.fillStyle = gradient;
                    ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
                    
                    // Brick border
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(brick.x, brick.y, brick.width, brick.height);
                    
                    // Draw strength indicator for strong bricks
                    if (brick.strength > 1) {
                        ctx.fillStyle = '#ffffff';
                        ctx.font = 'bold 12px Arial';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(
                            brick.strength.toString(),
                            brick.x + brick.width / 2,
                            brick.y + brick.height / 2
                        );
                    }
                    
                    // Reset shadow
                    ctx.shadowColor = 'transparent';
                    ctx.shadowBlur = 0;
                    ctx.shadowOffsetX = 0;
                    ctx.shadowOffsetY = 0;
                }
            }
        }
    }
    
    // Draw power-ups
    function drawPowerUps() {
        for (let i = 0; i < powerUps.length; i++) {
            const powerUp = powerUps[i];
            
            // Power-up shadow
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 3;
            
            // Power-up body
            ctx.fillStyle = powerUp.color;
            ctx.beginPath();
            ctx.roundRect(powerUp.x, powerUp.y, powerUp.width, powerUp.height, 5);
            ctx.fill();
            
            // Power-up border
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.stroke();
            
            // Power-up icon
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 14px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(powerUp.icon, powerUp.x + powerUp.width / 2, powerUp.y + powerUp.height / 2);
            
            // Reset shadow
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
        }
    }
    
    // Draw active power-up indicators
    function drawPowerUpIndicators() {
        let indicatorY = 10;
        
        // Double points indicator
        if (activePowerUps.doublePoints) {
            ctx.fillStyle = '#ff6b6b';
            ctx.font = 'bold 14px Arial';
            ctx.fillText('2x Points', 10, indicatorY);
            indicatorY += 20;
        }
        
        // Wide paddle indicator
        if (activePowerUps.widePaddle) {
            ctx.fillStyle = '#ffd166';
            ctx.font = 'bold 14px Arial';
            ctx.fillText('Wide Paddle', 10, indicatorY);
            indicatorY += 20;
        }
        
        // Extra life indicator
        if (activePowerUps.extraLife) {
            ctx.fillStyle = '#4ecdc4';
            ctx.font = 'bold 14px Arial';
            ctx.fillText('Extra Life', 10, indicatorY);
        }
    }
    
    // Helper function to lighten a color
    function lightenColor(color, percent) {
        const num = parseInt(color.slice(1), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) + amt;
        const G = (num >> 8 & 0x00FF) + amt;
        const B = (num & 0x0000FF) + amt;
        
        return `#${(
            0x1000000 +
            (R < 255 ? (R < 1 ? 0 : R) : 255) * 0x10000 +
            (G < 255 ? (G < 1 ? 0 : G) : 255) * 0x100 +
            (B < 255 ? (B < 1 ? 0 : B) : 255)
        ).toString(16).slice(1)}`;
    }
    
    // Update game state
    function update() {
        if (!gameRunning || gamePaused) return;
        
        // Move ball
        ball.x += ball.dx;
        ball.y += ball.dy;
        
        // Wall collision (left/right)
        if (ball.x + ball.radius > canvas.width || ball.x - ball.radius < 0) {
            ball.dx *= -1;
        }
        
        // Wall collision (top)
        if (ball.y - ball.radius < 0) {
            ball.dy *= -1;
        }
        
        // Paddle collision
        if (
            ball.y + ball.radius > paddle.y &&
            ball.x > paddle.x &&
            ball.x < paddle.x + paddle.width
        ) {
            // Calculate hit position (from -1 to 1)
            const hitPos = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
            
            // Change ball direction based on where it hit the paddle
            ball.dx = hitPos * 7;
            ball.dy *= -1;
            
            // Increase speed slightly
            ball.dx *= 1.02;
            ball.dy *= 1.02;
        }
        
        // Bottom wall collision (ball lost)
        if (ball.y + ball.radius > canvas.height) {
            loseLife();
            return;
        }
        
        // Brick collision
        for (let c = 0; c < brickColumnCount; c++) {
            for (let r = 0; r < brickRowCount; r++) {
                const brick = bricks[c][r];
                
                if (brick.present) {
                    if (
                        ball.x + ball.radius > brick.x &&
                        ball.x - ball.radius < brick.x + brick.width &&
                        ball.y + ball.radius > brick.y &&
                        ball.y - ball.radius < brick.y + brick.height
                    ) {
                        // Hit brick
                        brick.strength--;
                        
                        // Calculate points
                        let points = brick.points;
                        if (activePowerUps.doublePoints) points *= 2;
                        
                        // Add score
                        score += points;
                        
                        // Update total bricks
                        totalBricks++;
                        
                        // Update UI
                        updateUI();
                        
                        // Play sound if enabled
                        if (soundEnabled) {
                            playBrickSound();
                        }
                        
                        // Check if brick is destroyed
                        if (brick.strength <= 0) {
                            brick.present = false;
                            
                            // Chance to spawn power-up (20%)
                            if (Math.random() < 0.2) {
                                spawnPowerUp(brick.x + brick.width / 2, brick.y + brick.height / 2);
                            }
                            
                            // Check if all bricks are destroyed
                            if (checkLevelComplete()) {
                                levelComplete();
                                return;
                            }
                        }
                        
                        // Change ball direction
                        // Determine which side was hit
                        const ballLeft = ball.x - ball.radius;
                        const ballRight = ball.x + ball.radius;
                        const ballTop = ball.y - ball.radius;
                        const ballBottom = ball.y + ball.radius;
                        
                        const brickLeft = brick.x;
                        const brickRight = brick.x + brick.width;
                        const brickTop = brick.y;
                        const brickBottom = brick.y + brick.height;
                        
                        // Check which side of the brick was hit
                        const fromLeft = ballRight - brickLeft;
                        const fromRight = brickRight - ballLeft;
                        const fromTop = ballBottom - brickTop;
                        const fromBottom = brickBottom - ballTop;
                        
                        // Find the smallest overlap
                        const minOverlap = Math.min(fromLeft, fromRight, fromTop, fromBottom);
                        
                        // Adjust ball direction based on collision side
                        if (minOverlap === fromLeft || minOverlap === fromRight) {
                            ball.dx *= -1;
                        } else {
                            ball.dy *= -1;
                        }
                        
                        break; // Break out of inner loop to prevent multiple collisions
                    }
                }
            }
        }
        
        // Update power-ups
        updatePowerUps();
        
        // Draw updated game state
        draw();
    }
    
    // Update power-ups
    function updatePowerUps() {
        for (let i = powerUps.length - 1; i >= 0; i--) {
            const powerUp = powerUps[i];
            
            // Move power-up down
            powerUp.y += powerUp.speed;
            
            // Check if power-up is collected by paddle
            if (
                powerUp.y + powerUp.height > paddle.y &&
                powerUp.x > paddle.x &&
                powerUp.x < paddle.x + paddle.width
            ) {
                // Apply power-up
                applyPowerUp(powerUp.type);
                
                // Remove power-up
                powerUps.splice(i, 1);
                
                // Play sound if enabled
                if (soundEnabled) {
                    playPowerUpSound();
                }
            }
            
            // Check if power-up fell off screen
            if (powerUp.y > canvas.height) {
                powerUps.splice(i, 1);
            }
        }
    }
    
    // Spawn a power-up
    function spawnPowerUp(x, y) {
        const powerUpTypes = [
            { type: 'doublePoints', color: '#ff6b6b', icon: '2x', duration: 10000 },
            { type: 'widePaddle', color: '#ffd166', icon: 'W', duration: 15000 },
            { type: 'extraLife', color: '#4ecdc4', icon: 'L', duration: 0 }
        ];
        
        const randomType = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];
        
        powerUps.push({
            x: x - 15,
            y: y,
            width: 30,
            height: 15,
            color: randomType.color,
            icon: randomType.icon,
            type: randomType.type,
            speed: 2,
            duration: randomType.duration
        });
    }
    
    // Apply power-up effect
    function applyPowerUp(type) {
        switch (type) {
            case 'doublePoints':
                activePowerUps.doublePoints = true;
                setTimeout(() => {
                    activePowerUps.doublePoints = false;
                }, 10000);
                break;
                
            case 'widePaddle':
                activePowerUps.widePaddle = true;
                paddle.width = 180;
                setTimeout(() => {
                    activePowerUps.widePaddle = false;
                    paddle.width = 120;
                }, 15000);
                break;
                
            case 'extraLife':
                activePowerUps.extraLife = true;
                lives++;
                updateUI();
                break;
        }
    }
    
    // Check if level is complete
    function checkLevelComplete() {
        for (let c = 0; c < brickColumnCount; c++) {
            for (let r = 0; r < brickRowCount; r++) {
                if (bricks[c][r].present) {
                    return false;
                }
            }
        }
        return true;
    }
    
    // Level complete
    function levelComplete() {
        gameRunning = false;
        
        // Update level score
        levelScoreElement.textContent = score;
        
        // Update highest level if needed
        if (currentLevel > highestLevel) {
            highestLevel = currentLevel;
            localStorage.setItem('breakoutHighestLevel', highestLevel);
            highestLevelElement.textContent = highestLevel;
        }
        
        // Show level complete screen
        showScreen('levelComplete');
    }
    
    // Lose a life
    function loseLife() {
        lives--;
        updateUI();
        
        if (lives <= 0) {
            gameOver();
        } else {
            // Reset ball and paddle position
            ball.x = canvas.width / 2;
            ball.y = canvas.height - 35;
            ball.dx = 5;
            ball.dy = -5;
            
            paddle.x = canvas.width / 2 - paddle.width / 2;
        }
    }
    
    // Game over
    function gameOver() {
        gameRunning = false;
        
        // Update games played
        gamesPlayed++;
        localStorage.setItem('breakoutGamesPlayed', gamesPlayed);
        totalGamesElement.textContent = gamesPlayed;
        
        // Update high score if needed
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('breakoutHighScore', highScore);
            highScoreElement.textContent = highScore;
        }
        
        // Update final score
        finalScoreElement.textContent = score;
        
        // Show game over screen
        showScreen('gameOver');
    }
    
    // Update UI
    function updateUI() {
        scoreElement.textContent = score;
        levelElement.textContent = currentLevel;
        livesElement.textContent = lives;
        highScoreElement.textContent = highScore;
        totalBricksElement.textContent = totalBricks;
        highestLevelElement.textContent = highestLevel;
        totalGamesElement.textContent = gamesPlayed;
    }
    
    // Show screen
    function showScreen(screen) {
        // Hide all screens
        startScreen.style.display = 'none';
        gameOverScreen.style.display = 'none';
        levelCompleteScreen.style.display = 'none';
        
        // Show requested screen
        switch (screen) {
            case 'start':
                startScreen.style.display = 'flex';
                break;
            case 'gameOver':
                gameOverScreen.style.display = 'flex';
                break;
            case 'levelComplete':
                levelCompleteScreen.style.display = 'flex';
                break;
        }
    }
    
    // Start game
    function startGame() {
        gameRunning = true;
        gamePaused = false;
        showScreen('none');
        
        // Start game loop
        gameLoop();
    }
    
    // Game loop
    function gameLoop() {
        if (gameRunning && !gamePaused) {
            update();
            requestAnimationFrame(gameLoop);
        }
    }
    
    // Pause game
    function pauseGame() {
        if (!gameRunning) return;
        
        gamePaused = !gamePaused;
        
        if (gamePaused) {
            pauseBtn.innerHTML = '<i class="fas fa-play"></i> Resume';
        } else {
            pauseBtn.innerHTML = '<i class="fas fa-pause"></i> Pause';
            gameLoop();
        }
    }
    
    // Toggle sound
    function toggleSound() {
        soundEnabled = !soundEnabled;
        
        if (soundEnabled) {
            soundBtn.innerHTML = '<i class="fas fa-volume-up"></i> Sound: On';
        } else {
            soundBtn.innerHTML = '<i class="fas fa-volume-mute"></i> Sound: Off';
        }
    }
    
    // Change level
    function changeLevel(level) {
        currentLevel = parseInt(level);
        
        // Update UI
        levelButtons.forEach(btn => {
            if (btn.dataset.level === level) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // Reset game for new level
        initGame();
    }
    
    // Next level
    function nextLevel() {
        currentLevel++;
        initGame();
        startGame();
    }
    
    // Sound functions (simplified - in a real game you'd use Web Audio API)
    function playBrickSound() {
        // Simplified sound effect
        console.log('Brick hit sound');
    }
    
    function playPowerUpSound() {
        // Simplified sound effect
        console.log('Power-up collected sound');
    }
    
    // Keyboard controls
    document.addEventListener('keydown', function(e) {
        if (!gameRunning || gamePaused) return;
        
        switch(e.key) {
            case 'ArrowLeft':
                paddle.x = Math.max(0, paddle.x - paddle.speed);
                break;
            case 'ArrowRight':
                paddle.x = Math.min(canvas.width - paddle.width, paddle.x + paddle.speed);
                break;
            case ' ':
                pauseGame();
                break;
        }
    });
    
    // Mouse controls
    canvas.addEventListener('mousemove', function(e) {
        if (!gameRunning || gamePaused) return;
        
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const mouseX = (e.clientX - rect.left) * scaleX;
        
        paddle.x = mouseX - paddle.width / 2;
        paddle.x = Math.max(0, Math.min(canvas.width - paddle.width, paddle.x));
    });
    
    // Event listeners
    startGameBtn.addEventListener('click', startGame);
    restartBtn.addEventListener('click', function() {
        initGame();
        startGame();
    });
    
    menuBtn.addEventListener('click', initGame);
    nextLevelBtn.addEventListener('click', nextLevel);
    pauseBtn.addEventListener('click', pauseGame);
    soundBtn.addEventListener('click', toggleSound);
    
    levelButtons.forEach(btn => {
        btn.addEventListener('click', () => changeLevel(btn.dataset.level));
    });
    
    // Initialize canvas rounded rectangle function
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function(x, y, width, height, radius) {
            if (width < 2 * radius) radius = width / 2;
            if (height < 2 * radius) radius = height / 2;
            
            this.beginPath();
            this.moveTo(x + radius, y);
            this.arcTo(x + width, y, x + width, y + height, radius);
            this.arcTo(x + width, y + height, x, y + height, radius);
            this.arcTo(x, y + height, x, y, radius);
            this.arcTo(x, y, x + width, y, radius);
            this.closePath();
            
            return this;
        };
    }
    
    // Initialize the game on load
    initGame();
    updateUI();
});