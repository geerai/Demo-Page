const samples = [
  [1, "156", "002", 20261016, 120, 28, 17, 127, 373, 355, 41, 80, 3],
  [2, "745", "002", 20261017, 100, 32, 32, 109, 312, 313, 38, 74, 1],
  [3, "664", "002", 20261018, 134, 32, 18, 161, 339, 315, 37, 68, 1],
  [4, "487", "000", 20261019, 120, 27, 23, 110, 374, 361, 39, 74, 2],
  [5, "704", "003", 20261020, 100, 29, 27, 110, 200, 297, 32, 68, 3],
  [6, "300", "002", 20261021, 120, 21, 18, 163, 373, 349, 40, 73, 1],
  [7, "500", "000", 20261022, 120, 32, 24, 112, 378, 362, 35, 71, 3],
  [8, "196", "001", 20261023, 120, 28, 23, 136, 208, 318, 39, 70, 2],
  [9, "126", "002", 20261024, 120, 29, 22, 123, 358, 348, 37, 67, 2],
  [10, "763", "001", 20261025, 100, 26, 26, 106, 397, 380, 40, 72, 3]
].map(([
  number, song, window, seed, tempo, expectedBars, generatedBars,
  melodyNotes, pianoNotes, referenceNotes, pitchMin, pitchMax, grammarErrors
]) => ({
  number,
  song,
  window,
  seed,
  tempo,
  expectedBars,
  generatedBars,
  melodyNotes,
  pianoNotes,
  referenceNotes,
  pitchMin,
  pitchMax,
  grammarErrors,
  folder: `${String(number).padStart(2, "0")}_pop909-cl_${song}_window-${window}`
}));

const modeFiles = {
  melody: ["Given melody", "condition-melody.mid"],
  chords: ["Chord guide", "condition-chords.mid"],
  reference: ["Reference piano", "reference-piano.mid"],
  generated: ["Generated piano", "generated-piano.mid"],
  combined: ["Condition + generated", "combined.mid"]
};

const colors = ["#2e6fd0", "#ca8b34", "#7b63ae", "#4f9b8d", "#b76454"];
const assetRoot = "assets/midi-key-chord-step2000";
let selectedSample = 0;
let selectedMode = "combined";

const tabHost = document.querySelector("#sample-tabs");
const player = document.querySelector("#midi-player");
const visualizer = document.querySelector("#midi-visualizer");
const visualizerShell = document.querySelector("#visualizer-shell");

samples.forEach((sample, index) => {
  const button = document.createElement("button");
  button.className = "sample-tab";
  button.type = "button";
  button.role = "tab";
  button.textContent = `Demo ${String(sample.number).padStart(2, "0")}`;
  button.style.setProperty("--dot", colors[index % colors.length]);
  button.addEventListener("click", () => {
    selectedSample = index;
    render();
  });
  tabHost.appendChild(button);
});

document.querySelectorAll(".mode-tab").forEach(button => {
  button.addEventListener("click", () => {
    selectedMode = button.dataset.mode;
    render();
  });
});

function midiPath(sample, mode) {
  return `${assetRoot}/${sample.folder}/${modeFiles[mode][1]}`;
}

function stat(label, value) {
  return `<span class="stat"><b>${label}</b>${value}</span>`;
}

function render() {
  const sample = samples[selectedSample];

  document.querySelectorAll("#sample-tabs .sample-tab").forEach((button, index) => {
    button.setAttribute("aria-selected", String(index === selectedSample));
  });

  document.querySelectorAll(".mode-tab").forEach(button => {
    button.setAttribute("aria-selected", String(button.dataset.mode === selectedMode));
  });

  document.querySelector("#sample-kicker").textContent =
    `ARRANGEMENT DEMO ${String(sample.number).padStart(2, "0")}`;
  document.querySelector("#sample-title").textContent = `Song ${sample.song} · Window ${sample.window}`;
  document.querySelector("#stats").innerHTML = [
    stat("TEMPO", `${sample.tempo} BPM`),
    stat("METER", "4/4"),
    stat("MELODY", `${sample.expectedBars} bars · ${sample.melodyNotes} notes`),
    stat("GENERATED", `${sample.generatedBars}/${sample.expectedBars} bars · ${sample.pianoNotes} notes`),
    stat("REFERENCE", `${sample.referenceNotes} notes`),
    stat("PITCH", `${sample.pitchMin}–${sample.pitchMax}`),
    stat("SEED", sample.seed),
    stat("GRAMMAR", `${sample.grammarErrors} ${sample.grammarErrors === 1 ? "error" : "errors"}`)
  ].join("");

  const path = midiPath(sample, selectedMode);
  player.src = path;
  visualizer.src = path;
  visualizerShell.dataset.mode = selectedMode;
  document.querySelector("#player-title").textContent = modeFiles[selectedMode][0];

  const download = document.querySelector("#download-current");
  download.href = path;
  download.download = `${sample.folder}-${modeFiles[selectedMode][1]}`;
}

document.querySelector(".placeholder-link")?.addEventListener("click", event => {
  event.preventDefault();
});

render();
