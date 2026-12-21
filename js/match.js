import * as THREE from 'three';

const SAVE_KEY = 'phantom_alpha_save_v2';
const BOT_SKINS = ['#ff426f', '#59d9ff', '#f6c968', '#9b6dff', '#3ee6a8'];
const KNIFE_COLORS = ['#cfd8e7', '#ff426f', '#59d9ff', '#f6c968'];
const TARGET_WINS = 5;

let saveData = { nickname: 'FexSar', silver: 12500, xp: 35, level: 1 };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) saveData = { ...saveData, ...JSON.parse(raw) };
} catch {}

const canvas = document.getElementById('match-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#090C14');
scene.fog = new THREE.FogExp2('#090C14', 0.018);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 160);
scene.add(new THREE.AmbientLight('#ffffff', 1.1));
const dirLight = new THREE.DirectionalLight('#ffffff', 1.1);
dirLight.position.set(18, 30, 14);
scene.add(dirLight);

// Карта «НЕОН-КОМПЛЕКС» (блоки + коллизии)
const colliders = [];
const mapGroup = new THREE.Group();
scene.add(mapGroup);

const floor = new THREE.Mesh(
  new THREE.BoxGeometry(72, 1, 72),
  new THREE.MeshStandardMaterial({ color: '#111726', roughness: 0.8 })
);
floor.position.set(0, -0.5, 0);
mapGroup.add(floor);
mapGroup.add(new THREE.GridHelper(72, 36, '#23324d', '#151f33'));

function addWall(x, z, w, d, h = 5, color = '#1b253b') {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.2 })
  );
  mesh.position.set(x, h / 2, z);
  mapGroup.add(mesh);
  colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
}

function addSiteZone(name, x, z, color) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 3.85, 36),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.04, z);
  mapGroup.add(ring);
  return { name, x, z, radius: 4.2 };
}

// Периметр
addWall(0, -36, 72, 2, 6, '#151e30');
addWall(0, 36, 72, 2, 6, '#151e30');
addWall(-36, 0, 2, 72, 6, '#151e30');
addWall(36, 0, 2, 72, 6, '#151e30');

// Коридоры и укрытия
addWall(-12, -10, 14, 2.2, 4.5);
addWall(12, -10, 14, 2.2, 4.5);
addWall(-12, 10, 14, 2.2, 4.5);
addWall(12, 10, 14, 2.2, 4.5);
addWall(0, 0, 5, 5, 3.2, '#22314f');
addWall(-22, 0, 3, 12, 4);
addWall(22, 0, 3, 12, 4);
addWall(-8, -24, 6, 3, 2.4, '#273859');
addWall(8, 24, 6, 3, 2.4, '#273859');

const siteA = addSiteZone('A', -18, -21, '#ff426f');
const siteB = addSiteZone('B', 18, 21, '#59d9ff');

// Модель оружия от 1-го лица (автомат / нож)
const gunGroup = new THREE.Group();
const rifleMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.11, 0.14, 0.65),
  new THREE.MeshStandardMaterial({ color: '#2b364d', metalness: 0.7, roughness: 0.3 })
);
rifleMesh.position.set(0.28, -0.25, -0.52);
gunGroup.add(rifleMesh);

const knifeMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.04, 0.05, 0.34),
  new THREE.MeshStandardMaterial({ color: '#cfd8e7', metalness: 0.9, roughness: 0.15 })
);
knifeMesh.position.set(0.28, -0.24, -0.44);
knifeMesh.visible = false;
gunGroup.add(knifeMesh);
camera.add(gunGroup);
scene.add(camera);

const player = {
  team: 'T',
  pos: new THREE.Vector3(0, 1.7, 28),
  velY: 0,
  yaw: 0,
  pitch: 0,
  hp: 100,
  alive: true,
  weapon: 'rifle', // 'rifle' | 'knife'
  ammo: 30,
  maxAmmo: 30,
  reloading: false,
  fireCooldown: 0,
  recoil: 0
};

const bots = [];
const botGroup = new THREE.Group();
scene.add(botGroup);

function createBot(id, team, x, z) {
  const skinColor = BOT_SKINS[id % BOT_SKINS.length];
  const knifeColor = KNIFE_COLORS[id % KNIFE_COLORS.length];
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.42, 1.05, 4, 8),
    new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.45 })
  );
  body.position.y = 0.95;
  group.add(body);

  const knife = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.55),
    new THREE.MeshStandardMaterial({ color: knifeColor, metalness: 0.85, roughness: 0.2 })
  );
  knife.position.set(0.5, 1.05, 0.35);
  group.add(knife);

  group.position.set(x, 0, z);
  botGroup.add(group);
  return {
    id,
    name: `${team === 'T' ? 'T_Bot' : 'CT_Bot'}_${id}`,
    team,
    mesh: group,
    hp: 100,
    alive: true,
    spawn: new THREE.Vector3(x, 0, z),
    target: team === 'T' ? siteA : siteB,
    fireTimer: 0.8 + Math.random() * 1.2,
    skinColor,
    knifeColor
  };
}

function initBots() {
  botGroup.clear();
  bots.length = 0;
  const tSpawns = [[-6, 27], [6, 27], [-12, 29], [12, 29]];
  const ctSpawns = [[0, -27], [-8, -28], [8, -28], [-15, -26], [15, -26]];
  tSpawns.forEach((p, i) => bots.push(createBot(i + 1, 'T', p[0], p[1])));
  ctSpawns.forEach((p, i) => bots.push(createBot(i + 10, 'CT', p[0], p[1])));
}

const match = {
  scoreT: 0,
  scoreCT: 0,
  roundTime: 90,
  bombPlanted: false,
  bombPos: null,
  bombTimer: 35,
  bombActionProgress: 0,
  ended: false
};

function pushKillfeed(text) {
  const feed = document.getElementById('killfeed');
  const item = document.createElement('div');
  item.className = 'kill-item';
  item.textContent = text;
  feed.prepend(item);
  setTimeout(() => item.remove(), 3500);
}

function resolveCollision(pos, radius = 0.65) {
  for (const c of colliders) {
    const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = radius - dist;
      pos.x += (dx / dist) * overlap;
      pos.z += (dz / dist) * overlap;
    }
  }
}

function resetRound() {
  match.roundTime = 90;
  match.bombPlanted = false;
  match.bombPos = null;
  match.bombTimer = 35;
  match.bombActionProgress = 0;
  match.ended = false;
  document.getElementById('bomb-banner').classList.add('hidden');
  document.getElementById('round-overlay').classList.add('hidden');

  player.pos.set(0, 1.7, 28);
  player.velY = 0;
  player.yaw = 0;
  player.pitch = 0;
  player.hp = 100;
  player.alive = true;
  player.ammo = player.maxAmmo;
  player.reloading = false;

  initBots();
  bots.forEach((b, idx) => {
    b.target = idx % 2 === 0 ? siteA : siteB;
  });
}

function endRound(winnerTeam, reason) {
  if (match.ended) return;
  match.ended = true;
  if (winnerTeam === 'T') match.scoreT += 1;
  else match.scoreCT += 1;

  document.getElementById('score-t').textContent = match.scoreT;
  document.getElementById('score-ct').textContent = match.scoreCT;
  document.getElementById('round-title').textContent = winnerTeam === 'T' ? 'ПОБЕДА АТАКИ' : 'ПОБЕДА ЗАЩИТЫ';

  if (match.scoreT >= TARGET_WINS || match.scoreCT >= TARGET_WINS) {
    saveData.silver += 600;
    saveData.xp = (saveData.xp || 0) + 25;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); } catch {}
    document.getElementById('round-reason').textContent = `${reason} • Награда: +600 серебра`;
    document.getElementById('btn-next-round').textContent = 'НОВЫЙ МАТЧ';
  } else {
    document.getElementById('round-reason').textContent = reason;
    document.getElementById('btn-next-round').textContent = 'СЛЕДУЮЩИЙ РАУНД';
  }
  document.getElementById('round-overlay').classList.remove('hidden');
}

// Управление (тач + клавиатура)
const stick = { active: false, id: null, dx: 0, dy: 0 };
const stickZone = document.getElementById('stick-zone');
const stickKnob = document.getElementById('stick-knob');

stickZone.addEventListener('pointerdown', (e) => {
  stick.active = true;
  stick.id = e.pointerId;
  stickZone.setPointerCapture(e.pointerId);
});
stickZone.addEventListener('pointermove', (e) => {
  if (!stick.active || e.pointerId !== stick.id) return;
  const rect = stickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = 42;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const len = Math.hypot(dx, dy) || 1;
  if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
  stick.dx = dx / maxR;
  stick.dy = dy / maxR;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
});
const releaseStick = () => {
  stick.active = false;
  stick.dx = 0;
  stick.dy = 0;
  stickKnob.style.transform = 'translate(0px, 0px)';
};
stickZone.addEventListener('pointerup', releaseStick);
stickZone.addEventListener('pointercancel', releaseStick);

let lookId = null;
let lastLookX = 0;
let lastLookY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (e.clientX < window.innerWidth * 0.35 && e.clientY > window.innerHeight * 0.5) return;
  lookId = e.pointerId;
  lastLookX = e.clientX;
  lastLookY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerId !== lookId) return;
  const dx = e.clientX - lastLookX;
  const dy = e.clientY - lastLookY;
  lastLookX = e.clientX;
  lastLookY = e.clientY;
  player.yaw -= dx * 0.0055;
  player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch - dy * 0.0045));
});
window.addEventListener('pointerup', (e) => { if (e.pointerId === lookId) lookId = null; });

const keys = {};
window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

let firing = false;
const btnFire = document.getElementById('btn-fire');
btnFire.addEventListener('pointerdown', () => { firing = true; });
window.addEventListener('pointerup', () => { firing = false; });

document.getElementById('btn-weapon').addEventListener('click', () => {
  player.weapon = player.weapon === 'rifle' ? 'knife' : 'rifle';
  rifleMesh.visible = player.weapon === 'rifle';
  knifeMesh.visible = player.weapon === 'knife';
});

document.getElementById('btn-reload').addEventListener('click', () => {
  if (player.reloading || player.ammo === player.maxAmmo) return;
  player.reloading = true;
  setTimeout(() => {
    player.ammo = player.maxAmmo;
    player.reloading = false;
  }, 1100);
});

document.getElementById('btn-jump').addEventListener('click', () => {
  if (player.pos.y <= 1.72) player.velY = 7.2;
});

let holdingBombBtn = false;
const btnBomb = document.getElementById('btn-bomb');
btnBomb.addEventListener('pointerdown', () => { holdingBombBtn = true; });
window.addEventListener('pointerup', () => { holdingBombBtn = false; match.bombActionProgress = 0; });

document.getElementById('btn-next-round').addEventListener('click', () => {
  if (match.scoreT >= TARGET_WINS || match.scoreCT >= TARGET_WINS) {
    match.scoreT = 0;
    match.scoreCT = 0;
    document.getElementById('score-t').textContent = '0';
    document.getElementById('score-ct').textContent = '0';
  }
  resetRound();
});

document.getElementById('btn-lobby').addEventListener('click', () => {
  window.location.href = './index.html';
});

function shootPlayer() {
  if (!player.alive || match.ended || player.reloading || player.fireCooldown > 0) return;
  if (player.weapon === 'rifle') {
    if (player.ammo <= 0) return;
    player.ammo -= 1;
    player.fireCooldown = 0.14;
    player.recoil = 0.08;
  } else {
    player.fireCooldown = 0.42;
    player.recoil = 0.14;
  }

  const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ'));
  const maxDist = player.weapon === 'knife' ? 3.2 : 65;
  const dmg = player.weapon === 'knife' ? 65 : 34;

  for (const b of bots) {
    if (!b.alive || b.team === player.team) continue;
    const toBot = new THREE.Vector3(b.mesh.position.x - player.pos.x, 0.95 - player.pos.y, b.mesh.position.z - player.pos.z);
    const dist = toBot.length();
    if (dist > maxDist) continue;
    toBot.normalize();
    if (forward.dot(toBot) > 0.965) {
      b.hp -= dmg;
      if (b.hp <= 0) {
        b.alive = false;
        b.mesh.visible = false;
        pushKillfeed(`${saveData.nickname} ⚔ ${b.name}`);
      }
      break;
    }
  }
}

function updateBots(dt) {
  for (const b of bots) {
    if (!b.alive) continue;
    const goal = match.bombPlanted && match.bombPos ? match.bombPos : new THREE.Vector3(b.target.x, 0, b.target.z);
    const toGoal = new THREE.Vector3(goal.x - b.mesh.position.x, 0, goal.z - b.mesh.position.z);
    if (toGoal.length() > 2.2) {
      toGoal.normalize();
      b.mesh.position.x += toGoal.x * 3.1 * dt;
      b.mesh.position.z += toGoal.z * 3.1 * dt;
      resolveCollision(b.mesh.position, 0.6);
      b.mesh.rotation.y = Math.atan2(toGoal.x, toGoal.z);
    }

    // Лёгкий бот: медленная реакция и слабый урон
    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      b.fireTimer = 1.25 + Math.random() * 1.4;
      if (b.team === 'CT' && player.alive) {
        const dist = player.pos.distanceTo(new THREE.Vector3(b.mesh.position.x, 1.7, b.mesh.position.z));
        if (dist < 24 && Math.random() < 0.28) {
          player.hp -= 8;
          const flash = document.getElementById('hit-flash');
          flash.classList.add('is-hit');
          setTimeout(() => flash.classList.remove('is-hit'), 110);
          if (player.hp <= 0) {
            player.hp = 0;
            player.alive = false;
            pushKillfeed(`${b.name} ⚔ ${saveData.nickname}`);
          }
        }
      }
    }
  }
}

const clock = new THREE.Clock();
resetRound();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (!match.ended) {
    // Движение
    let moveX = stick.dx;
    let moveZ = stick.dy;
    if (keys['KeyW']) moveZ -= 1;
    if (keys['KeyS']) moveZ += 1;
    if (keys['KeyA']) moveX -= 1;
    if (keys['KeyD']) moveX += 1;

    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    if (player.alive) {
      player.pos.addScaledVector(forward, -moveZ * 6.4 * dt);
      player.pos.addScaledVector(right, moveX * 6.4 * dt);
      resolveCollision(player.pos, 0.7);

      player.velY -= 18 * dt;
      player.pos.y += player.velY * dt;
      if (player.pos.y <= 1.7) { player.pos.y = 1.7; player.velY = 0; }
    }

    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.recoil = Math.max(0, player.recoil - dt * 0.5);
    if (firing || keys['Space']) shootPlayer();

    // Бомба (закладка на A/B)
    if (!match.bombPlanted && player.alive && (holdingBombBtn || keys['KeyE'])) {
      const onA = Math.hypot(player.pos.x - siteA.x, player.pos.z - siteA.z) <= siteA.radius;
      const onB = Math.hypot(player.pos.x - siteB.x, player.pos.z - siteB.z) <= siteB.radius;
      if (onA || onB) {
        match.bombActionProgress += dt;
        if (match.bombActionProgress >= 2.2) {
          match.bombPlanted = true;
          match.bombPos = new THREE.Vector3(player.pos.x, 0.1, player.pos.z);
          document.getElementById('bomb-banner').classList.remove('hidden');
          pushKillfeed(`${saveData.nickname} заложил C4`);
        }
      }
    }

    if (match.bombPlanted) {
      match.bombTimer -= dt;
      document.getElementById('bomb-timer').textContent = Math.max(0, Math.ceil(match.bombTimer));
      if (match.bombTimer <= 0) endRound('T', 'C4 сдетонировала');
    } else {
      match.roundTime -= dt;
      if (match.roundTime <= 0) endRound('CT', 'Время раунда вышло');
    }

    updateBots(dt);

    const aliveT = bots.filter((b) => b.team === 'T' && b.alive).length + (player.alive ? 1 : 0);
    const aliveCT = bots.filter((b) => b.team === 'CT' && b.alive).length;
    document.getElementById('alive-info').textContent = `${aliveT}V${aliveCT} • ЛЁГКИЕ`;
    if (aliveCT === 0) endRound('T', 'Защита уничтожена');
    else if (aliveT === 0 && !match.bombPlanted) endRound('CT', 'Атака уничтожена');
  }

  const mins = Math.floor(Math.max(0, match.roundTime) / 60);
  const secs = Math.floor(Math.max(0, match.roundTime) % 60);
  document.getElementById('round-timer').textContent = `0${mins}:${String(secs).padStart(2, '0')}`;
  document.getElementById('hud-hp').textContent = player.hp;
  document.getElementById('hud-weapon').textContent = player.weapon === 'rifle' ? 'RIFLE' : 'KNIFE';
  document.getElementById('hud-ammo').textContent = player.reloading ? 'REL' : `${player.ammo}/${player.maxAmmo}`;

  camera.position.copy(player.pos);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  gunGroup.position.z = player.recoil * 0.6;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

animate();
