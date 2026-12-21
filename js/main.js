import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';

const STORAGE_KEY = 'phantom_alpha_save_v2';

const SKINS = [
  { id: 'red_fox', name: 'Red Fox', price: 0, currency: 'silver', rarity: 'Базовый' },
  { id: 'desert_patrol', name: 'Desert Patrol', price: 4000, currency: 'silver', rarity: 'Редкий' },
  { id: 'night_ops', name: 'Night Operations', price: 120, currency: 'crystals', rarity: 'Эпический' },
  { id: 'neon_huntress', name: 'Neon Huntress', price: 220, currency: 'crystals', rarity: 'Легендарный' }
];

const HEROES = [
  { id: 'reina', name: 'REINA — 01', codename: 'RED FOX • 23 ЛЕТ', vrm: './Reina%20test.vrm' },
  { id: 'yuki', name: 'YUKI — 02', codename: 'FROST • КОНЦЕПТ', vrm: null }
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
  equippedSkin: 'red_fox',
  ownedSkins: ['red_fox'],
  soundEnabled: true,
  blinkEnabled: false,
  graphics: 'high',
  dailyClaimed: false,
  questClaimed: false,
  freeCaseUsed: false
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

function getSkinById(id) {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

function grantXp(amount) {
  state.xp += amount;
  while (state.xp >= 100) {
    state.xp -= 100;
    state.level += 1;
    state.silver += 1000;
    showToast(`Новый уровень ${state.level}! +1 000 серебра`);
  }
}

function renderHud() {
  const hero = HEROES[state.heroIndex] || HEROES[0];
  const skin = getSkinById(state.equippedSkin);
  el('player-name').textContent = state.nickname;
  el('player-lvl').textContent = `LVL ${state.level}`;
  el('xp-fill').style.width = `${state.xp}%`;
  el('val-silver').textContent = state.silver.toLocaleString('ru-RU');
  el('val-crystals').textContent = state.crystals.toLocaleString('ru-RU');
  el('hero-name').textContent = hero.name;
  el('hero-codename').textContent = hero.codename;
  el('hero-skin').textContent = `Костюм: ${skin.name} (HUD)`;
  el('mode-name').textContent = MODES[state.modeIndex] || MODES[0];
  document.body.classList.toggle('gfx-low', state.graphics === 'low');
}

const canvas = el('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#090C14');
scene.fog = new THREE.FogExp2('#090C14', 0.04);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.38, 3.85);
camera.lookAt(0, 0.96, 0);

scene.add(new THREE.AmbientLight('#ffffff', 1.25));
const keyLight = new THREE.DirectionalLight('#ffffff', 1.0);
keyLight.position.set(1.2, 3.2, 3.4);
scene.add(keyLight);

const cyanLight = new THREE.PointLight('#59d9ff', 8, 15);
cyanLight.position.set(-2.6, 2.0, 2.0);
scene.add(cyanLight);

const pinkLight = new THREE.PointLight('#ff426f', 8, 15);
pinkLight.position.set(2.6, 1.9, 1.8);
scene.add(pinkLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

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
scene.add(floorGrid);

const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));

const vrmCache = new Map();
let activeVrm = null;
let blinkTimer = 3.2;
let isBlinking = false;
let blinkProgress = 0;
const clock = new THREE.Clock();

function sanitizeVrm(vrm) {
  vrm.scene.position.set(0, 0.16, 0);
  vrm.scene.rotation.set(0, Math.PI, 0);
  vrm.scene.visible = true;
  if (vrm.lookAt) vrm.lookAt.autoUpdate = false;
  if (vrm.springBoneManager) {
    vrm.springBoneManager.enabled = false;
  }
  if (vrm.expressionManager) {
    vrm.expressionManager.setValue('blink', 0);
  }
  const h = vrm.humanoid;
  if (h) {
    const lArm = h.getNormalizedBoneNode('leftUpperArm');
    const rArm = h.getNormalizedBoneNode('rightUpperArm');
    if (lArm) lArm.rotation.z = 0.65;
    if (rArm) rArm.rotation.z = -0.65;
  }
  vrm.scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
    }
  });
}
}

function updateHeroVisibility() {
  const hero = HEROES[state.heroIndex] || HEROES[0];
  for (const [id, vrm] of vrmCache.entries()) {
    vrm.scene.visible = id === hero.id;
  }
  activeVrm = vrmCache.get(hero.id) || null;

  if (!hero.vrm) {
    el('model-status').textContent = `0.2.2 • Модель ${hero.name} появится позже`;
    return;
  }

  if (activeVrm) {
    sanitizeVrm(activeVrm);
    el('model-status').textContent = `0.2.2 • ${hero.name} • Вращай пальцем`;
    return;
  }

  el('model-status').textContent = `0.2.2 • Загрузка ${hero.name}...`;
  loader.load(
    hero.vrm,
    (gltf) => {
      const vrm = gltf.userData.vrm;
      if (!vrm) {
        el('model-status').textContent = '0.2.2 • VRM-данные не найдены';
        return;
      }
      sanitizeVrm(vrm);
      stageGroup.add(vrm.scene);
      vrmCache.set(hero.id, vrm);
      if ((HEROES[state.heroIndex] || HEROES[0]).id === hero.id) {
        activeVrm = vrm;
        el('model-status').textContent = `0.2.2 • ${hero.name} • Вращай пальцем`;
      } else {
        vrm.scene.visible = false;
      }
    },
    undefined,
    () => {
      el('model-status').textContent = '0.2.2 • Ошибка загрузки VRM';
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

const drawer = el('drawer');
function closeDrawer() {
  playUiSound(440);
  drawer.classList.add('hidden');
}
el('drawer-close').addEventListener('click', closeDrawer);

function openDrawer(title, html) {
  el('drawer-title').textContent = title;
  el('drawer-body').innerHTML = html;
  drawer.classList.remove('hidden');
}

function renderTab(tab) {
  playUiSound(720);
  if (tab === 'characters') {
    const html = HEROES.map((h, idx) => `
      <div class="option-row">
        <div class="option-meta"><strong>${h.name}</strong><span>${h.codename}</span></div>
        <button class="pill-btn" data-pick-hero="${idx}">${state.heroIndex === idx ? 'ВЫБРАН' : 'ВЫБРАТЬ'}</button>
      </div>
    `).join('');
    openDrawer('Персонажи', html);
    drawer.querySelectorAll('[data-pick-hero]').forEach((b) => {
      b.addEventListener('click', () => {
        state.heroIndex = Number(b.dataset.pickHero);
        persist();
        renderHud();
        updateHeroVisibility();
        closeDrawer();
      });
    });
    return;
  }

  if (tab === 'inventory') {
    const html = state.ownedSkins.map((id) => {
      const s = getSkinById(id);
      const active = state.equippedSkin === id;
      return `
        <div class="option-row">
          <div class="option-meta"><strong>${s.name}</strong><span>${s.rarity} • 3D-смена позже</span></div>
          <button class="pill-btn" data-equip="${id}">${active ? 'НАДЕТО' : 'НАДЕТЬ'}</button>
        </div>
      `;
    }).join('');
    openDrawer('Инвентарь — Костюмы', html);
    drawer.querySelectorAll('[data-equip]').forEach((b) => {
      b.addEventListener('click', () => {
        state.equippedSkin = b.dataset.equip;
        persist();
        renderHud();
        showToast(`Надет костюм (HUD): ${getSkinById(state.equippedSkin).name}`);
        renderTab('inventory');
      });
    });
    return;
  }

  if (tab === 'shop') {
    const html = SKINS.filter((s) => s.price > 0).map((s) => {
      const owned = state.ownedSkins.includes(s.id);
      const label = s.currency === 'silver' ? `${s.price} сер.` : `${s.price} крист.`;
      return `
        <div class="option-row">
          <div class="option-meta"><strong>${s.name}</strong><span>${s.rarity} • ${label}</span></div>
          <button class="pill-btn ${owned ? '' : 'pill-btn--pink'}" data-buy="${s.id}" ${owned ? 'disabled' : ''}>
            ${owned ? 'КУПЛЕНО' : 'КУПИТЬ'}
          </button>
        </div>
      `;
    }).join('');
    openDrawer('Магазин костюмов', html);
    drawer.querySelectorAll('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => {
        const s = getSkinById(b.dataset.buy);
        if (s.currency === 'silver') {
          if (state.silver < s.price) return showToast('Не хватает серебра');
          state.silver -= s.price;
        } else {
          if (state.crystals < s.price) return showToast('Не хватает кристаллов');
          state.crystals -= s.price;
        }
        state.ownedSkins.push(s.id);
        state.equippedSkin = s.id;
        grantXp(25);
        persist();
        renderHud();
        showToast(`Куплен костюм ${s.name}!`);
        renderTab('shop');
      });
    });
    return;
  }

  if (tab === 'cases') {
    openDrawer('Тактические кейсы', `
      <div class="option-row">
        <div class="option-meta"><strong>Кейс «Неон Альфа»</strong><span>Шанс: серебро, кристаллы или костюм</span></div>
        <button id="open-case-btn" class="pill-btn pill-btn--pink">ОТКРЫТЬ (1 500 сер.)</button>
      </div>
      <div id="case-result" class="case-drop hidden"></div>
    `);
    el('open-case-btn').addEventListener('click', () => {
      if (state.silver < 1500) return showToast('Нужно 1 500 серебра');
      state.silver -= 1500;
      const roll = Math.random();
      let dropText = '';
      if (roll < 0.55) {
        state.silver += 2400;
        dropText = 'Выпало: +2 400 серебра!';
      } else if (roll < 0.85) {
        state.crystals += 60;
        dropText = 'Выпало: +60 кристаллов!';
      } else {
        const unowned = SKINS.filter((s) => !state.ownedSkins.includes(s.id));
        if (unowned.length) {
          const picked = unowned[Math.floor(Math.random() * unowned.length)];
          state.ownedSkins.push(picked.id);
          dropText = `КОСТЮМ: ${picked.name}!`;
        } else {
          state.crystals += 120;
          dropText = 'Дубликат костюма → +120 кристаллов!';
        }
      }
      grantXp(20);
      persist();
      renderHud();
      playUiSound(920, 0.14);
      const resBox = el('case-result');
      resBox.textContent = dropText;
      resBox.classList.remove('hidden');
    });
    return;
  }

  if (tab === 'quests') {
    openDrawer('Задания', `
      <div class="option-row">
        <div class="option-meta"><strong>Первый вход в ALPHA 0.2</strong><span>Награда: +2 000 серебра и +40 XP</span></div>
        <button id="claim-quest" class="pill-btn" ${state.questClaimed ? 'disabled' : ''}>
          ${state.questClaimed ? 'ПОЛУЧЕНО' : 'ЗАБРАТЬ'}
        </button>
      </div>
    `);
    el('claim-quest')?.addEventListener('click', () => {
      if (state.questClaimed) return;
      state.questClaimed = true;
      state.silver += 2000;
      grantXp(40);
      persist();
      renderHud();
      showToast('Награда за задание получена!');
      renderTab('quests');
    });
    return;
  }

  openDrawer('Арсенал', `
    <div class="option-row">
      <div class="option-meta"><strong>M4A1 Phantom (базовая)</strong><span>Штурмовая винтовка • Модель оружия подключим в ALPHA 0.3</span></div>
      <span class="pill-btn">ЭКИПИРОВАНО</span>
    </div>
  `);
}

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    const tab = btn.dataset.tab;
    if (tab === 'lobby') return playUiSound(600);
    renderTab(tab);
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
    closeDrawer();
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
      <span>Моргание глаз (тест VRM)</span>
      <button id="toggle-blink" class="pill-btn" type="button">${state.blinkEnabled ? 'ВКЛ' : 'ВЫКЛ'}</button>
    </div>
    <div class="option-row">
      <span>Графика</span>
      <button id="toggle-gfx" class="pill-btn" type="button">${state.graphics === 'high' ? 'ВЫСОКАЯ' : 'ЭКОНОМ'}</button>
    </div>
  `);
  el('toggle-sound').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    persist();
    closeDrawer();
    showToast(state.soundEnabled ? 'Звук включён' : 'Звук выключен');
  });
  el('toggle-blink').addEventListener('click', () => {
    state.blinkEnabled = !state.blinkEnabled;
    if (!state.blinkEnabled && activeVrm?.expressionManager) {
      activeVrm.expressionManager.setValue('blink', 0);
    }
    persist();
    closeDrawer();
    showToast(state.blinkEnabled ? 'Моргание включено' : 'Моргание выключено');
  });
  el('toggle-gfx').addEventListener('click', () => {
    state.graphics = state.graphics === 'high' ? 'low' : 'high';
    persist();
    resize();
    renderHud();
    closeDrawer();
    showToast(`Графика: ${state.graphics === 'high' ? 'высокая' : 'эконом'}`);
  });
});

el('hero-prev').addEventListener('click', () => {
  playUiSound(520);
  state.heroIndex = (state.heroIndex - 1 + HEROES.length) % HEROES.length;
  persist();
  renderHud();
  updateHeroVisibility();
});

el('hero-next').addEventListener('click', () => {
  playUiSound(680);
  state.heroIndex = (state.heroIndex + 1) % HEROES.length;
  persist();
  renderHud();
  updateHeroVisibility();
});

el('btn-mode').addEventListener('click', () => {
  playUiSound(660);
  state.modeIndex = (state.modeIndex + 1) % MODES.length;
  persist();
  renderHud();
});

el('btn-play').addEventListener('click', () => {
  playUiSound(880, 0.12);
  showToast('Матчмейкинг в разработке — ALPHA 0.2');
});

document.querySelectorAll('.widget-card').forEach((card) => {
  card.addEventListener('click', () => {
    const act = card.dataset.action;
    if (act === 'daily') {
      if (state.dailyClaimed) return showToast('Награда уже получена');
      state.silver += 1500;
      state.dailyClaimed = true;
      grantXp(15);
      persist();
      renderHud();
      showToast('Получено +1 500 серебра');
    } else if (act === 'ad-case') {
      renderTab('cases');
    } else if (act === 'offers') {
      renderTab('shop');
    } else {
      renderTab('quests');
    }
  });
});

function runLoader() {
  const steps = [
    [35, 'Загрузка интерфейса ALPHA 0.2.2...'],
    [72, 'Подготовка сцены...'],
    [100, 'Готово']
  ];
  let i = 0;
  const tick = () => {
    const [pct, text] = steps[i++];
    el('loader-fill').style.width = `${pct}%`;
    el('loader-status').textContent = text;
    if (i < steps.length) setTimeout(tick, 200);
    else {
      setTimeout(() => {
        el('loader').classList.add('hidden');
        el('hud').classList.remove('hidden');
        renderHud();
        updateHeroVisibility();
      }, 200);
    }
  };
  tick();
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.033);
  const elapsed = clock.elapsedTime;

  ringCyan.rotation.z = elapsed * 0.25;
  ringPink.rotation.z = -elapsed * 0.4;

  if (activeVrm && activeVrm.scene.visible) {
    if (state.blinkEnabled && activeVrm.expressionManager) {
      if (!isBlinking) {
        blinkTimer -= delta;
        if (blinkTimer <= 0) {
          isBlinking = true;
          blinkProgress = 0;
        }
      } else {
        blinkProgress += delta * 6;
        const val = Math.sin(Math.min(blinkProgress, 1) * Math.PI);
        activeVrm.expressionManager.setValue('blink', val);
        if (blinkProgress >= 1) {
          isBlinking = false;
          blinkTimer = 3.2 + Math.random() * 2.5;
          activeVrm.expressionManager.setValue('blink', 0);
        }
      }
    }
    activeVrm.expressionManager?.update();
  }

  if (!dragging) stageGroup.rotation.y += 0.0012;
  renderer.render(scene, camera);
}

runLoader();
animate();
