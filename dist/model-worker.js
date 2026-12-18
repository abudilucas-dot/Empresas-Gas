import { createModelRenderer } from "./model-renderer.js";

let engine;
let previousState = "";
let revision = 0;
self.addEventListener("message", async ({ data }) => {
  try {
    revision = data.id;
    if (data.method === "init") {
      engine = await createModelRenderer({
        canvas: data.canvas, width: data.width, height: data.height,
        pixelRatio: data.pixelRatio, reducedMotion: data.reducedMotion, preloadModels: data.preloadModels,
        onLost: () => self.postMessage({ type: "lost" }),
        onState: (state) => {
          const key = `${state.noPlinth}:${state.settled}:${state.product}:${state.preparedProducts.join(" ")}`;
          if (key === previousState) return;
          previousState = key;
          self.postMessage({ type: "state", revision, ...state });
        },
      });
    } else {
      previousState = "";
      await engine[data.method](...data.args);
    }
    self.postMessage({ id: data.id });
  } catch (error) {
    self.postMessage({ id: data.id, error: error.message });
  }
});
