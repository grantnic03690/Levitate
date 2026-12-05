const CIRCUMFERENCE = 2 * Math.PI * 96; // 603.19

const TECHNIQUES = {
  box: {
    name: "Box Breathing",
    subtitle: "Breathe in. Hold. Breathe out. Hold.",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>`,
    phases: [
      { label: "Inhale", duration: 4, type: "inhale" },
      { label: "Hold", duration: 4, type: "hold-full" },
      { label: "Exhale", duration: 4, type: "exhale" },
      { label: "Hold", duration: 4, type: "hold-empty" }
    ]
  },
  relax: {
    name: "4-7-8 Calm",
    subtitle: "Breathe in. Hold. Breathe out.",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    phases: [
      { label: "Inhale", duration: 4, type: "inhale" },
      { label: "Hold", duration: 7, type: "hold-full" },
      { label: "Exhale", duration: 8, type: "exhale" }
    ]
  },
  wimhof: {
    name: "Wim Hof",
    subtitle: "Deep rhythmic inhale. Let go.",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07"/></svg>`,
    phases: [
      { label: "Inhale", duration: 2, type: "inhale" },
      { label: "Exhale", duration: 1.5, type: "exhale" }
    ]
  },
  coherent: {
    name: "Coherent",
    subtitle: "Steady inhale. Steady exhale.",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9c3-3 6 3 9 0s6 3 9 0"/><path d="M3 15c3-3 6 3 9 0s6 3 9 0"/></svg>`,
    phases: [
      { label: "Inhale", duration: 5.5, type: "inhale" },
      { label: "Exhale", duration: 5.5, type: "exhale" }
    ]
  }
};

const scenery = document.querySelector(".scenery");
const homeView = document.getElementById("home-view");
const practiceView = document.getElementById("practice-view");

const startBtn = document.getElementById("start-btn");
const backBtn = document.getElementById("back-btn");
const pauseBtn = document.getElementById("pause-btn");
const pauseIcon = document.getElementById("pause-icon");
const playIcon = document.getElementById("play-icon");

const practiceTitle = document.getElementById("practice-title");
const practiceSubtitle = document.getElementById("practice-subtitle");
const breathRingWrap = document.getElementById("breath-ring-wrap");
const ringProgress = document.getElementById("ring-progress");
const centerTechIcon = document.getElementById("center-tech-icon");
const phaseText = document.getElementById("phase-text");
const phaseCounter = document.getElementById("phase-counter");
const durationDisplay = document.getElementById("duration-display");
const stateDisplay = document.getElementById("state-display");

const settingsBtn = document.getElementById("settings-btn");
const settingsModal = document.getElementById("settings-modal");
const settingsCloseBtn = document.getElementById("settings-close-btn");
const soundToggle = document.getElementById("sound-toggle");

const completeModal = document.getElementById("complete-modal");
const completeDesc = document.getElementById("complete-desc");
const completeCloseBtn = document.getElementById("complete-close-btn");

let selectedTechKey = "box";
let selectedMinutes = 5;
let soundEnabled = false;

let isPracticing = false;
let isPaused = false;
let phaseIndex = 0;
let phaseStartTime = 0;
let phasePausedElapsed = 0;
let sessionElapsedSec = 0;

let rafId = null;
let clockInterval = null;
let audioCtx = null;

function playTone(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const tones = { inhale: 396, "hold-full": 440, exhale: 330, "hold-empty": 294 };
    osc.type = "sine";
    osc.frequency.setValueAtTime(tones[type] || 396, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.04, audioCtx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.65);
  } catch {
    // ignore audio issues
  }
}

function formatDurationFooter() {
  if (selectedMinutes === 0) {
    const m = Math.floor(sessionElapsedSec / 60);
    const s = sessionElapsedSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  const rem = Math.max(0, selectedMinutes * 60 - sessionElapsedSec);
  const minsLeft = Math.ceil(rem / 60);
  return `${minsLeft} min`;
}

function setRingScale(type, durationSec) {
  const scaleMap = {
    inhale: 1.04,
    "hold-full": 1.04,
    exhale: 0.74,
    "hold-empty": 0.74
  };
  breathRingWrap.style.transitionDuration = `${durationSec}s`;
  breathRingWrap.style.transform = `scale(${scaleMap[type] || 0.74})`;
}

function setPhaseLabelSmooth(label) {
  if (phaseText.textContent === label) return;
  phaseText.classList.add("fade");
  setTimeout(() => {
    phaseText.textContent = label;
    phaseText.classList.remove("fade");
  }, 120);
}

function startPhase(idx, resumeOffsetMs = 0) {
  const tech = TECHNIQUES[selectedTechKey];
  const phase = tech.phases[idx];
  const remainingSec = Math.max(0.05, phase.duration - resumeOffsetMs / 1000);

  if (resumeOffsetMs === 0) {
    playTone(phase.type);
    setPhaseLabelSmooth(phase.label);
  }

  setRingScale(phase.type, remainingSec);
  phaseStartTime = performance.now() - resumeOffsetMs;
}

function tickAnimation(now) {
  if (!isPracticing || isPaused) return;

  const tech = TECHNIQUES[selectedTechKey];
  const phase = tech.phases[phaseIndex];
  const totalMs = phase.duration * 1000;
  const elapsedMs = now - phaseStartTime;
  const progress = Math.min(1, elapsedMs / totalMs);

  // Update arc progress smoothly
  let arcRatio = progress;
  if (phase.type === "exhale") {
    arcRatio = 1 - progress;
  } else if (phase.type === "hold-full") {
    arcRatio = 1;
  } else if (phase.type === "hold-empty") {
    arcRatio = 0;
  }
  ringProgress.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - arcRatio)}`;

  // Update countdown inside ring (e.g., 4 / 4, 3 / 4, 2 / 4, 1 / 4)
  const totalSecInt = Math.ceil(phase.duration);
  const remSec = Math.max(1, Math.ceil((totalMs - elapsedMs) / 1000));
  phaseCounter.textContent = `${remSec} / ${totalSecInt}`;

  if (elapsedMs >= totalMs) {
    phaseIndex = (phaseIndex + 1) % tech.phases.length;
    startPhase(phaseIndex, 0);
  }

  rafId = requestAnimationFrame(tickAnimation);
}

function startClock() {
  clearInterval(clockInterval);
  durationDisplay.textContent = formatDurationFooter();
  clockInterval = setInterval(() => {
    if (!isPracticing || isPaused) return;
    sessionElapsedSec += 1;
    durationDisplay.textContent = formatDurationFooter();

    if (selectedMinutes > 0 && sessionElapsedSec >= selectedMinutes * 60) {
      finishPractice();
    }
  }, 1000);
}

function startPractice() {
  const tech = TECHNIQUES[selectedTechKey];
  isPracticing = true;
  isPaused = false;
  phaseIndex = 0;
  phasePausedElapsed = 0;
  sessionElapsedSec = 0;

  practiceTitle.textContent = tech.name;
  practiceSubtitle.textContent = tech.subtitle;
  centerTechIcon.innerHTML = tech.icon;
  stateDisplay.textContent = "Calm";
  durationDisplay.textContent = formatDurationFooter();

  pauseIcon.classList.remove("hidden");
  playIcon.classList.add("hidden");
  completeModal.classList.remove("active");

  ringProgress.style.strokeDashoffset = `${CIRCUMFERENCE}`;
  breathRingWrap.style.transitionDuration = "0.2s";
  breathRingWrap.style.transform = "scale(0.74)";

  scenery.classList.add("dimmed");
  homeView.classList.remove("active");
  practiceView.classList.add("active");

  if (window.location.hash !== "#practice") {
    window.history.pushState({ view: "practice" }, "", "#practice");
  }

  startClock();
  startPhase(0, 0);
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(tickAnimation);
}

function finishPractice() {
  isPracticing = false;
  cancelAnimationFrame(rafId);
  clearInterval(clockInterval);
  setRingScale("exhale", 0.6);
  completeDesc.textContent = `${TECHNIQUES[selectedTechKey].name} · ${selectedMinutes} min`;
  completeModal.classList.add("active");
}

function stopPracticeUI() {
  isPracticing = false;
  isPaused = false;
  cancelAnimationFrame(rafId);
  clearInterval(clockInterval);

  completeModal.classList.remove("active");
  scenery.classList.remove("dimmed");
  practiceView.classList.remove("active");
  homeView.classList.add("active");
}

function requestExit() {
  if (window.location.hash === "#practice") {
    window.history.back();
  } else {
    stopPracticeUI();
  }
}

// Android hardware back button handling
window.addEventListener("popstate", () => {
  if (settingsModal.classList.contains("active")) {
    settingsModal.classList.remove("active");
    return;
  }
  if (isPracticing || practiceView.classList.contains("active")) {
    stopPracticeUI();
  }
});

// Home technique selection
document.querySelectorAll(".tech-tile").forEach((tile) => {
  tile.addEventListener("click", () => {
    document.querySelectorAll(".tech-tile").forEach((t) => t.classList.remove("active"));
    tile.classList.add("active");
    selectedTechKey = tile.dataset.tech;
  });
});

// Direct transition to Practice on Start Breathing
startBtn.addEventListener("click", startPractice);
backBtn.addEventListener("click", requestExit);
completeCloseBtn.addEventListener("click", requestExit);

// Pause / Resume
pauseBtn.addEventListener("click", () => {
  if (!isPracticing) return;
  isPaused = !isPaused;
  pauseIcon.classList.toggle("hidden", isPaused);
  playIcon.classList.toggle("hidden", !isPaused);

  if (isPaused) {
    cancelAnimationFrame(rafId);
    phasePausedElapsed = performance.now() - phaseStartTime;
    stateDisplay.textContent = "Paused";
  } else {
    stateDisplay.textContent = "Calm";
    startPhase(phaseIndex, phasePausedElapsed);
    rafId = requestAnimationFrame(tickAnimation);
  }
});

// Settings Modal
settingsBtn.addEventListener("click", () => {
  settingsModal.classList.add("active");
});

settingsCloseBtn.addEventListener("click", () => {
  settingsModal.classList.remove("active");
});

settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) {
    settingsModal.classList.remove("active");
  }
});

document.querySelectorAll(".dur-opt").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".dur-opt").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedMinutes = Number(btn.dataset.min);
  });
});

soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  if (soundEnabled) playTone("inhale");
});
