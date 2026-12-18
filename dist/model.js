// The DOM and pointer handling stay here; expensive WebGL work runs in a worker.
export async function mountModel(container, onLost, motion) {
  let surface;
  let engine;
  let worker;
  let failed = false;
  let requestId = 0;
  const pending = new Map();
  const cleanup = [];

  function updateState({ noPlinth, settled, revision, product, preparedProducts }) {
    if (worker && revision !== requestId) return;
    container.toggleAttribute("data-no-plinth", noPlinth);
    container.toggleAttribute("data-settled", settled);
    if (product) container.dataset.renderedProduct = product;
    if (preparedProducts) container.dataset.preparedProducts = preparedProducts.join(" ");
  }
  function stop() {
    if (failed) return;
    failed = true;
    worker?.terminate();
    engine?.dispose();
    for (const callback of cleanup) callback();
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(new Error("3D renderer stopped"));
    }
    pending.clear();
    surface?.remove();
  }
  function lost() {
    stop();
    onLost();
  }
  function createSurface() {
    const element = document.createElement("canvas");
    element.setAttribute("aria-hidden", "true");
    container.append(element);
    return element;
  }
  function call(method, ...args) {
    if (failed) return Promise.reject(new Error("3D renderer stopped"));
    container.removeAttribute("data-settled");
    if (!worker) return Promise.resolve(engine[method](...args));
    const id = ++requestId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("3D renderer did not respond"));
      }, 45000);
      pending.set(id, { resolve, reject, timer });
      worker.postMessage({ id, method, args });
    });
  }
  function notify(method, ...args) {
    void call(method, ...args).catch(lost);
  }
  const size = () => [container.clientWidth, container.clientHeight];
  const settings = () => ({
    width: size()[0], height: size()[1],
    pixelRatio: devicePixelRatio || 1, reducedMotion: motion.matches,
    preloadModels: !navigator.connection?.saveData && !matchMedia("(prefers-reduced-data: reduce)").matches,
  });

  surface = createSurface();
  if (typeof Worker !== "undefined" && surface.transferControlToOffscreen) {
    try {
      worker = new Worker(new URL("./model-worker.js", import.meta.url), { type: "module" });
      worker.addEventListener("message", ({ data }) => {
        if (data.type === "state") { updateState(data); return; }
        if (data.type === "lost") { lost(); return; }
        const request = pending.get(data.id);
        if (!request) return;
        clearTimeout(request.timer);
        pending.delete(data.id);
        if (data.error) request.reject(new Error(data.error));
        else request.resolve();
      });
      worker.addEventListener("error", (event) => {
        event.preventDefault();
        const starting = pending.get(0);
        if (starting) starting.reject(new Error("3D worker unavailable"));
        else lost();
      });
      const offscreen = surface.transferControlToOffscreen();
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("3D worker unavailable")), 45000);
        pending.set(0, { resolve, reject, timer });
        worker.postMessage({ id: 0, method: "init", canvas: offscreen, ...settings() }, [offscreen]);
      });
      container.dataset.renderer = "worker";
    } catch (error) {
      if (failed) throw error;
      worker?.terminate();
      worker = undefined;
      for (const { timer } of pending.values()) clearTimeout(timer);
      pending.clear();
      surface.remove();
      surface = createSurface();
    }
  }
  if (!worker) {
    try {
      const { createModelRenderer } = await import("./model-renderer.js");
      engine = await createModelRenderer({ canvas: surface, ...settings(), onLost: lost, onState: updateState });
      container.dataset.renderer = "main";
    } catch (error) {
      stop();
      throw error;
    }
  }
  if (failed) {
    engine?.dispose();
    throw new Error("3D renderer stopped during initialization");
  }

  let captured = null;
  let lastX = 0;
  let lastY = 0;
  surface.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || captured !== null) return;
    captured = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    surface.setPointerCapture(captured);
    notify("beginDrag");
  });
  surface.addEventListener("pointermove", (event) => {
    if (event.pointerId !== captured) return;
    notify("drag", event.clientX - lastX, event.clientY - lastY, surface.clientHeight);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  function release(event) {
    if (event.pointerId === captured) captured = null;
  }
  surface.addEventListener("lostpointercapture", release);
  surface.addEventListener("pointercancel", release);
  const resize = new ResizeObserver(() => notify("resize", ...size()));
  resize.observe(container);
  cleanup.push(() => resize.disconnect());
  const reducedMotion = () => notify("setReducedMotion", motion.matches);
  motion.addEventListener("change", reducedMotion);
  cleanup.push(() => motion.removeEventListener("change", reducedMotion));

  let visible = true;
  const visibility = () => notify("setActive", visible && !document.hidden);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visibility();
  });
  observer.observe(container);
  document.addEventListener("visibilitychange", visibility);
  cleanup.push(() => observer.disconnect());
  cleanup.push(() => document.removeEventListener("visibilitychange", visibility));

  return {
    dispose: stop,
    select: (model) => call("select", model),
    orbit: (...args) => notify("orbit", ...args),
    view: (side) => notify("view", side),
    spin: () => notify("spin"),
    inspect: (enabled) => notify("inspect", enabled),
  };
}
