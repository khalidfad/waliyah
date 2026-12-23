import * as THREE from "./vendor/three.module.min.js";

const palettes = [
  { background: 0x29182d, accent: 0xee91b1, gold: 0xf8d38f, surface: 0x795274 },
  { background: 0x211d40, accent: 0xb8bcff, gold: 0xf5dba3, surface: 0x565289 },
  { background: 0x4a2816, accent: 0xffb452, gold: 0xffe5a0, surface: 0x94734d },
  { background: 0x172f29, accent: 0xb1e4a5, gold: 0xffdd9d, surface: 0x567c5a },
  { background: 0x41172e, accent: 0xff7ea9, gold: 0xfad18e, surface: 0x9a4873 },
  { background: 0x122e42, accent: 0x64e0ef, gold: 0xc0e8ff, surface: 0x367b96 },
  { background: 0x371a1e, accent: 0xffa477, gold: 0xffd49c, surface: 0x966348 },
  { background: 0x21372b, accent: 0xf8a9bd, gold: 0xffd77f, surface: 0x52755c }
];

const tau = Math.PI * 2;

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: .36, metalness: .22, ...options
  });
}

function mesh(parent, geometry, color, x = 0, y = 0, z = 0, options = {}) {
  const object = new THREE.Mesh(geometry, material(color, options));
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function box(parent, w, h, d, color, x, y, z, options) {
  return mesh(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z, options);
}

function sphere(parent, radius, color, x, y, z, options) {
  return mesh(parent, new THREE.SphereGeometry(radius, 24, 16), color, x, y, z, options);
}

function cylinder(parent, top, bottom, height, color, x, y, z, options) {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, 64), color, x, y, z, options);
}

function ring(parent, radius, tube, color, x, y, z, options = {}) {
  return mesh(parent, new THREE.TorusGeometry(radius, tube, 10, 72), color, x, y, z, options);
}

function glow(color, strength = .5) {
  return { emissive: color, emissiveIntensity: strength, metalness: .1, roughness: .3 };
}

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 === 0 ? 1 : .44;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function heartShape() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -.85);
  shape.bezierCurveTo(-.25, -.5, -1.08, .03, -1.02, .54);
  shape.bezierCurveTo(-.98, 1.14, -.25, 1.12, 0, .48);
  shape.bezierCurveTo(.25, 1.12, .98, 1.14, 1.02, .54);
  shape.bezierCurveTo(1.08, .03, .25, -.5, 0, -.85);
  shape.closePath();
  return shape;
}

function crescentShape() {
  const shape = new THREE.Shape();
  shape.moveTo(.45, 1.55);
  shape.bezierCurveTo(-1.8, 1.45, -1.9, -1.45, .45, -1.55);
  shape.bezierCurveTo(-.5, -.9, -.52, .85, .45, 1.55);
  shape.closePath();
  return shape;
}

function sculpt(parent, shape, color, scale, x, y, z, options = {}) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: .16, bevelEnabled: true, bevelThickness: .075, bevelSize: .055,
    bevelSegments: 2, curveSegments: 16, steps: 1
  });
  geometry.center();
  const object = mesh(parent, geometry, color, x, y, z, options);
  object.scale.setScalar(scale);
  return object;
}

function platform(group, palette) {
  cylinder(group, 3.22, 3.04, .24, palette.surface, 0, -.98, 0, { roughness: .62, metalness: .3 });
  cylinder(group, 3.23, 3.23, .045, palette.gold, 0, -.87, 0, glow(palette.gold, .12));
  cylinder(group, 3.13, 3.13, .06, palette.background, 0, -.84, 0, {roughness: .85, metalness: .05});
  const outer = ring(group, 3.14, .014, palette.accent, 0, -.79, 0, glow(palette.accent, .7));
  outer.rotation.x = Math.PI / 2;
}

function labyrinth(group, palette) {
  for (let level = 0; level < 3; level++) {
    const radius = 1.15 + level * .72;
    const segments = 9 + level * 3;
    for (let i = 0; i < segments; i++) {
      if (i === (level * 2 + 1) || i === (level * 2 + 2)) continue;
      const angle = i / segments * tau + level * .4;
      const wall = box(group, radius * tau / segments * .79, .38 + level * .06, .16,
        palette.surface, Math.cos(angle) * radius, -.58, Math.sin(angle) * radius);
      wall.rotation.y = -angle + Math.PI / 2;
      const trim = box(group, radius * tau / segments * .8, .045, .19,
        palette.accent, wall.position.x, -.35 + level * .03, wall.position.z, glow(palette.accent, .24));
      trim.rotation.y = wall.rotation.y;
    }
  }
  const gateway = new THREE.Group();
  gateway.position.set(0, .65, -.45);
  group.add(gateway);
  ring(gateway, 1.32, .16, palette.gold, 0, 0, 0, glow(palette.gold, .38));
  ring(gateway, 1.04, .035, palette.accent, 0, 0, 0, glow(palette.accent, 1.3));
  const core = sphere(gateway, .72, palette.accent, 0, 0, -.08, { ...glow(palette.accent, .25), transparent: true, opacity: .22, depthWrite: false });
  core.scale.set(1, 1, .2);
  for (let i = 0; i < 12; i++) {
    const t = i / 12 * tau;
    const jewel = mesh(gateway, new THREE.OctahedronGeometry(.13), palette.gold, Math.cos(t) * 1.32, Math.sin(t) * 1.32, .08, glow(palette.gold, .9));
    jewel.rotation.z = t;
  }
  return gateway;
}

function moonGarden(group, palette) {
  const moon = sculpt(group, crescentShape(), palette.gold, 1.12, 0, .87, -.35, glow(palette.gold, .45));
  moon.rotation.z = -.22;
  for (let i = 0; i < 14; i++) {
    const angle = i * 2.4;
    const radius = 1.45 + (i % 4) * .34;
    const star = sculpt(group, starShape(), palette.accent, .13 + (i % 3) * .04,
      Math.cos(angle) * radius, .25 + (i % 5) * .38, Math.sin(angle) * radius - .5, glow(palette.accent, 1.1));
    star.rotation.y = angle * .2;
  }
  const orbit = ring(group, 2.28, .025, palette.accent, 0, .55, -.35, glow(palette.accent, .2));
  orbit.rotation.set(Math.PI / 2.6, -.3, .2);
  return moon;
}

function sunshineGarden(group, palette) {
  const sun = new THREE.Group();
  sun.position.set(0, 1.22, -.7);
  group.add(sun);
  sphere(sun, .92, palette.gold, 0, 0, 0, glow(palette.gold, .55));
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * tau;
    const ray = mesh(sun, new THREE.ConeGeometry(.15, .46, 5), palette.accent,
      Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0, glow(palette.accent, .42));
    ray.rotation.z = a - Math.PI / 2;
  }
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * tau;
    const x = Math.cos(a) * 2.05;
    const z = Math.sin(a) * 2.05;
    const height = .48 + (i % 3) * .12;
    cylinder(group, .045, .055, height, 0x78996a, x, -.82 + height / 2, z);
    const flower = new THREE.Group();
    flower.position.set(x, -.82 + height, z);
    group.add(flower);
    for (let petal = 0; petal < 5; petal++) {
      const theta = petal * tau / 5;
      const part = sphere(flower, .17, (i % 2) ? palette.gold : 0xf2b58a,
        Math.cos(theta) * .19, Math.sin(theta) * .19, 0);
      part.scale.set(1, 1, .4);
    }
    sphere(flower, .135, palette.accent, 0, 0, .11, glow(palette.accent, .35));
    flower.rotation.y = -a * .28;
  }
  return sun;
}

function openBook(group, palette) {
  const book = new THREE.Group();
  book.position.set(0, -.1, -.3);
  book.rotation.x = .12;
  group.add(book);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.position.set(side * .95, 0, 0);
    leaf.rotation.z = side * -.13;
    book.add(leaf);
    box(leaf, 2.02, .16, 2.65, palette.surface, 0, -.12, 0);
    for (let i = 0; i < 5; i++) box(leaf, 1.88, .043, 2.45, i % 2 ? 0xf2e6cf : 0xfff3dc, 0, i * .039, 0);
    for (let i = 0; i < 6; i++) box(leaf, 1.3 - (i === 5 ? .35 : 0), .012, .025, palette.surface, 0, .225, -.82 + i * .32);
  }
  cylinder(book, .07, .07, 2.58, palette.gold, 0, .06, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const x = -1.55 + i * .78;
    const page = box(group, .59, .035, .8, 0xfff4dc, x, .95 + (i % 2) * .48, -.72 - Math.abs(x) * .17);
    page.rotation.set(.42, .14 * i, -.22 + i * .12);
  }
  return book;
}

function heartWorld(group, palette) {
  const heart = sculpt(group, heartShape(), palette.accent, 1.25, 0, .95, -.4,
    { ...glow(palette.accent, .38), metalness: .6, roughness: .23 });
  const orbital = ring(group, 2.06, .065, palette.gold, 0, .64, -.3, glow(palette.gold, .6));
  orbital.rotation.set(Math.PI / 2.7, .42, .45);
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    const h = sculpt(group, heartShape(), i % 2 ? palette.gold : palette.accent, .25 + .05 * (i % 3),
      Math.cos(a) * 2.18, .27 + .25 * (i % 3), Math.sin(a) * 2.18, glow(palette.accent, .16));
    h.rotation.z = i * .24;
  }
  return heart;
}

function oceanWorld(group, palette) {
  for (let i = 0; i < 6; i++) {
    const wave = ring(group, .62 + i * .4, .045, i % 2 ? palette.accent : palette.surface, 0, -.72 + .07 * (i % 2), 0, glow(palette.accent, .16));
    wave.rotation.x = Math.PI / 2;
  }
  const pearl = sphere(group, 1.03, palette.gold, 0, .75, -.35, { ...glow(palette.gold, .27), roughness: .18, metalness: .44 });
  for (let i = 0; i < 12; i++) {
    const t = i * 2.4;
    const r = 1.3 + (i % 5) * .27;
    sphere(group, .11 + .04 * (i % 4), palette.accent, Math.cos(t) * r,
      -.25 + (i % 6) * .39, Math.sin(t) * r, { ...glow(palette.accent, .15), transparent: true, opacity: .46, depthWrite: false });
  }
  const wave = ring(group, 1.53, .055, palette.accent, 0, .75, -.35, glow(palette.accent, .55));
  wave.rotation.x = Math.PI / 2.5;
  return pearl;
}

function giftWorld(group, palette) {
  const gift = new THREE.Group();
  gift.position.set(0, .13, -.25);
  group.add(gift);
  box(gift, 2.45, 1.7, 2.3, palette.surface, 0, 0, 0);
  box(gift, 2.58, .22, 2.42, palette.accent, 0, .9, 0, {roughness: .31});
  box(gift, .35, 1.96, 2.46, palette.gold, 0, .05, .005);
  box(gift, 2.62, 1.96, .35, palette.gold, 0, .05, 0);
  for (const side of [-1, 1]) {
    const bow = ring(gift, .46, .10, palette.gold, side * .5, 1.23, 0, glow(palette.gold, .22));
    bow.scale.set(1.25, .68, 1);
    bow.rotation.z = side * .38;
    box(gift, .23, .065, .88, palette.gold, side * .26, 1.01, .46).rotation.y = side * .3;
  }
  sphere(gift, .22, palette.gold, 0, 1.21, 0, glow(palette.gold, .65));
  return gift;
}

function birthdayWorld(group, palette) {
  const cake = new THREE.Group();
  cake.position.set(0, -.55, -.35);
  group.add(cake);
  cylinder(cake, 1.76, 1.76, .12, palette.gold, 0, .02, 0);
  cylinder(cake, 1.55, 1.55, .73, 0xf4c5bd, 0, .44, 0);
  cylinder(cake, 1.61, 1.61, .13, 0xffe9d3, 0, .79, 0);
  cylinder(cake, 1.13, 1.13, .66, palette.accent, 0, 1.11, 0);
  cylinder(cake, 1.18, 1.18, .13, 0xffe9d3, 0, 1.48, 0);
  for (let i = 0; i < 12; i++) {
    const t = i / 12 * tau;
    sphere(cake, .095, palette.gold, 1.49 * Math.cos(t), .73, 1.49 * Math.sin(t), glow(palette.gold, .24));
  }
  for (let i = 0; i < 5; i++) {
    const t = i / 5 * tau;
    const x = Math.cos(t) * .72;
    const z = Math.sin(t) * .72;
    cylinder(cake, .055, .055, .52, i % 2 ? palette.gold : 0xfff4df, x, 1.79, z);
    const flame = sphere(cake, .075, 0xffd36d, x, 2.11, z, glow(0xffa124, 1.6));
    flame.scale.y = 1.8;
  }
  return cake;
}

const builders = [labyrinth, moonGarden, sunshineGarden, openBook, heartWorld, oceanWorld, giftWorld, birthdayWorld];

function token(parent, index, palette, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);

  let shape;
  if (index === 1 || index === 2 || index === 7) {
    shape = sculpt(group, starShape(), palette.gold, .23, 0, 0, 0, glow(palette.gold, 1));
  } else if (index === 4) {
    shape = sculpt(group, heartShape(), palette.accent, .27, 0, 0, 0, glow(palette.accent, 1));
  } else if (index === 3) {
    shape = box(group, .28, .38, .07, palette.gold, 0, 0, 0, glow(palette.gold, 1));
  } else if (index === 5) {
    shape = sphere(group, .22, palette.gold, 0, 0, 0, glow(palette.gold, 1));
  } else {
    shape = mesh(group, new THREE.OctahedronGeometry(.27), palette.gold, 0, 0, 0, glow(palette.gold, 1));
  }

  const halo = ring(group, .44, .04, palette.accent, 0, 0, 0, glow(palette.accent, 1));
  const outer = ring(group, .52, .013, palette.gold, 0, 0, 0, glow(palette.gold, .7));
  const hit = new THREE.Mesh(new THREE.SphereGeometry(.64, 12, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  group.add(hit);
  return { group, shape, halo, outer, hit, y, collected: false };
}

export function buildExperience(index) {
  const palette = palettes[index] || palettes[0];
  const group = new THREE.Group();
  platform(group, palette);
  const centerpiece = builders[index](group, palette);
  const tokens = [
    token(group, index, palette, -2.24, .55, 1.57),
    token(group, index, palette, 0, 1.27, 2.45),
    token(group, index, palette, 2.24, .55, 1.57)
  ];
  const positions = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) {
    positions[i * 3] = (Math.random() - .5) * 16;
    positions[i * 3 + 1] = Math.random() * 9 - 3;
    positions[i * 3 + 2] = -2 - Math.random() * 10;
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  group.add(new THREE.Points(stars, new THREE.PointsMaterial({
    color: palette.gold, size: .045, transparent: true, opacity: .66, sizeAttenuation: true
  })));
  return { group, centerpiece, tokens, palette, index, originY: centerpiece.position.y, baseRotation: centerpiece.rotation.z, effects: [] };
}

function disposeWorld(world) {
  world.group.traverse(object => {
    object.geometry?.dispose();
    if (object.material) object.material.dispose();
  });
}

export function mountExperience(container, onCollect) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 80);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.append(renderer.domElement);

  const ambient = new THREE.HemisphereLight(0xfff1e1, 0x6b547e, 2.3);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffe8cc, 3.1);
  key.position.set(-4, 7, 5);
  scene.add(key);
  const rim = new THREE.PointLight(0xf7acc7, 40, 14);
  rim.position.set(4, 3, -1);
  scene.add(rim);

  let world;
  let isVisible = true;
  let targetX = 0;
  let targetY = 0;
  let down;
  let cameraDistance = 10.2;

  function render() {
    if (!world) return;
    renderer.render(scene, camera);
  }

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    camera.aspect = width / height;
    cameraDistance = Math.max(10.1, 9 / camera.aspect);
    camera.position.set(0, 3.8, cameraDistance);
    camera.lookAt(0, .4, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setSize(width, height, false);
    render();
  }

  function frame(time) {
    if (!world || !isVisible || document.hidden) return;
    const t = time / 1000;
    if (!motion.matches) {
      world.group.rotation.y += (targetX * .22 - world.group.rotation.y) * .075;
      world.group.rotation.x += (-targetY * .08 - world.group.rotation.x) * .075;
      world.tokens.forEach((entry, i) => {
        if (entry.collected) return;
        entry.group.position.y = entry.y + Math.sin(t * 2 + i * 2.1) * .12;
        entry.shape.rotation.y = t * .7 + i;
        entry.halo.rotation.z = t * .3;
        entry.outer.scale.setScalar(1 + Math.sin(t * 3 + i) * .055);
      });
      const central = world.centerpiece;
      central.rotation.y = Math.sin(t * .65) * .14;
      const completed = world.tokens.every(entry => entry.collected);

      switch (world.index) {
        case 0:
          central.rotation.z = Math.sin(t * .8) * .035;
          central.scale.setScalar(1 + Math.sin(t * 1.5) * .025);
          break;
        case 1:
          central.position.y = world.originY + Math.sin(t * 1.15) * .1;
          central.rotation.z = world.baseRotation + Math.sin(t * .7) * .055;
          break;
        case 2:
          central.rotation.z = t * .12;
          central.scale.setScalar(1 + Math.sin(t * 2) * .035);
          break;
        case 3:
          central.rotation.y = Math.sin(t * .55) * .18;
          central.position.y = world.originY + Math.sin(t * .9) * .035;
          break;
        case 4:
          central.scale.setScalar(1.02 + Math.sin(t * 3.2) * .045);
          break;
        case 5:
          central.position.y = world.originY + Math.sin(t * 1.35) * .13;
          central.scale.setScalar(1 + Math.sin(t * 2) * .025);
          break;
        case 6:
          central.rotation.y = Math.sin(t * .65) * .13 + (completed ? Math.sin(t) * .1 : 0);
          central.scale.setScalar(completed ? 1.035 + Math.sin(t * 2.5) * .025 : 1);
          break;
        case 7:
          central.rotation.y = Math.sin(t * .65) * .15;
          central.position.y = world.originY + (completed ? .14 + Math.sin(t * 2) * .045 : 0);
          break;
      }

      world.effects = world.effects.filter(effect => {
        const age = (time - effect.started) / 680;
        if (age >= 1) {
          world.group.remove(effect.object);
          effect.object.geometry.dispose();
          effect.object.material.dispose();
          return false;
        }
        effect.object.scale.setScalar(1 + age * 2.5);
        effect.object.material.opacity = 1 - age;
        return true;
      });
    }
    render();
  }

  function setDay(index, alreadyCollected = 0) {
    if (world) {
      scene.remove(world.group);
      disposeWorld(world);
    }
    world = buildExperience(index);
    rim.color.setHex(world.palette.accent);
    scene.add(world.group);
    world.tokens.slice(0, alreadyCollected).forEach(entry => {
      entry.collected = true;
      entry.group.visible = false;
    });
    resize();
  }

  function collect(entry) {
    if (!entry || entry.collected) return;
    entry.collected = true;
    entry.group.visible = false;
    if (!motion.matches) {
      const burst = new THREE.Mesh(new THREE.TorusGeometry(.48, .045, 9, 48),
        new THREE.MeshBasicMaterial({ color: world.palette.gold, transparent: true, depthWrite: false }));
      burst.position.copy(entry.group.position);
      world.group.add(burst);
      world.effects.push({ object: burst, started: performance.now() });
    }
    onCollect();
    render();
  }

  function collectNext() {
    if (world) collect(world.tokens.find(entry => !entry.collected));
  }

  const canvas = renderer.domElement;
  function pointerLocation(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
  }
  canvas.addEventListener("pointermove", event => {
    pointerLocation(event);
    targetX = pointer.x;
    targetY = pointer.y;
    if (world) {
      raycaster.setFromCamera(pointer, camera);
      const available = world.tokens.filter(entry => !entry.collected);
      canvas.style.cursor = raycaster.intersectObjects(available.map(entry => entry.hit), false).length ? "pointer" : "grab";
    }
  });
  canvas.addEventListener("pointerleave", () => {
    targetX = 0;
    targetY = 0;
  });
  canvas.addEventListener("pointerdown", event => {
    down = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointerup", event => {
    if (!down || !world) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    down = null;
    if (moved > 15) return;
    pointerLocation(event);
    raycaster.setFromCamera(pointer, camera);
    const available = world.tokens.filter(entry => !entry.collected);
    const intersection = raycaster.intersectObjects(available.map(entry => entry.hit), false)[0];
    if (intersection) collect(available.find(entry => entry.hit === intersection.object));
  });
  canvas.addEventListener("pointercancel", () => { down = null; });

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(container);
  else window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => { isVisible = entries[0].isIntersecting; }, { threshold: 0 }).observe(container);
  }
  renderer.setAnimationLoop(frame);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    renderer.setAnimationLoop(null);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    renderer.setAnimationLoop(frame);
    resize();
  });

  return { setDay, collectNext };
}
