const TECHNIQUES = {
  box: {
    name: "Box Breathing",
    rgb: "56, 189, 248",
    phases: [
      { label: "Breathe In", duration: 4, state: "in" },
      { label: "Hold", duration: 4, state: "hold-full" },
      { label: "Breathe Out", duration: 4, state: "out" },
      { label: "Hold", duration: 4, state: "hold-empty" }
    ]
  },
  relax: {
    name: "4-7-8 Calm",
    rgb: "167, 139, 250",
    phases: [
      { label: "Breathe In", duration: 4, state: "in" },
      { label: "Hold", duration: 7, state: "hold-full" },
      { label: "Breathe Out", duration: 8, state: "out" }
    ]
  },
  wimhof: {
    name: "Wim Hof",
    rgb: "251, 146, 60",
    phases: [
      { label: "Breathe In", duration: 2, state: "in" },
      { label: "Let Go", duration: 1.5, state: "out" }
    ]
  },
  coherent: {
    name: "Coherent",
    rgb: "52, 211, 153",
    phases: [
      { label: "Breathe In", duration: 5.5, state: "in" },
      { label: "Breathe Out", duration: 5.5, state: "out" }
    ]
  }
};

const ORB_STATES = {
  in: {
    halo: { s: 1.08, o: 0.9 },
    outer: { s: 1.0, o: 0.95 },
    mid: { s: 1.0, o: 0.95 },
    core: { s: 1.0, o: 1.0 }
  },
  "hold-full": {
    halo: { s: 1.12, o: 0.82 },
    outer: { s: 1.02, o: 0.9 },
    mid: { s: 1.02, o: 0.9 },
    core: { s: 1.02, o: 0.95 }
  },
  out: {
    halo: { s: 0.2, o: 0.35 },
    outer: { s: 0.16, o: 0.55 },
    mid: { s: 0.17, o: 0.7 },
    core: { s: 0.2, o: 0.9 }
  },
  "hold-empty": {
    halo: { s: 0.18, o: 0.28 },
    outer: { s: 0.15, o: 0.48 },
    mid: { s: 0.16, o: 0.62 },
    core: { s: 0.18, o: 0.85 }
  }
};

const rootEl = document.documentElement;
const homeView = document.getElementById("home-view");
const sessionView = document.getElementById("session-view");
const statsPill = document.getElementById("stats-pill");
const sessionTitle = document.getElementById("session-title");
const cycleLabel = document.getElementById("cycle-label");
const sessionClock = document.getElementById("session-clock");
const phaseLabel = document.getElementById("phase-label");
const phaseDots = document.getElementById("phase-dots");

const orbHalo = document.getElementById("orb-halo");
const orbOuter = document.getElementById("orb-outer");
const orbMid = document.getElementById("orb-mid");
const orbCore = document.getElementById("orb-core");

const backBtn = document.getElementById("back-btn");
const pauseBtn = document.getElementById("pause-btn");
const pauseIcon = document.getElementById("pause-icon");
const playIcon = document.getElementById("play-icon");
const soundBtn = document.getElementById("sound-btn");
const hapticBtn = document.getElementById("haptic-btn");

const completeOverlay = document.getElementById("complete-overlay");
const completeSummary = document.getElementById("complete-summary");
const doneBtn = document.getElementById("done-btn");

let selectedMinutes = 0; // 0 = endless
let activeTech = null;
let phaseIndex = 0;
let cycleCount = 1;
let isPaused = false;
let soundEnabled = false;
let hapticEnabled = true;

let phaseTimeout = null;
let labelTimeout = null;
let clockInterval = null;
let elapsedSeconds = 0;
let audioCtx = null;

function getStats() {
  try {
    return JSON.parse(localStorage.getItem("levitate_stats")) || { sessions: 0 };
  } catch {
    return { sessions: 0 };
  }
}

function updateStatsUI() {
  const { sessions } = getStats();
  statsPill.textContent = sessions === 1 ? "1 session" : `${sessions} sessions`;
}

function recordSession() {
  try {
    const stats = getStats();
    stats.sessions += 1;
    localStorage.setItem("levitate_stats", JSON.stringify(stats));
    updateStatsUI();
  } catch {
    // ignore storage errors
  }
}

function playSoftChime(state) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const freqMap = { in: 396, "hold-full": 440, out: 330, "hold-empty": 294 };
    osc.type = "sine";
    osc.frequency.setValueAtTime(freqMap[state] || 396, audioCtx.currentTime);

    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.045, audioCtx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.65);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.7);
  } catch {
    // ignore audio errors
  }
}

function pulseHaptic() {
  if (hapticEnabled && navigator.vibrate) {
    navigator.vibrate(14);
  }
}

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function setOrb(stateKey, durationSec) {
  const cfg = ORB_STATES[stateKey] || ORB_STATES.out;
  const layers = [
    [orbHalo, cfg.halo],
    [orbOuter, cfg.outer],
    [orbMid, cfg.mid],
    [orbCore, cfg.core]
  ];
  layers.forEach(([el, v]) => {
    el.style.transitionDuration = `${durationSec}s`;
    el.style.transform = `scale(${v.s})`;
    el.style.opacity = `${v.o}`;
  });
}

function setPhaseLabel(text) {
  phaseLabel.classList.add("fading");
  clearTimeout(labelTimeout);
  labelTimeout = setTimeout(() => {
    phaseLabel.textContent = text;
    phaseLabel.classList.remove("fading");
  }, 160);
}

function renderPhaseDots(count) {
  phaseDots.innerHTML = "";
  for (let i = 0; i < count; i += 1) {
    const dot = document.createElement("span");
    dot.className = "phase-dot";
    phaseDots.appendChild(dot);
  }
}

function highlightDot(idx) {
  const dots = phaseDots.querySelectorAll(".phase-dot");
  dots.forEach((d, i) => d.classList.toggle("active", i === idx));
}

function clearTimers() {
  clearTimeout(phaseTimeout);
  clearTimeout(labelTimeout);
  clearInterval(clockInterval);
  phaseTimeout = null;
  labelTimeout = null;
  clockInterval = null;
}

function updateClockDisplay() {
  if (selectedMinutes > 0) {
    const remaining = Math.max(0, selectedMinutes * 60 - elapsedSeconds);
    sessionClock.textContent = formatClock(remaining);
  } else {
    sessionClock.textContent = formatClock(elapsedSeconds);
  }
}

function finishTimedSession() {
  clearTimers();
  recordSession();
  setOrb("out", 0.6);
  completeSummary.textContent = `${activeTech.name} · ${selectedMinutes} min · ${cycleCount} cycles`;
  completeOverlay.classList.add("active");
}

function startClock() {
  clearInterval(clockInterval);
  clockInterval = setInterval(() => {
    if (isPaused || !activeTech) return;
    elapsedSeconds += 1;
    updateClockDisplay();
    if (selectedMinutes > 0 && elapsedSeconds >= selectedMinutes * 60) {
      finishTimedSession();
    }
  }, 1000);
}

function runPhase() {
  if (!activeTech || isPaused) return;
  clearTimeout(phaseTimeout);

  const phase = activeTech.phases[phaseIndex];
  pulseHaptic();
  playSoftChime(phase.state);

  setPhaseLabel(phase.label);
  highlightDot(phaseIndex);
  cycleLabel.textContent = `Cycle ${cycleCount}`;
  setOrb(phase.state, phase.duration);

  phaseTimeout = setTimeout(() => {
    if (isPaused || !activeTech) return;
    phaseIndex += 1;
    if (phaseIndex >= activeTech.phases.length) {
      phaseIndex = 0;
      cycleCount += 1;
    }
    runPhase();
  }, phase.duration * 1000);
}

function startSession(techKey) {
  const tech = TECHNIQUES[techKey];
  if (!tech) return;

  activeTech = tech;
  phaseIndex = 0;
  cycleCount = 1;
  elapsedSeconds = 0;
  isPaused = false;

  rootEl.style.setProperty("--accent-rgb", tech.rgb);
  sessionTitle.textContent = tech.name;
  cycleLabel.textContent = "Cycle 1";
  updateClockDisplay();
  renderPhaseDots(tech.phases.length);
  highlightDot(-1);

  pauseIcon.classList.remove("hidden");
  playIcon.classList.add("hidden");
  completeOverlay.classList.remove("active");

  setOrb("out", 0.3);
  phaseLabel.classList.remove("fading");
  phaseLabel.textContent = "Get Ready";

  homeView.classList.remove("active");
  sessionView.classList.add("active");

  // Push browser history state so Android hardware Back button returns to Home
  if (window.location.hash !== "#session") {
    window.history.pushState({ view: "session" }, "", "#session");
  }

  phaseTimeout = setTimeout(() => {
    if (!activeTech || isPaused) return;
    startClock();
    runPhase();
  }, 750);
}

function closeSessionUI() {
  const hadCycles = activeTech && elapsedSeconds >= 15 && !completeOverlay.classList.contains("active");
  if (hadCycles) {
    recordSession();
  }

  clearTimers();
  activeTech = null;
  isPaused = false;

  completeOverlay.classList.remove("active");
  setOrb("out", 0.35);

  sessionView.classList.remove("active");
  homeView.classList.add("active");
  rootEl.style.setProperty("--accent-rgb", "56, 189, 248");
}

function requestExitSession() {
  if (window.location.hash === "#session") {
    window.history.back();
  } else {
    closeSessionUI();
  }
}

// Handle Android hardware Back button via History API popstate
window.addEventListener("popstate", () => {
  if (activeTech !== null || sessionView.classList.contains("active")) {
    closeSessionUI();
  }
});

// Duration selector
document.querySelectorAll(".dur-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".dur-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedMinutes = Number(btn.dataset.min);
  });
});

// Technique cards
document.querySelectorAll(".tech-card").forEach((card) => {
  card.addEventListener("click", () => startSession(card.dataset.tech));
});

// Controls
backBtn.addEventListener("click", requestExitSession);
doneBtn.addEventListener("click", requestExitSession);

pauseBtn.addEventListener("click", () => {
  if (!activeTech) return;
  isPaused = !isPaused;
  pauseIcon.classList.toggle("hidden", isPaused);
  playIcon.classList.toggle("hidden", !isPaused);

  if (isPaused) {
    clearTimeout(phaseTimeout);
    setPhaseLabel("Paused");
    setOrb("out", 0.5);
  } else {
    runPhase();
  }
});

soundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundBtn.classList.toggle("active", soundEnabled);
  if (soundEnabled) playSoftChime("in");
});

hapticBtn.addEventListener("click", () => {
  hapticEnabled = !hapticEnabled;
  hapticBtn.classList.toggle("active", hapticEnabled);
  if (hapticEnabled) pulseHaptic();
});

updateStatsUI();
