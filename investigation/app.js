import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas = document.getElementById('scene-canvas');
const loaderEl = document.getElementById('loader');
const barFill = document.getElementById('bar-fill');
const readoutEl = document.getElementById('inspect-readout');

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

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 1.65, 2.85);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.6, -2.5);
controls.minDistance = 0.7;
controls.maxDistance = 5.2;
controls.minPolarAngle = 0.25;
controls.maxPolarAngle = Math.PI * 0.50;

const ROOM_BOUNDS = {
  camMin: new THREE.Vector3(-4.2, 0.55, -2.95),
  camMax: new THREE.Vector3( 4.2, 3.05,  2.95),
  tgtMin: new THREE.Vector3(-4.4, 0.40, -3.35),
  tgtMax: new THREE.Vector3( 4.4, 2.85,  2.50),
};

// Cool nocturnal archive fill + subtle warm desk bounce
const hemi = new THREE.HemisphereLight(0x4a5d80, 0x17110c, 0.36);
scene.add(hemi);

// --- Procedural CanvasTexture Generators (Diffuse + Bump) ---
function makeProceduralTex(kind, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  if (kind === 'cork') {
    ctx.fillStyle = '#4e3421';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 1 + Math.random() * 2.8;
      const shade = Math.random();
      ctx.fillStyle = shade > 0.65 ? 'rgba(130,88,52,0.45)' : (shade > 0.3 ? 'rgba(55,34,20,0.45)' : 'rgba(92,62,38,0.4)');
      ctx.fillRect(x, y, r, r);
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
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const s = 2 + Math.random() * 6;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(32,35,44,0.18)' : 'rgba(10,11,15,0.22)';
      ctx.fillRect(x, y, s, s);
    }
  } else if (kind === 'leather') {
    ctx.fillStyle = '#1c110d';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(48,30,22,0.28)' : 'rgba(12,7,5,0.32)';
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'paper') {
    ctx.fillStyle = '#cfc3a8';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = 'rgba(120,105,82,0.08)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    ctx.strokeStyle = 'rgba(90, 110, 130, 0.22)';
    ctx.lineWidth = 1;
    for (let y = 32; y < 512; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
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
  cork:    makeProceduralTex('cork', 1.4, 1.4),
  wood:    makeProceduralTex('wood', 1.2, 1.2),
  plaster: makeProceduralTex('plaster', 0.8, 0.8),
  leather: makeProceduralTex('leather', 2.0, 2.0),
  paper:   makeProceduralTex('paper', 2.5, 2.5),
};

// Generate box-projected UVs for Blender meshes exported without a UVMap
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
    const x = pos.getX(i) * sx;
    const y = pos.getY(i) * sy;
    const z = pos.getZ(i) * sz;
    const ax = Math.abs(nrm.getX(i));
    const ay = Math.abs(nrm.getY(i));
    const az = Math.abs(nrm.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) {
      u = z; v = y;
    } else if (ay >= ax && ay >= az) {
      u = x; v = z;
    } else {
      u = x; v = y;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

const MAT_RULES = [
  [/Corkboard/i,       { tex: TEX.cork,    bump: 0.025, rough: 0.90, metal: 0.0 }],
  [/Wall_|Ceiling/i,   { tex: TEX.plaster, bump: 0.015, rough: 0.92, metal: 0.0 }],
  [/Floor|Timber|Beam|Baseboard|Desk_Top|Underframe|Drawer_Body|Drawer_Front|Desk_Leg|Shelf_|Chair_Arm|Magnifier_Handle/i,
                       { tex: TEX.wood,    bump: 0.012, rough: 0.48, metal: 0.0 }],
  [/Blotter|Cushion|Notebook_Cover/i,
                       { tex: TEX.leather, bump: 0.015, rough: 0.58, metal: 0.0 }],
  [/Dossier|Page/i,    { tex: TEX.paper,   bump: 0.004, rough: 0.85, metal: 0.0 }],
  [/Shade/i,           { hex: 0x0d4a26,    rough: 0.18, metal: 0.0 }],
  [/Lamp_Bulb/i,       { hex: 0xffd28a,    emissive: 0xffb85c, emissiveIntensity: 3.5, rough: 0.2 }],
  [/Brass|Foot|Pull|Rim|Pen|Caster|Lamp_Base|Lamp_Neck/i,
                       { hex: 0xc99c3b,    rough: 0.24, metal: 0.94 }],
  [/Steel|Column|Star_Leg|Track_/i,
                       { hex: 0x1b1e24,    rough: 0.38, metal: 0.86 }],
  [/Mug$/i,            { hex: 0x25282c,    rough: 0.18, metal: 0.0 }],
  [/Coffee/i,          { hex: 0x100804,    rough: 0.05, metal: 0.0 }],
];

const PRESETS = {
  wide:    { pos: new THREE.Vector3(0.0, 1.65, 2.85),   target: new THREE.Vector3(0.0, 1.55, -2.2) },
  wall:    { pos: new THREE.Vector3(0.0, 1.78, 0.35),   target: new THREE.Vector3(0.0, 1.75, -3.35) },
  desk:    { pos: new THREE.Vector3(-0.95, 1.42, 0.05), target: new THREE.Vector3(-0.05, 0.85, -1.55) },
  diary:   { pos: new THREE.Vector3(-0.12, 1.28, -0.82),target: new THREE.Vector3(-0.12, 0.80, -1.45) },
  shelves: { pos: new THREE.Vector3(1.8, 1.55, 0.6),    target: new THREE.Vector3(-4.2, 1.35, -1.4) },
};

const backBtn = document.getElementById('back-btn');
let transition = null;
function goToPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  transition = {
    startPos: camera.position.clone(),
    startTarget: controls.target.clone(),
    endPos: p.pos.clone(),
    endTarget: p.target.clone(),
    t: 0,
  };
  if (backBtn) {
    backBtn.classList.toggle('hidden', key === 'wide');
  }
}

if (backBtn) {
  backBtn.addEventListener('click', () => {
    closeDiary();
    goToPreset('wide');
  });
}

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
            if (cfg.emissive !== undefined) {
              obj.material.emissive.setHex(cfg.emissive);
              obj.material.emissiveIntensity = cfg.emissiveIntensity;
            }
            obj.material.roughness = cfg.rough;
            obj.material.metalness = cfg.metal ?? 0.0;
            obj.material.needsUpdate = true;
            break;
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
        if (obj.isSpotLight) {
          obj.penumbra = 0.82; // soft feathered spotlight edge
        }
      }
    });
    scene.add(gltf.scene);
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

// Diary & Click-to-Focus Raycast Inspection
const diaryModal = document.getElementById('diary-modal');
const closeDiaryBtn = document.getElementById('close-diary-btn');

function openDiary() {
  goToPreset('diary');
  diaryModal.classList.remove('hidden');
  diaryModal.setAttribute('aria-hidden', 'false');
}
function closeDiary() {
  diaryModal.classList.add('hidden');
  diaryModal.setAttribute('aria-hidden', 'true');
}
closeDiaryBtn.addEventListener('click', () => {
  closeDiary();
  goToPreset('wide');
});
diaryModal.addEventListener('click', (e) => {
  if (e.target === diaryModal) {
    closeDiary();
    goToPreset('wide');
  }
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeDiary();
    goToPreset('wide');
  }
});

function getPresetForObject(name) {
  if (/Desk_Notebook/i.test(name)) return 'diary';
  if (/Subject_|Evidence_|Corkboard/i.test(name)) return 'wall';
  if (/Shelf_|Archive_/i.test(name)) return 'shelves';
  if (/Desk_|Drawer|Chair|Lamp|Mug|Magnifier|Pen/i.test(name)) return 'desk';
  return null;
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0) {
    const name = hits[0].object.name;
    const preset = getPresetForObject(name);
    if (preset === 'diary') {
      readoutEl.textContent = 'CLICK TO OPEN FOUNDER DIARY';
    } else if (preset) {
      readoutEl.textContent = `CLICK TO FOCUS: ${name.replace(/_/g, ' ').toUpperCase()}`;
    } else {
      readoutEl.textContent = name.replace(/_/g, ' ').toUpperCase();
    }
    canvas.style.cursor = preset ? 'pointer' : 'grab';
  } else {
    readoutEl.textContent = 'CLICK ANY OBJECT TO FOCUS';
    canvas.style.cursor = 'grab';
  }
});

canvas.addEventListener('click', (e) => {
  // Ignore orbit drags
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0) {
    const preset = getPresetForObject(hits[0].object.name);
    if (preset === 'diary') {
      openDiary();
    } else if (preset) {
      goToPreset(preset);
    }
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (transition) {
    transition.t = Math.min(1, transition.t + dt * 1.4);
    const k = 1 - Math.pow(1 - transition.t, 3);
    camera.position.lerpVectors(transition.startPos, transition.endPos, k);
    controls.target.lerpVectors(transition.startTarget, transition.endTarget, k);
    if (transition.t >= 1) transition = null;
  }
  controls.update();
  controls.target.clamp(ROOM_BOUNDS.tgtMin, ROOM_BOUNDS.tgtMax);
  camera.position.clamp(ROOM_BOUNDS.camMin, ROOM_BOUNDS.camMax);
  renderer.render(scene, camera);
}
animate();
