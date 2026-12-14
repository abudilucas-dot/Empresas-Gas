import * as THREE from "./assets/three.module.min.js";

const finish = (color, roughness = .31, metalness = .43) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: .62 });

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const piece = new THREE.Mesh(geometry, material);
  piece.position.set(x, y, z);
  parent.add(piece);
  return piece;
}

function lathe(parent, points, material) {
  return mesh(parent, new THREE.LatheGeometry(
    points.map(([radius, height]) => new THREE.Vector2(radius, height)), 64,
  ), material);
}

function ring(parent, radius, thickness, y, material) {
  const piece = mesh(parent, new THREE.TorusGeometry(radius, thickness, 12, 64), material, 0, y);
  piece.rotation.x = Math.PI / 2;
  return piece;
}

function studioEnvironment(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x182e46);
  const plane = new THREE.PlaneGeometry(1, 1);
  function softbox(x, y, z, width, height, color, strength) {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(strength),
      side: THREE.DoubleSide,
    });
    const panel = mesh(studio, plane, material, x, y, z);
    panel.scale.set(width, height, 1);
    panel.lookAt(0, 0, 0);
  }
  softbox(-3, 2, 3, 2.6, 4.6, 0xd9eaff, 3.5);
  softbox(3, 2, -2, .8, 4.5, 0x9ccdff, 4.1);
  softbox(.5, 4, 1, 3.2, 2, 0xeaffde, 2.8);
  softbox(2.8, .5, 3.4, .5, 3.4, 0xb4daf9, 1.9);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, .045);
  studio.children.forEach((panel) => panel.material.dispose());
  plane.dispose();
  generator.dispose();
  return environment;
}

function labelTexture(model) {
  const label = document.createElement("canvas");
  label.width = 384;
  label.height = 224;
  const ink = label.getContext("2d");
  ink.fillStyle = "#eaf6ff";
  ink.textAlign = "center";
  ink.font = "800 112px sans-serif";
  ink.fillText(model.toUpperCase(), 192, 115);
  ink.font = "700 29px sans-serif";
  ink.fillText(model === "p45" ? "GLP   /   45 KG" : "GLP   /   13 KG", 192, 165);
  ink.fillRect(91, 182, 202, 2);
  const texture = new THREE.CanvasTexture(label);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildCylinder(model) {
  const product = new THREE.Group();
  const tall = model === "p45";
  const extra = tall ? 1.42 : 0;
  const neck = 2.24 + extra;
  const size = tall ? .71 : 1;
  const paint = finish(tall ? 0x6a8192 : 0x1767a7);
  const dark = finish(tall ? 0x3a4a57 : 0x12395c, .39);
  const trim = finish(tall ? 0x85939b : 0x2b77a8, .24);
  const brass = finish(0xbd8337, .28, .64);

  lathe(product, [
    [0, .23], [.49, .23], [.61, .25], [.70, .285], [.776, .342],
    [.837, .43], [.881, .535], [.9, .657], [.904, .77],
    [.904, 1.58 + extra], [.893, 1.742 + extra], [.858, 1.866 + extra],
    [.805, 1.974 + extra], [.734, 2.067 + extra], [.64, 2.142 + extra],
    [.53, 2.193 + extra], [.39, 2.225 + extra], [.24, neck], [0, neck],
  ], paint);
  lathe(product, [[.64,.04], [.69,.04], [.71,.085], [.705,.133], [.664,.345], [.592,.345], [.632,.08], [.64,.04]], dark);
  const seam = tall ? 1.43 : 1.1;
  ring(product, .9, .029, seam, trim);
  ring(product, .681, .021, .09, trim);
  ring(product, .438, .052, neck + .44, paint);
  ring(product, .397, .047, neck + .047, dark);

  for (let i = 0; i < 3; i++) {
    const theta = i * Math.PI * 2 / 3 + .45;
    const brace = mesh(product, new THREE.CapsuleGeometry(.061, .29, 8, 16), paint,
      Math.sin(theta) * .421, neck + .235, Math.cos(theta) * .421);
    brace.rotation.set(Math.cos(theta) * .12, 0, -Math.sin(theta) * .12);
  }
  mesh(product, new THREE.CylinderGeometry(.13, .14, .19, 36), brass, 0, neck + .05);
  mesh(product, new THREE.CylinderGeometry(.114, .114, .105, 8), brass, 0, neck + .174);
  ring(product, .071, .012, neck + .232, dark);

  const print = new THREE.MeshBasicMaterial({
    map: labelTexture(model),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const spread = 1.09;
  const stamp = mesh(product, new THREE.CylinderGeometry(.907, .907, .56, 32, 1, true, -spread / 2, spread),
    print, 0, tall ? 2.32 : 1.58);
  stamp.renderOrder = 2;
  product.scale.setScalar(size);
  product.position.y = -1.48 - .04 * size;
  return product;
}

export function mountModel(container, onLost, motion) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  const scene = new THREE.Scene();
  const environment = studioEnvironment(renderer);
  scene.environment = environment.texture;
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 30);
  scene.add(new THREE.HemisphereLight(0xb0d9ff, 0x425064, 1.05));
  const key = new THREE.DirectionalLight(0xe2f2ff, 2.5);
  key.position.set(-4, 5, 4);
  scene.add(key);

  const plinth = new THREE.Group();
  const graphite = finish(0x152d3e, .41, .36);
  const plinthTop = finish(0x2e5165, .46, .3);
  const band = new THREE.MeshBasicMaterial({ color: 0x86cde5 });
  mesh(plinth, new THREE.CylinderGeometry(1.33, 1.40, .17, 72), graphite, 0, -1.57);
  mesh(plinth, new THREE.CylinderGeometry(1.28, 1.33, .055, 72), plinthTop, 0, -1.48);
  ring(plinth, 1.345, .014, -1.52, band);
  scene.add(plinth);

  const models = new Map();
  let current;
  let outgoing;
  let angle = -.63;
  let targetAngle = -.32;
  let pitch = .22;
  let targetPitch = .22;
  let detail = 0;
  let targetDetail = 0;
  let start = null;
  let frame = 0;
  let previousTime = 0;
  let captured = null;
  let lastX = 0;
  const mix = (from, to, step) => from + (to - from) * step;
  const smoothing = (time, duration) => 1 - Math.exp(-time / duration);
  const easing = (value) => 1 - (1 - value) ** 3;
  let enterOffset = .36;
  let turnDuration = 85;
  const spinThreshold = .0025;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render(time) {
    frame = 0;
    const moving = !motion.matches;
    const elapsed = previousTime ? Math.min(time - previousTime, 48) : 16;
    previousTime = time;
    angle = mix(angle, targetAngle, moving ? smoothing(elapsed, turnDuration) : 1);
    pitch = mix(pitch, targetPitch, moving ? smoothing(elapsed, 140) : 1);
    detail = mix(detail, targetDetail, moving ? smoothing(elapsed, 145) : 1);
    if (start === null) start = time;
    const elapsedTransition = time - start;
    const entry = moving ? easing(Math.min(elapsedTransition / 720, 1)) : 1;

    if (current) {
      current.rotation.y = angle + (1 - entry) * .65;
      current.position.x = (1 - entry) * enterOffset;
      current.position.z = -(1 - entry) * 1.85;
      current.visible = !outgoing || entry > .25;
    }
    if (outgoing) {
      const exit = moving ? easing(Math.min(elapsedTransition / 340, 1)) : 1;
      outgoing.position.x = -exit * 2.75;
      outgoing.position.z = -exit * 1.5;
      outgoing.rotation.y = angle - exit * .52;
      if (exit >= 1) {
        scene.remove(outgoing);
        outgoing = null;
      }
    }

    camera.position.set(.20 * detail, 1.22 + (pitch - .22) * 4.5 + detail * 2.2, 6.8);
    camera.lookAt(0, .03 + .9 * detail, 0);
    camera.zoom = 1 + detail * 1.42;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);

    if (entry < 1 || Math.abs(angle - targetAngle) > spinThreshold ||
        Math.abs(pitch - targetPitch) > spinThreshold ||
        Math.abs(detail - targetDetail) > spinThreshold) schedule();
    else previousTime = 0;
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const scale = Math.max(1.89, 1.47 / aspect);
    camera.left = -scale * aspect;
    camera.right = scale * aspect;
    camera.top = scale;
    camera.bottom = -scale;
    renderer.setSize(width, height, false);
    schedule();
  }

  function select(model) {
    const next = models.get(model) ?? buildCylinder(model);
    if (next === current) return;
    models.set(model, next);
    if (outgoing) scene.remove(outgoing);
    outgoing = current;
    enterOffset = outgoing ? 1.9 : .36;
    current = next;
    scene.add(current);
    band.color.setHex(model === "p45" ? 0xffbb7b : 0x86cde5);
    start = null;
    schedule();
  }

  function release(event) {
    if (event.pointerId === captured) {
      captured = null;
      if (!targetDetail) targetPitch = .22;
      schedule();
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || captured !== null) return;
    captured = event.pointerId;
    lastX = event.clientX;
    targetAngle = angle;
    turnDuration = 70;
    canvas.setPointerCapture(captured);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId === captured) {
      targetAngle += (event.clientX - lastX) * .014;
      lastX = event.clientX;
      schedule();
    } else if (event.pointerType === "mouse" && !motion.matches && !targetDetail) {
      const bounds = canvas.getBoundingClientRect();
      targetPitch = .22 + ((event.clientY - bounds.top) / bounds.height - .5) * .11;
      schedule();
    }
  });
  canvas.addEventListener("pointerleave", () => {
    targetPitch = .22;
    schedule();
  });
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("pointercancel", release);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  let contextLost = false;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    resizeObserver.disconnect();
    cancelAnimationFrame(frame);
    environment.dispose();
    renderer.dispose();
    canvas.remove();
    onLost();
  }, { once: true });

  container.append(canvas);
  resize();
  return {
    select,
    turn(direction) {
      if (contextLost) return;
      turnDuration = 95;
      targetAngle += direction * Math.PI / 6;
      schedule();
    },
    spin() {
      if (contextLost) return;
      turnDuration = 225;
      targetAngle += Math.PI * 2;
      schedule();
    },
    inspect(enabled) {
      if (contextLost) return;
      targetDetail = Number(enabled);
      if (enabled) targetPitch = .22;
      schedule();
    },
  };
}
