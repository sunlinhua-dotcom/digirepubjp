import { deck } from "./data/deck.js";

const state = {
  index: 0,
  speaking: false,
  autoSpeakAfterTurn: false,
  audioManifest: null,
  audio: new Audio(),
  touchStartX: 0,
  touchStartY: 0
};

const $ = (selector) => document.querySelector(selector);

const els = {
  pageNo: $("#pageNo"),
  sectionName: $("#sectionName"),
  title: $("#pageTitle"),
  lead: $("#pageLead"),
  focusList: $("#focusList"),
  insightBody: $("#insightBody"),
  sourceSlide: $("#sourceSlide"),
  mediaGrid: $("#mediaGrid"),
  tabs: $("#chapterTabs"),
  progress: $("#progressFill"),
  prev: $("#prevBtn"),
  next: $("#nextBtn"),
  voice: $("#voiceBtn")
};

state.audio.addEventListener("ended", () => updateVoiceButton(false));
state.audio.addEventListener("error", () => updateVoiceButton(false));

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderImage(src, alt, className = "") {
  return `<figure class="image-card ${className}"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" /></figure>`;
}

function renderInsight(slide) {
  const parts = [];

  if (slide.creators) {
    parts.push(`
      <div class="creator-grid">
        ${slide.creators
          .map(
            (creator) => `
              <article class="info-card">
                <span>${escapeHtml(creator.price)}</span>
                <strong>${escapeHtml(creator.name)}</strong>
                <p>${escapeHtml(creator.profile)}</p>
                <small>${escapeHtml(creator.role)}</small>
              </article>`
          )
          .join("")}
      </div>`);
  }

  if (slide.kocTypes) {
    parts.push(`
      <div class="type-grid">
        ${slide.kocTypes
          .map(
            (item) => `
              <article class="info-card">
                <span>${escapeHtml(item.type)}</span>
                <strong>${escapeHtml(item.name)}</strong>
                <p>${escapeHtml(item.task)}</p>
              </article>`
          )
          .join("")}
      </div>`);
  }

  if (slide.accounts) {
    parts.push(`
      <div class="account-grid">
        ${slide.accounts
          .map(
            (account) => `
              <article class="info-card">
                <strong>${escapeHtml(account.name)}</strong>
                <p>${escapeHtml(account.detail)}</p>
              </article>`
          )
          .join("")}
      </div>`);
  }

  if (slide.takeaways) {
    parts.push(`
      <div class="takeaway-box">
        <span>Key Takeaway</span>
        ${slide.takeaways.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}
      </div>`);
  }

  return parts.join("");
}

function renderMedia(slide) {
  const media = slide.media ?? [];
  if (media.length <= 1) return "";

  const isPhoneSet = media.some((src) => /\.(jpe?g)$/i.test(src));
  const className = isPhoneSet ? "phone-shot" : "asset-shot";

  return media
    .map((src, index) => renderImage(src, `${slide.title} 素材 ${index + 1}`, className))
    .join("");
}

function renderTabs() {
  els.tabs.innerHTML = deck
    .map(
      (slide, index) => `
        <button class="chapter-tab" type="button" data-index="${index}">
          <span>${slide.no}</span>
          <b>${escapeHtml(slide.section)}</b>
        </button>`
    )
    .join("");

  els.tabs.addEventListener("click", (event) => {
    const button = event.target.closest("[data-index]");
    if (!button) return;
    goTo(Number(button.dataset.index), state.autoSpeakAfterTurn);
  });
}

function render() {
  const slide = deck[state.index];
  document.documentElement.style.setProperty("--deck-index", state.index + 1);
  els.pageNo.textContent = `${slide.no} / ${String(deck.length).padStart(2, "0")}`;
  els.sectionName.textContent = slide.section;
  els.title.textContent = slide.title;
  els.lead.textContent = slide.lead;
  els.focusList.innerHTML = slide.focus.map((item) => `<span>${escapeHtml(item)}</span>`).join("");
  els.insightBody.innerHTML = renderInsight(slide);
  els.sourceSlide.innerHTML = `<img src="${escapeHtml(slide.sourceSlide)}" alt="${escapeHtml(slide.title)} の元スライド" />`;
  els.mediaGrid.innerHTML = renderMedia(slide);
  els.mediaGrid.dataset.count = String(els.mediaGrid.children.length);
  els.progress.style.width = `${((state.index + 1) / deck.length) * 100}%`;

  for (const tab of els.tabs.querySelectorAll(".chapter-tab")) {
    const active = Number(tab.dataset.index) === state.index;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-current", active ? "page" : "false");
  }
}

function updateVoiceButton(speaking) {
  state.speaking = speaking;
  els.voice.classList.toggle("is-speaking", speaking);
  els.voice.innerHTML = `<span class="voice-dot" aria-hidden="true"></span>${speaking ? "停止" : "音声再生"}`;
}

function audioForCurrent() {
  return state.audioManifest?.pages?.find((page) => page.page === deck[state.index].no);
}

async function speakCurrent() {
  const pageAudio = audioForCurrent();
  if (!pageAudio?.audio) {
    els.voice.innerHTML = `<span class="voice-dot" aria-hidden="true"></span>音声準備中`;
    return;
  }

  if (state.speaking) {
    state.audio.pause();
    state.audio.currentTime = 0;
    updateVoiceButton(false);
    return;
  }

  state.autoSpeakAfterTurn = true;
  state.audio.pause();
  state.audio.src = pageAudio.audio;
  state.audio.currentTime = 0;
  updateVoiceButton(true);
  try {
    await state.audio.play();
  } catch {
    updateVoiceButton(false);
  }
}

function goTo(index, speakAfter = false) {
  state.index = (index + deck.length) % deck.length;
  state.audio.pause();
  state.audio.currentTime = 0;
  updateVoiceButton(false);
  render();
  if (speakAfter) {
    window.setTimeout(speakCurrent, 140);
  }
}

function nextPage() {
  goTo(state.index + 1, state.autoSpeakAfterTurn);
}

function prevPage() {
  goTo(state.index - 1, state.autoSpeakAfterTurn);
}

els.prev.addEventListener("click", prevPage);
els.next.addEventListener("click", nextPage);
els.voice.addEventListener("click", speakCurrent);

window.addEventListener("keydown", (event) => {
  const target = event.target;
  const isTyping = target?.matches?.("input, textarea, select, [contenteditable='true']");
  if (isTyping) return;

  if (["ArrowLeft", "PageUp"].includes(event.key)) {
    event.preventDefault();
    prevPage();
  }
  if (["ArrowRight", "PageDown"].includes(event.key)) {
    event.preventDefault();
    nextPage();
  }
  if (event.key === " ") {
    event.preventDefault();
    speakCurrent();
  }
});

window.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];
  state.touchStartX = touch.clientX;
  state.touchStartY = touch.clientY;
}, { passive: true });

window.addEventListener("touchend", (event) => {
  const touch = event.changedTouches[0];
  const dx = touch.clientX - state.touchStartX;
  const dy = touch.clientY - state.touchStartY;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
  if (dx < 0) nextPage();
  if (dx > 0) prevPage();
}, { passive: true });

async function loadAudioManifest() {
  try {
    const response = await fetch("./data/audio-manifest.json", { cache: "no-store" });
    if (response.ok) {
      state.audioManifest = await response.json();
      updateVoiceButton(false);
      return;
    }
  } catch {
    state.audioManifest = null;
  }
  els.voice.innerHTML = `<span class="voice-dot" aria-hidden="true"></span>音声準備中`;
}

renderTabs();
render();
loadAudioManifest();
