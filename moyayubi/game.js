// ゲーム設定
const CANVAS_WIDTH = 360;
const CANVAS_HEIGHT = 640;
const PLAYER_SIZE = 30;
const STRAP_WIDTH = 50;
const STRAP_HEIGHT = 40;

// 難易度設定
const DIFFICULTY_SETTINGS = {
    easy: {
        strap_speed: 1.5,
        spawn_interval: 1200,
        label: '易'
    },
    normal: {
        strap_speed: 3,
        spawn_interval: 800,
        label: '中'
    },
    hard: {
        strap_speed: 5,
        spawn_interval: 500,
        label: '難'
    }
};

let currentDifficulty = 'normal';
let STRAP_SPEED = 3;
let SPAWN_INTERVAL = 800;

// キャンバス取得
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// キャンバスサイズ設定
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

// ゲーム状態
let gameRunning = true;
let score = 0;
let highscore = localStorage.getItem('moyayubiHighscore') || 0;

// プレイヤーオブジェクト
const player = {
    x: CANVAS_WIDTH / 2 - PLAYER_SIZE / 2,
    y: CANVAS_HEIGHT - 60,
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    speed: 5,
    targetX: CANVAS_WIDTH / 2 - PLAYER_SIZE / 2
};

// つり革配列
let straps = [];

// ジョイスティック状態
const joystick = {
    isActive: false,
    x: 0,
    y: 0,
    radius: 40, // 外側の円
    innerRadius: 20 // 内側の円
};

let lastSpawnTime = 0;

// ジョイスティック要素取得
const joystickOuter = document.getElementById('joystickOuter');
const joystickInner = document.getElementById('joystickInner');

// ハイスコア初期化
document.getElementById('highscoreValue').textContent = highscore;

// =============== イベントリスナー ===============

// ジョイスティック: マウスイベント
document.addEventListener('mousedown', (e) => {
    if (joystickOuter.contains(e.target) || joystickOuter === e.target) {
        joystick.isActive = true;
        updateJoystick(e.clientX, e.clientY);
    }
});

document.addEventListener('mousemove', (e) => {
    if (joystick.isActive) {
        updateJoystick(e.clientX, e.clientY);
    }
});

document.addEventListener('mouseup', () => {
    joystick.isActive = false;
    resetJoystick();
});

// ジョイスティック: タッチイベント
document.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    if (joystickOuter.contains(e.target) || joystickOuter === e.target) {
        joystick.isActive = true;
        updateJoystick(touch.clientX, touch.clientY);
    }
});

document.addEventListener('touchmove', (e) => {
    if (joystick.isActive) {
        const touch = e.touches[0];
        updateJoystick(touch.clientX, touch.clientY);
    }
    e.preventDefault();
});

document.addEventListener('touchend', () => {
    joystick.isActive = false;
    resetJoystick();
});

// リスタートボタン
document.getElementById('restartBtn').addEventListener('click', restartGame);

// 難易度ボタン（ゲームオーバー画面内）
document.getElementById('goEasy').addEventListener('click', () => changeDifficulty('easy'));
document.getElementById('goNormal').addEventListener('click', () => changeDifficulty('normal'));
document.getElementById('goHard').addEventListener('click', () => changeDifficulty('hard'));

// =============== ジョイスティック関数 ===============

function updateJoystick(clientX, clientY) {
    const rect = joystickOuter.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    let deltaX = clientX - centerX;
    let deltaY = clientY - centerY;
    
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const maxDistance = 40; // 外側の円の半径
    
    if (distance > maxDistance) {
        const angle = Math.atan2(deltaY, deltaX);
        deltaX = Math.cos(angle) * maxDistance;
        deltaY = Math.sin(angle) * maxDistance;
    }
    
    joystick.x = deltaX;
    joystick.y = deltaY;
    
    // プレイヤー移動
    const moveAmount = (joystick.x / maxDistance) * player.speed;
    player.targetX += moveAmount;
    
    // プレイヤーをキャンバス内に留める
    player.targetX = Math.max(0, Math.min(player.targetX, CANVAS_WIDTH - player.width));
    
    // ジョイスティック内側を移動
    joystickInner.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
}

function resetJoystick() {
    joystick.x = 0;
    joystick.y = 0;
    joystickInner.style.transform = 'translate(0, 0)';
}

// 難易度切り替え関数
function changeDifficulty(difficulty) {
    if (!gameRunning) {
        currentDifficulty = difficulty;
        STRAP_SPEED = DIFFICULTY_SETTINGS[difficulty].strap_speed;
        SPAWN_INTERVAL = DIFFICULTY_SETTINGS[difficulty].spawn_interval;
        
        // ボタンのactive状態を更新
        document.querySelectorAll('.difficulty-btn-small').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-difficulty="${difficulty}"]`).classList.add('active');
    }
}

// =============== ゲーム関数 ===============

function spawnStrap() {
    const now = Date.now();
    if (now - lastSpawnTime > SPAWN_INTERVAL) {
        const x = Math.random() * (CANVAS_WIDTH - STRAP_WIDTH);
        straps.push({
            x: x,
            y: -STRAP_HEIGHT,
            width: STRAP_WIDTH,
            height: STRAP_HEIGHT,
            passed: false
        });
        lastSpawnTime = now;
    }
}

function updatePlayer() {
    // スムーズな移動
    player.x += (player.targetX - player.x) * 0.1;
}

function updateStraps() {
    for (let i = straps.length - 1; i >= 0; i--) {
        straps[i].y += STRAP_SPEED;
        
        // スコア加算（つり革が通過したとき）
        if (!straps[i].passed && straps[i].y > player.y) {
            straps[i].passed = true;
            score++;
            document.getElementById('scoreValue').textContent = score;
        }
        
        // 衝突判定
        if (checkCollision(player, straps[i])) {
            gameOver();
        }
        
        // 画面外のつり革削除
        if (straps[i].y > CANVAS_HEIGHT) {
            straps.splice(i, 1);
        }
    }
}

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function drawGame() {
    // 背景
    ctx.fillStyle = 'rgba(135, 206, 235, 0.3)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // プレイヤー描画
    drawPlayer();
    
    // つり革描画
    drawStraps();
    
    // グリッド線（デザイン用）
    drawGridLines();
}

function drawPlayer() {
    // 電車の影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(player.x - 5, player.y + player.height + 2, player.width + 10, 4);
    
    // 電車の本体（赤色）
    ctx.fillStyle = 'linear-gradient(135deg, #DC143C 0%, #FF4444 100%)';
    ctx.fillRect(player.x, player.y, player.width, player.height);
    
    // 電車の窓
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(player.x + 4, player.y + 4, 8, 8);
    ctx.fillRect(player.x + player.width - 12, player.y + 4, 8, 8);
    
    // 窓の枠
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.strokeRect(player.x + 4, player.y + 4, 8, 8);
    ctx.strokeRect(player.x + player.width - 12, player.y + 4, 8, 8);
    
    // 電車の前面ライト
    ctx.fillStyle = '#FFFF00';
    ctx.beginPath();
    ctx.arc(player.x + player.width / 2, player.y + 2, 2, 0, Math.PI * 2);
    ctx.fill();
    
    // 電車の車輪
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x + 6, player.y + player.height, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(player.x + player.width - 6, player.y + player.height, 3, 0, Math.PI * 2);
    ctx.stroke();
}

function drawStraps() {
    for (let strap of straps) {
        // 岩の影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.ellipse(strap.x + strap.width / 2, strap.y + strap.height + 2, 
                    strap.width / 2 + 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 岩本体（グレーの不規則な形）
        ctx.fillStyle = 'linear-gradient(135deg, #808080 0%, #A9A9A9 50%, #696969 100%)';
        ctx.beginPath();
        // 岩のいびつな形を作成
        ctx.moveTo(strap.x + 5, strap.y + 5);
        ctx.lineTo(strap.x + strap.width - 8, strap.y + 3);
        ctx.lineTo(strap.x + strap.width - 3, strap.y + strap.height / 2);
        ctx.lineTo(strap.x + strap.width - 6, strap.y + strap.height - 4);
        ctx.lineTo(strap.x + 8, strap.y + strap.height - 2);
        ctx.lineTo(strap.x + 2, strap.y + strap.height / 2 + 3);
        ctx.closePath();
        ctx.fill();
        
        // 岩の輪郭線
        ctx.strokeStyle = '#505050';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // 岩の光と影（立体感）
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(strap.x + strap.width / 3, strap.y + strap.height / 3, 4, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.arc(strap.x + strap.width * 2 / 3, strap.y + strap.height * 2 / 3, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // 岩の質感（点を打つ）
        ctx.fillStyle = 'rgba(80, 80, 80, 0.4)';
        for (let i = 0; i < 8; i++) {
            const px = strap.x + Math.random() * strap.width;
            const py = strap.y + Math.random() * strap.height;
            ctx.beginPath();
            ctx.arc(px, py, 1, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function drawGridLines() {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    
    // 縦線
    for (let x = 0; x < CANVAS_WIDTH; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
    }
    
    // 横線
    for (let y = 0; y < CANVAS_HEIGHT; y += 60) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
    }
}

function gameOver() {
    gameRunning = false;
    
    // ハイスコア更新
    if (score > highscore) {
        highscore = score;
        localStorage.setItem('moyayubiHighscore', highscore);
        document.getElementById('highscoreValue').textContent = highscore;
    }
    
    // ゲームオーバー画面表示
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOverOverlay').style.display = 'flex';
}

function restartGame() {
    // ゲーム開始
    gameRunning = true;
    score = 0;
    straps = [];
    lastSpawnTime = Date.now();
    player.x = CANVAS_WIDTH / 2 - PLAYER_SIZE / 2;
    player.targetX = CANVAS_WIDTH / 2 - PLAYER_SIZE / 2;
    
    // 選択された難易度を適用
    STRAP_SPEED = DIFFICULTY_SETTINGS[currentDifficulty].strap_speed;
    SPAWN_INTERVAL = DIFFICULTY_SETTINGS[currentDifficulty].spawn_interval;
    
    // UI更新
    document.getElementById('scoreValue').textContent = score;
    document.getElementById('gameOverOverlay').style.display = 'none';
    
    // ゲームループ再開
    gameLoop();
}

// =============== ゲームループ ===============

function gameLoop() {
    if (gameRunning) {
        spawnStrap();
        updatePlayer();
        updateStraps();
        drawGame();
    }
    requestAnimationFrame(gameLoop);
}

// ゲーム開始
gameLoop();
