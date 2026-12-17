const viewer = document.querySelector("[data-viewer]");
const canvas = viewer.querySelector(".viewer-canvas");
const activate = viewer.querySelector(".viewer-activate");
const detail = viewer.querySelector(".viewer-detail");
const hint = viewer.querySelector(".viewer-hint");
const options = Array.from(viewer.querySelectorAll("[data-model]"));
const heading = document.querySelector("#model-title");
const description = document.querySelector("#model-detail");
const status = document.querySelector("#viewer-status");
const motion = matchMedia("(prefers-reduced-motion: reduce)");

const models = {
  p13: { title: "P13", detail: "13 kg · Uso residencial", poster: "assets/botijao.webp", alt: "Visualização do botijão P13 cinza" },
  p45: { title: "P45", detail: "45 kg · Maior consumo", poster: "assets/botijao-p45.webp", alt: "Visualização do botijão P45 azul" },
  water: { title: "Galão", detail: "Água mineral", poster: "assets/galao.webp", alt: "Visualização do galão de água mineral" },
};
let current = "p13";
let rendered;
let loading = false;
let focusControls = false;

function setProductLoading(busy) {
  viewer.toggleAttribute("data-loading", busy);
  canvas.inert = busy;
  detail.hidden = busy || !rendered || current === "water";
  if (rendered) {
    activate.hidden = !busy;
    activate.disabled = busy;
    activate.textContent = "Carregando…";
  }
}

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
  if (rendered) {
    setProductLoading(true);
    void rendered.select(key).then(() => {
      if (current !== key || !rendered) return;
      setProductLoading(false);
      status.textContent = `Modelo ${model.title} pronto. Arraste em qualquer direção.`;
    }).catch(() => { if (current === key) usePoster(); });
  }
  status.textContent = `${model.title} selecionado. ${model.detail}.`;
}

function usePoster() {
  rendered?.dispose();
  rendered = undefined;
  setProductLoading(false);
  viewer.removeAttribute("data-ready");
  canvas.replaceChildren();
  detail.hidden = true;
  canvas.removeAttribute("tabindex");
  hint.hidden = true;
  activate.hidden = false;
  activate.disabled = true;
  activate.textContent = "Vista ilustrada";
  status.textContent = "A imagem do produto está disponível.";
}

async function enableModel() {
  if (loading || rendered || activate.disabled) return;
  loading = true;
  setProductLoading(true);
  activate.textContent = "Carregando…";
  let ready;
  try {
    const { mountModel } = await import("./model.js");
    ready = await mountModel(canvas, usePoster, motion);
    let prepared;
    do {
      prepared = current;
      await ready.select(prepared);
    } while (prepared !== current);
    rendered = ready;
    setProductLoading(false);
    const activatedWithFocus = focusControls && document.activeElement === activate;
    viewer.setAttribute("data-ready", "");
    activate.hidden = true;
    detail.hidden = current === "water";
    canvas.tabIndex = 0;
    hint.hidden = false;
    if (activatedWithFocus) canvas.focus({ preventScroll: true });
    status.textContent = "Modelo 3D pronto. Arraste em qualquer direção ou use as setas do teclado.";
  } catch {
    ready?.dispose();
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
  hint.querySelector("[data-viewer-hint-text]").textContent = next ? "Alça · arraste para girar" : "Arraste em qualquer direção";
  status.textContent = next ? "Vista da alça." : "Vista do botijão inteiro.";
  rendered?.inspect(next);
}
detail.addEventListener("click", () => setDetail(detail.getAttribute("aria-pressed") === "false"));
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

// Photo links also work as direct image links when JavaScript is unavailable.
const photoLinks = Array.from(document.querySelectorAll("[data-photo]"));
const photoDialog = document.querySelector(".photo-dialog");
const photoFull = photoDialog.querySelector(".photo-full");
const photoStage = photoDialog.querySelector(".photo-stage");
const photoTitle = photoDialog.querySelector("#photo-title");
const photoCount = photoDialog.querySelector(".photo-count");
const photoError = photoDialog.querySelector(".photo-error");
let photoIndex = 0;
let photoTrigger;

function showPhoto(index) {
  photoIndex = (index + photoLinks.length) % photoLinks.length;
  const link = photoLinks[photoIndex];
  photoStage.setAttribute("aria-busy", "true");
  photoError.hidden = true;
  photoFull.alt = link.querySelector("img").alt;
  photoFull.src = link.href;
  photoTitle.textContent = link.dataset.photoTitle;
  photoCount.textContent = `${photoIndex + 1} de ${photoLinks.length}`;
  if (photoFull.complete && photoFull.naturalWidth > 0) photoStage.setAttribute("aria-busy", "false");
}
photoFull.addEventListener("load", () => photoStage.setAttribute("aria-busy", "false"));
photoFull.addEventListener("error", () => {
  photoStage.setAttribute("aria-busy", "false");
  photoError.hidden = false;
});
photoLinks.forEach((link, index) => {
  link.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    photoTrigger = link;
    showPhoto(index);
    photoDialog.showModal();
  });
});
photoDialog.querySelector("[data-photo-previous]").addEventListener("click", () => showPhoto(photoIndex - 1));
photoDialog.querySelector("[data-photo-next]").addEventListener("click", () => showPhoto(photoIndex + 1));
photoDialog.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  showPhoto(photoIndex + (event.key === "ArrowRight" ? 1 : -1));
});
photoDialog.addEventListener("close", () => photoTrigger?.focus({ preventScroll: true }));
photoDialog.addEventListener("click", (event) => {
  if (event.target !== photoDialog) return;
  const box = photoDialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) photoDialog.close();
});

const dialog = document.querySelector(".video-dialog");
const video = dialog.querySelector("video");
const videoFullscreen = dialog.querySelector("[data-video-fullscreen]");
function enterVideoFullscreen() {
  try {
    const request = video.requestFullscreen?.bind(video) || video.webkitEnterFullscreen?.bind(video);
    request?.()?.catch?.(() => {});
  } catch {
    // Keep the enlarged player available when native fullscreen is unavailable.
  }
}
if (videoFullscreen) {
  videoFullscreen.hidden = !(video.requestFullscreen || video.webkitEnterFullscreen);
  videoFullscreen.addEventListener("click", enterVideoFullscreen);
}
let stockTrigger;
document.querySelectorAll("[data-open-stock]").forEach((button) => {
  button.addEventListener("click", () => {
    stockTrigger = button;
    if (!video.getAttribute("src")) video.src = "assets/estoque.mp4";
    dialog.showModal();
    video.play().catch(() => {});
    if (matchMedia("(min-width: 48rem) and (hover: hover) and (pointer: fine)").matches) {
      enterVideoFullscreen();
    }
  });
});
dialog.addEventListener("close", () => {
  video.pause();
  try {
    if (document.fullscreenElement === video) void document.exitFullscreen().catch(() => {});
    else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen?.();
  } catch {}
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
  document.querySelectorAll(".location-actions .copy-address").forEach((button) => {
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
const quoteWhatsapp = document.querySelector("[data-quote-whatsapp]");
const quoteInstagram = document.querySelector("[data-quote-instagram]");
const quoteCompany = document.querySelector("#cotacao-unidade");
const quoteCompanies = {
  madrid: { name: "Madrid Gás", whatsapp: "5544997743689", instagram: "madridgas1" },
  lar: { name: "Gás Lar", whatsapp: "5544997726124", instagram: "gaslarmaringa" },
};
let preparedAnswers = [];

function updateQuoteChannels() {
  const company = quoteCompanies[quoteCompany.value];
  quoteSummary.value = [
    `Olá, equipe da ${company.name}! Gostaria de uma cotação de gás para minha empresa.`,
    "",
    ...preparedAnswers,
  ].join("\n");
  const destination = new URL(`https://wa.me/${company.whatsapp}`);
  destination.searchParams.set("text", quoteSummary.value);
  quoteWhatsapp.href = destination.href;
  quoteInstagram.href = `https://ig.me/m/${company.instagram}`;
  quoteFeedback.textContent = `Resumo preparado para a ${company.name}.`;
}

quoteCompany.addEventListener("change", updateQuoteChannels);
quoteInstagram.addEventListener("click", () => {
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(quoteSummary.value).then(
      () => { quoteFeedback.textContent = "Resumo copiado. Cole a mensagem na conversa do Instagram."; },
      () => { quoteFeedback.textContent = "Use Copiar respostas para copiar a mensagem antes de colar no Instagram."; },
    );
  } else {
    quoteSummary.focus();
    quoteSummary.select();
    quoteFeedback.textContent = "Copie o texto selecionado e cole na conversa do Instagram.";
  }
});
const quoteLabels = [
  ["valor", "Valor pago"],
  ["fornecedor", "Fornecedor atual"],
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
  preparedAnswers = lines;
  updateQuoteChannels();
  quoteResult.hidden = false;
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
