const viewer = document.querySelector("[data-viewer]");
const canvas = viewer.querySelector(".viewer-canvas");
const activate = viewer.querySelector(".viewer-activate");
const navigation = viewer.querySelector(".viewer-navigation");
const detail = viewer.querySelector(".viewer-detail");
const hint = viewer.querySelector(".viewer-hint");
const spin = viewer.querySelector(".viewer-spin");
const options = Array.from(viewer.querySelectorAll("[data-model]"));
const heading = document.querySelector("#model-title");
const description = document.querySelector("#model-detail");
const status = document.querySelector("#viewer-status");
const motion = matchMedia("(prefers-reduced-motion: reduce)");

const models = {
  p13: { title: "P13", detail: "13 kg · Uso residencial", poster: "assets/botijao.webp" },
  p45: { title: "P45", detail: "45 kg · Maior consumo", poster: "assets/botijao-p45.webp" },
  water: { title: "Galão", detail: "Água mineral", poster: "assets/estoque.webp", alt: "Galões de água mineral no estoque da Gás Lar" },
};
let current = "p13";
let rendered;
let loading = false;
let focusControls = false;

function selectModel(key) {
  if (key === current) return;
  current = key;
  const model = models[key];
  const poster = viewer.querySelector(".viewer-poster");
  poster.src = model.poster;
  poster.alt = model.alt ?? `Ilustração de um botijão ${model.title}`;
  viewer.dataset.product = key;
  heading.textContent = model.title;
  description.textContent = model.detail;
  options.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.model === key)));
  if (key === "water") setDetail(false);
  detail.hidden = !rendered || key === "water";
  rendered?.select(key);
  status.textContent = `${model.title} selecionado. ${model.detail}.`;
}

function usePoster() {
  rendered = undefined;
  viewer.removeAttribute("data-ready");
  navigation.hidden = true;
  detail.hidden = true;
  canvas.removeAttribute("tabindex");
  hint.hidden = true;
  spin.hidden = true;
  activate.hidden = false;
  activate.disabled = true;
  activate.textContent = "Vista ilustrada";
  status.textContent = "A ilustração do botijão está disponível.";
}

async function enableModel() {
  if (loading || rendered || activate.disabled) return;
  loading = true;
  activate.textContent = "Carregando…";
  try {
    const { mountModel } = await import("./model.js");
    rendered = mountModel(canvas, usePoster, motion);
    rendered.select(current);
    const activatedWithFocus = focusControls && document.activeElement === activate;
    viewer.setAttribute("data-ready", "");
    activate.hidden = true;
    navigation.hidden = false;
    detail.hidden = current === "water";
    canvas.tabIndex = 0;
    hint.hidden = false;
    spin.hidden = motion.matches;
    if (activatedWithFocus) canvas.focus({ preventScroll: true });
    status.textContent = "Modelo 3D pronto. Arraste em qualquer direção ou use as setas.";
  } catch {
    usePoster();
  } finally {
    loading = false;
  }
}

activate.addEventListener("click", () => {
  focusControls = true;
  void enableModel();
});
options.forEach((button) => button.addEventListener("click", () => {
  selectModel(button.dataset.model);
  void enableModel();
}));
const directions = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] };
const arrowKeys = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const viewNames = { front: "Vista de frente", top: "Vista por cima", bottom: "Vista por baixo" };

navigation.addEventListener("click", (event) => {
  const option = event.target.closest("button");
  if (!option || !rendered) return;
  if (option.dataset.orbit) rendered.orbit(...directions[option.dataset.orbit]);
  if (option.dataset.view) {
    rendered.view(option.dataset.view);
    status.textContent = viewNames[option.dataset.view] + ".";
  }
});
canvas.addEventListener("keydown", (event) => {
  const direction = arrowKeys[event.key];
  if (!rendered || !direction || event.altKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  rendered.orbit(...directions[direction]);
});
function setDetail(next) {
  if ((detail.getAttribute("aria-pressed") === "true") === next) return;
  detail.setAttribute("aria-pressed", String(next));
  detail.textContent = next ? "Vista geral" : "Ver alça";
  hint.textContent = next ? "Alça e válvula · arraste para girar" : "Arraste em qualquer direção";
  status.textContent = next ? "Vista da alça e da válvula." : "Vista do botijão inteiro.";
  rendered?.inspect(next);
}
detail.addEventListener("click", () => setDetail(detail.getAttribute("aria-pressed") === "false"));
spin.addEventListener("click", () => rendered?.spin());
motion.addEventListener("change", () => {
  spin.hidden = !rendered || motion.matches;
});

document.querySelectorAll("[data-show-model]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    selectModel(link.dataset.showModel);
    void enableModel();
  });
});

if (!navigator.connection?.saveData && !matchMedia("(prefers-reduced-data: reduce)").matches) {
  const loadWhenIdle = () => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(enableModel, { timeout: 1500 });
    else window.setTimeout(enableModel, 450);
  };
  if ("IntersectionObserver" in window) {
    const modelObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      modelObserver.disconnect();
      loadWhenIdle();
    }, { threshold: .18 });
    modelObserver.observe(viewer);
  } else {
    window.addEventListener("load", loadWhenIdle, { once: true });
  }
}

const dialog = document.querySelector(".video-dialog");
const video = dialog.querySelector("video");
const play = document.querySelector(".play");
play.addEventListener("click", () => {
  if (!video.getAttribute("src")) video.src = "assets/estoque.mp4";
  dialog.showModal();
  video.play().catch(() => {});
});
dialog.addEventListener("close", () => {
  video.pause();
  play.focus({ preventScroll: true });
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

const sketchfabDialog = document.querySelector(".sketchfab-dialog");
const sketchfabStage = sketchfabDialog.querySelector(".sketchfab-stage");
let sketchfabTrigger;
document.querySelectorAll("[data-open-sketchfab]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (!sketchfabDialog.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    sketchfabTrigger = link;
    const iframe = document.createElement("iframe");
    iframe.src = "https://sketchfab.com/models/335e6fd918174300a58b275659de7f5a/embed";
    iframe.title = "Modelo interativo do botijão P13 por fagnercorrea";
    iframe.allow = "fullscreen";
    iframe.allowFullscreen = true;
    sketchfabStage.replaceChildren(iframe);
    sketchfabDialog.showModal();
  });
});
sketchfabDialog.addEventListener("close", () => {
  sketchfabStage.replaceChildren();
  sketchfabTrigger?.focus({ preventScroll: true });
});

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
