import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas = document.getElementById('scene-canvas');
const loaderEl = document.getElementById('loader');
const barFill = document.getElementById('bar-fill');
const readoutEl = document.getElementById('inspect-readout');
const backBtn = document.getElementById('back-btn');
const diaryControls = document.getElementById('diary-controls');
const prevPageBtn = document.getElementById('prev-page-btn');
const nextPageBtn = document.getElementById('next-page-btn');
const pageIndicator = document.getElementById('page-indicator');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x08090c);
scene.fog = new THREE.FogExp2(0x08090c, 0.052);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 40);
camera.position.set(0, 1.65, 2.85);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.6, -2.5);
controls.minDistance = 0.5;
controls.maxDistance = 5.2;
controls.minPolarAngle = 0.15;
controls.maxPolarAngle = Math.PI * 0.50;

const ROOM_BOUNDS = {
  camMin: new THREE.Vector3(-4.2, 0.55, -2.95),
  camMax: new THREE.Vector3( 4.2, 3.05,  2.95),
  tgtMin: new THREE.Vector3(-4.4, 0.40, -3.35),
  tgtMax: new THREE.Vector3( 4.4, 2.85,  2.50),
};

const hemi = new THREE.HemisphereLight(0x4a5d80, 0x17110c, 0.36);
scene.add(hemi);

// --- Procedural CanvasTextures ---
function makeProceduralTex(kind, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (kind === 'cork') {
    ctx.fillStyle = '#4e3421';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      const shade = Math.random();
      ctx.fillStyle = shade > 0.65 ? 'rgba(130,88,52,0.45)' : (shade > 0.3 ? 'rgba(55,34,20,0.45)' : 'rgba(92,62,38,0.4)');
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2.8, 1 + Math.random() * 2.8);
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#24160e';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 2) {
      const v = Math.sin(y * 0.08) * 8 + (Math.random() - 0.5) * 14;
      ctx.fillStyle = `rgb(${38 + v}, ${24 + v * 0.6}, ${15 + v * 0.4})`;
      ctx.fillRect(0, y, 512, 2);
    }
    ctx.fillStyle = 'rgba(10, 6, 3, 0.55)';
    for (let x = 0; x < 512; x += 128) ctx.fillRect(x, 0, 2, 512);
  } else if (kind === 'plaster') {
    ctx.fillStyle = '#16181e';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8000; i++) {
      const s = 2 + Math.random() * 6;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(32,35,44,0.18)' : 'rgba(10,11,15,0.22)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, s, s);
    }
  } else if (kind === 'leather') {
    ctx.fillStyle = '#1c110d';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(48,30,22,0.28)' : 'rgba(12,7,5,0.32)';
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'navyCloth') {
    ctx.fillStyle = '#182848';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(42, 68, 118, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 512; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(12,20,38,0.28)' : 'rgba(52,82,138,0.2)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
  } else if (kind === 'paper') {
    ctx.fillStyle = '#cfc3a8';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = 'rgba(120,105,82,0.08)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const TEX = {
  cork:      makeProceduralTex('cork', 1.4, 1.4),
  wood:      makeProceduralTex('wood', 1.2, 1.2),
  plaster:   makeProceduralTex('plaster', 0.8, 0.8),
  leather:   makeProceduralTex('leather', 2.0, 2.0),
  navyCloth: makeProceduralTex('navyCloth', 3.0, 3.0),
  paper:     makeProceduralTex('paper', 2.5, 2.5),
};

function ensureBoxUVs(obj) {
  const geom = obj.geometry;
  if (!geom || geom.attributes.uv) return;
  const pos = geom.attributes.position;
  const nrm = geom.attributes.normal;
  if (!pos || !nrm) return;
  const sx = obj.scale.x || 1;
  const sy = obj.scale.y || 1;
  const sz = obj.scale.z || 1;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * sx, y = pos.getY(i) * sy, z = pos.getZ(i) * sz;
    const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) { u = z; v = y; }
    else if (ay >= ax && ay >= az) { u = x; v = z; }
    else { u = x; v = y; }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

// Keep baked UV textures intact for Diary_BasePage, Diary_TurnPage, Diary_Page1_Photo_Print
const MAT_RULES = [
  [/Corkboard/i,       { tex: TEX.cork,    bump: 0.025, rough: 0.90, metal: 0.0 }],
  [/Wall_|Ceiling/i,   { tex: TEX.plaster, bump: 0.015, rough: 0.92, metal: 0.0 }],
  [/Floor|Timber|Beam|Baseboard|Desk_Top|Underframe|Drawer_Body|Drawer_Front|Desk_Leg|Shelf_|Chair_Arm|Magnifier_Handle/i,
                       { tex: TEX.wood,    bump: 0.012, rough: 0.48, metal: 0.0 }],
  [/Diary_Cover/i,     { tex: TEX.navyCloth, bump: 0.018, rough: 0.68, metal: 0.0 }],
  [/Blotter|Cushion/i, { tex: TEX.leather,   bump: 0.015, rough: 0.58, metal: 0.0 }],
  [/Diary_Block/i,     { tex: TEX.paper,   bump: 0.004, rough: 0.85, metal: 0.0 }],
  [/Diary_Wire/i,      { hex: 0x181a20,    rough: 0.26, metal: 0.92 }],
  [/Shade/i,           { hex: 0x0d4a26,    rough: 0.18, metal: 0.0 }],
  [/Lamp_Bulb/i,       { hex: 0xffd28a,    emissive: 0xffb85c, emissiveIntensity: 3.5, rough: 0.2 }],
  [/Brass|Foot|Pull|Rim|Pen|Caster|Lamp_Base|Lamp_Neck/i,
                       { hex: 0xc99c3b,    rough: 0.24, metal: 0.94 }],
  [/Steel|Column|Star_Leg|Track_/i,
                       { hex: 0x1b1e24,    rough: 0.38, metal: 0.86 }],
  [/Mug$/i,            { hex: 0x25282c,    rough: 0.18, metal: 0.0 }],
  [/Coffee/i,          { hex: 0x100804,    rough: 0.05, metal: 0.0 }],
];

function getDiaryPreset() {
  // Pull slightly higher on narrow portrait mobile screens so full spread fits
  const mobile = window.innerWidth < 640;
  return {
    pos: new THREE.Vector3(-0.10, mobile ? 1.66 : 1.42, mobile ? -1.26 : -1.32),
    target: new THREE.Vector3(-0.10, 0.81, -1.45),
  };
}

const PRESETS = {
  wide:    { pos: new THREE.Vector3(0.0, 1.65, 2.85),   target: new THREE.Vector3(0.0, 1.55, -2.2) },
  wall:    { pos: new THREE.Vector3(0.0, 1.78, 0.35),   target: new THREE.Vector3(0.0, 1.75, -3.35) },
  desk:    { pos: new THREE.Vector3(-0.95, 1.42, 0.05), target: new THREE.Vector3(-0.05, 0.85, -1.55) },
  shelves: { pos: new THREE.Vector3(1.8, 1.55, 0.6),    target: new THREE.Vector3(-4.2, 1.35, -1.4) },
};

let currentMode = 'wide';
let transition = null;

function goToPreset(key) {
  const p = key === 'diary' ? getDiaryPreset() : PRESETS[key];
  if (!p) return;
  currentMode = key;
  transition = {
    startPos: camera.position.clone(),
    startTarget: controls.target.clone(),
    endPos: p.pos.clone(),
    endTarget: p.target.clone(),
    t: 0,
  };
  // Lock panning & orbiting when in top-down diary reading mode
  const inDiary = (key === 'diary');
  controls.enabled = !inDiary;
  backBtn.classList.toggle('hidden', key === 'wide');
  diaryControls.classList.toggle('hidden', !inDiary);
  diaryControls.setAttribute('aria-hidden', String(!inDiary));
  if (inDiary) {
    readoutEl.textContent = 'TAP PAGE OR ARROWS TO TURN · ← BACK TO CLOSE';
    if (coverAction) {
      coverAction.paused = false;
      coverAction.timeScale = 1;
      coverAction.play();
    }
  } else if (coverAction && coverAction.time > 0) {
    if (pageTurned) turnPage(false);
    coverAction.paused = false;
    coverAction.timeScale = -1;
    coverAction.play();
  }
}

backBtn.addEventListener('click', () => goToPreset('wide'));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && currentMode !== 'wide') goToPreset('wide');
});

// 3D Skeletal Cover & Page-Turn Animation State
let mixer = null;
let coverAction = null;
let pageTurnAction = null;
let pageTurned = false;

function updatePageUI() {
  prevPageBtn.disabled = !pageTurned;
  nextPageBtn.disabled = pageTurned;
  pageIndicator.textContent = pageTurned ? 'FOLIO 02 / 02' : 'FOLIO 01 / 02';
}

function turnPage(forward) {
  if (!pageTurnAction) return;
  if (forward && pageTurned) return;
  if (!forward && !pageTurned) return;
  pageTurned = forward;
  pageTurnAction.paused = false;
  pageTurnAction.timeScale = forward ? 1 : -1;
  if (forward && pageTurnAction.time === 0) {
    pageTurnAction.reset();
  }
  pageTurnAction.play();
  updatePageUI();
}

nextPageBtn.addEventListener('click', () => turnPage(true));
prevPageBtn.addEventListener('click', () => turnPage(false));

const interactables = [];
const loader = new GLTFLoader();
loader.load(
  './assets/models/investigation_room.glb',
  (gltf) => {
    gltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        ensureBoxUVs(obj);
        if (!/BasePage|TurnPage|Photo_Print|Photo_Card|Tape/i.test(obj.name)) {
          for (const [re, cfg] of MAT_RULES) {
            if (re.test(obj.name) && obj.material) {
              obj.material = obj.material.clone();
              if (cfg.tex) {
                obj.material.map = cfg.tex;
                obj.material.bumpMap = cfg.tex;
                obj.material.bumpScale = cfg.bump;
                obj.material.color.setHex(0xffffff);
              }
              if (cfg.hex !== undefined) obj.material.color.setHex(cfg.hex);
              obj.material.roughness = cfg.rough;
              obj.material.metalness = cfg.metal ?? 0.0;
              obj.material.needsUpdate = true;
              break;
            }
          }
        }
        interactables.push(obj);
      }
      if (obj.isLight) {
        obj.castShadow = true;
        obj.intensity *= 0.0024;
        obj.shadow.mapSize.set(2048, 2048);
        obj.shadow.bias = -0.0003;
        obj.shadow.normalBias = 0.035;
        if (obj.isSpotLight) obj.penumbra = 0.82;
      }
    });

    scene.add(gltf.scene);

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(gltf.scene);
      const coverClip = gltf.animations.find(a => /Cover/i.test(a.name));
      if (coverClip) {
        coverAction = mixer.clipAction(coverClip);
        coverAction.setLoop(THREE.LoopOnce);
        coverAction.clampWhenFinished = true;
        coverAction.time = 0; // Start closed!
      }
      const turnClip = gltf.animations.find(a => /Turn_Page/i.test(a.name)) || gltf.animations[0];
      if (turnClip && turnClip !== coverClip) {
        pageTurnAction = mixer.clipAction(turnClip);
        pageTurnAction.setLoop(THREE.LoopOnce);
        pageTurnAction.clampWhenFinished = true;
      }
      updatePageUI();
    }

    barFill.style.width = '100%';
    setTimeout(() => loaderEl.classList.add('hidden'), 250);
  },
  (xhr) => {
    if (xhr.total > 0) barFill.style.width = `${Math.round((xhr.loaded / xhr.total) * 95)}%`;
  },
  (err) => {
    readoutEl.textContent = 'FAILED TO LOAD 3D SCENE';
    console.error(err);
  }
);

function getPresetForObject(name) {
  if (/Diary_|Desk_Notebook/i.test(name)) return 'diary';
  if (/Evidence_|Corkboard/i.test(name)) return 'wall';
  if (/Shelf_|Archive_/i.test(name)) return 'shelves';
  if (/Desk_|Drawer|Chair|Lamp|Mug|Magnifier|Pen/i.test(name)) return 'desk';
  return null;
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => { downPos = { x: e.clientX, y: e.clientY }; });

window.addEventListener('pointermove', (e) => {
  if (currentMode === 'diary') return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0) {
    const name = hits[0].object.name;
    const preset = getPresetForObject(name);
    readoutEl.textContent = preset === 'diary'
      ? 'CLICK TO READ RING DIARY'
      : (preset ? `CLICK TO FOCUS: ${name.replace(/_/g, ' ').toUpperCase()}` : name.replace(/_/g, ' ').toUpperCase());
    canvas.style.cursor = preset ? 'pointer' : 'grab';
  } else {
    readoutEl.textContent = 'TAP / CLICK ANY OBJECT TO FOCUS';
    canvas.style.cursor = 'grab';
  }
});

canvas.addEventListener('click', (e) => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length === 0) return;

  const hitName = hits[0].object.name;
  if (currentMode === 'diary') {
    // Clicking right side turns forward, left side turns backward
    if (/Page_R|Block_R|Cover_R|TurnPage/i.test(hitName)) {
      turnPage(!pageTurned);
    } else if (/Page_L|Block_L|Cover_L/i.test(hitName)) {
      turnPage(false);
    }
    return;
  }

  const preset = getPresetForObject(hitName);
  if (preset) goToPreset(preset);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (currentMode === 'diary') goToPreset('diary');
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (mixer) mixer.update(dt);
  if (transition) {
    transition.t = Math.min(1, transition.t + dt * 1.4);
    const k = 1 - Math.pow(1 - transition.t, 3);
    camera.position.lerpVectors(transition.startPos, transition.endPos, k);
    controls.target.lerpVectors(transition.startTarget, transition.endTarget, k);
    if (transition.t >= 1) transition = null;
  }
  if (controls.enabled) {
    controls.update();
    controls.target.clamp(ROOM_BOUNDS.tgtMin, ROOM_BOUNDS.tgtMax);
    camera.position.clamp(ROOM_BOUNDS.camMin, ROOM_BOUNDS.camMax);
  } else {
    camera.lookAt(controls.target);
  }
  renderer.render(scene, camera);
}
animate();
