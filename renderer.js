const container = document.getElementById('button-matrix');
const tooltip = document.getElementById('tooltip');
const infoBar = document.getElementById('info-bar');
const octaveLabel = document.getElementById('octave-label');
const octaveDownBtn = document.getElementById('octave-down');
const octaveUpBtn = document.getElementById('octave-up');

const COLS = 12;
const TOTAL_ROWS = 8;
const VISIBLE_ROWS = 4;
const CHROMATIC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const A4_FREQ = 440;
const A4_MIDI = 69;
const DEFAULT_VOL = 0.4;
const VOL_STEP = 0.05;

const notes = [];
for (let midi = 21; midi <= 116; midi++) {
  const freq = A4_FREQ * Math.pow(2, (midi - A4_MIDI) / 12);
  const octave = Math.floor(midi / 12) - 1;
  const noteName = CHROMATIC[midi % 12];
  notes.push({ label: `${noteName}${octave}`, freq });
}

container.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;

const audioCtx = new AudioContext();
const activeTones = {};
let hoveredActiveIndex = null;
let octaveStart = 2; // default: A2–G#6 (middle range)
const allButtons = [];
const mobileQuery = window.matchMedia('(max-width: 768px)');

function updateOctaveLabel() {
  const first = octaveStart * COLS;
  const last = (octaveStart + VISIBLE_ROWS) * COLS - 1;
  octaveLabel.textContent = `${notes[first].label} – ${notes[last].label}`;
  octaveDownBtn.disabled = octaveStart === 0;
  octaveUpBtn.disabled = octaveStart === TOTAL_ROWS - VISIBLE_ROWS;
}

function applyOctaveRange() {
  if (!mobileQuery.matches) {
    allButtons.forEach(btn => (btn.style.display = ''));
    return;
  }
  const start = octaveStart * COLS;
  const end = (octaveStart + VISIBLE_ROWS) * COLS;
  allButtons.forEach((btn, i) => {
    btn.style.display = i >= start && i < end ? '' : 'none';
  });
  updateOctaveLabel();
}

mobileQuery.addEventListener('change', applyOctaveRange);

octaveDownBtn.addEventListener('click', () => {
  if (octaveStart > 0) { octaveStart--; applyOctaveRange(); }
});

octaveUpBtn.addEventListener('click', () => {
  if (octaveStart < TOTAL_ROWS - VISIBLE_ROWS) { octaveStart++; applyOctaveRange(); }
});

function updateTooltip(i) {
  const note = notes[i];
  const tone = activeTones[i];
  tooltip.textContent = tone
    ? `${note.label} — ${note.freq.toFixed(2)} Hz — Vol: ${Math.round(tone.vol * 100)}%`
    : `${note.label} — ${note.freq.toFixed(2)} Hz`;
}

function updateInfoBar(i) {
  const note = notes[i];
  infoBar.textContent = `${note.label} — ${note.freq.toFixed(1)} Hz`;
}

window.addEventListener('keydown', (e) => {
  if (hoveredActiveIndex === null) return;
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  e.preventDefault();
  const tone = activeTones[hoveredActiveIndex];
  if (!tone) return;
  tone.vol = Math.min(1, Math.max(0, tone.vol + (e.key === 'ArrowUp' ? VOL_STEP : -VOL_STEP)));
  tone.gain.gain.setTargetAtTime(tone.vol, audioCtx.currentTime, 0.01);
  updateTooltip(hoveredActiveIndex);
});

notes.forEach((note, i) => {
  const btn = document.createElement('button');

  const nameEl = document.createElement('div');
  nameEl.className = 'note-name';
  nameEl.textContent = note.label;

  const freqEl = document.createElement('div');
  freqEl.className = 'note-freq';
  freqEl.textContent = `${note.freq.toFixed(1)} Hz`;

  btn.appendChild(nameEl);
  btn.appendChild(freqEl);

  btn.addEventListener('click', () => {
    if (activeTones[i]) {
      activeTones[i].osc.stop();
      activeTones[i].gain.disconnect();
      activeTones[i].osc.disconnect();
      delete activeTones[i];
      btn.classList.remove('running');
      if (hoveredActiveIndex === i) hoveredActiveIndex = null;
    } else {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = note.freq;
      gain.gain.value = DEFAULT_VOL;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      activeTones[i] = { osc, gain, vol: DEFAULT_VOL };
      btn.classList.add('running');
    }
    updateInfoBar(i);
  });

  btn.addEventListener('mouseenter', () => {
    if (activeTones[i]) hoveredActiveIndex = i;
    updateTooltip(i);
    tooltip.classList.remove('hidden');
    tooltip.classList.add('visible');
  });

  btn.addEventListener('mouseleave', () => {
    if (hoveredActiveIndex === i) hoveredActiveIndex = null;
    tooltip.classList.remove('visible');
    tooltip.classList.add('hidden');
  });

  btn.addEventListener('mousemove', (e) => {
    tooltip.style.top = `${e.clientY + 15}px`;
    tooltip.style.left = `${e.clientX + 15}px`;
  });

  container.appendChild(btn);
  allButtons.push(btn);
});

applyOctaveRange();
