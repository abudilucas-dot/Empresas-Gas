import * as THREE from "./assets/three.module.min.js";

export function mountModel(container, onLost) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.33;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.8, 1.8, 1.8, -1.8, 0.1, 20);
  camera.position.set(0, 1.2, 5.8);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xc9f0ff, 0x38506c, 2.25));
  function light(color, intensity, x, y, z) {
    const source = new THREE.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }
  light(0xc2e8ff, 4.0, -3, 4, 4);
  light(0x80ceff, 5.3, 3.5, 2, -3);
  light(0xe0ffce, 1.4, 3, -1, 2);

  const paint = new THREE.MeshPhysicalMaterial({ color: 0x1f69bd, roughness: 0.34, metalness: 0.34, clearcoat: 0.68 });
  const base = new THREE.MeshStandardMaterial({ color: 0x144a88, metalness: 0.35, roughness: 0.31 });
  const valve = new THREE.MeshStandardMaterial({ color: 0xb88235, metalness: 0.42, roughness: 0.32 });
  const rotor = new THREE.Group();
  scene.add(rotor);
  let product;
  let labelTexture;
  let labelMaterial;
  let angle = -0.27;
  let captured = null;
  let lastX = 0;

  function draw() {
    rotor.rotation.y = angle;
    renderer.render(scene, camera);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const scale = 1.65;
    const aspect = width / height;
    camera.left = -scale * aspect;
    camera.right = scale * aspect;
    camera.top = scale;
    camera.bottom = -scale;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    resizeObserver.disconnect();
    canvas.remove();
    onLost();
  }, { once: true });

  function add(geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    product.add(mesh);
    return mesh;
  }

  function lathe(points, material) {
    add(new THREE.LatheGeometry(points.map(([radius, y]) => new THREE.Vector2(radius, y)), 72), material);
  }

  function collar(radius, thickness, y, material) {
    const mesh = add(new THREE.TorusGeometry(radius, thickness, 12, 64), material, 0, y);
    mesh.rotation.x = Math.PI / 2;
  }

  function select(model) {
    if (product) {
      for (const mesh of product.children) mesh.geometry.dispose();
      rotor.remove(product);
      labelTexture.dispose();
      labelMaterial.dispose();
    }
    const tall = model === "p45";
    const extra = tall ? 1.4 : 0;
    const neck = 2.24 + extra;
    product = new THREE.Group();
    rotor.add(product);
    product.scale.setScalar(tall ? 0.69 : 1);
    product.position.y = -(2.72 + extra) * product.scale.y * 0.5;
    paint.color.setHex(tall ? 0x578db1 : 0x216bbd);
    base.color.setHex(tall ? 0x325974 : 0x174e8d);

    lathe([
      [0.001, .23], [.53, .23], [.68, .27], [.77, .33], [.84, .43],
      [.889, .55], [.9, .69], [.9, 1.61 + extra], [.89, 1.75 + extra],
      [.85, 1.89 + extra], [.78, 2.02 + extra], [.68, 2.12 + extra],
      [.54, 2.187 + extra], [.36, 2.225 + extra], [.001, neck],
    ], paint);
    lathe([[.66,.06], [.68,.05], [.71,.075], [.70,.13], [.66,.35], [.595,.35], [.635,.08], [.66,.06]], base);
    lathe([[.888,1.07],[.915,1.078],[.926,1.105],[.926,1.13],[.914,1.16],[.89,1.175]], paint);
    collar(.44, .055, neck + .44, paint);
    collar(.39, .044, neck + .04, base);

    for (let i = 0; i < 3; i++) {
      const theta = i * Math.PI * 2 / 3 + 0.45;
      add(new THREE.CylinderGeometry(.06,.068,.4,24), paint, Math.sin(theta)*.416,neck+.24, Math.cos(theta)*.416);
    }
    add(new THREE.CylinderGeometry(.13,.14,.2,36), valve,0,neck+.05);
    add(new THREE.CylinderGeometry(.105,.105,.1,8), valve,0,neck+.18);

    const label = document.createElement("canvas");
    label.width = 256;
    label.height = 192;
    const pen = label.getContext("2d");
    pen.fillStyle = "#e6f3ff";
    pen.textAlign = "center";
    pen.font = "bold 88px sans-serif";
    pen.fillText(model.toUpperCase(), 128, 100);
    pen.font = "bold 31px sans-serif";
    pen.fillText("GLP", 128, 144);
    labelTexture = new THREE.CanvasTexture(label);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    labelMaterial = new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthWrite: false });
    add(new THREE.PlaneGeometry(.66,.49),labelMaterial,0,1.52 + extra*.58,.916);
    resize();
  }

  function finishDrag(event) {
    if (event.pointerId === captured) captured = null;
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || captured !== null) return;
    captured = event.pointerId;
    lastX = event.clientX;
    canvas.setPointerCapture(captured);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== captured) return;
    angle += (event.clientX - lastX) * 0.012;
    lastX = event.clientX;
    draw();
  });
  canvas.addEventListener("lostpointercapture", finishDrag);
  canvas.addEventListener("pointercancel", finishDrag);

  return {
    select,
    turn(direction) {
      angle += direction * Math.PI / 6;
      draw();
    },
  };
}
