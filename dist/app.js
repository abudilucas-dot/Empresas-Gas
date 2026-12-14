const viewer = document.querySelector("#catalogo");
const switcher = viewer.querySelector(".model-switch");
const options = Array.from(switcher.querySelectorAll("[data-model]"));
const panels = Array.from(viewer.querySelectorAll("[data-catalog-product]"));
const p13Stage = viewer.querySelector("#visor-p13");
const angles = viewer.querySelector(".viewer-angles");
const instruction = p13Stage.querySelector(".viewer-instruction");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const p13ModelId = "335e6fd918174300a58b275659de7f5a";
let startedP13 = false;

function selectModel(key) {
  if (viewer.dataset.product === key) return;
  viewer.dataset.product = key;
  options.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.model === key)));
  panels.forEach((panel) => { panel.hidden = panel.dataset.catalogProduct !== key; });
}

function loadSketchfabApi() {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js";
    script.integrity = "sha384-9zoKPFaCdLZWOanLWfvsW1wp8ElBsVLSumafwhJrv3OzVRd41q3iDZmXhWiinYP5";
    script.crossOrigin = "anonymous";
    const timeout = window.setTimeout(() => {
      script.remove();
      reject();
    }, 6000);
    script.onload = () => {
      clearTimeout(timeout);
      if (typeof window.Sketchfab === "function") resolve(window.Sketchfab);
      else reject();
    };
    script.onerror = () => {
      clearTimeout(timeout);
      reject();
    };
    document.head.append(script);
  });
}

function configureP13Angles(api, camera) {
  const [x, y, z] = camera.position.map((coordinate, index) => coordinate - camera.target[index]);
  const radius = Math.hypot(x, y, z);
  if (!Number.isFinite(radius) || radius === 0) return;

  // A slight offset keeps the view stable when looking almost straight down or up.
  const heading = Math.atan2(y, x);
  const pole = (direction) => [
    camera.target[0] + .045 * radius * Math.cos(heading),
    camera.target[1] + .045 * radius * Math.sin(heading),
    camera.target[2] + direction * radius,
  ];
  const positions = { initial: camera.position, top: pole(1), bottom: pole(-1) };
  angles.addEventListener("click", (event) => {
    const button = event.target.closest("[data-camera]");
    if (button) api.setCameraLookAt(positions[button.dataset.camera], camera.target, motion.matches ? 0 : .55);
  });
  angles.hidden = false;
}

async function openP13() {
  if (startedP13) return;
  startedP13 = true;
  const iframe = document.createElement("iframe");
  iframe.title = "Modelo interativo do botijão P13 por fagnercorrea";
  iframe.allow = "autoplay; fullscreen";
  iframe.allowFullscreen = true;
  iframe.tabIndex = -1;
  p13Stage.append(iframe);

  const settings = { autostart: 1, transparent: 1, ui_infos: 0, ui_hint: 0, ui_inspector: 0 };
  const showViewer = () => {
    iframe.removeAttribute("tabindex");
    p13Stage.setAttribute("data-viewer-visible", "");
  };
  const openEmbed = () => {
    iframe.addEventListener("load", showViewer, { once: true });
    iframe.src = `https://sketchfab.com/models/${p13ModelId}/embed?autostart=1`;
  };

  try {
    const Sketchfab = await loadSketchfabApi();
    const client = new Sketchfab("1.12.1", iframe);
    const revealTimeout = window.setTimeout(showViewer, 9000);
    client.init(p13ModelId, {
      ...settings,
      success(api) {
        api.addEventListener("viewerready", () => {
          clearTimeout(revealTimeout);
          showViewer();
          p13Stage.querySelector(".viewer-poster").hidden = true;
          instruction.hidden = false;
          api.getCameraLookAt((error, camera) => {
            if (!error && camera) configureP13Angles(api, camera);
          });
        });
        api.start();
      },
      error() {
        clearTimeout(revealTimeout);
        openEmbed();
      },
    });
  } catch {
    openEmbed();
  }
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    void openP13();
  }, { threshold: .1 });
  observer.observe(p13Stage);
} else {
  void openP13();
}

options.forEach((button) => button.addEventListener("click", () => {
  selectModel(button.dataset.model);
  if (button.dataset.model === "p13") void openP13();
}));
switcher.hidden = false;
document.querySelectorAll("[data-show-model]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    selectModel(link.dataset.showModel);
    if (link.dataset.showModel === "p13") void openP13();
  });
});

const dialog = document.querySelector(".video-dialog");
const video = dialog.querySelector("video");
let stockTrigger;
document.querySelectorAll("[data-open-stock]").forEach((button) => {
  button.addEventListener("click", () => {
    stockTrigger = button;
    if (!video.getAttribute("src")) video.src = "assets/estoque.mp4";
    dialog.showModal();
    video.play().catch(() => {});
  });
});
dialog.addEventListener("close", () => {
  video.pause();
  stockTrigger?.focus({ preventScroll: true });
});
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});

const deliverySwitch = document.querySelector(".delivery-switch");
const deliveryOptions = Array.from(deliverySwitch.querySelectorAll("button"));
function chooseDelivery(active) {
  deliverySwitch.closest(".delivery-contact").dataset.selected = active.dataset.delivery;
  deliveryOptions.forEach((button) => {
    const selected = button === active;
    button.setAttribute("aria-pressed", String(selected));
    document.getElementById(button.getAttribute("aria-controls")).hidden = !selected;
  });
}
deliveryOptions.forEach((button) => button.addEventListener("click", () => chooseDelivery(button)));
chooseDelivery(deliveryOptions[0]);
deliverySwitch.hidden = false;

if (navigator.clipboard?.writeText) {
  document.querySelectorAll(".copy-address").forEach((button) => {
    button.hidden = false;
    let notice;
    button.addEventListener("click", async () => {
      const address = button.closest("article").querySelector("address");
      try {
        await navigator.clipboard.writeText(address.innerText.replace(/\n+/g, ", "));
        button.textContent = "Endereço copiado";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(address);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        button.textContent = "Endereço selecionado";
      }
      clearTimeout(notice);
      notice = window.setTimeout(() => { button.textContent = "Copiar endereço"; }, 2600);
    });
  });
}

const header = document.querySelector(".site-header");
if ("ResizeObserver" in window) {
  new ResizeObserver(([entry]) => {
    document.documentElement.style.setProperty("--header-height", `${Math.ceil(entry.target.offsetHeight)}px`);
  }).observe(header);
}

if ("IntersectionObserver" in window) {
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (!motion.matches) entry.target.dataset.reveal = "motion";
      reveal.unobserve(entry.target);
    }
  }, { threshold: .18 });
  document.querySelectorAll("[data-reveal]").forEach((element) => reveal.observe(element));

  const links = Array.from(header.querySelectorAll("nav a"));
  const navObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const currentLink = links.find((link) => link.hash === `#${entry.target.id}`);
      if (!entry.isIntersecting) currentLink?.removeAttribute("aria-current");
      else {
        links.forEach((link) => link.removeAttribute("aria-current"));
        currentLink?.setAttribute("aria-current", "location");
      }
    }
  }, { rootMargin: "-28% 0px -55%" });
  document.querySelectorAll("main > section[id]").forEach((section) => navObserver.observe(section));
}

const quote = document.querySelector("#form-cotacao");
const quoteResult = document.querySelector(".quote-result");
const quoteSummary = document.querySelector("#cotacao-resumo");
const quoteFeedback = document.querySelector(".quote-feedback");
const quoteLabels = [
  ["valor", "Valor pago"],
  ["fornecedor", "Fornecedor anterior"],
  ["quantidade", "Consumo semanal"],
];
quote.addEventListener("input", (event) => {
  event.target.setCustomValidity?.("");
  quoteResult.hidden = true;
  quoteFeedback.textContent = "";
});
quote.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = new FormData(quote);
  const lines = [];
  for (const [key, label] of quoteLabels) {
    const answer = String(values.get(key) ?? "").trim();
    if (!answer) {
      const field = quote.elements.namedItem(key);
      field.setCustomValidity("Preencha este campo para preparar o resumo.");
      field.reportValidity();
      return;
    }
    lines.push(`${label}: ${answer}`);
  }
  quoteSummary.value = ["Olá! Gostaria de uma cotação de gás para minha empresa.", "", ...lines].join("\n");
  quoteResult.hidden = false;
  quoteFeedback.textContent = "Resumo pronto para copiar e compartilhar.";
  quoteSummary.focus();
});
document.querySelector("[data-copy-quote]").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(quoteSummary.value);
    quoteFeedback.textContent = "Respostas copiadas.";
  } catch {
    quoteSummary.focus();
    quoteSummary.select();
    quoteFeedback.textContent = "Texto selecionado. Use a opção de copiar do seu dispositivo.";
  }
});
quote.hidden = false;
