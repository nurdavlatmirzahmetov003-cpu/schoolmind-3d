import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const canvas = document.querySelector("#campus-canvas");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb7d0dd);
scene.fog = new THREE.Fog(0xb7d0dd, 36, 78);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
camera.position.set(19, 11, 23);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.45;
controls.target.set(0, 4.1, 0.4);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 9;
controls.maxDistance = 55;

const mats = {
  stone: new THREE.MeshStandardMaterial({ color: 0xe6e0d5, roughness: 0.72, metalness: 0.02 }),
  stoneWarm: new THREE.MeshStandardMaterial({ color: 0xcdb9a9, roughness: 0.76, metalness: 0.02 }),
  stoneTrim: new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.68, metalness: 0.02 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0x0c96a0,
    metalness: 0.08,
    roughness: 0.12,
    transmission: 0.22,
    transparent: true,
    opacity: 0.62,
    reflectivity: 0.72,
  }),
  glassDark: new THREE.MeshPhysicalMaterial({
    color: 0x076a76,
    metalness: 0.08,
    roughness: 0.16,
    transparent: true,
    opacity: 0.78,
    reflectivity: 0.62,
  }),
  glassBright: new THREE.MeshPhysicalMaterial({
    color: 0x20b7bc,
    metalness: 0.06,
    roughness: 0.1,
    transparent: true,
    opacity: 0.48,
    reflectivity: 0.84,
  }),
  dome: new THREE.MeshStandardMaterial({ color: 0x0797a9, roughness: 0.36, metalness: 0.08 }),
  roof: new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: 0.84 }),
  brick: new THREE.MeshStandardMaterial({ color: 0x8d5b4e, roughness: 0.78 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0xbc9364, roughness: 0.42, metalness: 0.35 }),
  asphalt: new THREE.MeshStandardMaterial({ color: 0x4e5658, roughness: 0.9 }),
  paving: new THREE.MeshStandardMaterial({ color: 0xc58d82, roughness: 0.86 }),
  path: new THREE.MeshStandardMaterial({ color: 0xd7d0c5, roughness: 0.82 }),
  grass: new THREE.MeshStandardMaterial({ color: 0x477b46, roughness: 0.94 }),
  grassLight: new THREE.MeshStandardMaterial({ color: 0x75a45a, roughness: 0.9 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x76523d, roughness: 0.86 }),
  evergreen: new THREE.MeshStandardMaterial({ color: 0x1f5b42, roughness: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x5f8f4d, roughness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1e2528, roughness: 0.55 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf5f3ec, roughness: 0.7 }),
  line: new THREE.MeshStandardMaterial({ color: 0xf2eee3, roughness: 0.8 }),
};

const campus = new THREE.Group();
const building = new THREE.Group();
const labels = new THREE.Group();
scene.add(campus, building, labels);

addLights();
createGround();
createMainBuilding();
createCampusDetails();
createLabels();

const presets = {
  front: {
    position: new THREE.Vector3(0, 8.4, 29),
    target: new THREE.Vector3(0, 4.4, 0.7),
  },
  isometric: {
    position: new THREE.Vector3(20, 12, 23),
    target: new THREE.Vector3(0, 4.2, 0.2),
  },
  aerial: {
    position: new THREE.Vector3(0, 30, 24),
    target: new THREE.Vector3(0, 1.8, 3.2),
  },
  detail: {
    position: new THREE.Vector3(7.8, 8.5, 12),
    target: new THREE.Vector3(0.2, 6.8, 1.1),
  },
};

let activePreset = "isometric";
let transition = null;

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    setPreset(button.dataset.view);
    document.querySelectorAll("[data-view]").forEach((item) => item.classList.remove("is-active"));
    button.classList.add("is-active");
  });
});

document.querySelector("#auto-rotate").addEventListener("change", (event) => {
  controls.autoRotate = event.target.checked;
});

document.querySelector("#show-labels").addEventListener("change", (event) => {
  labels.visible = event.target.checked;
});

setPreset(activePreset, true);
window.addEventListener("resize", resize);
resize();
renderer.setAnimationLoop(render);

function addLights() {
  const hemi = new THREE.HemisphereLight(0xe7f6ff, 0x4c5c3e, 2.1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 3.1);
  sun.position.set(12, 20, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -32;
  sun.shadow.camera.right = 32;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -28;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 70;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x8fd9e2, 0.85);
  fill.position.set(-16, 8, 8);
  scene.add(fill);
}

function createGround() {
  addBox(campus, [52, 0.08, 44], [0, -0.05, 4], mats.grass, "main lawn").receiveShadow = true;
  addBox(campus, [21, 0.1, 9], [0, 0.01, 7.3], mats.paving, "front plaza").receiveShadow = true;
  addBox(campus, [6.2, 0.11, 30], [0, 0.03, 16.5], mats.path, "central walkway").receiveShadow = true;
  addBox(campus, [12.5, 0.12, 1.15], [0, 0.06, 3.8], mats.path, "entrance steps").receiveShadow = true;
  addBox(campus, [5.2, 0.13, 1.1], [0, 0.12, 4.55], mats.path, "upper steps").receiveShadow = true;

  addBox(campus, [5.7, 0.1, 34], [19.2, 0.02, 9.4], mats.asphalt, "right road").receiveShadow = true;
  addBox(campus, [53, 0.09, 3.2], [0, 0.03, 24.2], mats.asphalt, "foreground road").receiveShadow = true;
  addBox(campus, [0.16, 0.13, 25], [17.25, 0.09, 10.8], mats.line, "road line");
  addBox(campus, [0.16, 0.13, 25], [21.15, 0.09, 10.8], mats.line, "road line");

  for (let i = 0; i < 7; i += 1) {
    addBox(campus, [2.3, 0.13, 0.13], [19.2, 0.1, -3.5 + i * 2.45], mats.line, "parking stripe");
  }

  addPath([
    [-18.5, 0.08, 17.4],
    [-13, 0.08, 13.7],
    [-6.8, 0.08, 10.8],
    [-2.8, 0.08, 7.2],
  ], 0.62);
  addPath([
    [2.8, 0.08, 7.2],
    [7, 0.08, 10.6],
    [12.8, 0.08, 13.9],
    [18.4, 0.08, 17.5],
  ], 0.62);

  addBox(campus, [7.8, 0.12, 4.9], [-10.6, 0.06, 15.1], mats.grassLight, "lawn patch");
  addBox(campus, [7.8, 0.12, 4.9], [10.6, 0.06, 15.1], mats.grassLight, "lawn patch");
  addBox(campus, [11, 0.14, 1.1], [0, 0.08, 12.1], mats.paving, "brick axis");
  addBox(campus, [3.6, 0.14, 1.1], [0, 0.09, 15.2], mats.paving, "brick island");
}

function createMainBuilding() {
  addBox(building, [15.4, 6.7, 4.2], [-11.6, 3.35, 0], mats.stone, "left academic wing");
  addBox(building, [15.4, 6.7, 4.2], [11.6, 3.35, 0], mats.stone, "right academic wing");
  addBox(building, [3.8, 5.4, 3.8], [-21, 2.7, -0.4], mats.stone, "left outer block");
  addBox(building, [3.8, 5.4, 3.8], [21, 2.7, -0.4], mats.stone, "right outer block");

  addBox(building, [2.5, 8.3, 4.6], [-4.55, 4.15, 0.1], mats.stoneWarm, "left tower shoulder");
  addBox(building, [2.5, 8.3, 4.6], [4.55, 4.15, 0.1], mats.stoneWarm, "right tower shoulder");
  addBox(building, [16.2, 0.42, 4.5], [-11.6, 6.92, 0.02], mats.stoneTrim, "left parapet cap");
  addBox(building, [16.2, 0.42, 4.5], [11.6, 6.92, 0.02], mats.stoneTrim, "right parapet cap");
  addBox(building, [43, 0.22, 0.34], [0, 6.9, 2.22], mats.roof, "front roof lip");

  addWingWindows(-17.9, 6, 2.35);
  addWingWindows(6.4, 4, 2.35);
  addSquareWindows(-22.25, 6, 3, 0.72, 0.72, 1.25, 1.05, 2.23);
  addSquareWindows(15.3, 5, 5, 0.7, 0.7, 1.05, 1.04, 2.23);
  addSquareWindows(-5.25, 2, 5, 0.55, 0.55, 0.9, 1.05, 2.44);
  addSquareWindows(4.7, 2, 5, 0.55, 0.55, 0.9, 1.05, 2.44);
  addTopVents(-18.3, 13, 1.2);
  addTopVents(6.0, 12, 1.2);

  createGlassTower();
  createEntrance();
  createRearSideBuildings();
  addRoofDetails();
}

function createGlassTower() {
  const tower = addCylinder(building, 3.16, 3.16, 8.9, [0, 4.85, 0.55], mats.glass, 96, false, "central glass tower");
  tower.rotation.y = Math.PI / 96;

  addCylinder(building, 3.32, 3.32, 0.28, [0, 9.44, 0.55], mats.stoneTrim, 96, false, "dome collar");
  addCylinder(building, 3.28, 3.28, 0.18, [0, 0.42, 0.55], mats.brick, 96, false, "tower plinth");

  for (let i = 0; i < 30; i += 1) {
    const angle = (i / 30) * Math.PI * 2;
    const radius = 3.19;
    const bar = addCylinder(
      building,
      0.023,
      0.023,
      8.75,
      [Math.cos(angle) * radius, 4.93, 0.55 + Math.sin(angle) * radius],
      mats.stoneTrim,
      8,
      false,
      "tower vertical mullion",
    );
  }

  for (let y = 1.35; y <= 8.8; y += 0.82) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.025, 8, 120), mats.stoneTrim);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(0, y, 0.55);
    ring.castShadow = false;
    ring.receiveShadow = true;
    building.add(ring);
  }

  for (let i = 0; i < 18; i += 1) {
    const angle = -Math.PI * 0.82 + i * 0.095;
    const panel = addBox(
      building,
      [0.62, 1.05 + (i % 3) * 0.18, 0.04],
      [Math.cos(angle) * 3.25, 2.1 + (i % 5) * 1.15, 0.55 + Math.sin(angle) * 3.25],
      i % 2 ? mats.glassBright : mats.glassDark,
      "front glass shimmer",
    );
    panel.rotation.y = -angle + Math.PI * 0.5;
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3.42, 72, 28, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.dome,
  );
  dome.position.set(0, 9.38, 0.55);
  dome.castShadow = true;
  dome.receiveShadow = true;
  building.add(dome);

  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2;
    const rib = addBox(
      building,
      [0.035, 2.95, 0.04],
      [Math.cos(angle) * 1.72, 10.65, 0.55 + Math.sin(angle) * 1.72],
      mats.glassBright,
      "subtle dome rib",
    );
    rib.rotation.z = angle;
    rib.rotation.y = -angle;
  }

  addCylinder(building, 0.1, 0.13, 0.72, [0, 12.86, 0.55], mats.bronze, 20, false, "spire stem");
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.86, 28), mats.bronze);
  spire.position.set(0, 13.54, 0.55);
  spire.castShadow = true;
  building.add(spire);
}

function createEntrance() {
  addBox(building, [7.2, 2.45, 0.46], [0, 1.42, 2.45], mats.glassDark, "main doors");
  addBox(building, [8.55, 0.42, 1.45], [0, 2.5, 2.85], mats.brick, "portico roof");
  addCylinder(building, 4.2, 4.2, 0.44, [0, 2.5, 2.88], mats.brick, 72, false, "rounded entrance canopy", 0, Math.PI);
  addBox(building, [8.75, 0.2, 0.22], [0, 2.84, 3.72], mats.bronze, "sign trim");
  addTextPlane("QOJA AHMET YASAWI UNIVERSITETI", [0, 2.96, 3.86], [7.25, 0.42], "sign");

  for (let i = 0; i < 8; i += 1) {
    const x = -3.35 + i * 0.96;
    addCylinder(building, 0.13, 0.16, 2.18, [x, 1.2, 3.32], mats.stoneWarm, 18, false, "entrance column");
  }

  addBox(building, [7.8, 0.16, 0.72], [0, 0.2, 3.82], mats.path, "entrance step one");
  addBox(building, [6.8, 0.16, 0.7], [0, 0.35, 3.23], mats.path, "entrance step two");
  addBox(building, [5.8, 0.16, 0.65], [0, 0.5, 2.7], mats.path, "entrance step three");
}

function createRearSideBuildings() {
  addBox(building, [8.5, 5.4, 4.1], [25.3, 2.7, -1.4], mats.stone, "right rear wing");
  addBox(building, [3.3, 4.8, 4], [29.2, 2.4, -1.4], mats.glassDark, "right rear glass end");
  addSquareWindows(22.2, 4, 4, 0.52, 0.52, 0.96, 0.95, 0.75);
  addBox(building, [7.2, 4.2, 3.5], [-26.2, 2.1, -1.9], mats.stoneWarm, "left rear hint");
  addBox(building, [5.8, 3.4, 0.12], [-26.2, 2.3, 0.0], mats.glassDark, "left rear windows");
}

function addRoofDetails() {
  const antennaMat = new THREE.MeshStandardMaterial({ color: 0x47545a, roughness: 0.46, metalness: 0.5 });
  for (const [x, z, h] of [
    [-14.5, -2.1, 1.0],
    [-8.2, -2.1, 0.8],
    [8.8, -2.2, 0.88],
    [18.4, -2.3, 1.1],
  ]) {
    addCylinder(building, 0.025, 0.025, h, [x, 7.45 + h * 0.5, z], antennaMat, 8, false, "roof antenna");
  }

  for (let i = 0; i < 9; i += 1) {
    addBox(building, [0.75, 0.25, 0.65], [-16 + i * 4, 7.15, -1.8], mats.roof, "roof service box");
  }
}

function addWingWindows(startX, count, frontZ) {
  for (let i = 0; i < count; i += 1) {
    const x = startX + i * 2.25;
    addBox(building, [1.15, 4.75, 0.08], [x, 3.1, frontZ], mats.glassDark, "tall window bay");
    addBox(building, [1.15, 0.06, 0.1], [x, 4.58, frontZ + 0.03], mats.stoneTrim, "window floor line");
    addBox(building, [1.15, 0.06, 0.1], [x, 2.85, frontZ + 0.03], mats.stoneTrim, "window floor line");
    addBox(building, [0.06, 4.78, 0.1], [x - 0.38, 3.1, frontZ + 0.04], mats.stoneTrim, "window mullion");
    addBox(building, [0.06, 4.78, 0.1], [x + 0.38, 3.1, frontZ + 0.04], mats.stoneTrim, "window mullion");
    addBox(building, [0.34, 5.25, 0.18], [x - 0.86, 3.05, frontZ + 0.02], mats.stoneTrim, "facade column");
    addBox(building, [0.34, 5.25, 0.18], [x + 0.86, 3.05, frontZ + 0.02], mats.stoneTrim, "facade column");
  }
}

function addSquareWindows(startX, cols, rows, width, height, gapX, gapY, z) {
  for (let col = 0; col < cols; col += 1) {
    for (let row = 0; row < rows; row += 1) {
      const shade = (col + row) % 3 === 0 ? mats.glassBright : mats.glassDark;
      addBox(
        building,
        [width, height, 0.08],
        [startX + col * gapX, 1.9 + row * gapY, z],
        shade,
        "square turquoise window",
      );
    }
  }
}

function addTopVents(startX, count, gap) {
  const ventMat = new THREE.MeshBasicMaterial({ color: 0x2c3639, side: THREE.DoubleSide });
  for (let i = 0; i < count; i += 1) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-0.16, -0.11, 0, 0.16, -0.11, 0, 0, 0.13, 0], 3),
    );
    geom.computeVertexNormals();
    const tri = new THREE.Mesh(geom, ventMat);
    tri.position.set(startX + i * gap, 6.18, 2.27);
    building.add(tri);
  }
}

function createCampusDetails() {
  const evergreenPositions = [
    [-20, 1.3, 16], [-17, 1.15, 13.3], [-14, 1.4, 18.8], [-10.8, 1.0, 12.8],
    [-7.3, 1.2, 16.5], [7.3, 1.1, 16.6], [10.7, 1.25, 12.9], [14.1, 1.35, 18.1],
    [16.4, 1.1, 14.4], [-23, 1.55, 9.4], [-21.5, 1.25, 6.1],
  ];
  evergreenPositions.forEach(([x, scale, z]) => addEvergreen(x, z, scale));

  const leafyPositions = [
    [-24, 14.2, 1.55], [-21.5, 18.7, 1.3], [-18.7, 21.2, 1.1],
    [23, 16.7, 1.15], [24.8, 20.5, 1.0],
  ];
  leafyPositions.forEach(([x, z, scale]) => addLeafTree(x, z, scale));

  addCar(-1.5, 4.85, 0.92, 0x1d2224);
  addCar(18.8, 0.2, -Math.PI * 0.5, 0x2d3740);
  addCar(20.0, 6.7, -Math.PI * 0.5, 0x5b2220);
  addCar(12.8, 23.2, 0, 0x27323a);

  for (const [x, z] of [
    [-6.4, 8.9], [-3.1, 12.4], [2.7, 11.8], [5.8, 8.5], [9.6, 13.4],
    [-11.8, 15.3], [15.4, 10.8],
  ]) {
    addPerson(x, z);
  }

  for (let i = 0; i < 7; i += 1) {
    addFlagPole(-22 + i * 1.4, 22.2, i);
    addFlagPole(22 - i * 1.4, 22.2, i + 2);
  }
}

function addEvergreen(x, z, scale = 1) {
  const tree = new THREE.Group();
  addCylinder(tree, 0.09 * scale, 0.12 * scale, 0.6 * scale, [0, 0.33 * scale, 0], mats.trunk, 8, false, "trunk");
  for (let i = 0; i < 3; i += 1) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry((0.62 - i * 0.12) * scale, (1.05 - i * 0.12) * scale, 18),
      mats.evergreen,
    );
    cone.position.y = (0.86 + i * 0.47) * scale;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  }
  tree.position.set(x, 0, z);
  campus.add(tree);
}

function addLeafTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  addCylinder(tree, 0.11 * scale, 0.16 * scale, 1.1 * scale, [0, 0.58 * scale, 0], mats.trunk, 10, false, "leaf trunk");
  for (const [dx, dy, dz, r] of [
    [0, 1.45, 0, 0.75],
    [0.42, 1.35, 0.1, 0.55],
    [-0.42, 1.28, -0.02, 0.58],
    [0.08, 1.8, -0.12, 0.48],
  ]) {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 16, 12), mats.leaf);
    crown.position.set(dx * scale, dy * scale, dz * scale);
    crown.castShadow = true;
    crown.receiveShadow = true;
    tree.add(crown);
  }
  tree.position.set(x, 0, z);
  campus.add(tree);
}

function addCar(x, z, rotation, color) {
  const carMat = new THREE.MeshStandardMaterial({ color, roughness: 0.46, metalness: 0.18 });
  const car = new THREE.Group();
  addBox(car, [1.25, 0.35, 2.1], [0, 0.32, 0], carMat, "car body");
  addBox(car, [0.9, 0.42, 0.9], [0, 0.7, -0.15], mats.glassDark, "car cabin");
  const wheelMat = mats.dark;
  for (const wx of [-0.66, 0.66]) {
    for (const wz of [-0.7, 0.74]) {
      const wheel = addCylinder(car, 0.17, 0.17, 0.16, [wx, 0.16, wz], wheelMat, 14, false, "wheel");
      wheel.rotation.z = Math.PI * 0.5;
    }
  }
  car.position.set(x, 0.08, z);
  car.rotation.y = rotation;
  campus.add(car);
}

function addPerson(x, z) {
  const person = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x30383d, roughness: 0.7 });
  addCylinder(person, 0.06, 0.075, 0.48, [0, 0.38, 0], bodyMat, 10, false, "person body");
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), mats.stoneWarm);
  head.position.y = 0.68;
  head.castShadow = true;
  person.add(head);
  person.position.set(x, 0.06, z);
  person.rotation.y = Math.random() * Math.PI;
  campus.add(person);
}

function addFlagPole(x, z, index) {
  const colors = [0x2f6fc1, 0xd72e36, 0x1d986c, 0xf0c345, 0xffffff];
  const pole = new THREE.Group();
  addCylinder(pole, 0.025, 0.025, 2.2, [0, 1.1, 0], mats.roof, 10, false, "flag pole");
  const flag = addBox(
    pole,
    [0.62, 0.34, 0.035],
    [0.33, 1.82, 0],
    new THREE.MeshStandardMaterial({ color: colors[index % colors.length], roughness: 0.55 }),
    "flag",
  );
  flag.rotation.y = 0.08;
  pole.position.set(x, 0, z);
  campus.add(pole);
}

function createLabels() {
  addLabel("Көк күмбез", [0, 13.0, 0.7], 2.2);
  addLabel("Шыны мұнара", [0, 7.2, 4.5], 2.45);
  addLabel("Негізгі кіреберіс", [0, 3.25, 5.4], 2.35);
  addLabel("Оқу корпустары", [-12.2, 7.7, 2.8], 2.55);
  addLabel("Алдыңғы саябақ", [-11.5, 1.25, 15.6], 2.45);
}

function addPath(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, radius, 8, false), mats.path);
  mesh.scale.y = 0.04;
  mesh.receiveShadow = true;
  campus.add(mesh);
}

function addTextPlane(text, position, size, name) {
  const texture = makeTextTexture(text, 1024, 128, "rgba(36, 89, 93, 0.92)", "#f6ffff");
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), material);
  mesh.position.set(...position);
  mesh.name = name;
  building.add(mesh);
  return mesh;
}

function addLabel(text, position, width) {
  const texture = makeTextTexture(text, 512, 128, "rgba(12, 36, 41, 0.78)", "#ffffff");
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.position.set(...position);
  sprite.scale.set(width, width * 0.31, 1);
  labels.add(sprite);
}

function makeTextTexture(text, width, height, background, color) {
  const canvas2d = document.createElement("canvas");
  canvas2d.width = width;
  canvas2d.height = height;
  const ctx = canvas2d.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = background;
  roundedRect(ctx, 8, 8, width - 16, height - 16, 26);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fontSize = 48;
  do {
    ctx.font = `500 ${fontSize}px Inter, system-ui, sans-serif`;
    fontSize -= 2;
  } while (ctx.measureText(text).width > width - 72 && fontSize > 22);
  ctx.fillText(text, width / 2, height / 2 + 1);
  const texture = new THREE.CanvasTexture(canvas2d);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function addBox(parent, size, position, material, name = "box") {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(
  parent,
  top,
  bottom,
  height,
  position,
  material,
  segments = 32,
  openEnded = false,
  name = "cylinder",
  thetaStart = 0,
  thetaLength = Math.PI * 2,
) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(top, bottom, height, segments, 1, openEnded, thetaStart, thetaLength),
    material,
  );
  mesh.position.set(position[0], position[1], position[2]);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function setPreset(key, instant = false) {
  const next = presets[key];
  if (!next) return;
  activePreset = key;
  if (instant) {
    camera.position.copy(next.position);
    controls.target.copy(next.target);
    return;
  }
  transition = {
    startedAt: performance.now(),
    duration: 720,
    fromPosition: camera.position.clone(),
    fromTarget: controls.target.clone(),
    toPosition: next.position.clone(),
    toTarget: next.target.clone(),
  };
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function updateTransition() {
  if (!transition) return;
  const t = Math.min((performance.now() - transition.startedAt) / transition.duration, 1);
  const eased = 1 - Math.pow(1 - t, 3);
  camera.position.lerpVectors(transition.fromPosition, transition.toPosition, eased);
  controls.target.lerpVectors(transition.fromTarget, transition.toTarget, eased);
  if (t >= 1) transition = null;
}

function render() {
  updateTransition();
  const elapsed = performance.now() * 0.001;
  building.position.y = Math.sin(elapsed * 0.55) * 0.015;
  controls.update();
  renderer.render(scene, camera);
}
