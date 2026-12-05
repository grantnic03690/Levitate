const TECHNIQUES = {
  box: {
    name: "Box Breathing",
    phases: [
      { label: "Breathe In", duration: 4, scale: 2.85 },
      { label: "Hold", duration: 4, scale: 2.85 },
      { label: "Breathe Out", duration: 4, scale: 1.0 },
      { label: "Hold", duration: 4, scale: 1.0 }
    ]
  },
  relax: {
    name: "4-7-8 Calm",
    phases: [
      { label: "Breathe In", duration: 4, scale: 2.85 },
      { label: "Hold", duration: 7, scale: 2.85 },
      { label: "Breathe Out", duration: 8, scale: 1.0 }
    ]
  },
  wimhof: {
    name: "Wim Hof Rhythm",
    phases: [
      { label: "Breathe In", duration: 2, scale: 2.9 },
      { label: "Let Go", duration: 1.5, scale: 1.05 }
    ]
  }
};

const homeView = document.getElementById("home-view");
const sessionView = document.getElementById("session-view");
const sessionTitle = document.getElementById("session-title");
const breathCircle = document.getElementById("breath-circle");
const phaseLabel = document.getElementById("phase-label");
const timerLabel = document.getElementById("timer-label");
const cycleLabel = document.getElementById("cycle-label");
const backBtn = document.getElementById("back-btn");
const hapticBtn = document.getElementById("haptic-btn");

let activeTech = null;
let phaseIndex = 0;
let cycleCount = 1;
let countdownInterval = null;
let phaseTimeout = null;
let hapticEnabled = true;

function pulseHaptic() {
  if (hapticEnabled && navigator.vibrate) {
    navigator.vibrate(18);
  }
}

function clearTimers() {
  clearInterval(countdownInterval);
  clearTimeout(phaseTimeout);
  countdownInterval = null;
  phaseTimeout = null;
}

function runPhase() {
  if (!activeTech) return;
  clearTimers();

  const phase = activeTech.phases[phaseIndex];
  const durationMs = phase.duration * 1000;

  pulseHaptic();
  phaseLabel.textContent = phase.label;
  cycleLabel.textContent = `Cycle ${cycleCount}`;

  breathCircle.style.transitionDuration = `${phase.duration}s`;
  breathCircle.style.transform = `scale(${phase.scale})`;

  let remaining = Math.ceil(phase.duration);
  timerLabel.textContent = `${remaining}s`;

  countdownInterval = setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      timerLabel.textContent = `${remaining}s`;
    } else {
      timerLabel.textContent = "";
    }
  }, 1000);

  phaseTimeout = setTimeout(() => {
    phaseIndex += 1;
    if (phaseIndex >= activeTech.phases.length) {
      phaseIndex = 0;
      cycleCount += 1;
    }
    runPhase();
  }, durationMs);
}

function startSession(techKey) {
  activeTech = TECHNIQUES[techKey];
  if (!activeTech) return;

  phaseIndex = 0;
  cycleCount = 1;
  sessionTitle.textContent = activeTech.name;

  homeView.classList.remove("active");
  sessionView.classList.add("active");

  breathCircle.style.transitionDuration = "0.2s";
  breathCircle.style.transform = "scale(1)";
  phaseLabel.textContent = "Get Ready";
  timerLabel.textContent = "";
  cycleLabel.textContent = "Cycle 1";

  phaseTimeout = setTimeout(runPhase, 700);
}

function stopSession() {
  clearTimers();
  activeTech = null;

  breathCircle.style.transitionDuration = "0.4s";
  breathCircle.style.transform = "scale(1)";
  phaseLabel.textContent = "Ready";
  timerLabel.textContent = "";

  sessionView.classList.remove("active");
  homeView.classList.add("active");
}

document.querySelectorAll(".tech-card").forEach((card) => {
  card.addEventListener("click", () => {
    startSession(card.dataset.tech);
  });
});

backBtn.addEventListener("click", stopSession);

hapticBtn.addEventListener("click", () => {
  hapticEnabled = !hapticEnabled;
  hapticBtn.textContent = hapticEnabled ? "Vibe: On" : "Vibe: Off";
  hapticBtn.classList.toggle("active-haptic", hapticEnabled);
});

