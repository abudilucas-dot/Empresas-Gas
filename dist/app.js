const viewer = document.querySelector("[data-viewer]");
const canvas = viewer.querySelector(".viewer-canvas");
const activate = viewer.querySelector(".viewer-activate");
const controls = viewer.querySelector(".viewer-controls");
const options = Array.from(viewer.querySelectorAll("[data-model]"));
const modelTitle = document.querySelector("#model-title");
const modelDetail = document.querySelector("#model-detail");
const status = document.querySelector("#viewer-status");

const models = {
  p13: { title: "P13", detail: "13 kg · Uso residencial", poster: "assets/botijao.webp" },
  p45: { title: "P45", detail: "45 kg · Maior consumo", poster: "assets/botijao-p45.webp" },
};
let current = "p13";
let rendered;
let loading = false;

function select(key) {
  current = key;
  const info = models[key];
  const poster = viewer.querySelector(".viewer-poster");
  poster.src = info.poster;
  poster.alt = `Ilustração de um botijão ${info.title}`;
  modelTitle.textContent = info.title;
  modelDetail.textContent = info.detail;
  options.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.model === key)));
  rendered?.select(key);
  status.textContent = `${info.title} selecionado. ${info.detail}.`;
}

function disableModel() {
  rendered = undefined;
  viewer.removeAttribute("data-ready");
  controls.hidden = true;
  activate.hidden = false;
  activate.disabled = true;
  activate.textContent = "Vista estática";
  status.textContent = "O modelo 3D está indisponível neste navegador. A imagem continua disponível.";
}

async function enableModel() {
  if (loading || rendered || activate.disabled) return;
  loading = true;
  activate.textContent = "Carregando…";
  try {
    const { mountModel } = await import("./model.js");
    rendered = mountModel(canvas, disableModel);
    rendered.select(current);
    viewer.setAttribute("data-ready", "");
    activate.textContent = "Girar em 3D";
    activate.hidden = true;
    controls.hidden = false;
    controls.querySelector("button").focus({ preventScroll: true });
    status.textContent = "Modelo 3D pronto. Arraste na horizontal ou use os botões para girar.";
  } catch {
    activate.hidden = false;
    disableModel();
  } finally {
    loading = false;
  }
}

activate.addEventListener("click", enableModel);
options.forEach((button) => button.addEventListener("click", () => select(button.dataset.model)));
controls.addEventListener("click", (event) => {
  const button = event.target.closest("[data-turn]");
  if (button) rendered?.turn(Number(button.dataset.turn));
});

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
  if (event.target === dialog) {
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  }
});

if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.dataset.reveal = "motion";
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.18 });
  document.querySelectorAll("[data-reveal]").forEach((element) => observer.observe(element));
}

const deliveryForm = document.querySelector("#consulta-bairro");
const neighborhoodInput = deliveryForm.elements.namedItem("bairro");
neighborhoodInput.addEventListener("input", () => neighborhoodInput.setCustomValidity(""));
deliveryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = new FormData(deliveryForm);
  const neighborhood = String(values.get("bairro")).replace(/\s+/g, " ").trim();
  if (!neighborhood) {
    neighborhoodInput.setCustomValidity("Informe o nome do seu bairro.");
    neighborhoodInput.reportValidity();
    return;
  }
  const product = values.get("produto");
  const description = product ? ` de ${product}` : "";
  const destination = new URL(deliveryForm.dataset.whatsapp);
  destination.searchParams.set(
    "text",
    `Olá, Gás Lar! Gostaria de consultar entrega${description} no bairro ${neighborhood}, em Maringá. Qual é a disponibilidade, o prazo e o valor?`,
  );
  window.open(destination.href, "_blank", "noopener,noreferrer");
});
deliveryForm.hidden = false;
