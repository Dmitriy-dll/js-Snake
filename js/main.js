const gameContainer = document.getElementById('gameContainer');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const restartBtn = document.getElementById('restartBtn');
const scoreDisplay = document.getElementById('score');
const recordDisplay = document.getElementById('record');
const historyList = document.getElementById('historyList');

const BOX = 24;            
const WIDTH = 480;          
const HEIGHT = 480;
const SPEED = 80;          
const INITIAL_LENGTH = 6;


let running = false;
let paused = false;
let lastTime = null;
let head = { x: 120, y: 120 };        
let dir = { x: 1, y: 0 };             
let nextDir = { x: 1, y: 0 };
let path = [];                        
let segments = [];                    
let segmentSpacing = BOX;             
let targetLength = INITIAL_LENGTH;    
let food = null;
let score = 0;
let animationId = null;


const KEY_RECORD = 'snakeRecord_v1';
const KEY_HISTORY = 'snakeHistory_v1';


recordDisplay.textContent = 'Рекорд: ' + (localStorage.getItem(KEY_RECORD) || 0);
loadHistoryUI();


startBtn.addEventListener('click', onStart);
pauseBtn.addEventListener('click', onPause);
restartBtn.addEventListener('click', onRestart);
document.addEventListener('keydown', onKey);

function onStart() {
  resetGame();
  running = true;
  paused = false;
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  restartBtn.disabled = false;
  lastTime = null;
  animationId = requestAnimationFrame(loop);
}

function onPause() {
  if (!running) return;
  paused = !paused;
  pauseBtn.textContent = paused ? '▶ Resume' : '⏸ Pause';
  if (!paused) {
    lastTime = null;
    animationId = requestAnimationFrame(loop);
  } else {
    if (animationId) cancelAnimationFrame(animationId);
  }
}

function onRestart() {
  if (animationId) cancelAnimationFrame(animationId);
  resetGame();
  running = true;
  paused = false;
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  pauseBtn.textContent = '⏸ Pause';
  lastTime = null;
  animationId = requestAnimationFrame(loop);
}

function onKey(e) {
  if (e.key === 'ArrowUp' && dir.y !== 1) nextDir = { x: 0, y: -1 };
  if (e.key === 'ArrowDown' && dir.y !== -1) nextDir = { x: 0, y: 1 };
  if (e.key === 'ArrowLeft' && dir.x !== 1) nextDir = { x: -1, y: 0 };
  if (e.key === 'ArrowRight' && dir.x !== -1) nextDir = { x: 1, y: 0 };

  if (e.key === ' ' && running) {
    e.preventDefault();
    onPause();
  }
}

function resetGame() {
  head = { x: Math.floor(WIDTH / 2 / BOX) * BOX, y: Math.floor(HEIGHT / 2 / BOX) * BOX };
  dir = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
  path = [];
  segments = [];
  targetLength = INITIAL_LENGTH;
  score = 0;
  scoreDisplay.textContent = 'Рахунок: 0';

  path.push({ x: head.x, y: head.y });
  for (let i = 1; i < 200; i++) {
    path.push({ x: head.x - i * 1, y: head.y });
  }
  for (let i = 0; i < targetLength; i++) {
    const p = getPointAtDistance(path, i * segmentSpacing);
    segments[i] = { x: p.x, y: p.y };
  }

  spawnFood();
  render(); 
}

function loop(ts) {
  if (!lastTime) lastTime = ts;
  const dt = (ts - lastTime) / 1000; 
  lastTime = ts;
  if (!paused && running) {
    step(dt);
    render();
  }
  animationId = requestAnimationFrame(loop);
}

function step(dt) {
  dir = nextDir;

  head.x += dir.x * SPEED * dt;
  head.y += dir.y * SPEED * dt;

  path.unshift({ x: head.x, y: head.y });

  const maxPathLen = Math.ceil((targetLength + 50) * (segmentSpacing / 1));
  if (path.length > maxPathLen) path.length = maxPathLen;

  for (let i = 0; i < targetLength; i++) {
    const desired = i * segmentSpacing;
    const p = getPointAtDistance(path, desired);
    if (p) {
      if (!segments[i]) segments[i] = { x: p.x, y: p.y };
      else {
        segments[i].x += (p.x - segments[i].x) * 0.9;
        segments[i].y += (p.y - segments[i].y) * 0.9;
      }
    }
  }

  if (head.x < 0 || head.x > WIDTH - BOX || head.y < 0 || head.y > HEIGHT - BOX) {
    return finishGame();
  }

  for (let i = 4; i < segments.length; i++) {
    const s = segments[i];
    const dx = head.x - s.x;
    const dy = head.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist < BOX * 0.75) {
      return finishGame();
    }
  }

  const fx = food.x + BOX / 2;
  const fy = food.y + BOX / 2;
  const hx = head.x + BOX / 2;
  const hy = head.y + BOX / 2;
  const distFood = Math.hypot(hx - fx, hy - fy);
  if (distFood < BOX * 0.9) {
    targetLength += 1;
    score += 1;
    scoreDisplay.textContent = 'Рахунок: ' + score;
    spawnFood();
  }
}

function getPointAtDistance(pathArr, distance) {
  if (pathArr.length === 0) return null;
  let acc = 0;
  for (let i = 0; i < pathArr.length - 1; i++) {
    const p0 = pathArr[i];
    const p1 = pathArr[i + 1];
    const segLen = Math.hypot(p0.x - p1.x, p0.y - p1.y);
    if (acc + segLen >= distance) {
      const remain = distance - acc;
      const t = segLen === 0 ? 0 : remain / segLen;
      return {
        x: p0.x + (p1.x - p0.x) * t,
        y: p0.y + (p1.y - p0.y) * t
      };
    }
    acc += segLen;
  }
  return pathArr[pathArr.length - 1];
}

function spawnFood() {
  const cols = Math.floor(WIDTH / BOX);
  const rows = Math.floor(HEIGHT / BOX);
  let attempts = 0;
  while (attempts < 200) {
    attempts++;
    const gx = Math.floor(Math.random() * cols) * BOX;
    const gy = Math.floor(Math.random() * rows) * BOX;
    let ok = true;
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (!s) continue;
      const dx = s.x - gx;
      const dy = s.y - gy;
      if (Math.hypot(dx, dy) < BOX * 0.9) {
        ok = false;
        break;
      }
    }
    if (ok) {
      food = { x: gx, y: gy };
      return;
    }
  }
  food = { x: 0, y: 0 };
}

function render() {
  gameContainer.innerHTML = '';

  const foodEl = document.createElement('div');
  foodEl.className = 'food';
  foodEl.style.left = food.x + 'px';
  foodEl.style.top = food.y + 'px';
  const timeNow = Date.now();
  const scale = 1 + Math.sin(timeNow / 200) * 0.03;
  foodEl.style.transform = `scale(${scale})`;
  gameContainer.appendChild(foodEl);

  for (let i = targetLength - 1; i >= 0; i--) {
    const seg = segments[i];
    if (!seg) continue;
    if (i === 0) {

      const headEl = document.createElement('div');
      headEl.className = 'snake-head';
      headEl.style.left = seg.x + 'px';
      headEl.style.top = seg.y + 'px';

      const angle = Math.atan2(dir.y, dir.x) * 180 / Math.PI;
      headEl.style.transform = `rotate(${angle}deg)`;

      const e1 = document.createElement('div');
      e1.className = 'snake-eye eye-left';
      const e2 = document.createElement('div');
      e2.className = 'snake-eye eye-right';
      headEl.appendChild(e1);
      headEl.appendChild(e2);

      gameContainer.appendChild(headEl);
    } else {
      const segEl = document.createElement('div');
      segEl.className = 'snake-seg';
      segEl.style.left = seg.x + 'px';
      segEl.style.top = seg.y + 'px';
      const scaleSeg = 1 - Math.min(0.25, (i / targetLength) * 0.25);
      segEl.style.transform = `scale(${scaleSeg})`;
      gameContainer.appendChild(segEl);
    }
  }
}

function finishGame() {
  running = false;
  if (animationId) cancelAnimationFrame(animationId);
  animationId = null;
  setTimeout(() => {
    alert('Гра завершена! Рахунок: ' + score);
  }, 50);

  const prevRecord = parseInt(localStorage.getItem(KEY_RECORD) || '0', 10);
  if (score > prevRecord) {
    localStorage.setItem(KEY_RECORD, score);
    recordDisplay.textContent = 'Рекорд: ' + score;
  }

  const history = JSON.parse(localStorage.getItem(KEY_HISTORY) || '[]');
  history.unshift({ score: score, when: new Date().toISOString() });
  localStorage.setItem(KEY_HISTORY, JSON.stringify(history.slice(0, 50)));
  loadHistoryUI();

  startBtn.disabled = false;
  pauseBtn.disabled = true;
  restartBtn.disabled = false;
  paused = false;
  pauseBtn.textContent = '⏸ Pause';
}

function loadHistoryUI() {
  const history = JSON.parse(localStorage.getItem(KEY_HISTORY) || '[]');
  historyList.innerHTML = '';
  if (history.length === 0) {
    historyList.innerHTML = '<li style="color:var(--muted)">Немає ігор</li>';
    return;
  }
  history.forEach((h, i) => {
    const li = document.createElement('li');
    const date = new Date(h.when);
    li.textContent = `${date.toLocaleString()}: ${h.score} очок`;
    historyList.appendChild(li);
  });
}

(function init() {
  gameContainer.innerHTML = '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);font-weight:600">Натисніть Start щоб почати</div>';
})();
