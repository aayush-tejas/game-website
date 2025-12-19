// games/tictactoe/game.js
document.addEventListener('DOMContentLoaded', function() {
    // Game elements
    const gameBoard = document.getElementById('game-board');
    const currentPlayerElement = document.getElementById('current-player');
    const scoreXElement = document.getElementById('score-x');
    const scoreOElement = document.getElementById('score-o');
    const scoreTieElement = document.getElementById('score-tie');
    const totalGamesElement = document.getElementById('total-games');
    const streakElement = document.getElementById('streak');
    const bestStreakElement = document.getElementById('best-streak');
    
    // Buttons
    const resetBtn = document.getElementById('reset-btn');
    const newGameBtn = document.getElementById('new-game-btn');
    const modeSingleBtn = document.getElementById('mode-single');
    const modeTwoBtn = document.getElementById('mode-two');
    const difficultyButtons = document.querySelectorAll('.diff-btn');
    
    // Win message elements
    const winMessage = document.createElement('div');
    winMessage.className = 'win-message';
    winMessage.innerHTML = `
        <div class="message-content">
            <h2 id="win-title">Player X Wins!</h2>
            <p id="win-message">Congratulations!</p>
            <button id="close-message" class="game-btn" style="background: linear-gradient(90deg, #4361ee, #3a0ca3);">
                <i class="fas fa-play-circle"></i> Play Again
            </button>
        </div>
    `;
    document.body.appendChild(winMessage);
    
    // Game state
    let board = Array(9).fill('');
    let currentPlayer = 'X';
    let gameActive = true;
    let gameMode = 'single'; // 'single' or 'two'
    let difficulty = 'easy';
    let scores = {
        'X': localStorage.getItem('tttScoreX') ? parseInt(localStorage.getItem('tttScoreX')) : 0,
        'O': localStorage.getItem('tttScoreO') ? parseInt(localStorage.getItem('tttScoreO')) : 0,
        'tie': localStorage.getItem('tttScoreTie') ? parseInt(localStorage.getItem('tttScoreTie')) : 0
    };
    let totalGames = localStorage.getItem('tttTotalGames') ? parseInt(localStorage.getItem('tttTotalGames')) : 0;
    let currentStreak = 0;
    let bestStreak = localStorage.getItem('tttBestStreak') ? parseInt(localStorage.getItem('tttBestStreak')) : 0;
    
    // Winning combinations
    const winPatterns = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
        [0, 4, 8], [2, 4, 6]             // Diagonals
    ];
    
    // Initialize the game
    function initGame() {
        // Create board cells
        gameBoard.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.index = i;
            cell.addEventListener('click', () => handleCellClick(i));
            gameBoard.appendChild(cell);
        }
        
        // Reset game state
        board = Array(9).fill('');
        currentPlayer = 'X';
        gameActive = true;
        
        // Update UI
        updateCurrentPlayer();
        updateScores();
        
        // Remove winner classes
        document.querySelectorAll('.cell').forEach(cell => {
            cell.classList.remove('winner', 'x', 'o', 'occupied');
        });
    }
    
    // Update current player display
    function updateCurrentPlayer() {
        const playerSpan = currentPlayer === 'X' ? 
            `<span class="player-x">${currentPlayer}</span>` : 
            `<span class="player-o">${currentPlayer}</span>`;
        
        currentPlayerElement.innerHTML = `${playerSpan}'s Turn`;
    }
    
    // Update scores display
    function updateScores() {
        scoreXElement.textContent = scores.X;
        scoreOElement.textContent = scores.O;
        scoreTieElement.textContent = scores.tie;
        totalGamesElement.textContent = totalGames;
        streakElement.textContent = currentStreak;
        bestStreakElement.textContent = bestStreak;
    }
    
    // Handle cell click
    function handleCellClick(index) {
        if (!gameActive || board[index] !== '') return;
        
        // Make move
        makeMove(index, currentPlayer);
        
        // Check for win or tie
        if (checkWin(currentPlayer)) {
            endGame(currentPlayer);
            return;
        }
        
        if (checkTie()) {
            endGame('tie');
            return;
        }
        
        // Switch player
        currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
        updateCurrentPlayer();
        
        // If single player mode and it's computer's turn
        if (gameMode === 'single' && currentPlayer === 'O' && gameActive) {
            setTimeout(makeComputerMove, 500);
        }
    }
    
    // Make a move
    function makeMove(index, player) {
        board[index] = player;
        const cell = document.querySelector(`.cell[data-index="${index}"]`);
        cell.textContent = player;
        cell.classList.add(player.toLowerCase(), 'occupied');
        
        // Add animation
        cell.style.transform = 'scale(0)';
        setTimeout(() => {
            cell.style.transform = 'scale(1)';
        }, 10);
    }
    
    // Check for win
    function checkWin(player) {
        return winPatterns.some(pattern => {
            return pattern.every(index => board[index] === player);
        });
    }
    
    // Check for tie
    function checkTie() {
        return board.every(cell => cell !== '');
    }
    
    // End the game
    function endGame(winner) {
        gameActive = false;
        
        // Update scores
        if (winner !== 'tie') {
            scores[winner]++;
            totalGames++;
            
            // Update streak for player X in single player mode
            if (gameMode === 'single') {
                if (winner === 'X') {
                    currentStreak++;
                    if (currentStreak > bestStreak) {
                        bestStreak = currentStreak;
                        localStorage.setItem('tttBestStreak', bestStreak);
                    }
                } else {
                    currentStreak = 0;
                }
            }
        } else {
            scores.tie++;
            totalGames++;
            if (gameMode === 'single') {
                currentStreak = 0;
            }
        }
        
        // Highlight winning cells
        if (winner !== 'tie') {
            const winPattern = winPatterns.find(pattern => {
                return pattern.every(index => board[index] === winner);
            });
            
            if (winPattern) {
                winPattern.forEach(index => {
                    const cell = document.querySelector(`.cell[data-index="${index}"]`);
                    cell.classList.add('winner');
                });
            }
        }
        
        // Save scores to localStorage
        localStorage.setItem('tttScoreX', scores.X);
        localStorage.setItem('tttScoreO', scores.O);
        localStorage.setItem('tttScoreTie', scores.tie);
        localStorage.setItem('tttTotalGames', totalGames);
        
        // Update UI
        updateScores();
        
        // Show win message
        showWinMessage(winner);
    }
    
    // Show win message
    function showWinMessage(winner) {
        const winTitle = document.getElementById('win-title');
        const winMessageText = document.getElementById('win-message');
        const closeBtn = document.getElementById('close-message');
        
        if (winner === 'tie') {
            winTitle.textContent = "It's a Tie!";
            winMessageText.textContent = "The game ended in a draw.";
        } else if (winner === 'X') {
            winTitle.innerHTML = `<span style="color: var(--x-color)">Player X Wins!</span>`;
            if (gameMode === 'single') {
                winMessageText.textContent = `You beat the computer! Streak: ${currentStreak}`;
            } else {
                winMessageText.textContent = "Player X is the winner!";
            }
        } else {
            winTitle.innerHTML = `<span style="color: var(--o-color)">Player O Wins!</span>`;
            if (gameMode === 'single') {
                winMessageText.textContent = "The computer wins. Try again!";
            } else {
                winMessageText.textContent = "Player O is the winner!";
            }
        }
        
        winMessage.classList.add('show');
        
        // Close button event
        closeBtn.onclick = function() {
            winMessage.classList.remove('show');
            initGame();
        };
    }
    
    // Computer move logic
    function makeComputerMove() {
        if (!gameActive) return;
        
        let moveIndex;
        
        // Different strategies based on difficulty
        switch(difficulty) {
            case 'easy':
                moveIndex = getRandomMove();
                break;
            case 'medium':
                // 50% chance to make a smart move, 50% random
                moveIndex = Math.random() > 0.5 ? getSmartMove() : getRandomMove();
                break;
            case 'hard':
                moveIndex = getSmartMove();
                break;
        }
        
        if (moveIndex !== -1) {
            makeMove(moveIndex, 'O');
            
            // Check for win or tie
            if (checkWin('O')) {
                endGame('O');
                return;
            }
            
            if (checkTie()) {
                endGame('tie');
                return;
            }
            
            // Switch back to player
            currentPlayer = 'X';
            updateCurrentPlayer();
        }
    }
    
    // Get a random available move
    function getRandomMove() {
        const availableMoves = board
            .map((cell, index) => cell === '' ? index : -1)
            .filter(index => index !== -1);
        
        if (availableMoves.length === 0) return -1;
        
        return availableMoves[Math.floor(Math.random() * availableMoves.length)];
    }
    
    // Get a smart move (try to win or block player)
    function getSmartMove() {
        // 1. Try to win
        for (let pattern of winPatterns) {
            const [a, b, c] = pattern;
            if (board[a] === 'O' && board[b] === 'O' && board[c] === '') return c;
            if (board[a] === 'O' && board[c] === 'O' && board[b] === '') return b;
            if (board[b] === 'O' && board[c] === 'O' && board[a] === '') return a;
        }
        
        // 2. Try to block player
        for (let pattern of winPatterns) {
            const [a, b, c] = pattern;
            if (board[a] === 'X' && board[b] === 'X' && board[c] === '') return c;
            if (board[a] === 'X' && board[c] === 'X' && board[b] === '') return b;
            if (board[b] === 'X' && board[c] === 'X' && board[a] === '') return a;
        }
        
        // 3. Take center if available
        if (board[4] === '') return 4;
        
        // 4. Take corners
        const corners = [0, 2, 6, 8];
        const availableCorners = corners.filter(index => board[index] === '');
        if (availableCorners.length > 0) {
            return availableCorners[Math.floor(Math.random() * availableCorners.length)];
        }
        
        // 5. Random move
        return getRandomMove();
    }
    
    // Reset game (keep scores)
    function resetGame() {
        initGame();
    }
    
    // New game (reset scores)
    function newGame() {
        scores = { X: 0, O: 0, tie: 0 };
        totalGames = 0;
        currentStreak = 0;
        localStorage.removeItem('tttScoreX');
        localStorage.removeItem('tttScoreO');
        localStorage.removeItem('tttScoreTie');
        localStorage.removeItem('tttTotalGames');
        localStorage.removeItem('tttBestStreak');
        bestStreak = 0;
        initGame();
        updateScores();
    }
    
    // Change game mode
    function changeGameMode(mode) {
        gameMode = mode;
        
        // Update UI
        if (mode === 'single') {
            modeSingleBtn.classList.add('active');
            modeTwoBtn.classList.remove('active');
            // Reset streak when switching modes
            currentStreak = 0;
            streakElement.textContent = currentStreak;
        } else {
            modeSingleBtn.classList.remove('active');
            modeTwoBtn.classList.add('active');
            currentStreak = 0;
            streakElement.textContent = currentStreak;
        }
        
        // Reset game with new mode
        resetGame();
    }
    
    // Change difficulty
    function changeDifficulty(level) {
        difficulty = level;
        
        // Update UI
        difficultyButtons.forEach(btn => {
            if (btn.dataset.difficulty === level) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }
    
    // Event listeners
    resetBtn.addEventListener('click', resetGame);
    newGameBtn.addEventListener('click', newGame);
    
    modeSingleBtn.addEventListener('click', () => changeGameMode('single'));
    modeTwoBtn.addEventListener('click', () => changeGameMode('two'));
    
    difficultyButtons.forEach(btn => {
        btn.addEventListener('click', () => changeDifficulty(btn.dataset.difficulty));
    });
    
    // Close win message when clicking outside
    winMessage.addEventListener('click', function(e) {
        if (e.target === winMessage) {
            winMessage.classList.remove('show');
            initGame();
        }
    });
    
    // Initialize the game on load
    initGame();
});