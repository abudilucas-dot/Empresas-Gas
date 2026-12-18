import * as THREE from "./assets/three.module.min.js";
import { GLTFLoader } from "./assets/loaders/GLTFLoader.js";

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

async function loadProduct(id) {
  const response = await fetch(new URL(`./assets/models/${id}.glb.gz`, import.meta.url));
  if (!response.ok) throw new Error("Product model could not load");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = await new Response(stream).arrayBuffer();
  const gltf = await new GLTFLoader().parseAsync(bytes, "");
  const metadata = gltf.parser.json.extras.viewer;
  const root = new THREE.Group();
  const body = new THREE.Group();
  const handle = new THREE.Group();
  root.add(body, handle);
  const parts = [];
  gltf.scene.traverse((part) => { if (part.isMesh) parts.push(part); });
  const paintColor = parts[0].material.color.clone();
  const finishes = new Map();
  let radiusSquared = 0;
  for (const part of parts) {
    const positions = part.geometry.attributes.position;
    for (let index = 0; index < positions.count; index++) {
      const x = positions.getX(index), y = positions.getY(index) - metadata.normalizedHeight / 2;
      const z = positions.getZ(index);
      radiusSquared = Math.max(radiusSquared, x * x + y * y + z * z);
    }
    const original = part.material;
    if (!finishes.has(original)) {
      const glass = id === "water";
      finishes.set(original, new THREE.MeshPhysicalMaterial({
        // SketchUp exports an unpainted reverse face separately from the paint.
        color: glass ? original.color.clone() : paintColor.clone(),
        roughness: glass ? .22 : .48,
        metalness: glass ? .02 : .1,
        clearcoat: glass ? .75 : .25,
        envMapIntensity: glass ? 1 : .65,
        transparent: glass,
        opacity: glass ? original.opacity : 1,
        depthWrite: !glass,
        side: THREE.FrontSide,
      }));
      original.dispose();
    }
    part.material = finishes.get(original);
    if (id === "p45" && part.userData.viewerPart === "handle") {
      // The source collar has faces with mixed winding; render both sides of
      // its single repaired surface so the inside remains visible while orbiting.
      part.material = part.material.clone();
      part.material.side = THREE.DoubleSide;
    }
    (part.userData.viewerPart === "handle" ? handle : body).add(part);
  }
  root.position.y = -1.48;
  return {
    id, root, body, viewSpan: 2 * Math.sqrt(radiusSquared) * 1.08,
    handleY: root.position.y + (metadata.handleCenter?.[1] ?? 2.5),
    handleSpan: metadata.handleSpan ?? 1,
  };
}

export async function createModelRenderer({ canvas, width, height, pixelRatio, reducedMotion, preloadModels = false, onLost, onState }) {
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
  scene.add(new THREE.HemisphereLight(0xdce8f0, 0x47505b, 1.05));
  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(-4, 5, 4);
  scene.add(key);
  const undersideFill = new THREE.DirectionalLight(0xb0d5ff, .72);
  undersideFill.position.set(-2, -4, 3);
  scene.add(undersideFill);

  let contextLost = false;
  const models = new Map();
  const prepared = new Map();
  const readyProducts = new Set();
  const warmAttempts = new Set();
  const requestIdle = globalThis.requestIdleCallback?.bind(globalThis)
    ?? ((callback) => setTimeout(callback, 120));
  const cancelIdle = globalThis.cancelIdleCallback?.bind(globalThis) ?? clearTimeout;
  let warmJob = null;
  let warming = false;
  let current;
  let selection = 0;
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
    const detailZoom = Math.min(5, Math.min(camera.right - camera.left, camera.top - camera.bottom) /
      ((current?.handleSpan ?? 1) * 1.15));
    camera.zoom = mix(1, detailZoom, detail);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);

    const unsettled = entry < 1 || Math.abs(azimuth - targetAzimuth) > settlingThreshold ||
      Math.abs(elevation - targetElevation) > settlingThreshold ||
      Math.abs(detail - targetDetail) > settlingThreshold;
    publishState(!unsettled);
    if (unsettled) schedule();
    else { previousTime = 0; scheduleWarmup(); }
  }

  function publishState(settled) {
    onState({ noPlinth: true, settled, product: current?.id, preparedProducts: [...readyProducts] });
  }

  function prepare(model) {
    if (disposed || contextLost) return Promise.reject(new Error("3D renderer unavailable"));
    if (!models.has(model)) {
      models.set(model, loadProduct(model).catch((error) => {
        models.delete(model);
        throw error;
      }));
    }
    if (!prepared.has(model)) {
      const job = models.get(model).then(async (product) => {
        if (disposed || contextLost) throw new Error("3D renderer unavailable");
        // Compile against the live studio's lights and environment without
        // adding the next model to the visible scene or changing its camera.
        await renderer.compileAsync(product.root, camera, scene);
        if (disposed || contextLost) throw new Error("3D renderer unavailable");
        readyProducts.add(model);
        return product;
      }).catch((error) => {
        prepared.delete(model);
        throw error;
      });
      prepared.set(model, job);
    }
    return prepared.get(model);
  }

  function scheduleWarmup() {
    if (!preloadModels || disposed || contextLost || !active || preparing || frame || warming || warmJob !== null) return;
    const model = ["p13", "p45", "water"].find((id) => !readyProducts.has(id) && !warmAttempts.has(id));
    if (!model) return;
    warmJob = requestIdle(async () => {
      warmJob = null;
      if (disposed || contextLost || !active || preparing || frame) return;
      warmAttempts.add(model);
      warming = true;
      try {
        await prepare(model);
        if (!disposed && !contextLost) publishState(!frame && !preparing);
      } catch {
        // A background failure leaves the current product intact. Selecting
        // the failed product explicitly can retry its fetch/compilation.
      } finally {
        warming = false;
        scheduleWarmup();
      }
    }, { timeout: 1200 });
  }

  function fitCamera() {
    if (!width || !height) return;
    const aspect = width / height;
    const span = current?.viewSpan ?? 2.94;
    const scale = Math.max(1.89, span / 2, span / (2 * aspect));
    camera.left = -scale * aspect;
    camera.right = scale * aspect;
    camera.top = scale;
    camera.bottom = -scale;
  }

  function resize(nextWidth = width, nextHeight = height) {
    width = nextWidth;
    height = nextHeight;
    if (!width || !height) return;
    fitCamera();
    renderer.setSize(width, height, false);
    schedule();
  }

  async function select(model) {
    const revision = ++selection;
    const next = await prepare(model);
    if (revision !== selection || contextLost || disposed) return;
    if (next === current) { schedule(); return; }
    preparing = true;
    cancelFrame(frame);
    frame = 0;
    if (outgoing) scene.remove(outgoing.root);
    outgoing = current;
    enterOffset = outgoing ? 1.9 : .36;
    current = next;
    fitCamera();
    scene.add(current.root);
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
    if (warmJob !== null) cancelIdle(warmJob);
    const resources = new Set();
    function disposeResource(resource) {
      if (!resource || resources.has(resource)) return;
      resources.add(resource);
      resource.dispose();
    }
    function disposeObject(object) {
      disposeResource(object.geometry);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        disposeResource(material?.map);
        disposeResource(material);
      }
    }
    scene.traverse(disposeObject);
    for (const model of models.values()) {
      void model.then((product) => product.root.traverse(disposeObject)).catch(() => {});
    }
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
      else {
        cancelFrame(frame); frame = 0; previousTime = 0;
        if (warmJob !== null) { cancelIdle(warmJob); warmJob = null; }
      }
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
