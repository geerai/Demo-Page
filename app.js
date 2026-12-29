"use strict";

const { demos, clip } = window.performances;
const $ = selector => document.querySelector(selector);
const melody = "melody", chord = "chord", piano = "piano";
const condition = {MELODY: melody, CHORD_GUIDE: chord};
const generated = {GENERATED_PIANO: piano};
const full = {...condition, ...generated};
const example = {CHORD_CONDITION: chord, MELODY_CONDITION: melody, PIANO_TARGET: piano};
let audio;
let pianoWave;
let active;
let selected = 0;
let mode = "generated";

function clock(time) {
  return Math.floor(time / 60) + ":" + String(Math.floor(time % 60)).padStart(2, "0");
}

// The three players share one audio clock. Each run has its own gain so that
// switching a track or seeking also silences notes already scheduled ahead.
function sound(bus, note, role, offset, velocity) {
  const [, length, pitch] = note;
  const start = audio.currentTime + Math.max(0, -offset);
  const duration = length - Math.max(0, offset);
  if (duration <= 0) return;
  const level = (role === chord ? .029 : role === melody ? .085 : .059) * velocity / 100;
  const gain = audio.createGain();
  gain.connect(bus);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level, start + Math.min(.009, duration / 3));
  gain.gain.exponentialRampToValueAtTime(level * .33, start + duration * .88);
  gain.gain.linearRampToValueAtTime(0, start + duration);
  const osc = audio.createOscillator();
  if (role === chord) {
    osc.type = "sine";
  } else {
    pianoWave ||= audio.createPeriodicWave(new Float32Array(9),
      new Float32Array([0, 1, .42, .23, .09, .075, .04, .026, .012]));
    osc.setPeriodicWave(pianoWave);
  }
  osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
  osc.connect(gain);
  osc.start(start);
  osc.stop(start + duration);
}

function makePlayer(host, label, onProgress = () => {}) {
  host.innerHTML = `
    <div class="controls">
      <button type="button" class="play"></button>
      <time>0:00</time>
      <input type="range" min="0" step="0.001" value="0" aria-label="Seek ${label}">
      <time class="end"></time>
    </div>
    <div class="roll" aria-label="${label} piano roll" role="img">
      <svg preserveAspectRatio="none" aria-hidden="true"></svg><i class="cursor"></i>
    </div>
    <small role="alert"></small>`;
  const button = host.querySelector(".play");
  const range = host.querySelector("input");
  const time = host.querySelector("time");
  const svg = host.querySelector("svg");
  const cursor = host.querySelector(".cursor");
  const error = host.querySelector('[role="alert"]');
  let song, events, span, position = 0, origin = 0, next, bus, timer, frame;
  let pending = false, seeking = false;

  function display(t) {
    position = Math.max(0, Math.min(t, song.duration));
    range.value = position;
    time.textContent = clock(position);
    const left = Math.min(Math.max(0,position - span * .23), song.duration - span);
    svg.setAttribute("viewBox", `${left} 0 ${span} 100`);
    cursor.style.left = (position - left) / span * 100 + "%";
    onProgress(position);
  }

  function updateButton() {
    const action = bus ? "Pause" : position >= song.duration ? "Replay" : "Play";
    button.textContent = action;
    button.setAttribute("aria-label", action + " " + label);
  }

  function pause() {
    pending = false;
    seeking = false;
    if (bus) {
      bus.disconnect();
      bus = null;
      clearInterval(timer);
      cancelAnimationFrame(frame);
      display(audio.currentTime - origin);
    }
    if (active === api) active = null;
    updateButton();
  }

  function schedule() {
    const now = audio.currentTime - origin;
    while (next < events.length && events[next].note[0] <= now + .32) {
      const {note,role} = events[next++];
      const velocity = song !== clip && role === piano && !host.classList.contains("mix")
        ? song.soloVelocity : note[3];
      sound(bus, note, role, now - note[0], velocity);
    }
  }

  function tick() {
    display(audio.currentTime - origin);
    if (position >= song.duration) {
      pause();
      display(song.duration);
      updateButton();
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  async function start() {
    if (active) active.pause();
    active = api;
    pending = true;
    error.textContent = "";
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      await audio.resume();
      if (!pending || active !== api) return;
      pending = false;
      if (position >= song.duration) display(0);
      bus = audio.createGain();
      bus.connect(audio.destination);
      origin = audio.currentTime - position;
      next = events.findIndex(e => e.note[0] + e.note[1] > position);
      if (next < 0) next = events.length;
      schedule();
      timer = setInterval(schedule, 70);
      updateButton();
      tick();
    } catch {
      pause();
      error.textContent = "Playback could not start. Enable audio and press Play again.";
    }
  }

  function load(songData, roles, keepTime = false) {
    const resume = keepTime && (bus || pending);
    if (song) pause();
    song = songData;
    range.max = song.duration;
    host.querySelector(".end").textContent = clock(song.duration);
    host.classList.toggle("mix", Object.keys(roles).length > 1);
    events = Object.entries(roles).flatMap(([track,role]) =>
      song.tracks[track].map(note => ({note,role}))
    ).sort((a,b) => a.note[0] - b.note[0]);
    const pitches = Object.values(song.tracks).flat().map(n => n[2]);
    const low = Math.min(...pitches) - 2;
    const high = Math.max(...pitches) + 2;
    const step = 100 / (high - low);
    const bar = 240 / song.tempo;
    span = Math.min(song.duration, 6 * bar);
    let markup = "";
    for (let i = 0; i * bar < song.duration; i++) {
      markup += `<line x1="${i*bar}" x2="${i*bar}" y1="0" y2="100" vector-effect="non-scaling-stroke"/>`;
    }
    for (const {note:[at,duration,pitch],role} of events) {
      markup += `<rect class="${role}" x="${at}" y="${(high-pitch)*step}" width="${Math.max(.035,duration)}" height="${Math.max(1.45,step*.89)}"/>`;
    }
    svg.innerHTML = markup;
    display(keepTime ? position : 0);
    updateButton();
    if (resume) start();
  }

  button.onclick = () => bus || pending ? pause() : start();
  range.oninput = () => {
    const target = Number(range.value);
    if (bus || pending) {
      pause();
      seeking = true;
    }
    display(target);
    updateButton();
  };
  range.onchange = () => {
    if (seeking) start();
    seeking = false;
  };
  const api = {load, pause};
  return api;
}

const leftPlayer = makePlayer($("#condition-player"), "condition");
const rightPlayer = makePlayer($("#output-player"), "piano output");

function setMode(nextMode, keepTime) {
  mode = nextMode;
  document.querySelectorAll(".modes button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  });
  const song = demos[selected];
  rightPlayer.load(song, mode === "combined" ? full : generated, keepTime);
  const file = mode === "combined" ? "combined.mid" : "generated-piano.mid";
  const download = $("#download-current");
  download.href = `assets/midi-key-chord-step2000/${song.folder}/${file}`;
  download.download = song.folder + "-" + file;
}

function selectSong(index) {
  selected = index;
  const song = demos[index];
  document.querySelectorAll(".sample-tab").forEach((button,i) => {
    button.setAttribute("aria-pressed", String(i === index));
  });
  $("#sample-title").textContent = "Song " + song.id;
  $("#tempo").textContent = song.tempo + " BPM";
  $("#meter").textContent = song.meter;
  leftPlayer.load(song, condition);
  setMode(mode, false);
}

demos.forEach((song,index) => {
  const button = document.createElement("button");
  button.className = "sample-tab";
  button.type = "button";
  button.textContent = "Demo " + String(index + 1).padStart(2,"0");
  button.onclick = () => selectSong(index);
  $("#sample-tabs").append(button);
});

document.querySelectorAll(".modes button").forEach(button => {
  button.onclick = () => setMode(button.dataset.mode, true);
});
selectSong(0);

// Each group holds a musical onset and an exclusive index in the original stream.
// The two parts share the MIDI clock, but the serialized order is condition first.
const sequence = $("#sequence");
const complete = $("#tokens");
const parts = ["condition", "piano"].map((name,index) => {
  const start = index ? clip.split : 0;
  const limit = index ? clip.tokens.length : clip.split;
  const stream = $("#" + name + "-stream");
  let end = start;
  const events = clip.groups[index].map(([tick,until]) => {
    const row = document.createElement("div");
    row.textContent = clip.tokens.slice(end,until).join(" ");
    end = until;
    return {tick,until,row};
  });
  const count = $("#" + name + "-count");
  let visible = 0;
  return tick => {
    let next = visible;
    while (next < events.length && events[next].tick <= tick) next++;
    while (next > 0 && events[next-1].tick > tick) next--;
    if (visible === next && count.textContent) return;
    if (visible) events[visible-1].row.classList.remove("current");
    while (visible > next) events[--visible].row.remove();
    while (visible < next) stream.append(events[visible++].row);
    if (visible) events[visible-1].row.classList.add("current");
    count.textContent = (visible ? events[visible-1].until - start : 0) + " / " + (limit - start);
    stream.scrollTop = stream.scrollHeight;
  };
});

let finished = false;
const streams = $("#streams");
sequence.ontoggle = () => { streams.hidden = sequence.open && finished; };
$("#total-count").textContent = clip.tokens.length + " tokens";
complete.textContent = clip.tokens.join(" ");
function followTokens(seconds) {
  const tick = seconds === 0 ? -1 : Math.floor(seconds * clip.grid * clip.tempo / 60 + .00001);
  parts.forEach(update => update(tick));
  if (seconds === clip.duration && !finished) {
    streams.hidden = true;
    sequence.open = true;
    complete.scrollTop = 0;
    finished = true;
  } else if (seconds < clip.duration && finished) {
    finished = false;
    streams.hidden = false;
    sequence.open = false;
  }
}

makePlayer($("#clip-player"), "tokenization example", followTokens).load(clip, example);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) active?.pause();
});
