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
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090a0d);
scene.fog = new THREE.FogExp2(0x090a0d, 0.045);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 1.65, 2.95);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.6, -2.5);
controls.minDistance = 0.7;
controls.maxDistance = 5.2;
controls.minPolarAngle = 0.25;
controls.maxPolarAngle = Math.PI * 0.50;

// Strict room bounds so visitors never move outside the 10x7x3.5m room
const ROOM_BOUNDS = {
  camMin: new THREE.Vector3(-4.2, 0.55, -2.95),
  camMax: new THREE.Vector3( 4.2, 3.05,  2.95),
  tgtMin: new THREE.Vector3(-4.4, 0.40, -3.35),
  tgtMax: new THREE.Vector3( 4.4, 2.85,  2.50),
};

// Subtle cool archive fill (complementing Blender's exported warm spot/point lights)
const hemi = new THREE.HemisphereLight(0x4b5c7a, 0x0e0b08, 0.35);
scene.add(hemi);

const MAT_PALETTE = [
  [/Corkboard/i, 0x4a311f, 0.90, 0.0],
  [/Wall_|Ceiling/i, 0x15171d, 0.92, 0.0],
  [/Floor|Timber|Beam|Baseboard|Desk_Top|Underframe|Drawer_Body|Drawer_Front|Desk_Leg|Shelf_|Chair_Arm|Magnifier_Handle/i, 0x24170f, 0.55, 0.0],
  [/Blotter|Cushion|Notebook_Cover/i, 0x1c110d, 0.62, 0.0],
  [/Shade/i, 0x0d4a26, 0.25, 0.0],
  [/Brass|Foot|Pull|Rim|Pen|Caster|Lamp_Base|Lamp_Neck/i, 0xc79a3b, 0.28, 0.92],
  [/Steel|Column|Star_Leg|Track_/i, 0x1c1f24, 0.42, 0.85],
  [/Dossier|Page/i, 0xbfb297, 0.85, 0.0],
  [/Mug$/i, 0x25282c, 0.22, 0.0],
  [/Coffee/i, 0x120905, 0.08, 0.0],
];

// Camera Presets (glTF Y-up coordinates)
const PRESETS = {
  wide:    { pos: new THREE.Vector3(0.0, 1.65, 2.85),   target: new THREE.Vector3(0.0, 1.55, -2.2) },
  wall:    { pos: new THREE.Vector3(0.0, 1.78, 0.35),   target: new THREE.Vector3(0.0, 1.75, -3.35) },
  desk:    { pos: new THREE.Vector3(-0.95, 1.42, 0.05), target: new THREE.Vector3(-0.05, 0.85, -1.55) },
  diary:   { pos: new THREE.Vector3(-0.12, 1.28, -0.82),target: new THREE.Vector3(-0.12, 0.80, -1.45) },
  shelves: { pos: new THREE.Vector3(1.8, 1.55, 0.6),    target: new THREE.Vector3(-4.2, 1.35, -1.4) },
};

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
  document.querySelectorAll('.cam-btn').forEach(b => b.classList.toggle('active', b.dataset.preset === key));
}

document.querySelectorAll('.cam-btn').forEach(btn => {
  btn.addEventListener('click', () => goToPreset(btn.dataset.preset));
});

// Load Blender GLB
const interactables = [];
const loader = new GLTFLoader();
loader.load(
  './assets/models/investigation_room.glb',
  (gltf) => {
    gltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        for (const [re, hex, rough, metal] of MAT_PALETTE) {
          if (re.test(obj.name) && obj.material) {
            obj.material = obj.material.clone();
            obj.material.color.setHex(hex);
            obj.material.roughness = rough;
            obj.material.metalness = metal;
            break;
          }
        }
        interactables.push(obj);
      }
      if (obj.isLight) {
        obj.castShadow = true;
        obj.intensity *= 0.0022;
        obj.shadow.bias = -0.0004;
        obj.shadow.normalBias = 0.035;
      }
    });
    scene.add(gltf.scene);
    barFill.style.width = '100%';
    setTimeout(() => loaderEl.classList.add('hidden'), 250);
  },
  (xhr) => {
    if (xhr.total > 0) {
      barFill.style.width = `${Math.round((xhr.loaded / xhr.total) * 95)}%`;
    }
  },
  (err) => {
    readoutEl.textContent = 'FAILED TO LOAD 3D SCENE';
    console.error(err);
  }
);

// Raycast inspection & click-to-open Diary
const diaryModal = document.getElementById('diary-modal');
const openDiaryBtn = document.getElementById('open-diary-btn');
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
openDiaryBtn.addEventListener('click', openDiary);
closeDiaryBtn.addEventListener('click', closeDiary);
diaryModal.addEventListener('click', (e) => {
  if (e.target === diaryModal) closeDiary();
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0) {
    const name = hits[0].object.name;
    if (/Desk_Notebook/i.test(name)) {
      readoutEl.textContent = 'CLICK TO OPEN FOUNDER DIARY (PORTFOLIO)';
    } else {
      readoutEl.textContent = `OBJECT: ${name.replace(/_/g, ' ').toUpperCase()}`;
    }
    canvas.style.cursor = 'pointer';
  } else {
    readoutEl.textContent = 'DRAG TO ORBIT · SCROLL TO ZOOM';
    canvas.style.cursor = 'grab';
  }
});

canvas.addEventListener('click', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0 && /Desk_Notebook/i.test(hits[0].object.name)) {
    openDiary();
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
  // Clamp camera & target strictly inside the 10x7x3.5m room
  controls.target.clamp(ROOM_BOUNDS.tgtMin, ROOM_BOUNDS.tgtMax);
  camera.position.clamp(ROOM_BOUNDS.camMin, ROOM_BOUNDS.camMax);
  renderer.render(scene, camera);
}
animate();
