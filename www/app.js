const TECHNIQUES = {
  box: {
    name: "Box Breathing",
    phases: [
      { label: "Breathe In", duration: 4, scale: 1.0, halo: 1.15, opacity: 0.95 },
      { label: "Hold", duration: 4, scale: 1.0, halo: 1.15, opacity: 0.85 },
      { label: "Breathe Out", duration: 4, scale: 0.18, halo: 0.25, opacity: 0.35 },
      { label: "Hold", duration: 4, scale: 0.18, halo: 0.25, opacity: 0.3 }
    ]
  },
  relax: {
    name: "4-7-8 Calm",
    phases: [
      { label: "Breathe In", duration: 4, scale: 1.0, halo: 1.15, opacity: 0.95 },
      { label: "Hold", duration: 7, scale: 1.0, halo: 1.15, opacity: 0.85 },
      { label: "Breathe Out", duration: 8, scale: 0.18, halo: 0.25, opacity: 0.35 }
    ]
  },
  wimhof: {
    name: "Wim Hof",
    phases: [
      { label: "Breathe In", duration: 2, scale: 1.05, halo: 1.2, opacity: 1.0 },
      { label: "Let Go", duration: 1.5, scale: 0.22, halo: 0.3, opacity: 0.4 }
    ]
  }
};

const homeView = document.getElementById("home-view");
const sessionView = document.getElementById("session-view");
const sessionTitle = document.getElementById("session-title");
const breathOrb = document.getElementById("breath-orb");
const breathHalo = document.getElementById("breath-halo");
const phaseLabel = document.getElementById("phase-label");
const cycleLabel = document.getElementById("cycle-label");
const backBtn = document.getElementById("back-btn");
const hapticBtn = document.getElementById("haptic-btn");

let activeTech = null;
let phaseIndex = 0;
let cycleCount = 1;
let phaseTimeout = null;
let labelTimeout = null;
let hapticEnabled = true;

function pulseHaptic() {
  if (hapticEnabled && navigator.vibrate) {
    navigator.vibrate(14);
  }
}

function clearTimers() {
  clearTimeout(phaseTimeout);
  clearTimeout(labelTimeout);
  phaseTimeout = null;
  labelTimeout = null;
}

function setLabelSmooth(text) {
  phaseLabel.classList.remove("visible");
  clearTimeout(labelTimeout);
  labelTimeout = setTimeout(() => {
    phaseLabel.textContent = text;
    phaseLabel.classList.add("visible");
  }, 180);
}

function runPhase() {
  if (!activeTech) return;
  clearTimeout(phaseTimeout);

  const phase = activeTech.phases[phaseIndex];
  pulseHaptic();

  setLabelSmooth(phase.label);
  cycleLabel.textContent = `Cycle ${cycleCount}`;

  breathOrb.style.transitionDuration = `${phase.duration}s`;
  breathOrb.style.transform = `scale(${phase.scale})`;

  breathHalo.style.transitionDuration = `${phase.duration}s`;
  breathHalo.style.transform = `scale(${phase.halo})`;
  breathHalo.style.opacity = `${phase.opacity}`;

  phaseTimeout = setTimeout(() => {
    phaseIndex += 1;
    if (phaseIndex >= activeTech.phases.length) {
      phaseIndex = 0;
      cycleCount += 1;
    }
    runPhase();
  }, phase.duration * 1000);
}

function startSession(techKey) {
  activeTech = TECHNIQUES[techKey];
  if (!activeTech) return;

  phaseIndex = 0;
  cycleCount = 1;
  sessionTitle.textContent = activeTech.name;
  cycleLabel.textContent = "Cycle 1";

  breathOrb.style.transitionDuration = "0.35s";
  breathOrb.style.transform = "scale(0.18)";
  breathHalo.style.transitionDuration = "0.35s";
  breathHalo.style.transform = "scale(0.25)";
  breathHalo.style.opacity = "0.35";

  phaseLabel.classList.remove("visible");
  phaseLabel.textContent = "";

  homeView.classList.remove("active");
  sessionView.classList.add("active");

  phaseTimeout = setTimeout(runPhase, 600);
}

function stopSession() {
  clearTimers();
  activeTech = null;

  phaseLabel.classList.remove("visible");
  breathOrb.style.transitionDuration = "0.4s";
  breathOrb.style.transform = "scale(0.18)";
  breathHalo.style.transitionDuration = "0.4s";
  breathHalo.style.transform = "scale(0.25)";
  breathHalo.style.opacity = "0.3";

  sessionView.classList.remove("active");
  homeView.classList.add("active");
}

document.querySelectorAll(".tech-card").forEach((card) => {
  card.addEventListener("click", () => startSession(card.dataset.tech));
});

backBtn.addEventListener("click", stopSession);

hapticBtn.addEventListener("click", () => {
  hapticEnabled = !hapticEnabled;
  hapticBtn.classList.toggle("active", hapticEnabled);
  if (hapticEnabled) pulseHaptic();
});
