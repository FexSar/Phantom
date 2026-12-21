import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

const STORAGE_KEY = 'phantom_alpha_save_v1';

const HEROES = [
  { id: 'reina', name: 'REINA — 01', codename: 'RED FOX • 23 ЛЕТ', skin: 'Red Fox', vrm: './Reina%20test.vrm' },
  { id: 'yuki', name: 'YUKI — 02', codename: 'FROST • КОНЦЕПТ', skin: 'Winter Recon', vrm: null }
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

// 3D сцена
const canvas = el('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#090C14');
scene.fog = new THREE.FogExp2('#090C14', 0.045);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.45, 3.6);
camera.lookAt(0, 1.0, 0);

// Освещение под аниме-модель
scene.add(new THREE.AmbientLight('#ffffff', 1.1));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
keyLight.position.set(1.5, 3.5, 3.0);
scene.add(keyLight);

const cyanLight = new THREE.PointLight('#59d9ff', 10, 15);
cyanLight.position.set(-2.5, 2.2, 2.0);
scene.add(cyanLight);

const pinkLight = new THREE.PointLight('#ff426f', 10, 15);
pinkLight.position.set(2.5, 2.0, 1.8);
scene.add(pinkLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

// Подиум
const pad = new THREE.Mesh(
  new THREE.CylinderGeometry(1.15, 1.32, 0.16, 48),
  new THREE.MeshStandardMaterial({ color: '#151b29', metalness: 0.75, roughness: 0.25 })
);
pad.position.y = 0.08;
stageGroup.add(pad);

const ringCyan = new THREE.Mesh(
  new THREE.TorusGeometry(1.22, 0.02, 12, 64),
  new THREE.MeshBasicMaterial({ color: '#59d9ff' })
);
ringCyan.rotation.x = Math.PI / 2;
ringCyan.position.y = 0.17;
stageGroup.add(ringCyan);

const ringPink = new THREE.Mesh(
  new THREE.TorusGeometry(0.92, 0.014, 12, 64),
  new THREE.MeshBasicMaterial({ color: '#ff426f' })
);
ringPink.rotation.x = Math.PI / 2;
ringPink.position.y = 0.17;
stageGroup.add(ringPink);

const floorGrid = new THREE.GridHelper(28, 28, '#59d9ff', '#1b2438');
floorGrid.position.y = 0;
scene.add(floorGrid);

// Загрузчик VRM
const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));

let currentVrm = null;
const clock = new THREE.Clock();

function clearCurrentVrm() {
  if (!currentVrm) return;
  stageGroup.remove(currentVrm.scene);
  VRMUtils.deepDispose(currentVrm.scene);
  currentVrm = null;
}

function loadHeroModel() {
  const hero = HEROES[state.heroIndex] || HEROES[0];
  clearCurrentVrm();

  if (!hero.vrm) {
    el('model-status').textContent = `Модель ${hero.name} ещё не добавлена`;
    return;
  }

  el('model-status').textContent = `Загрузка ${hero.name}...`;
  loader.load(
    hero.vrm,
    (gltf) => {
      const vrm = gltf.userData.vrm;
      if (!vrm) {
        el('model-status').textContent = 'Файл загружен, но VRM-данные не найдены';
        return;
      }
      VRMUtils.removeUnnecessaryJoints(vrm.scene);
      vrm.scene.position.set(0, 0.16, 0);
      // Поворот лицом к камере
      vrm.scene.rotation.y = Math.PI;
      stageGroup.add(vrm.scene);
      currentVrm = vrm;
      el('model-status').textContent = `Модель загружена • Вращай пальцем`;
    },
    (progress) => {
      if (progress.total > 0) {
        const pct = Math.round((progress.loaded / progress.total) * 100);
        el('model-status').textContent = `Загрузка модели: ${pct}%`;
      }
    },
    (error) => {
      console.error(error);
      el('model-status').textContent = `Ошибка загрузки VRM (${hero.vrm})`;
    }
  );
}

function resize() {
  const dprCap = state.graphics === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dprCap);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

// Вращение пальцем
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
      characters: 'ПЕРСОНАЖИ — Тестовая REINA — 01 уже в лобби!',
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
  loadHeroModel();
});

el('hero-next').addEventListener('click', () => {
  playUiSound(680);
  state.heroIndex = (state.heroIndex + 1) % HEROES.length;
  persist();
  renderHud();
  loadHeroModel();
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
        loadHeroModel();
      }, 220);
    }
  };
  tick();
}

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;

  ringCyan.rotation.z = elapsed * 0.25;
  ringPink.rotation.z = -elapsed * 0.4;

  // Лёгкое дыхание и покачивание модели
  if (currentVrm) {
    currentVrm.update(delta);
    const spine = currentVrm.humanoid?.getNormalizedBoneNode('spine');
    if (spine) {
      spine.rotation.x = Math.sin(elapsed * 1.8) * 0.025;
    }
  }

  if (!dragging) stageGroup.rotation.y += 0.0018;
  renderer.render(scene, camera);
}

runLoader();
animate();
