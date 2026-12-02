'use strict';

const GRID_COUNT = 20;
const CELL_SIZE = 20; // 400px / 20칸
const FOOD_SCORE = 10;
const LEVEL_UP_SCORE = 50;
const LEVEL_SPEED_STEP_MS = 10; // 레벨마다 줄어드는 이동 간격
const MIN_TICK_MS = 20; // 이동 간격이 0 이하가 되지 않도록 하는 하한
const MAX_QUEUED_TURNS = 2;
const STORAGE_KEY = 'snakeHighScore';

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('high-score');
const levelEl = document.getElementById('level');
const difficultySelect = document.getElementById('difficulty');
const pauseButton = document.getElementById('pause-button');
const pauseScreen = document.getElementById('pause-screen');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startButton = document.getElementById('start-button');
const restartButton = document.getElementById('restart-button');
const resultTitle = document.getElementById('result-title');
const resultText = document.getElementById('result-text');

let snake; // snake[0]이 머리
let direction;
let turnQueue; // 아직 적용되지 않은 방향 입력
let food;
let score;
let level;
let baseTickMs; // 게임 시작 시 선택한 난이도의 이동 간격
let running = false;
let paused = false;
let timer = null;
let highScore = loadHighScore();

// localStorage가 차단된 환경에서도 게임은 동작해야 한다.
function loadHighScore() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

function saveHighScore() {
  try {
    localStorage.setItem(STORAGE_KEY, String(highScore));
  } catch {
    // 저장할 수 없으면 현재 페이지에서만 최고 점수를 유지한다.
  }
}

function resetState() {
  snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ];
  direction = DIRECTIONS.ArrowRight;
  turnQueue = [];
  score = 0;
  level = 1;
  food = createFood();
}

// 뱀이 없는 빈칸 중 하나를 고른다. 빈칸이 없으면 null.
function createFood() {
  const occupied = new Set(snake.map(({ x, y }) => y * GRID_COUNT + x));
  const emptyCells = [];
  for (let i = 0; i < GRID_COUNT * GRID_COUNT; i++) {
    if (!occupied.has(i)) emptyCells.push(i);
  }
  if (emptyCells.length === 0) return null;

  const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  return { x: cell % GRID_COUNT, y: Math.floor(cell / GRID_COUNT) };
}

function startGame() {
  resetState();
  baseTickMs = Number(difficultySelect.value);
  running = true;
  difficultySelect.disabled = true;
  pauseButton.disabled = false;
  setPaused(false);
  startScreen.hidden = true;
  gameOverScreen.hidden = true;
  updateScore();
  draw();
}

// 현재 난이도와 레벨에 맞는 간격으로 타이머를 다시 시작한다.
function restartTimer() {
  clearInterval(timer);
  const tickMs = baseTickMs - (level - 1) * LEVEL_SPEED_STEP_MS;
  timer = setInterval(tick, Math.max(MIN_TICK_MS, tickMs));
}

function setPaused(value) {
  paused = value;
  pauseButton.textContent = paused ? '계속하기' : '일시정지';
  pauseScreen.hidden = !paused;
  if (paused) {
    clearInterval(timer);
  } else {
    restartTimer();
  }
}

function togglePause() {
  if (running) setPaused(!paused);
}

function updateLevel() {
  const nextLevel = Math.floor(score / LEVEL_UP_SCORE) + 1;
  if (nextLevel === level) return;
  level = nextLevel;
  restartTimer();
}

function tick() {
  direction = turnQueue.shift() ?? direction;

  const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
  const ateFood = head.x === food.x && head.y === food.y;

  const hitWall =
    head.x < 0 || head.x >= GRID_COUNT || head.y < 0 || head.y >= GRID_COUNT;
  // 먹이를 먹지 않으면 꼬리가 빠지므로, 꼬리가 있던 칸으로는 이동할 수 있다.
  const body = ateFood ? snake : snake.slice(0, -1);
  const hitSelf = body.some(({ x, y }) => x === head.x && y === head.y);

  if (hitWall || hitSelf) {
    endGame('게임 오버');
    return;
  }

  snake.unshift(head);
  if (ateFood) {
    score += FOOD_SCORE;
    updateLevel();
    updateScore();
    food = createFood();
  } else {
    snake.pop();
  }

  draw();
  if (!food) endGame('클리어!');
}

function endGame(title) {
  clearInterval(timer);
  running = false;
  difficultySelect.disabled = false;
  pauseButton.disabled = true;
  resultTitle.textContent = title;
  resultText.textContent = `점수: ${score} · 레벨: ${level}`;
  gameOverScreen.hidden = false;
  restartButton.focus();
}

function updateScore() {
  if (score > highScore) {
    highScore = score;
    saveHighScore();
  }
  scoreEl.textContent = score;
  levelEl.textContent = level;
  highScoreEl.textContent = highScore;
}

function draw() {
  ctx.fillStyle = '#1d2e27';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#263a32';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < GRID_COUNT; i++) {
    const pos = i * CELL_SIZE + 0.5;
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, canvas.height);
    ctx.moveTo(0, pos);
    ctx.lineTo(canvas.width, pos);
  }
  ctx.stroke();

  if (food) {
    ctx.fillStyle = '#f0654f';
    ctx.beginPath();
    ctx.arc(
      (food.x + 0.5) * CELL_SIZE,
      (food.y + 0.5) * CELL_SIZE,
      CELL_SIZE / 2 - 3,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  snake.forEach(({ x, y }, index) => {
    ctx.fillStyle = index === 0 ? '#d3f5a5' : '#8fd16a';
    ctx.fillRect(
      x * CELL_SIZE + 1,
      y * CELL_SIZE + 1,
      CELL_SIZE - 2,
      CELL_SIZE - 2
    );
  });
}

function handleKeydown(event) {
  const next = DIRECTIONS[event.key];
  if (!next || !running) return;
  event.preventDefault(); // 방향키로 페이지가 스크롤되는 것을 막는다.
  if (paused) return;

  // 빠르게 연속으로 눌러도 반대 방향으로 돌지 않도록 마지막 입력과 비교한다.
  const last = turnQueue[turnQueue.length - 1] ?? direction;
  const sameAxis = (last.x === 0) === (next.x === 0);
  if (sameAxis || turnQueue.length >= MAX_QUEUED_TURNS) return;

  turnQueue.push(next);
}

document.addEventListener('keydown', handleKeydown);
startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', startGame);
pauseButton.addEventListener('click', togglePause);

resetState();
updateScore();
draw();
