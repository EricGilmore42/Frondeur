import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const stage = document.getElementById('roomStage');
const canvas = document.getElementById('roomCanvas');
const overlay = document.getElementById('roomOverlay');
const overlayNote = document.getElementById('roomOverlayNote');
const enterBtn = document.getElementById('roomEnterBtn');
const hint = document.getElementById('roomHint');
const crosshair = document.getElementById('roomCrosshair');
const joystick = document.getElementById('roomJoystick');
const joystickKnob = document.getElementById('roomJoystickKnob');
const inspect = document.getElementById('roomInspect');
const inspectWrap = document.getElementById('roomInspectCanvasWrap');
const inspectTitle = document.getElementById('roomInspectTitle');
const inspectMeta = document.getElementById('roomInspectMeta');
const inspectClose = document.getElementById('roomInspectClose');

document.body.classList.add('room-active');

const touchMode = !document.body.requestPointerLock ||
  (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

// ── tunables ──
const ROOM_W = 20;
const ROOM_D = 26;
const WALL_H = 6;
const EYE_H = 1.7;
const SPEED = 4.4;
const RADIUS = 0.5;

// ── palette for the generated "paintings" ──
const PALETTE = [
  ['#ccff00', '#ff3cac'],
  ['#3cf0ff', '#8a5cff'],
  ['#ff6a2b', '#ccff00'],
  ['#ff3cac', '#3cf0ff'],
  ['#8a5cff', '#ff6a2b'],
  ['#ccff00', '#3cf0ff'],
];

const PIECE_NAMES = [
  'Noise Garden No. 1', 'Drift', 'Loud Quiet', 'Residue', 'Feedback Loop',
  'Pale Static', 'Overgrowth', 'Signal Bloom', 'Afterimage', 'Low Hum',
  'Bruise', 'Glitched Bouquet',
];

function makeBloomTexture(seed) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const [colorA, colorB] = PALETTE[seed % PALETTE.length];

  ctx.fillStyle = '#0a0a0c';
  ctx.fillRect(0, 0, size, size);

  // soft color field
  const grad = ctx.createRadialGradient(
    size * (0.3 + 0.4 * Math.sin(seed)), size * (0.3 + 0.4 * Math.cos(seed * 1.7)), size * 0.05,
    size * 0.5, size * 0.5, size * 0.75
  );
  grad.addColorStop(0, colorA);
  grad.addColorStop(1, colorB);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.globalAlpha = 1;

  // scattered "bloom" circles, deterministic per seed
  let rng = seed * 9301 + 49297;
  function rand() { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; }

  for (let i = 0; i < 40; i++) {
    const r = 6 + rand() * 60;
    const x = rand() * size;
    const y = rand() * size;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = rand() > 0.5 ? colorA : colorB;
    ctx.globalAlpha = 0.08 + rand() * 0.18;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // grain
  const imgData = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const n = (rand() - 0.5) * 18;
    imgData.data[i] += n;
    imgData.data[i + 1] += n;
    imgData.data[i + 2] += n;
  }
  ctx.putImageData(imgData, 0, 0);

  return c;
}

// ── scene setup ──
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050506, 0.028);

const camera = new THREE.PerspectiveCamera(70, stage.clientWidth / stage.clientHeight, 0.1, 100);
// Yaw before pitch, otherwise dragging to look tilts the horizon.
camera.rotation.order = 'YXZ';
camera.position.set(0, EYE_H, ROOM_D / 2 - 2);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(stage.clientWidth, stage.clientHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const keyLight = new THREE.PointLight(0xffffff, 1.1, 30);
keyLight.position.set(0, WALL_H - 0.5, 0);
scene.add(keyLight);

// floor
const floorMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.9 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ceiling
const ceilMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 1 });
const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilMat);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = WALL_H;
scene.add(ceiling);

// walls
const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.95 });
function addWall(w, h, x, y, z, rotY) {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
  wall.position.set(x, y, z);
  wall.rotation.y = rotY;
  scene.add(wall);
}
addWall(ROOM_D, WALL_H, -ROOM_W / 2, WALL_H / 2, 0, Math.PI / 2);   // west
addWall(ROOM_D, WALL_H, ROOM_W / 2, WALL_H / 2, 0, -Math.PI / 2);   // east
addWall(ROOM_W, WALL_H, 0, WALL_H / 2, -ROOM_D / 2, 0);             // north
addWall(ROOM_W, WALL_H, 0, WALL_H / 2, ROOM_D / 2, Math.PI);        // south

// hang "paintings" — texture-mapped planes on all four walls
const pieces = [];
const pieceGroups = [
  { count: 3, wall: 'west' },
  { count: 3, wall: 'east' },
  { count: 3, wall: 'north' },
  { count: 3, wall: 'south' },
];

let idx = 0;
pieceGroups.forEach((group) => {
  const spacing = (group.wall === 'west' || group.wall === 'east' ? ROOM_D : ROOM_W) / (group.count + 1);
  for (let i = 0; i < group.count; i++) {
    const offset = spacing * (i + 1) - (group.wall === 'west' || group.wall === 'east' ? ROOM_D : ROOM_W) / 2;
    const texCanvas = makeBloomTexture(idx);
    const tex = new THREE.CanvasTexture(texCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const w = 2.0, h = 2.6;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);

    let pos, rotY;
    const inset = 0.03;
    if (group.wall === 'west') { pos = [-ROOM_W / 2 + inset, EYE_H + 0.2, offset]; rotY = Math.PI / 2; }
    if (group.wall === 'east') { pos = [ROOM_W / 2 - inset, EYE_H + 0.2, offset]; rotY = -Math.PI / 2; }
    if (group.wall === 'north') { pos = [offset, EYE_H + 0.2, -ROOM_D / 2 + inset]; rotY = 0; }
    if (group.wall === 'south') { pos = [offset, EYE_H + 0.2, ROOM_D / 2 - inset]; rotY = Math.PI; }

    mesh.position.set(...pos);
    mesh.rotation.y = rotY;
    mesh.userData.piece = {
      title: PIECE_NAMES[idx % PIECE_NAMES.length],
      meta: `Static Bloom · no. ${String(idx + 1).padStart(2, '0')}`,
      texCanvas,
    };
    scene.add(mesh);
    pieces.push(mesh);
    idx++;
  }
});

// ── controls ──
const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject());

const keys = { forward: false, back: false, left: false, right: false };
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

window.addEventListener('keydown', (e) => {
  if (MOVE_KEYS.has(e.code)) e.preventDefault();
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.forward = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.forward = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
});

// touch: left half moves, right half looks, a quick tap anywhere inspects
const JOY_RANGE = 40;
const TAP_SLOP = 10;
const TAP_MS = 350;
let joyVec = { x: 0, y: 0 };
let joyTouch = null;
let lookTouch = null;

function resetJoystick() {
  joyTouch = null;
  joyVec = { x: 0, y: 0 };
  joystickKnob.style.transform = 'translate(0,0)';
}

if (touchMode) {
  joystick.classList.add('is-visible');
  enterBtn.textContent = 'Tap to enter';
  hint.textContent = 'Left thumb to move · drag right side to look · tap a piece to inspect';

  stage.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.target !== canvas && !joystick.contains(t.target)) continue;
      const touch = {
        id: t.identifier, startX: t.clientX, startY: t.clientY,
        x: t.clientX, y: t.clientY, time: performance.now(), moved: false,
      };
      if (t.clientX < window.innerWidth / 2) { if (!joyTouch) joyTouch = touch; }
      else if (!lookTouch) lookTouch = touch;
    }
  }, { passive: true });

  stage.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      const touch = [joyTouch, lookTouch].find((o) => o && o.id === t.identifier);
      if (!touch) continue;
      const dx = t.clientX - touch.startX, dy = t.clientY - touch.startY;
      if (Math.hypot(dx, dy) > TAP_SLOP) touch.moved = true;
      if (touch === joyTouch) {
        const scale = Math.min(1, JOY_RANGE / (Math.hypot(dx, dy) || 1));
        joystickKnob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
        joyVec = { x: (dx * scale) / JOY_RANGE, y: (dy * scale) / JOY_RANGE };
      } else {
        camera.rotation.y -= (t.clientX - touch.x) * 0.004;
        camera.rotation.x -= (t.clientY - touch.y) * 0.004;
        camera.rotation.x = Math.max(-1.2, Math.min(1.2, camera.rotation.x));
      }
      touch.x = t.clientX;
      touch.y = t.clientY;
    }
  }, { passive: true });

  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      const touch = [joyTouch, lookTouch].find((o) => o && o.id === t.identifier);
      if (!touch) continue;
      if (touch === joyTouch) resetJoystick(); else lookTouch = null;
      if (e.type === 'touchend' && !touch.moved && performance.now() - touch.time < TAP_MS) {
        // Without this the browser's follow-up click lands on the inspect backdrop and closes it.
        e.preventDefault();
        tryInspect(t.clientX, t.clientY);
      }
    }
  };
  stage.addEventListener('touchend', endTouch, { passive: false });
  stage.addEventListener('touchcancel', endTouch);
}

// ── enter / pointer lock flow ──
function startExperience() {
  overlay.classList.remove('is-visible');
  if (!touchMode) {
    controls.lock();
  }
  hint.classList.add('is-visible');
  setTimeout(() => hint.classList.remove('is-visible'), 4500);
}

enterBtn.addEventListener('click', startExperience);

controls.addEventListener('lock', () => crosshair.classList.add('is-visible'));
controls.addEventListener('unlock', () => {
  crosshair.classList.remove('is-visible');
  if (!inspect.classList.contains('is-visible')) {
    overlay.classList.add('is-visible');
    overlayNote.textContent = 'Paused — click to resume';
  }
});

if (touchMode) overlayNote.textContent = 'Left thumb to move · drag right side to look';

// ── raycast inspect ──
const raycaster = new THREE.Raycaster();
function tryInspect(clientX, clientY) {
  const ndc = new THREE.Vector2(
    (clientX / stage.clientWidth) * 2 - 1,
    -(clientY / stage.clientHeight) * 2 + 1
  );
  raycaster.setFromCamera(touchMode ? ndc : new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(pieces);
  if (hits.length && hits[0].distance < 5) {
    openInspect(hits[0].object.userData.piece);
  }
}

// While the pointer is locked, clicks are sent to the locked element (body), not the canvas.
document.body.addEventListener('click', () => {
  if (!touchMode && controls.isLocked) tryInspect(window.innerWidth / 2, window.innerHeight / 2);
});
canvas.addEventListener('click', () => {
  if (!touchMode && !controls.isLocked) controls.lock();
});
function openInspect(piece) {
  inspectTitle.textContent = piece.title;
  inspectMeta.textContent = piece.meta;
  inspectWrap.innerHTML = '';
  const cloned = piece.texCanvas;
  inspectWrap.appendChild(cloned);
  inspect.classList.add('is-visible');
  if (!touchMode && controls.isLocked) controls.unlock();
}
function closeInspect() {
  inspect.classList.remove('is-visible');
  if (!touchMode) controls.lock();
}
inspectClose.addEventListener('click', closeInspect);
inspect.addEventListener('click', (e) => { if (e.target === inspect) closeInspect(); });

// ── movement + collision ──
const velocity = new THREE.Vector3();
const clock = new THREE.Clock();

function clampToRoom(pos) {
  const half = (v, limit) => Math.max(-limit + RADIUS, Math.min(limit - RADIUS, v));
  pos.x = half(pos.x, ROOM_W / 2);
  pos.z = half(pos.z, ROOM_D / 2);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (overlay.classList.contains('is-visible') || inspect.classList.contains('is-visible')) return;

  let moveX = 0, moveZ = 0;
  if (keys.forward) moveZ -= 1;
  if (keys.back) moveZ += 1;
  if (keys.left) moveX -= 1;
  if (keys.right) moveX += 1;
  if (touchMode) { moveX += joyVec.x; moveZ += joyVec.y; }

  const len = Math.hypot(moveX, moveZ);
  if (len > 0.001) {
    if (len > 1) { moveX /= len; moveZ /= len; }
    const obj = controls.getObject();
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0; forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));

    const delta = new THREE.Vector3();
    delta.addScaledVector(forward, -moveZ * SPEED * dt);
    delta.addScaledVector(right, moveX * SPEED * dt);
    obj.position.add(delta);
    clampToRoom(obj.position);
  }

  renderer.render(scene, camera);
}
renderer.render(scene, camera);
animate();

window.addEventListener('resize', () => {
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
});
