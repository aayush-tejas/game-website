// games/memory/game.js
document.addEventListener('DOMContentLoaded', function() {
    // Game elements
    const memoryBoard = document.getElementById('memory-board');
    const movesElement = document.getElementById('moves');
    const timerElement = document.getElementById('timer');
    const matchesElement = document.getElementById('matches');
    const totalPairsElement = document.getElementById('total-pairs');
    const bestTimeElement = document.getElementById('best-time');
    const bestMovesElement = document.getElementById('best-moves');
    const gamesPlayedElement = document.getElementById('games-played');
    const winStreakElement = document.getElementById('win-streak');
    const totalWinsElement = document.getElementById('total-wins');
    const accuracyElement = document.getElementById('accuracy');
    
    // Buttons
    const startBtn = document.getElementById('start-btn');
    const resetBtn = document.getElementById('reset-btn');
    const difficultyButtons = document.querySelectorAll('.diff-btn');
    const themeButtons = document.querySelectorAll('.theme-btn');
    
    // Win message elements
    const winMessage = document.createElement('div');
    winMessage.className = 'win-message';
    winMessage.innerHTML = `
        <div class="message-content">
            <h2>Memory Master!</h2>
            <p>You found all the pairs!</p>
            <div class="stats-result">
                <div class="stat-result-item">
                    <div class="stat-result-label">Time</div>
                    <div class="stat-result-value" id="result-time">00:00</div>
                </div>
                <div class="stat-result-item">
                    <div class="stat-result-label">Moves</div>
                    <div class="stat-result-value" id="result-moves">0</div>
                </div>
                <div class="stat-result-item">
                    <div class="stat-result-label">Accuracy</div>
                    <div class="stat-result-value" id="result-accuracy">0%</div>
                </div>
                <div class="stat-result-item">
                    <div class="stat-result-label">Best Time</div>
                    <div class="stat-result-value" id="result-best-time">--:--</div>
                </div>
            </div>
            <button id="close-message" class="game-btn" style="background: linear-gradient(90deg, #4361ee, #3a0ca3);">
                <i class="fas fa-redo"></i> Play Again
            </button>
        </div>
    `;
    document.body.appendChild(winMessage);
    
    // Game state
    let cards = [];
    let flippedCards = [];
    let moves = 0;
    let matches = 0;
    let gameActive = false;
    let timer = 0;
    let timerInterval = null;
    let boardSize = 4; // 4x4 board by default
    let totalPairs = 8;
    let theme = 'animals';
    
    // Game statistics
    let stats = {
        gamesPlayed: localStorage.getItem('memoryGamesPlayed') ? parseInt(localStorage.getItem('memoryGamesPlayed')) : 0,
        totalWins: localStorage.getItem('memoryTotalWins') ? parseInt(localStorage.getItem('memoryTotalWins')) : 0,
        winStreak: localStorage.getItem('memoryWinStreak') ? parseInt(localStorage.getItem('memoryWinStreak')) : 0,
        bestTime: localStorage.getItem(`memoryBestTime${boardSize}`) ? parseInt(localStorage.getItem(`memoryBestTime${boardSize}`)) : null,
        bestMoves: localStorage.getItem(`memoryBestMoves${boardSize}`) ? parseInt(localStorage.getItem(`memoryBestMoves${boardSize}`)) : null,
        totalMoves: localStorage.getItem('memoryTotalMoves') ? parseInt(localStorage.getItem('memoryTotalMoves')) : 0,
        totalMatches: localStorage.getItem('memoryTotalMatches') ? parseInt(localStorage.getItem('memoryTotalMatches')) : 0
    };
    
    // Card themes
    const themes = {
        animals: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔'],
        fruits: ['🍎', '🍌', '🍒', '🍇', '🍉', '🍊', '🍋', '🍍', '🥭', '🍑', '🍈', '🫐', '🍓', '🥝', '🥥', '🍅'],
        symbols: ['⭐', '🌟', '✨', '☀️', '☁️', '❄️', '🔥', '💧', '🌙', '🌈', '⚡', '💫', '🌀', '🎵', '🎶', '❤️']
    };
    
    // Initialize the game
    function initGame() {
        // Clear the board
        memoryBoard.innerHTML = '';
        cards = [];
        flippedCards = [];
        moves = 0;
        matches = 0;
        timer = 0;
        
        // Stop timer if running
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        
        // Calculate total pairs based on board size
        totalPairs = (boardSize * boardSize) / 2;
        
        // Update UI
        updateUI();
        
        // Set board size class
        memoryBoard.className = `memory-board size-${boardSize}`;
        
        // Create cards
        createCards();
        
        // Shuffle cards
        shuffleCards();
        
        // Render cards
        renderCards();
        
        // Update game active state
        gameActive = false;
        startBtn.innerHTML = '<i class="fas fa-play"></i> Start Game';
        
        // Update total pairs display
        totalPairsElement.textContent = totalPairs;
    }
    
    // Create cards
    function createCards() {
        const themeIcons = themes[theme];
        // Get the required number of icons (half of total cards)
        const selectedIcons = themeIcons.slice(0, totalPairs);
        
        // Create pairs
        for (let icon of selectedIcons) {
            cards.push({
                id: cards.length,
                icon: icon,
                flipped: false,
                matched: false
            });
            
            cards.push({
                id: cards.length,
                icon: icon,
                flipped: false,
                matched: false
            });
        }
    }
    
    // Shuffle cards using Fisher-Yates algorithm
    function shuffleCards() {
        for (let i = cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [cards[i], cards[j]] = [cards[j], cards[i]];
        }
    }
    
    // Render cards to the board
    function renderCards() {
        cards.forEach(card => {
            const cardElement = document.createElement('div');
            cardElement.className = 'card';
            cardElement.dataset.id = card.id;
            
            cardElement.innerHTML = `
                <div class="card-inner">
                    <div class="card-front">
                        ${card.icon}
                    </div>
                    <div class="card-back">
                        <i class="fas fa-question"></i>
                    </div>
                </div>
            `;
            
            cardElement.addEventListener('click', () => handleCardClick(card.id));
            memoryBoard.appendChild(cardElement);
        });
    }
    
    // Update UI
    function updateUI() {
        movesElement.textContent = moves;
        matchesElement.textContent = matches;
        totalPairsElement.textContent = totalPairs;
        
        // Format and display timer
        const minutes = Math.floor(timer / 60).toString().padStart(2, '0');
        const seconds = (timer % 60).toString().padStart(2, '0');
        timerElement.textContent = `${minutes}:${seconds}`;
        
        // Update statistics
        gamesPlayedElement.textContent = stats.gamesPlayed;
        winStreakElement.textContent = stats.winStreak;
        totalWinsElement.textContent = stats.totalWins;
        
        // Calculate accuracy
        const accuracy = stats.totalMatches > 0 ? 
            Math.round((stats.totalMatches / (stats.totalMoves / 2)) * 100) : 0;
        accuracyElement.textContent = `${accuracy}%`;
        
        // Update best time and moves
        if (stats.bestTime !== null) {
            const bestMinutes = Math.floor(stats.bestTime / 60).toString().padStart(2, '0');
            const bestSeconds = (stats.bestTime % 60).toString().padStart(2, '0');
            bestTimeElement.textContent = `${bestMinutes}:${bestSeconds}`;
        } else {
            bestTimeElement.textContent = '--:--';
        }
        
        bestMovesElement.textContent = stats.bestMoves !== null ? stats.bestMoves : '--';
    }
    
    // Handle card click
    function handleCardClick(cardId) {
        if (!gameActive) return;
        
        const card = cards.find(c => c.id === cardId);
        const cardElement = document.querySelector(`.card[data-id="${cardId}"]`);
        
        // If card is already flipped or matched, ignore click
        if (card.flipped || card.matched || flippedCards.length >= 2) return;
        
        // Flip the card
        flipCard(cardId);
        
        // Add to flipped cards
        flippedCards.push(card);
        
        // If two cards are flipped, check for match
        if (flippedCards.length === 2) {
            moves++;
            movesElement.textContent = moves;
            
            // Update total moves in stats
            stats.totalMoves++;
            localStorage.setItem('memoryTotalMoves', stats.totalMoves);
            
            // Check if cards match
            if (flippedCards[0].icon === flippedCards[1].icon) {
                // Match found
                setTimeout(() => {
                    flippedCards.forEach(card => {
                        card.matched = true;
                        const matchedElement = document.querySelector(`.card[data-id="${card.id}"]`);
                        matchedElement.classList.add('matched');
                    });
                    
                    matches++;
                    matchesElement.textContent = matches;
                    
                    // Update total matches in stats
                    stats.totalMatches += 2;
                    localStorage.setItem('memoryTotalMatches', stats.totalMatches);
                    
                    // Check if game is complete
                    if (matches === totalPairs) {
                        endGame();
                    }
                    
                    flippedCards = [];
                }, 500);
            } else {
                // No match, flip cards back
                setTimeout(() => {
                    flippedCards.forEach(card => {
                        flipCard(card.id);
                    });
                    flippedCards = [];
                }, 1000);
            }
        }
    }
    
    // Flip a card
    function flipCard(cardId) {
        const card = cards.find(c => c.id === cardId);
        const cardElement = document.querySelector(`.card[data-id="${cardId}"]`);
        
        card.flipped = !card.flipped;
        cardElement.classList.toggle('flipped');
    }
    
    // Start the game
    function startGame() {
        if (gameActive) return;
        
        gameActive = true;
        startBtn.innerHTML = '<i class="fas fa-pause"></i> Game Active';
        
        // Start timer
        timerInterval = setInterval(() => {
            timer++;
            updateUI();
        }, 1000);
    }
    
    // End the game
    function endGame() {
        gameActive = false;
        
        // Stop timer
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        
        // Update statistics
        stats.gamesPlayed++;
        stats.totalWins++;
        stats.winStreak++;
        
        // Check for new records
        let newRecord = false;
        if (stats.bestTime === null || timer < stats.bestTime) {
            stats.bestTime = timer;
            newRecord = true;
        }
        
        if (stats.bestMoves === null || moves < stats.bestMoves) {
            stats.bestMoves = moves;
            newRecord = true;
        }
        
        // Save to localStorage
        localStorage.setItem('memoryGamesPlayed', stats.gamesPlayed);
        localStorage.setItem('memoryTotalWins', stats.totalWins);
        localStorage.setItem('memoryWinStreak', stats.winStreak);
        localStorage.setItem(`memoryBestTime${boardSize}`, stats.bestTime);
        localStorage.setItem(`memoryBestMoves${boardSize}`, stats.bestMoves);
        
        // Calculate accuracy for this game
        const accuracy = Math.round((totalPairs / (moves / 2)) * 100);
        
        // Show win message
        showWinMessage(timer, moves, accuracy, newRecord);
        
        // Update UI
        updateUI();
    }
    
    // Show win message
    function showWinMessage(time, movesCount, accuracy, newRecord) {
        const resultTime = document.getElementById('result-time');
        const resultMoves = document.getElementById('result-moves');
        const resultAccuracy = document.getElementById('result-accuracy');
        const resultBestTime = document.getElementById('result-best-time');
        const closeBtn = document.getElementById('close-message');
        
        // Format time
        const minutes = Math.floor(time / 60).toString().padStart(2, '0');
        const seconds = (time % 60).toString().padStart(2, '0');
        
        // Update message content
        resultTime.textContent = `${minutes}:${seconds}`;
        resultMoves.textContent = movesCount;
        resultAccuracy.textContent = `${accuracy}%`;
        
        // Update best time
        if (stats.bestTime !== null) {
            const bestMinutes = Math.floor(stats.bestTime / 60).toString().padStart(2, '0');
            const bestSeconds = (stats.bestTime % 60).toString().padStart(2, '0');
            resultBestTime.textContent = `${bestMinutes}:${bestSeconds}`;
        } else {
            resultBestTime.textContent = '--:--';
        }
        
        // Update title if new record
        if (newRecord) {
            document.querySelector('.win-message h2').textContent = 'New Record! 🎉';
        }
        
        // Show message
        winMessage.classList.add('show');
        
        // Close button event
        closeBtn.onclick = function() {
            winMessage.classList.remove('show');
            initGame();
        };
    }
    
    // Change difficulty
    function changeDifficulty(size) {
        boardSize = parseInt(size);
        
        // Update UI
        difficultyButtons.forEach(btn => {
            if (btn.dataset.size === size) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // Load best stats for this size
        stats.bestTime = localStorage.getItem(`memoryBestTime${boardSize}`) ? 
            parseInt(localStorage.getItem(`memoryBestTime${boardSize}`)) : null;
        stats.bestMoves = localStorage.getItem(`memoryBestMoves${boardSize}`) ? 
            parseInt(localStorage.getItem(`memoryBestMoves${boardSize}`)) : null;
        
        // Reinitialize game
        initGame();
    }
    
    // Change theme
    function changeTheme(newTheme) {
        theme = newTheme;
        
        // Update UI
        themeButtons.forEach(btn => {
            if (btn.dataset.theme === newTheme) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // Reinitialize game
        initGame();
    }
    
    // Reset game
    function resetGame() {
        // Reset win streak
        stats.winStreak = 0;
        localStorage.setItem('memoryWinStreak', 0);
        
        // Reinitialize game
        initGame();
    }
    
    // Event listeners
    startBtn.addEventListener('click', startGame);
    resetBtn.addEventListener('click', resetGame);
    
    difficultyButtons.forEach(btn => {
        btn.addEventListener('click', () => changeDifficulty(btn.dataset.size));
    });
    
    themeButtons.forEach(btn => {
        btn.addEventListener('click', () => changeTheme(btn.dataset.theme));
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