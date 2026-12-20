import * as THREE from 'three';

const STORAGE_KEY = 'phantom_alpha_save_v1';

const HEROES = [
  { id: 'reina', name: 'REINA — 01', codename: 'RED FOX • 23 ЛЕТ', skin: 'Red Fox', vrm: './assets/characters/reina.vrm' },
  { id: 'yuki', name: 'YUKI — 02', codename: 'FROST • КОНЦЕПТ', skin: 'Winter Recon', vrm: './assets/characters/yuki.vrm' }
];

const MODES = ['ТАКТИЧЕСКИЙ БОЙ 5V5', 'ОПЕРАЦИЯ «НЕОН»', 'ПОЛИГОН'];

const DEFAULT_SAVE = {
  nickname: 'FexSar',
  level: 1,
  xp: 35,
  silver: 12500,
  crystals: 240,
  heroIndex: 0,
  modeIndex: 0,
  soundEnabled: true,
  graphics: 'high',
  dailyClaimed: false
};

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_SAVE, ...JSON.parse(raw) } : { ...DEFAULT_SAVE };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

let state = loadSave();

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

// Звуки интерфейса без внешних файлов
let audioCtx = null;
function playUiSound(freq = 640, duration = 0.06) {
  if (!state.soundEnabled) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {}
}

const el = (id) => document.getElementById(id);

function showToast(msg) {
  const t = el('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add('hidden'), 2400);
}

function renderHud() {
  const hero = HEROES[state.heroIndex] || HEROES[0];
  el('player-name').textContent = state.nickname;
  el('player-lvl').textContent = `LVL ${state.level}`;
  el('xp-fill').style.width = `${state.xp}%`;
  el('val-silver').textContent = state.silver.toLocaleString('ru-RU');
  el('val-crystals').textContent = state.crystals.toLocaleString('ru-RU');
  el('hero-name').textContent = hero.name;
  el('hero-codename').textContent = hero.codename;
  el('hero-skin').textContent = `Костюм: ${hero.skin}`;
  el('mode-name').textContent = MODES[state.modeIndex] || MODES[0];
  document.body.classList.toggle('gfx-low', state.graphics === 'low');
}

// 3D сцена (тактическая платформа + вращение пальцем)
const canvas = el('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
scene.background = new THREE.Color('#090C14');
scene.fog = new THREE.FogExp2('#090C14', 0.045);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.85, 5.2);
camera.lookAt(0, 1.15, 0);

scene.add(new THREE.AmbientLight('#cfd8e7', 0.9));
const cyanLight = new THREE.PointLight('#59d9ff', 14, 18);
cyanLight.position.set(-3.2, 2.8, 2.5);
scene.add(cyanLight);

const pinkLight = new THREE.PointLight('#ff426f', 14, 18);
pinkLight.position.set(3.2, 2.4, 2.2);
scene.add(pinkLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

// Неоновый подиум (без примитивных персонажей)
const pad = new THREE.Mesh(
  new THREE.CylinderGeometry(1.45, 1.65, 0.18, 48),
  new THREE.MeshStandardMaterial({ color: '#151b29', metalness: 0.75, roughness: 0.25 })
);
pad.position.y = 0.09;
stageGroup.add(pad);

const ringCyan = new THREE.Mesh(
  new THREE.TorusGeometry(1.52, 0.025, 12, 64),
  new THREE.MeshBasicMaterial({ color: '#59d9ff' })
);
ringCyan.rotation.x = Math.PI / 2;
ringCyan.position.y = 0.19;
stageGroup.add(ringCyan);

const ringPink = new THREE.Mesh(
  new THREE.TorusGeometry(1.15, 0.015, 12, 64),
  new THREE.MeshBasicMaterial({ color: '#ff426f' })
);
ringPink.rotation.x = Math.PI / 2;
ringPink.position.y = 0.19;
stageGroup.add(ringPink);

const floorGrid = new THREE.GridHelper(28, 28, '#59d9ff', '#1b2438');
floorGrid.position.y = 0;
scene.add(floorGrid);

function resize() {
  const dprCap = state.graphics === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dprCap);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

// Вращение платформы пальцем
let dragging = false;
let lastX = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  stageGroup.rotation.y += dx * 0.01;
});

// Проверка наличия VRM без ошибок консоли
async function checkVrmAvailability() {
  const hero = HEROES[state.heroIndex] || HEROES[0];
  try {
    const res = await fetch(hero.vrm, { method: 'HEAD' });
    el('model-status').textContent = res.ok
      ? `VRM найден: ${hero.vrm} (подключим загрузчик следующим шагом)`
      : `Слот VRM готов: добавь ${hero.vrm} в репозиторий`;
  } catch {
    el('model-status').textContent = `Слот VRM готов: ожидает ${hero.vrm}`;
  }
}

// Окно разделов
const drawer = el('drawer');
function openDrawer(title, html) {
  playUiSound(720);
  el('drawer-title').textContent = title;
  el('drawer-body').innerHTML = html;
  drawer.classList.remove('hidden');
}

el('drawer-close').addEventListener('click', () => {
  playUiSound(440);
  drawer.classList.add('hidden');
});

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    const tab = btn.dataset.tab;
    if (tab === 'lobby') return playUiSound(600);
    const labels = {
      characters: 'ПЕРСОНАЖИ — Стартовая героиня REINA — 01 (RED FOX). Модель VRM в разработке.',
      arsenal: 'АРСЕНАЛ — Штурмовые винтовки и скины появятся в ALPHA 0.2.',
      cases: 'КЕЙСЫ — Контейнеры с костюмами и валютой.',
      shop: 'МАГАЗИН — Косметика и спецпредложения.',
      quests: 'ЗАДАНИЯ — Ежедневные контракты.',
      inventory: 'ИНВЕНТАРЬ — Твоя экипировка и предметы.'
    };
    openDrawer(btn.textContent, `<div class="option-row"><span>${labels[tab]}</span></div>`);
  });
});

el('btn-profile').addEventListener('click', () => {
  openDrawer('Профиль игрока', `
    <input id="nick-input" class="input-nick" maxlength="16" value="${state.nickname}" />
    <button id="save-nick" class="pill-btn" type="button">Сохранить никнейм</button>
  `);
  el('save-nick').addEventListener('click', () => {
    const val = el('nick-input').value.trim();
    if (!val) return;
    state.nickname = val;
    persist();
    renderHud();
    drawer.classList.add('hidden');
    showToast('Никнейм сохранён');
  });
});

el('btn-settings').addEventListener('click', () => {
  openDrawer('Настройки', `
    <div class="option-row">
      <span>Звуки интерфейса</span>
      <button id="toggle-sound" class="pill-btn" type="button">${state.soundEnabled ? 'ВКЛ' : 'ВЫКЛ'}</button>
    </div>
    <div class="option-row">
      <span>Графика (адаптация под слабые устройства)</span>
      <button id="toggle-gfx" class="pill-btn" type="button">${state.graphics === 'high' ? 'ВЫСОКАЯ' : 'ЭКОНОМ'}</button>
    </div>
  `);
  el('toggle-sound').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    persist();
    drawer.classList.add('hidden');
    showToast(state.soundEnabled ? 'Звук включён' : 'Звук выключен');
  });
  el('toggle-gfx').addEventListener('click', () => {
    state.graphics = state.graphics === 'high' ? 'low' : 'high';
    persist();
    resize();
    renderHud();
    drawer.classList.add('hidden');
    showToast(`Графика: ${state.graphics === 'high' ? 'высокая' : 'эконом'}`);
  });
});

el('hero-prev').addEventListener('click', () => {
  playUiSound(520);
  state.heroIndex = (state.heroIndex - 1 + HEROES.length) % HEROES.length;
  persist();
  renderHud();
  checkVrmAvailability();
});

el('hero-next').addEventListener('click', () => {
  playUiSound(680);
  state.heroIndex = (state.heroIndex + 1) % HEROES.length;
  persist();
  renderHud();
  checkVrmAvailability();
});

el('btn-mode').addEventListener('click', () => {
  playUiSound(660);
  state.modeIndex = (state.modeIndex + 1) % MODES.length;
  persist();
  renderHud();
});

el('btn-play').addEventListener('click', () => {
  playUiSound(880, 0.12);
  showToast('Режим в разработке — собираем лобби ALPHA 0.1');
});

document.querySelectorAll('.widget-card').forEach((card) => {
  card.addEventListener('click', () => {
    const act = card.dataset.action;
    if (act === 'daily' && !state.dailyClaimed) {
      state.silver += 1500;
      state.dailyClaimed = true;
      persist();
      renderHud();
      showToast('Получено +1 500 серебра');
      return;
    }
    openDrawer(card.querySelector('.widget-card__title').textContent, '<div class="option-row"><span>Модуль будет подключён в следующих этапах.</span></div>');
  });
});

// Анимация загрузки
function runLoader() {
  const steps = [
    [35, 'Загрузка интерфейса лобби...'],
    [72, 'Подготовка 3D-платформы...'],
    [100, 'Готово']
  ];
  let i = 0;
  const tick = () => {
    const [pct, text] = steps[i++];
    el('loader-fill').style.width = `${pct}%`;
    el('loader-status').textContent = text;
    if (i < steps.length) {
      setTimeout(tick, 220);
    } else {
      setTimeout(() => {
        el('loader').classList.add('hidden');
        el('hud').classList.remove('hidden');
        renderHud();
        checkVrmAvailability();
      }, 220);
    }
  };
  tick();
}

function animate(t) {
  requestAnimationFrame(animate);
  const s = t * 0.001;
  ringCyan.rotation.z = s * 0.25;
  ringPink.rotation.z = -s * 0.4;
  if (!dragging) stageGroup.rotation.y += 0.0025;
  renderer.render(scene, camera);
}

runLoader();
animate(0);
