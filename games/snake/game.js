// games/snake/game.js
document.addEventListener('DOMContentLoaded', function() {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const highScoreElement = document.getElementById('high-score');
    const foodEatenElement = document.getElementById('food-eaten');
    const snakeLengthElement = document.getElementById('snake-length');
    const gameTimeElement = document.getElementById('game-time');
    
    const startBtn = document.getElementById('start-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const resetBtn = document.getElementById('reset-btn');
    
    // Control buttons for mobile
    const upBtn = document.getElementById('up-btn');
    const downBtn = document.getElementById('down-btn');
    const leftBtn = document.getElementById('left-btn');
    const rightBtn = document.getElementById('right-btn');
    
    // Game constants
    const gridSize = 20;
    const gridWidth = canvas.width / gridSize;
    const gridHeight = canvas.height / gridSize;
    
    // Game variables
    let snake = [];
    let food = {};
    let direction = 'right';
    let nextDirection = 'right';
    let gameInterval;
    let score = 0;
    let highScore = localStorage.getItem('snakeHighScore') || 0;
    let foodEaten = 0;
    let gameTime = 0;
    let gameRunning = false;
    let gamePaused = false;
    let timerInterval;
    
    // Initialize game
    function initGame() {
        // Initialize snake
        snake = [
            {x: 5, y: 10},
            {x: 4, y: 10},
            {x: 3, y: 10}
        ];
        
        // Generate first food
        generateFood();
        
        // Reset game state
        direction = 'right';
        nextDirection = 'right';
        score = 0;
        foodEaten = 0;
        gameTime = 0;
        
        // Update UI
        updateScore();
        highScoreElement.textContent = highScore;
        foodEatenElement.textContent = foodEaten;
        snakeLengthElement.textContent = snake.length;
        gameTimeElement.textContent = gameTime;
        
        // Draw initial state
        draw();
    }
    
    // Generate food at random position
    function generateFood() {
        food = {
            x: Math.floor(Math.random() * gridWidth),
            y: Math.floor(Math.random() * gridHeight)
        };
        
        // Make sure food doesn't appear on snake
        for (let segment of snake) {
            if (segment.x === food.x && segment.y === food.y) {
                return generateFood();
            }
        }
    }
    
    // Draw game elements
    function draw() {
        // Clear canvas
        ctx.fillStyle = '#1b263b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw grid
        drawGrid();
        
        // Draw snake
        snake.forEach((segment, index) => {
            // Snake head is a different color
            if (index === 0) {
                ctx.fillStyle = '#4cc9f0';
            } else {
                // Gradient color for body
                const colorValue = Math.max(100, 255 - index * 10);
                ctx.fillStyle = `rgb(76, ${colorValue}, 240)`;
            }
            
            ctx.fillRect(segment.x * gridSize, segment.y * gridSize, gridSize - 1, gridSize - 1);
            
            // Draw eyes on head
            if (index === 0) {
                ctx.fillStyle = 'white';
                // Adjust eye position based on direction
                let eyeX1, eyeY1, eyeX2, eyeY2;
                
                switch(direction) {
                    case 'right':
                        eyeX1 = eyeX2 = segment.x * gridSize + gridSize - 6;
                        eyeY1 = segment.y * gridSize + 5;
                        eyeY2 = segment.y * gridSize + gridSize - 7;
                        break;
                    case 'left':
                        eyeX1 = eyeX2 = segment.x * gridSize + 4;
                        eyeY1 = segment.y * gridSize + 5;
                        eyeY2 = segment.y * gridSize + gridSize - 7;
                        break;
                    case 'up':
                        eyeX1 = segment.x * gridSize + 5;
                        eyeX2 = segment.x * gridSize + gridSize - 7;
                        eyeY1 = eyeY2 = segment.y * gridSize + 4;
                        break;
                    case 'down':
                        eyeX1 = segment.x * gridSize + 5;
                        eyeX2 = segment.x * gridSize + gridSize - 7;
                        eyeY1 = eyeY2 = segment.y * gridSize + gridSize - 6;
                        break;
                }
                
                ctx.beginPath();
                ctx.arc(eyeX1, eyeY1, 2, 0, Math.PI * 2);
                ctx.arc(eyeX2, eyeY2, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        });
        
        // Draw food
        ctx.fillStyle = '#f72585';
        ctx.beginPath();
        const centerX = food.x * gridSize + gridSize / 2;
        const centerY = food.y * gridSize + gridSize / 2;
        ctx.arc(centerX, centerY, gridSize / 2 - 2, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw food highlight
        ctx.fillStyle = '#ff9ebb';
        ctx.beginPath();
        ctx.arc(centerX - 3, centerY - 3, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Draw grid lines
    function drawGrid() {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        
        // Vertical lines
        for (let x = 0; x <= canvas.width; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        
        // Horizontal lines
        for (let y = 0; y <= canvas.height; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    }
    
    // Update game state
    function update() {
        // Update direction
        direction = nextDirection;
        
        // Calculate new head position
        const head = {...snake[0]};
        
        switch(direction) {
            case 'up': head.y--; break;
            case 'down': head.y++; break;
            case 'left': head.x--; break;
            case 'right': head.x++; break;
        }
        
        // Check wall collision
        if (head.x < 0 || head.x >= gridWidth || head.y < 0 || head.y >= gridHeight) {
            gameOver();
            return;
        }
        
        // Check self collision
        for (let segment of snake) {
            if (head.x === segment.x && head.y === segment.y) {
                gameOver();
                return;
            }
        }
        
        // Add new head to snake
        snake.unshift(head);
        
        // Check food collision
        if (head.x === food.x && head.y === food.y) {
            // Increase score
            score += 10;
            foodEaten++;
            
            // Update high score if needed
            if (score > highScore) {
                highScore = score;
                localStorage.setItem('snakeHighScore', highScore);
            }
            
            // Update UI
            updateScore();
            foodEatenElement.textContent = foodEaten;
            snakeLengthElement.textContent = snake.length;
            
            // Generate new food
            generateFood();
        } else {
            // Remove tail if no food was eaten
            snake.pop();
        }
        
        // Draw updated game state
        draw();
    }
    
    // Update score display
    function updateScore() {
        scoreElement.textContent = score;
        highScoreElement.textContent = highScore;
    }
    
    // Game over function
    function gameOver() {
        gameRunning = false;
        clearInterval(gameInterval);
        clearInterval(timerInterval);
        
        // Show game over message
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = 'white';
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20);
        
        ctx.font = '20px Arial';
        ctx.fillText(`Score: ${score}`, canvas.width / 2, canvas.height / 2 + 20);
        
        // Update button text
        startBtn.innerHTML = '<i class="fas fa-redo"></i> Restart Game';
    }
    
    // Start game function
    function startGame() {
        if (!gameRunning) {
            // If game was over, reinitialize
            if (score === 0 && foodEaten === 0) {
                initGame();
            }
            
            gameRunning = true;
            gamePaused = false;
            
            // Start game loop
            gameInterval = setInterval(update, 150);
            
            // Start timer
            clearInterval(timerInterval);
            timerInterval = setInterval(() => {
                gameTime++;
                gameTimeElement.textContent = gameTime;
            }, 1000);
            
            // Update button
            startBtn.innerHTML = '<i class="fas fa-play"></i> Game Running';
            startBtn.disabled = true;
            pauseBtn.disabled = false;
        }
    }
    
    // Pause game function
    function pauseGame() {
        if (gameRunning && !gamePaused) {
            clearInterval(gameInterval);
            clearInterval(timerInterval);
            gamePaused = true;
            
            // Draw pause message
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.fillStyle = 'white';
            ctx.font = '30px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('GAME PAUSED', canvas.width / 2, canvas.height / 2);
            
            // Update button
            pauseBtn.innerHTML = '<i class="fas fa-play"></i> Resume';
        } else if (gamePaused) {
            // Resume game
            gameInterval = setInterval(update, 150);
            timerInterval = setInterval(() => {
                gameTime++;
                gameTimeElement.textContent = gameTime;
            }, 1000);
            gamePaused = false;
            
            // Update button
            pauseBtn.innerHTML = '<i class="fas fa-pause"></i> Pause';
        }
    }
    
    // Reset game function
    function resetGame() {
        clearInterval(gameInterval);
        clearInterval(timerInterval);
        gameRunning = false;
        gamePaused = false;
        
        initGame();
        
        // Update buttons
        startBtn.innerHTML = '<i class="fas fa-play"></i> Start Game';
        startBtn.disabled = false;
        pauseBtn.innerHTML = '<i class="fas fa-pause"></i> Pause';
        pauseBtn.disabled = false;
    }
    
    // Keyboard controls
    document.addEventListener('keydown', function(e) {
        switch(e.key) {
            case 'ArrowUp':
                if (direction !== 'down') nextDirection = 'up';
                break;
            case 'ArrowDown':
                if (direction !== 'up') nextDirection = 'down';
                break;
            case 'ArrowLeft':
                if (direction !== 'right') nextDirection = 'left';
                break;
            case 'ArrowRight':
                if (direction !== 'left') nextDirection = 'right';
                break;
            case ' ':
                if (gameRunning) {
                    pauseGame();
                } else {
                    startGame();
                }
                break;
        }
    });
    
    // Button event listeners
    startBtn.addEventListener('click', startGame);
    pauseBtn.addEventListener('click', pauseGame);
    resetBtn.addEventListener('click', resetGame);
    
    // Mobile control buttons
    upBtn.addEventListener('click', () => { if (direction !== 'down') nextDirection = 'up'; });
    downBtn.addEventListener('click', () => { if (direction !== 'up') nextDirection = 'down'; });
    leftBtn.addEventListener('click', () => { if (direction !== 'right') nextDirection = 'left'; });
    rightBtn.addEventListener('click', () => { if (direction !== 'left') nextDirection = 'right'; });
    
    // Touch events for mobile controls
    upBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (direction !== 'down') nextDirection = 'up';
    });
    
    downBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (direction !== 'up') nextDirection = 'down';
    });
    
    leftBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (direction !== 'right') nextDirection = 'left';
    });
    
    rightBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (direction !== 'left') nextDirection = 'right';
    });
    
    // Initialize the game on load
    initGame();
    highScoreElement.textContent = highScore;
});