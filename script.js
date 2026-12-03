"use strict";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const healthLabel = document.querySelector("#health");
const message = document.querySelector("#message");
const restartButton = document.querySelector("#restart");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const WORLD_WIDTH = 2900;
const GROUND_Y = 468;
const GRAVITY = 0.62;
const PLAYER_SPEED = 3.8;
const JUMP_POWER = 12.5;

const platforms = [
  { x: 0, y: GROUND_Y, width: 750, height: 120 },
  { x: 850, y: GROUND_Y, width: 690, height: 120 },
  { x: 1660, y: GROUND_Y, width: 660, height: 120 },
  { x: 2450, y: GROUND_Y, width: 450, height: 120 },
  { x: 270, y: 380, width: 120, height: 18 },
  { x: 490, y: 328, width: 130, height: 18 },
  { x: 910, y: 400, width: 130, height: 18 },
  { x: 1120, y: 345, width: 150, height: 18 },
  { x: 1370, y: 392, width: 110, height: 18 },
  { x: 1780, y: 390, width: 150, height: 18 },
  { x: 2020, y: 335, width: 140, height: 18 },
  { x: 2510, y: 390, width: 120, height: 18 },
];

const enemyStart = [
  { x: 390, left: 350, right: 520 },
  { x: 700, left: 650, right: 735 },
  { x: 1020, left: 880, right: 1090 },
  { x: 1300, left: 1280, right: 1510 },
  { x: 1850, left: 1690, right: 1970 },
  { x: 2200, left: 2160, right: 2290 },
  { x: 2650, left: 2480, right: 2780 },
];

const spikes = [
  { x: 575, count: 3 },
  { x: 1120, count: 3 },
  { x: 1920, count: 3 },
  { x: 2540, count: 2 },
];

const keys = { left: false, right: false };
const touchState = new Map();
const stars = Array.from({ length: 72 }, (_, index) => ({
  x: (index * 137 + 43) % WORLD_WIDTH,
  y: 24 + ((index * 71 + 19) % 260),
  size: index % 5 === 0 ? 2 : 1,
  phase: (index * 13) % 90,
}));

let state = "ready";
let player;
let enemies;
let cameraX = 0;
let lastTime = 0;
let frame = 0;
let checkpointX = 70;

function resetGame() {
  player = {
    x: 70,
    y: GROUND_Y - 52,
    width: 34,
    height: 52,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    health: 3,
    invulnerable: 0,
    attackTimer: 0,
    attackCooldown: 0,
    attackHits: new Set(),
    previousY: GROUND_Y - 52,
  };
  enemies = enemyStart.map((enemy, index) => ({
    ...enemy,
    y: GROUND_Y - 34,
    width: 34,
    height: 34,
    direction: index % 2 === 0 ? 1 : -1,
    alive: true,
  }));
  cameraX = 0;
  checkpointX = 70;
  state = "ready";
  updateHud();
  message.textContent = "ゴールを目指そう。ロボットはジャンプで踏んでも倒せるよ！";
  restartButton.hidden = true;
}

function updateHud() {
  const hearts = "♥ ".repeat(player.health).trim();
  const emptyHearts = "♡ ".repeat(3 - player.health).trim();
  healthLabel.textContent = [hearts, emptyHearts].filter(Boolean).join(" ");
  healthLabel.setAttribute("aria-label", `ライフ ${player.health}`);
}

function startGame() {
  if (state === "ready") {
    state = "running";
    canvas.focus({ preventScroll: true });
    message.textContent = "敵を倒しながら、右端のゴールを目指そう。";
  }
}

function finishGame(nextState) {
  state = nextState;
  restartButton.hidden = false;
  if (nextState === "won") {
    message.textContent = "ミッションクリア！見事にゴールへたどり着いた！";
  } else {
    message.textContent = "ゲームオーバー。もう一度挑戦してみよう！";
  }
}

function damagePlayer(knockback = 1) {
  if (player.invulnerable > 0 || state !== "running") return;
  player.health -= 1;
  player.invulnerable = 80;
  player.vx = -knockback * 3.5;
  player.vy = -5.5;
  updateHud();

  if (player.health <= 0) {
    finishGame("lost");
  }
}

function overlaps(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function update(scale) {
  frame += scale;
  if (state !== "running") return;

  if (player.invulnerable > 0) player.invulnerable -= scale;
  if (player.attackTimer > 0) player.attackTimer -= scale;
  if (player.attackCooldown > 0) player.attackCooldown -= scale;

  if (keys.left !== keys.right) {
    player.vx = keys.left ? -PLAYER_SPEED : PLAYER_SPEED;
    player.facing = keys.left ? -1 : 1;
  } else {
    player.vx *= Math.pow(0.72, scale);
  }

  player.x += player.vx * scale;
  player.x = Math.max(0, Math.min(WORLD_WIDTH - player.width, player.x));
  player.previousY = player.y;
  player.vy = Math.min(player.vy + GRAVITY * scale, 14);
  player.y += player.vy * scale;
  player.grounded = false;

  for (const platform of platforms) {
    const wasAbove = player.previousY + player.height <= platform.y;
    const isCrossing = player.y + player.height >= platform.y;
    const horizontalOverlap =
      player.x + player.width > platform.x &&
      player.x < platform.x + platform.width;
    if (player.vy >= 0 && wasAbove && isCrossing && horizontalOverlap) {
      player.y = platform.y - player.height;
      player.vy = 0;
      player.grounded = true;
    }
  }

  if (player.x > 800) checkpointX = 865;
  if (player.x > 1600) checkpointX = 1675;
  if (player.x > 2390) checkpointX = 2465;

  if (player.y > HEIGHT + 70) {
    damagePlayer(1);
    if (state === "running") {
      player.x = checkpointX;
      player.y = GROUND_Y - player.height - 2;
      player.vx = 0;
      player.vy = 0;
      cameraX = Math.max(0, Math.min(WORLD_WIDTH - WIDTH, player.x - 250));
    }
  }

  if (player.x + player.width >= WORLD_WIDTH - 100) {
    finishGame("won");
    return;
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.x += enemy.direction * 0.75 * scale;
    if (enemy.x <= enemy.left || enemy.x + enemy.width >= enemy.right) {
      enemy.direction *= -1;
    }

    const enemyBox = {
      x: enemy.x + 2,
      y: enemy.y + 2,
      width: enemy.width - 4,
      height: enemy.height - 2,
    };
    if (player.attackTimer > 0 && !player.attackHits.has(enemy)) {
      const attackBox = {
        x: player.facing > 0 ? player.x + player.width - 2 : player.x - 30,
        y: player.y + 12,
        width: 32,
        height: 27,
      };
      if (overlaps(attackBox, enemyBox)) {
        enemy.alive = false;
        player.attackHits.add(enemy);
        continue;
      }
    }

    const playerBox = {
      x: player.x + 3,
      y: player.y + 2,
      width: player.width - 6,
      height: player.height - 2,
    };
    if (!overlaps(playerBox, enemyBox)) continue;

    const cameFromAbove =
      player.vy > 0 && player.previousY + player.height <= enemy.y + 12;
    if (cameFromAbove) {
      enemy.alive = false;
      player.y = enemy.y - player.height;
      player.vy = -8;
      player.grounded = false;
    } else {
      damagePlayer(player.x < enemy.x ? -1 : 1);
    }
  }

  const playerBounds = {
    x: player.x + 5,
    y: player.y + 3,
    width: player.width - 10,
    height: player.height - 4,
  };
  for (const hazard of spikes) {
    const hazardBox = { x: hazard.x, y: GROUND_Y - 25, width: hazard.count * 22, height: 25 };
    if (overlaps(playerBounds, hazardBox)) {
      damagePlayer(player.x < hazard.x ? -1 : 1);
      break;
    }
  }

  const targetCamera = Math.max(
    0,
    Math.min(WORLD_WIDTH - WIDTH, player.x - WIDTH * 0.38),
  );
  cameraX += (targetCamera - cameraX) * Math.min(1, 0.12 * scale);
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#342451");
  sky.addColorStop(0.62, "#69416b");
  sky.addColorStop(1, "#e78980");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const sunGlow = ctx.createRadialGradient(700, 155, 8, 700, 155, 170);
  sunGlow.addColorStop(0, "rgba(255, 201, 145, .34)");
  sunGlow.addColorStop(1, "rgba(255, 201, 145, 0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(500, 0, 400, 340);

  for (const star of stars) {
    const screenX = star.x - cameraX * 0.18;
    const wrappedX = ((screenX % (WIDTH + 30)) + WIDTH + 30) % (WIDTH + 30);
    const alpha = 0.38 + Math.sin(frame * 0.035 + star.phase) * 0.22;
    ctx.fillStyle = `rgba(255, 238, 210, ${alpha})`;
    ctx.fillRect(wrappedX, star.y, star.size, star.size);
  }

  drawHills("#543a61", 305, 0.24, 105);
  drawHills("#46314f", 365, 0.42, 75);

  ctx.fillStyle = "rgba(31, 26, 48, .24)";
  ctx.fillRect(0, GROUND_Y - 22, WIDTH, 28);
}

function drawHills(color, baseY, speed, height) {
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT);
  for (let x = -80; x <= WIDTH + 100; x += 10) {
    const worldX = x + cameraX * speed;
    const y =
      baseY -
      Math.sin(worldX * 0.009) * height * 0.48 -
      Math.sin(worldX * 0.021 + 2) * height * 0.2;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.save();
  ctx.translate(-cameraX * speed, 0);
  const firstBuilding = Math.floor((cameraX * speed) / 58) * 58 - 58;
  for (let x = firstBuilding; x < cameraX * speed + WIDTH + 90; x += 58) {
    const buildingHeight = 24 + ((Math.floor(x / 58) * 37 + 900) % 56);
    ctx.fillStyle = "rgba(32, 27, 46, .22)";
    ctx.fillRect(x, baseY - buildingHeight, 42, buildingHeight);
    ctx.fillStyle = "rgba(255, 215, 164, .22)";
    for (let row = 0; row < Math.floor(buildingHeight / 13); row += 1) {
      if ((Math.floor(x / 58) + row) % 3 !== 0) {
        ctx.fillRect(x + 8, baseY - buildingHeight + 9 + row * 13, 3, 4);
        ctx.fillRect(x + 24, baseY - buildingHeight + 9 + row * 13, 3, 4);
      }
    }
  }
  ctx.restore();
}

function drawPlatforms() {
  for (const platform of platforms) {
    const x = platform.x - cameraX;
    if (x + platform.width < -5 || x > WIDTH + 5) continue;

    const isGround = platform.height > 50;
    ctx.fillStyle = isGround ? "#272335" : "#342c40";
    ctx.fillRect(x, platform.y, platform.width, platform.height);
    ctx.fillStyle = isGround ? "#d2ff69" : "#a8eb78";
    ctx.fillRect(x, platform.y, platform.width, 4);

    if (isGround) {
      ctx.fillStyle = "rgba(16, 16, 26, .48)";
      for (let tileX = x + 12; tileX < x + platform.width; tileX += 32) {
        ctx.fillRect(tileX, platform.y + 18, 1, Math.min(40, platform.height - 18));
      }
      ctx.fillStyle = "rgba(193, 159, 213, .24)";
      for (let tileX = x + 5; tileX < x + platform.width; tileX += 32) {
        ctx.fillRect(tileX, platform.y + 13, 8, 2);
      }
    } else {
      ctx.fillStyle = "rgba(225, 203, 239, .2)";
      ctx.fillRect(x + 8, platform.y + 8, platform.width - 16, 2);
      ctx.fillStyle = "#67516d";
      ctx.fillRect(x + 8, platform.y + platform.height, 5, 9);
      ctx.fillRect(x + platform.width - 13, platform.y + platform.height, 5, 9);
    }
  }

  for (const hazard of spikes) {
    const x = hazard.x - cameraX;
    ctx.fillStyle = "#ff769f";
    ctx.beginPath();
    for (let index = 0; index < hazard.count; index += 1) {
      const spikeX = x + index * 22;
      ctx.moveTo(spikeX, GROUND_Y);
      ctx.lineTo(spikeX + 11, GROUND_Y - 24);
      ctx.lineTo(spikeX + 22, GROUND_Y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 228, 230, .7)";
    for (let index = 0; index < hazard.count; index += 1) {
      ctx.fillRect(x + index * 22 + 10, GROUND_Y - 19, 2, 8);
    }
  }
}

function drawGoal() {
  const x = WORLD_WIDTH - 94 - cameraX;
  ctx.fillStyle = "#e9e3ce";
  ctx.fillRect(x, GROUND_Y - 92, 4, 92);
  ctx.fillStyle = "#d3ff69";
  ctx.beginPath();
  ctx.moveTo(x + 4, GROUND_Y - 91);
  ctx.lineTo(x + 43, GROUND_Y - 78);
  ctx.lineTo(x + 4, GROUND_Y - 65);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(211, 255, 105, .17)";
  ctx.fillRect(x - 9, GROUND_Y - 9, 22, 9);
}

function drawEnemy(enemy) {
  const x = enemy.x - cameraX;
  const bob = Math.sin(frame * 0.12 + enemy.x) * 1.5;
  ctx.save();
  ctx.translate(x + enemy.width / 2, enemy.y + bob);
  ctx.scale(enemy.direction, 1);

  ctx.fillStyle = "rgba(17, 15, 27, .23)";
  ctx.beginPath();
  ctx.ellipse(0, enemy.height + 2, 19, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#45405e";
  roundedRect(-15, 4, 30, 25, 8);
  ctx.fill();
  ctx.fillStyle = "#8981a7";
  roundedRect(-12, 1, 24, 24, 7);
  ctx.fill();
  ctx.fillStyle = "#282339";
  roundedRect(-10, 7, 20, 10, 4);
  ctx.fill();
  ctx.fillStyle = "#ff6fae";
  ctx.fillRect(-6, 10, 4, 4);
  ctx.fillRect(3, 10, 4, 4);
  ctx.fillStyle = "#39334f";
  ctx.fillRect(-10, 27, 7, 5);
  ctx.fillRect(4, 27, 7, 5);
  ctx.fillStyle = "#d3ff69";
  ctx.fillRect(-2, 20, 4, 2);
  ctx.restore();
}

function drawPlayer() {
  if (player.invulnerable > 0 && Math.floor(frame / 5) % 2 === 0) return;
  const x = player.x - cameraX;
  const moving = Math.abs(player.vx) > 0.5 && player.grounded;
  const legSwing = moving ? Math.sin(frame * 0.28) * 3 : 0;
  const attackActive = player.attackTimer > 0;

  ctx.save();
  ctx.translate(x + player.width / 2, player.y);
  if (player.facing < 0) ctx.scale(-1, 1);

  if (attackActive) {
    ctx.fillStyle = "rgba(211, 255, 105, .18)";
    ctx.beginPath();
    ctx.ellipse(28, 27, 24, 23, 0, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.strokeStyle = "#e7ff9f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(27, 27, 19, -0.85, 0.85);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(17, 15, 27, .27)";
  ctx.beginPath();
  ctx.ellipse(0, player.height + 2, 17, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#28243c";
  roundedRect(-11, 34 + legSwing, 9, 16, 4);
  ctx.fill();
  roundedRect(3, 34 - legSwing, 9, 16, 4);
  ctx.fill();
  ctx.fillStyle = "#d3ff69";
  roundedRect(-13, 47 + legSwing, 13, 5, 2);
  ctx.fill();
  roundedRect(1, 47 - legSwing, 13, 5, 2);
  ctx.fill();

  ctx.fillStyle = "#f4a17f";
  roundedRect(-12, 14, 24, 24, 7);
  ctx.fill();
  ctx.fillStyle = "#504477";
  roundedRect(-14, 23, 28, 17, 6);
  ctx.fill();
  ctx.fillStyle = "#ff7da9";
  ctx.beginPath();
  ctx.moveTo(-13, 24);
  ctx.lineTo(-27, 20 + Math.sin(frame * 0.16) * 3);
  ctx.lineTo(-13, 31);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffe0b0";
  roundedRect(-11, 2, 22, 21, 8);
  ctx.fill();
  ctx.fillStyle = "#302a42";
  roundedRect(-12, 0, 24, 9, 6);
  ctx.fill();
  ctx.fillStyle = "#fff9e8";
  ctx.fillRect(3, 10, 5, 5);
  ctx.fillStyle = "#332b42";
  ctx.fillRect(6, 11, 2, 4);
  ctx.fillStyle = "#d3ff69";
  ctx.fillRect(-6, 28, 5, 4);
  ctx.restore();
}

function drawWorldLabel() {
  const progress = Math.min(1, player.x / (WORLD_WIDTH - 100));
  const barWidth = 118;
  const x = WIDTH - barWidth - 24;
  ctx.fillStyle = "rgba(31, 25, 45, .52)";
  roundedRect(x, 20, barWidth, 25, 7);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, .76)";
  ctx.font = "10px monospace";
  ctx.textAlign = "left";
  ctx.fillText("DISTANCE", x + 10, 36);
  ctx.fillStyle = "rgba(255, 255, 255, .22)";
  roundedRect(x + 64, 29, 43, 7, 4);
  ctx.fill();
  ctx.fillStyle = "#d3ff69";
  roundedRect(x + 64, 29, 43 * progress, 7, 4);
  ctx.fill();
}

function drawOverlay(title, subtitle, accent) {
  ctx.fillStyle = "rgba(25, 20, 39, .66)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "rgba(26, 25, 37, .88)";
  roundedRect(WIDTH / 2 - 205, HEIGHT / 2 - 80, 410, 160, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(232, 224, 255, .23)";
  ctx.lineWidth = 1;
  roundedRect(WIDTH / 2 - 205, HEIGHT / 2 - 80, 410, 160, 14);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = "bold 11px monospace";
  ctx.fillText("NEON RUNNER  /  STAGE 01", WIDTH / 2, HEIGHT / 2 - 42);
  ctx.fillStyle = "#fff8ed";
  ctx.font = "bold 34px sans-serif";
  ctx.fillText(title, WIDTH / 2, HEIGHT / 2 + 5);
  ctx.fillStyle = "rgba(255, 248, 237, .77)";
  ctx.font = "14px sans-serif";
  ctx.fillText(subtitle, WIDTH / 2, HEIGHT / 2 + 39);
}

function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  drawBackground();
  drawPlatforms();
  drawGoal();
  for (const enemy of enemies) {
    if (enemy.alive) drawEnemy(enemy);
  }
  drawPlayer();
  drawWorldLabel();

  if (state === "ready") {
    drawOverlay("冒険を始めよう", "Enter または画面をクリックしてスタート", "#d3ff69");
  } else if (state === "won") {
    drawOverlay("STAGE CLEAR!", "おめでとう！もう一度遊ぶなら下のボタンへ", "#d3ff69");
  } else if (state === "lost") {
    drawOverlay("GAME OVER", "あきらめないで。もう一度チャレンジ！", "#ff8ab5");
  }
}

function gameLoop(time) {
  const scale = lastTime === 0 ? 1 : Math.min((time - lastTime) / (1000 / 60), 2);
  lastTime = time;
  update(scale);
  render();
  requestAnimationFrame(gameLoop);
}

const keyActions = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};
const jumpKeys = new Set(["ArrowUp", "KeyW", "Space"]);
const attackKeys = new Set(["KeyJ", "KeyX"]);

window.addEventListener("keydown", (event) => {
  if (event.code === "Enter" && state === "ready") {
    event.preventDefault();
    startGame();
  }
  if (keyActions[event.code] || jumpKeys.has(event.code) || attackKeys.has(event.code)) {
    event.preventDefault();
    startGame();
  }
  if (keyActions[event.code]) keys[keyActions[event.code]] = true;
  if (!event.repeat && jumpKeys.has(event.code) && state === "running") {
    player.vy = player.grounded ? -JUMP_POWER : player.vy;
    if (player.grounded) player.grounded = false;
  }
  if (!event.repeat && attackKeys.has(event.code) && state === "running") {
    player.attackQueued = true;
    if (player.attackCooldown <= 0) {
      player.attackTimer = 12;
      player.attackCooldown = 24;
      player.attackHits.clear();
    }
  }
});

window.addEventListener("keyup", (event) => {
  if (keyActions[event.code]) keys[keyActions[event.code]] = false;
});

window.addEventListener("blur", () => {
  keys.left = false;
  keys.right = false;
  touchState.clear();
});

canvas.addEventListener("pointerdown", () => startGame());
restartButton.addEventListener("click", () => {
  resetGame();
  startGame();
});

document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  const release = (event) => {
    if (event) event.preventDefault();
    touchState.delete(button);
    if (control === "left" || control === "right") {
      keys[control] = Array.from(touchState.values()).includes(control);
    }
  };

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    startGame();
    touchState.set(button, control);
    if (control === "left" || control === "right") keys[control] = true;
    if (control === "jump" && state === "running" && player.grounded) {
      player.vy = -JUMP_POWER;
      player.grounded = false;
    }
    if (control === "attack" && state === "running" && player.attackCooldown <= 0) {
      player.attackTimer = 12;
      player.attackCooldown = 24;
      player.attackHits.clear();
    }
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

canvas.addEventListener("keydown", (event) => {
  if (event.code === "Enter" && state === "ready") startGame();
});

resetGame();
requestAnimationFrame(gameLoop);
