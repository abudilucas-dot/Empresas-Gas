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

async function studioEnvironment() {
  // Baked studio reflections in RGBE8 avoid generating a PMREM on every visit.
  const response = await fetch("./assets/studio.env.gz");
  if (!response.ok) throw new Error("Studio light could not load");
  const decompressed = response.body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(decompressed).arrayBuffer());
  if (bytes.length !== 768 * 1024 * 4) throw new Error("Invalid studio light data");
  const values = new Uint16Array(bytes.length);
  for (let offset = 0; offset < bytes.length; offset += 65536) {
    const end = Math.min(offset + 65536, bytes.length);
    for (let index = offset; index < end; index += 4) {
      const scale = bytes[index + 3] ? Math.pow(2, bytes[index + 3] - 136) : 0;
      values[index] = THREE.DataUtils.toHalfFloat(bytes[index] * scale);
      values[index + 1] = THREE.DataUtils.toHalfFloat(bytes[index + 1] * scale);
      values[index + 2] = THREE.DataUtils.toHalfFloat(bytes[index + 2] * scale);
      values[index + 3] = THREE.DataUtils.toHalfFloat(1);
    }
    // Keep scrolling and form controls responsive while preparing the texture.
    if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
    else await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const texture = new THREE.DataTexture(values, 768, 1024, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.CubeUVReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function labelTexture(model) {
  const label = typeof OffscreenCanvas !== "undefined"
    ? new OffscreenCanvas(384, 224) : document.createElement("canvas");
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
  const body = new THREE.Group();
  const handle = new THREE.Group();
  product.add(body, handle);
  const tall = model === "p45";
  const extra = tall ? 1.42 : 0;
  const neck = 2.24 + extra;
  const size = tall ? .71 : 1;
  const paint = finish(tall ? 0x6a8192 : 0x1767a7);
  const dark = finish(tall ? 0x3a4a57 : 0x12395c, .39);
  const trim = finish(tall ? 0x85939b : 0x2b77a8, .24);
  const brass = finish(0xbd8337, .28, .64);

  lathe(body, [
    [0, .23], [.49, .23], [.61, .25], [.70, .285], [.776, .342],
    [.837, .43], [.881, .535], [.9, .657], [.904, .77],
    [.904, 1.58 + extra], [.893, 1.742 + extra], [.858, 1.866 + extra],
    [.805, 1.974 + extra], [.734, 2.067 + extra], [.64, 2.142 + extra],
    [.53, 2.193 + extra], [.39, 2.225 + extra], [.24, neck], [0, neck],
  ], paint);
  lathe(body, [[.64,.04], [.69,.04], [.71,.085], [.705,.133], [.664,.345], [.592,.345], [.632,.08], [.64,.04]], dark);
  const seam = tall ? 1.43 : 1.1;
  ring(body, .9, .029, seam, trim);
  ring(body, .681, .021, .09, trim);
  ring(handle, .438, .052, neck + .44, paint);
  ring(handle, .397, .047, neck + .047, dark);

  for (let i = 0; i < 3; i++) {
    const theta = i * Math.PI * 2 / 3 + .45;
    const brace = mesh(handle, new THREE.CapsuleGeometry(.061, .29, 8, 16), paint,
      Math.sin(theta) * .421, neck + .235, Math.cos(theta) * .421);
    brace.rotation.set(Math.cos(theta) * .12, 0, -Math.sin(theta) * .12);
  }
  mesh(handle, new THREE.CylinderGeometry(.13, .14, .19, 36), brass, 0, neck + .05);
  mesh(handle, new THREE.CylinderGeometry(.114, .114, .105, 8), brass, 0, neck + .174);
  ring(handle, .071, .012, neck + .232, dark);

  const print = new THREE.MeshBasicMaterial({
    map: labelTexture(model),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const spread = 1.09;
  const stamp = mesh(body, new THREE.CylinderGeometry(.907, .907, .56, 32, 1, true, -spread / 2, spread),
    print, 0, tall ? 2.32 : 1.58);
  stamp.renderOrder = 2;
  product.scale.setScalar(size);
  product.position.y = -1.48 - .04 * size;
  return { root: product, body, handleY: product.position.y + (neck + .25) * size };
}

function buildWaterJug() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const plastic = new THREE.MeshPhysicalMaterial({
    color: 0x2377bb, roughness: .23, metalness: .04, clearcoat: .88,
    transparent: true, opacity: .64, depthWrite: false,
  });
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x1767a1, roughness: .2, clearcoat: .75,
  });
  const cap = finish(0x123e71, .38, .12);
  const rim = finish(0x297db6, .25, .09);
  const outline = [
    [0, .04], [.59, .04], [.716, .07], [.786, .12], [.813, .21],
    [.829, .255], [.83, .31], [.813, .35], [.82, .65], [.843, .7],
    [.843, .765], [.824, .815], [.831, 1.17], [.851, 1.22],
    [.851, 1.289], [.83, 1.329], [.825, 1.63], [.847, 1.681],
    [.846, 1.738], [.821, 1.782], [.797, 1.91], [.745, 2.018],
    [.681, 2.108], [.593, 2.18], [.483, 2.234], [.37, 2.283],
    [.286, 2.328], [.251, 2.372], [.245, 2.512], [0, 2.512],
  ];
  lathe(body, [
    [0, .10], [.59, .10], [.735, .145], [.786, .22], [.798, .37],
    [.81, 1.63], [.802, 1.76], [.78, 1.845], [.72, 1.91], [0, 1.91],
  ], water);
  lathe(body, outline, plastic);
  ring(body, .791, .018, .205, rim);
  ring(body, .25, .023, 2.43, rim);
  lathe(body, [[0, 2.508], [.26, 2.508], [.27, 2.541], [.27, 2.65], [.25, 2.681], [0, 2.681]], cap);
  const rib = new THREE.CapsuleGeometry(.014, .075, 3, 6);
  for (let i = 0; i < 32; i++) {
    const around = i * Math.PI / 16;
    mesh(body, rib, cap, Math.cos(around) * .268, 2.60, Math.sin(around) * .268);
  }
  root.position.y = -1.52;
  return { root, body };
}

export async function createModelRenderer({ canvas, width, height, pixelRatio, reducedMotion, onLost, onState }) {
  const motion = { matches: reducedMotion };
  const requestFrame = globalThis.requestAnimationFrame?.bind(globalThis)
    ?? ((callback) => setTimeout(() => callback(performance.now()), 16));
  const cancelFrame = globalThis.cancelAnimationFrame?.bind(globalThis) ?? clearTimeout;
  const environment = await studioEnvironment();
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(pixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new THREE.Scene();
  scene.environment = environment;
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 30);
  scene.add(new THREE.HemisphereLight(0xb0d9ff, 0x425064, 1.05));
  const key = new THREE.DirectionalLight(0xe2f2ff, 2.5);
  key.position.set(-4, 5, 4);
  scene.add(key);
  const undersideFill = new THREE.DirectionalLight(0xb0d5ff, .72);
  undersideFill.position.set(-2, -4, 3);
  scene.add(undersideFill);

  const plinth = new THREE.Group();
  const graphite = finish(0x152d3e, .41, .36);
  const plinthTop = finish(0x2e5165, .46, .3);
  const band = new THREE.MeshBasicMaterial({ color: 0x86cde5 });
  mesh(plinth, new THREE.CylinderGeometry(1.33, 1.40, .17, 72), graphite, 0, -1.57);
  mesh(plinth, new THREE.CylinderGeometry(1.28, 1.33, .055, 72), plinthTop, 0, -1.48);
  ring(plinth, 1.345, .014, -1.52, band);
  scene.add(plinth);

  let contextLost = false;
  const models = new Map();
  let current;
  let outgoing;
  const defaultView = { azimuth: .32, elevation: .19 };
  const handleViewElevation = .45;
  const halfTurn = Math.PI;
  const pole = halfTurn / 2;
  const stepAngle = halfTurn / 6;
  let azimuth = defaultView.azimuth;
  let elevation = defaultView.elevation;
  let targetAzimuth = azimuth;
  let targetElevation = elevation;
  let previousFullView = defaultView;
  let detail = 0;
  let targetDetail = 0;
  let start = null;
  let frame = 0;
  let preparing = true;
  let previousTime = 0;
  let active = true;
  let disposed = false;
  const mix = (from, to, step) => from + (to - from) * step;
  const smoothing = (time, duration) => 1 - Math.exp(-time / duration);
  const easing = (value) => 1 - (1 - value) ** 3;
  let enterOffset = .36;
  let turnDuration = 85;
  const settlingThreshold = .0025;

  function schedule() {
    if (preparing || contextLost || !active || disposed) return;
    if (!frame) frame = requestFrame(render);
  }

  function render(time) {
    frame = 0;
    const moving = !motion.matches;
    const elapsed = previousTime ? Math.min(time - previousTime, 48) : 16;
    previousTime = time;
    azimuth = mix(azimuth, targetAzimuth, moving ? smoothing(elapsed, turnDuration) : 1);
    elevation = mix(elevation, targetElevation, moving ? smoothing(elapsed, turnDuration) : 1);
    detail = mix(detail, targetDetail, moving ? smoothing(elapsed, 145) : 1);
    if (start === null) start = time;
    const elapsedTransition = time - start;
    const entry = moving ? easing(Math.min(elapsedTransition / 720, 1)) : 1;

    if (current) {
      current.root.rotation.y = (1 - entry) * .65;
      current.root.position.x = (1 - entry) * enterOffset;
      current.root.position.z = -(1 - entry) * 1.85;
      current.root.visible = !outgoing || entry > .25;
      current.body.visible = detail < .52;
    }
    if (outgoing) {
      const exit = moving ? easing(Math.min(elapsedTransition / 340, 1)) : 1;
      outgoing.root.position.x = -exit * 2.75;
      outgoing.root.position.z = -exit * 1.5;
      outgoing.root.rotation.y = -exit * .52;
      if (exit >= 1) {
        scene.remove(outgoing.root);
        outgoing = null;
      }
    }

    // Use a tangent as the camera's up vector so both poles remain stable.
    const horizontal = Math.cos(elevation);
    const vertical = Math.sin(elevation);
    const leftRight = Math.sin(azimuth);
    const forwardBack = Math.cos(azimuth);
    const focusY = mix(.03, current?.handleY ?? 1, detail);
    const focusX = (current?.root.position.x ?? 0) * detail;
    const focusZ = (current?.root.position.z ?? 0) * detail;
    const radius = 6.9;
    camera.up.set(-leftRight * vertical, horizontal, -forwardBack * vertical);
    camera.position.set(
      focusX + radius * horizontal * leftRight,
      focusY + radius * vertical,
      focusZ + radius * horizontal * forwardBack,
    );
    camera.lookAt(focusX, focusY, focusZ);
    camera.zoom = 1 + detail * 1.95;
    camera.updateProjectionMatrix();

    const stand = THREE.MathUtils.smoothstep(elevation, .035, .18) *
      (1 - THREE.MathUtils.smoothstep(detail, .04, .48));
    plinth.visible = stand > .01;
    plinth.scale.y = Math.max(stand, .01);
    plinth.position.y = -1.6 * (1 - stand);
    renderer.render(scene, camera);

    const unsettled = entry < 1 || Math.abs(azimuth - targetAzimuth) > settlingThreshold ||
      Math.abs(elevation - targetElevation) > settlingThreshold ||
      Math.abs(detail - targetDetail) > settlingThreshold;
    onState({ noPlinth: !plinth.visible, settled: !unsettled });
    if (unsettled) schedule();
    else previousTime = 0;
  }

  function resize(nextWidth = width, nextHeight = height) {
    width = nextWidth;
    height = nextHeight;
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

  async function select(model) {
    const next = models.get(model) ?? (model === "water" ? buildWaterJug() : buildCylinder(model));
    if (next === current) return;
    preparing = true;
    cancelFrame(frame);
    frame = 0;
    models.set(model, next);
    if (outgoing) scene.remove(outgoing.root);
    outgoing = current;
    enterOffset = outgoing ? 1.9 : .36;
    current = next;
    scene.add(current.root);
    band.color.setHex(model === "p45" ? 0xffbb7b : model === "water" ? 0x65e5e9 : 0x86cde5);
    await renderer.compileAsync(scene, camera);
    if (current !== next || contextLost) return;
    preparing = false;
    start = null;
    if (active) render(performance.now());
  }

  function aim(yaw, tilt) {
    targetAzimuth = yaw;
    targetElevation = THREE.MathUtils.clamp(tilt, -pole, pole);
    schedule();
  }

  function nearestAzimuth(yaw) {
    const delta = yaw - azimuth;
    return azimuth + Math.atan2(Math.sin(delta), Math.cos(delta));
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelFrame(frame);
    scene.traverse((object) => {
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        material?.map?.dispose();
        material?.dispose();
      }
    });
    environment.dispose();
    renderer.dispose();
  }
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    dispose();
    onLost();
  }, { once: true });

  resize();
  return {
    select,
    resize,
    dispose,
    setActive(next) {
      active = next;
      if (active) schedule();
      else { cancelFrame(frame); frame = 0; previousTime = 0; }
    },
    setReducedMotion(next) {
      motion.matches = next;
      schedule();
    },
    beginDrag() {
      targetAzimuth = azimuth;
      targetElevation = elevation;
      turnDuration = 50;
    },
    drag(deltaX, deltaY, viewHeight) {
      const dragScale = Math.PI / Math.max(160, viewHeight);
      aim(targetAzimuth - deltaX * dragScale, targetElevation + deltaY * dragScale);
    },
    orbit(horizontal, vertical) {
      if (contextLost) return;
      turnDuration = 90;
      aim(targetAzimuth + horizontal * stepAngle, targetElevation + vertical * stepAngle);
    },
    view(side) {
      if (contextLost) return;
      turnDuration = 135;
      if (side === "front") aim(nearestAzimuth(0), 0);
      else aim(targetAzimuth, side === "top" ? pole : -pole);
    },
    spin() {
      if (contextLost) return;
      turnDuration = 225;
      aim(targetAzimuth + halfTurn * 2, targetElevation);
    },
    inspect(enabled) {
      if (contextLost || Boolean(targetDetail) === enabled) return;
      const fromFullView = { azimuth: targetAzimuth, elevation: targetElevation };
      turnDuration = 140;
      targetDetail = Number(enabled);
      if (enabled) {
        previousFullView = fromFullView;
        aim(targetAzimuth, handleViewElevation);
      } else {
        aim(nearestAzimuth(previousFullView.azimuth), previousFullView.elevation);
      }
    },
  };
}
