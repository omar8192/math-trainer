// Math Trainer - Addisjon, subtraksjon og ganging

const startPanel  = document.getElementById('start');
const selectPanel = document.getElementById('select');
const playPanel   = document.getElementById('play');
const resultPanel = document.getElementById('result');
const sheetPanel  = document.getElementById('sheet');

const levelsBox = document.getElementById('levels');
const stopBtn  = document.getElementById('stopBtn');

const selectTitle = document.getElementById('selectTitle');
const pairGrid    = document.getElementById('pairGrid');
const selCount    = document.getElementById('selCount');
const allBtn      = document.getElementById('allBtn');
const noneBtn     = document.getElementById('noneBtn');
const easyBtn     = document.getElementById('easyBtn');
const prevBtn     = document.getElementById('prevBtn');
const groupBtn    = document.getElementById('groupBtn');
const playSelectedBtn = document.getElementById('playSelectedBtn');
const makeSheetBtn = document.getElementById('makeSheetBtn');
const backBtn     = document.getElementById('backBtn');

// Oppgaveark (skriv av i boka)
const worksheetBtn  = document.getElementById('worksheetBtn');
const sheetList     = document.getElementById('sheetList');
const sheetCountEl  = document.getElementById('sheetCount');
const sheetTitle    = document.getElementById('sheetTitle');
const newSheetBtn   = document.getElementById('newSheetBtn');
const printSheetBtn = document.getElementById('printSheetBtn');
const sheetBackBtn  = document.getElementById('sheetBackBtn');
const sheetHomeBtn  = document.getElementById('sheetHomeBtn');
const againBtn    = document.getElementById('againBtn');
const practiceBtn = document.getElementById('practiceBtn');
const clearBtn    = document.getElementById('clearBtn');
const missedBox   = document.getElementById('missedBox');
const missedList  = document.getElementById('missedList');

const equationEl = document.getElementById('equation');
const typedShow  = document.getElementById('typedShow');
const answerEl   = document.getElementById('answer');
const feedbackEl = document.getElementById('feedback');
const timerbar   = document.getElementById('timerbar');
const keypad     = document.getElementById('keypad');
const modeBtn    = document.getElementById('modeBtn');

const correctEl     = document.getElementById('correct');
const wrongEl       = document.getElementById('wrong');
const sessionLeftEl = document.getElementById('sessionLeft');

let problems = [];   // kø med {a, b} som gjenstår
let current  = null; // gjeldende oppgave
let curLevel = null; // valgt nivå (for å bygge nye oppgaver)
let stats    = { correct: 0, wrong: 0, times: [] };
let missed   = new Map(); // oppgaver bommet på: nøkkel "a+b"/"a-b" -> {a, b}

// Regneart: 'add' = addisjon, 'sub' = subtraksjon, 'mul' = ganging
let op = localStorage.getItem('mathTrainerOp') || 'add';

const SYM    = { add: '+', sub: '−', mul: '×' }; // tegn som vises
const KEYCH  = { add: '+', sub: '-', mul: 'x' }; // tegn i lagringsnøkler
const OPNAME = { add: 'Addisjon', sub: 'Subtraksjon', mul: 'Ganging' };

// Nivåer. Addisjon bruker samme område for begge tall.
// Subtraksjon har eget område for hvert tall. Oppgaver med negativt svar
// er med, og vises med rødt i velg-skjermen.
// Ganging er gangetabellene 2 til 12, hver fra ×1 til ×10, i rekkefølge
// (2×1 ... 2×10, 3×1 ... 3×10, ..., 12×1 ... 12×10).
const LEVELS = {
  add: [
    { min: 2, max: 10 },
  ],
  sub: [
    { aMin: 2, aMax: 9, bMin: 1, bMax: 10 },
  ],
  mul: [
    { aMin: 2, aMax: 12, bMin: 1, bMax: 10 },
  ],
};

function answerOf(p) {
  if (op === 'add') return p.a + p.b;
  if (op === 'mul') return p.a * p.b;
  return p.a - p.b;
}
function pairKey(p)  { return `${p.a}${KEYCH[op]}${p.b}`; }
function fmt(p)      { return `${p.a} ${SYM[op]} ${p.b}`; }
// Tall med pent minustegn (−8 i stedet for -8)
function fmtAns(n)   { return String(n).replace('-', '−'); }

// Tekst for et nivå, f.eks. "1+1 til 4+4", "2−1 til 9−10" eller "2×1 til 12×10"
function levelLabel(lvl, br) {
  const sep = br ? ' til<br>' : ' til ';
  if (op === 'add') return `${lvl.min}+${lvl.min}${sep}${lvl.max}+${lvl.max}`;
  const s = SYM[op];
  return `${lvl.aMin}${s}${lvl.bMin}${sep}${lvl.aMax}${s}${lvl.bMax}`;
}

function missedKey() {
  if (op === 'add') return 'mathTrainerMissed';
  if (op === 'mul') return 'mathTrainerMissedMul';
  return 'mathTrainerMissedSub';
}

// Last lagrede feil fra forrige gang
function loadMissed() {
  try {
    const saved = JSON.parse(localStorage.getItem(missedKey()) || '[]');
    missed = new Map(saved.map((p) => [pairKey(p), p]));
  } catch (e) {
    missed = new Map();
  }
}

// Lagre feilene så de blir liggende mellom økter
function saveMissed() {
  localStorage.setItem(missedKey(), JSON.stringify(Array.from(missed.values())));
}

// Inntastingsmodus: 'pad' = trykk på knapper (standard), 'type' = skrive i felt
let inputMode = localStorage.getItem('mathTrainerInputMode') || 'pad';

function updateModeBtn() {
  modeBtn.textContent =
    inputMode === 'pad' ? 'Inntasting: Knapper' : 'Inntasting: Skrive i felt';
}
updateModeBtn();

modeBtn.addEventListener('click', () => {
  inputMode = inputMode === 'pad' ? 'type' : 'pad';
  localStorage.setItem('mathTrainerInputMode', inputMode);
  updateModeBtn();
});

let limitMs    = 6000;
let timerId    = null;
let nextId     = null; // ventende bytte til neste spørsmål (setTimeout)
let questionStart = 0;

let sessionEnd  = 0;    // tidspunkt (ms) da økten er ferdig
let sessionId   = null; // intervall for nedtelling

// Bytt rekkefølge på tallene (3+2 -> 2+3). Gjelder bare addisjon:
// subtraksjon kan ikke byttes, og i ganging beholdes tabellformen (3×2 er
// en oppgave i 3-gangen og skal ikke bli 2×3).
// Vi snur om lag halvparten av de asymmetriske oppgavene i stedet for å
// avgjøre hver enkelt 50/50 tilfeldig – da står tallet omtrent like ofte
// til venstre som til høyre, og det blir ikke tilfeldigvis en overvekt.
function swapMaybe(list) {
  const out = list.map((p) => ({ a: p.a, b: p.b }));
  if (op !== 'add') return out;
  const swappable = shuffle(
    out.map((p, i) => (p.a !== p.b ? i : -1)).filter((i) => i >= 0)
  );
  for (let k = 0; k < Math.floor(swappable.length / 2); k++) {
    const p = out[swappable[k]];
    [p.a, p.b] = [p.b, p.a];
  }
  return out;
}

// Fisher-Yates-blanding
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Lengste rekke med samme førstetall etter hverandre
function longestRun(list) {
  let max = 0, run = 0, prev = null;
  list.forEach((p) => {
    run = p.a === prev ? run + 1 : 1;
    prev = p.a;
    if (run > max) max = run;
  });
  return max;
}

// Bygg én ferdig blandet runde: snu tallene og bland. Rekkefølgen er helt
// tilfeldig, men vi forkaster blandinger med tre like førstetall på rad
// (så du slipper "2+ ... 2+ ... 2+"). To like på rad er greit, og siden hver
// godkjente blanding er tilfeldig blir rundene forskjellige hver gang.
function orderedRound(pairs) {
  const base = swapMaybe(pairs);
  let best = shuffle(base.slice());
  let bestRun = longestRun(best);
  // Bland på nytt til vi får en runde uten tre like på rad. Sløyfa stopper med
  // en gang en god blanding er funnet – de fleste runder klarer det på få
  // forsøk. Det høye taket dekker bare de sjeldne settene der ett tall går
  // igjen i nesten alle oppgavene (f.eks. bare oppgaver med 2).
  for (let t = 0; t < 300 && bestRun >= 3; t++) {
    const cand = shuffle(base.slice());
    const run = longestRun(cand);
    if (run < bestRun) { best = cand; bestRun = run; }
  }
  return best;
}

// Unike oppgaver i et nivå
function uniquePairs(lvl) {
  const list = [];
  if (op === 'add') {
    // par (a <= b) - siden rekkefølgen byttes om uansett
    for (let a = lvl.min; a <= lvl.max; a++) {
      for (let b = a; b <= lvl.max; b++) {
        list.push({ a, b });
      }
    }
  } else {
    // subtraksjon/ganging: alle a-b / a×b i sortert rekkefølge.
    // For subtraksjon er også negative svar med.
    for (let a = lvl.aMin; a <= lvl.aMax; a++) {
      for (let b = lvl.bMin; b <= lvl.bMax; b++) {
        list.push({ a, b });
      }
    }
  }
  return list;
}

// Bygg full, blandet liste av oppgaver i nivået
function buildProblems(lvl) {
  return orderedRound(uniquePairs(lvl));
}

function show(panel) {
  startPanel.classList.add('hidden');
  selectPanel.classList.add('hidden');
  playPanel.classList.add('hidden');
  resultPanel.classList.add('hidden');
  sheetPanel.classList.add('hidden');
  panel.classList.remove('hidden');
}

// Ark-modus: når den er på, lager velg-skjermen et oppgaveark i stedet for å
// starte en øvingsøkt.
let worksheetMode = false;

function updateWorksheetBtn() {
  worksheetBtn.classList.toggle('on', worksheetMode);
  worksheetBtn.textContent = worksheetMode
    ? '📝 Oppgaveark: på (trykk for å slå av)'
    : '📝 Lag oppgaveark til boka';
  // gjør det tydelig hva neste steg er
  const heading = document.getElementById('levelHeading');
  heading.textContent = worksheetMode
    ? '👇 Velg nivå for å lage arket'
    : 'Velg nivå';
  heading.classList.toggle('hint', worksheetMode);
}

let customSet = null; // hvis satt: øv kun på disse oppgavene (valgte/feilene)

// --- Velg oppgaver for et nivå ---
let selLevel = null;
let selSelected = new Set(); // nøkler "a+b"/"a-b" som er valgt
let prevLevel = null; // nivået under det valgte (for "fjern nivået under")

function selStorageKey(lvl) {
  if (op === 'add') return `mathTrainerSel_${lvl.min}-${lvl.max}`;
  const pre = op === 'sub' ? 'mathTrainerSelSub' : 'mathTrainerSelMul';
  return `${pre}_${lvl.aMin}-${lvl.bMin}-${lvl.aMax}-${lvl.bMax}`;
}

function openSelect(lvl) {
  selLevel = lvl;
  curLevel = lvl;
  selectTitle.textContent = `Velg oppgaver (${levelLabel(lvl)})`;

  // finn nivået under og vis fjern-knappen for det
  const idx = LEVELS[op].indexOf(lvl);
  prevLevel = idx > 0 ? LEVELS[op][idx - 1] : null;
  if (prevLevel) {
    prevBtn.textContent = `Fjern ${levelLabel(prevLevel)}`;
    prevBtn.classList.remove('hidden');
  } else {
    prevBtn.classList.add('hidden');
  }

  const pairs = uniquePairs(lvl);
  // last lagret valg, ellers alle valgt som standard
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(selStorageKey(lvl)) || 'null');
  } catch (e) { saved = null; }

  if (Array.isArray(saved)) {
    selSelected = new Set(saved);
  } else {
    selSelected = new Set(pairs.map(pairKey));
  }

  // vis riktig hovedknapp: "Lag ark" i ark-modus, ellers "Start"
  playSelectedBtn.classList.toggle('hidden', worksheetMode);
  makeSheetBtn.classList.toggle('hidden', !worksheetMode);

  renderPairs(pairs);
  show(selectPanel);
}

let groupByAnswer = false; // vis oppgavene gruppert etter svaret sitt

// Lag én klikkbar oppgaverute
function makePairEl(p) {
  const key = pairKey(p);
  const el = document.createElement('div');
  // negativt svar vises med rødt
  el.className = 'pair' + (selSelected.has(key) ? ' on' : '')
    + (answerOf(p) < 0 ? ' neg' : '');
  el.textContent = fmt(p);
  el.addEventListener('click', () => {
    if (selSelected.has(key)) selSelected.delete(key);
    else selSelected.add(key);
    el.classList.toggle('on');
    saveSelection();
    updateSelCount();
  });
  return el;
}

// Velg hele gruppen hvis noen mangler, ellers fjern hele
function toggleGroup(groupPairs) {
  const allOn = groupPairs.every((p) => selSelected.has(pairKey(p)));
  groupPairs.forEach((p) => {
    if (allOn) selSelected.delete(pairKey(p));
    else selSelected.add(pairKey(p));
  });
  saveSelection();
  renderPairs(uniquePairs(selLevel));
}

function renderPairs(pairs) {
  pairGrid.innerHTML = '';
  if (groupByAnswer) {
    // samle oppgavene i grupper etter svar, og vis dem sortert
    const groups = new Map(); // svar -> liste med oppgaver
    pairs.forEach((p) => {
      const ans = answerOf(p);
      if (!groups.has(ans)) groups.set(ans, []);
      groups.get(ans).push(p);
    });
    Array.from(groups.keys()).sort((a, b) => a - b).forEach((ans) => {
      const groupPairs = groups.get(ans);
      // hopp over svar som bare kan lages på én måte (f.eks. 1+1 = 2)
      if (groupPairs.length < 2) return;
      const head = document.createElement('div');
      head.className = 'answerhead';
      head.textContent = `= ${fmtAns(ans)}`;
      head.title = 'Trykk for å velge/fjerne hele gruppen';
      head.addEventListener('click', () => toggleGroup(groupPairs));
      pairGrid.appendChild(head);
      groupPairs.forEach((p) => pairGrid.appendChild(makePairEl(p)));
    });
  } else {
    pairs.forEach((p) => pairGrid.appendChild(makePairEl(p)));
  }
  updateSelCount();
}

function updateSelCount() {
  selCount.textContent = selSelected.size;
  playSelectedBtn.disabled = selSelected.size === 0;
  makeSheetBtn.disabled = selSelected.size === 0;
}

function saveSelection() {
  localStorage.setItem(
    selStorageKey(selLevel),
    JSON.stringify(Array.from(selSelected))
  );
}

// gjør de valgte nøklene om til oppgaver {a, b}
function selectedPairs() {
  return Array.from(selSelected).map((key) => {
    const [a, b] = key.split(KEYCH[op]).map(Number);
    return { a, b };
  });
}

function startSelected() {
  if (selSelected.size === 0) return;
  customSet = selectedPairs();
  beginSession(orderedRound(customSet));
}

// --- Oppgaveark: lag en liste oppgaver du kan skrive av i boka ---
let sheetSource = []; // oppgavene arket bygges av (de valgte oppgavene)

// Antall oppgaver på arket (fra feltet, med grenser)
function sheetSize() {
  const n = parseInt(sheetCountEl.value, 10) || 12;
  return Math.min(40, Math.max(4, n));
}

// Bygg en liste med `count` oppgaver fra utvalget. Er utvalget mindre enn
// antallet, gjentas oppgavene – men jevnt fordelt, og aldri to like rett
// etter hverandre.
function buildSheet(pool, count) {
  if (pool.length === 0) return [];
  // unike oppgaver (i addisjon teller 2+7 og 7+2 som samme)
  const uniq = new Map();
  pool.forEach((p) => {
    const k = op === 'add'
      ? `${Math.min(p.a, p.b)}_${Math.max(p.a, p.b)}`
      : `${p.a}_${p.b}`;
    if (!uniq.has(k)) uniq.set(k, p);
  });
  const items = shuffle(Array.from(uniq.values())).map((p) => ({ p, n: 0 }));
  // fordel antallet så jevnt som mulig utover oppgavene
  for (let i = 0; i < count; i++) items[i % items.length].n++;

  // plasser alltid den det er flest igjen av som ikke er lik forrige oppgave,
  // så samme oppgave ikke havner rett etter hverandre
  const out = [];
  let prev = null;
  while (out.length < count) {
    let best = null;
    items.forEach((it) => {
      if (it.n === 0 || it === prev) return;
      if (!best || it.n > best.n) best = it;
    });
    if (!best) best = items.find((it) => it.n > 0); // bare forrige igjen
    best.n--;
    prev = best;
    out.push(best.p);
  }
  // tilfeldig orientering (2+7 / 7+2)
  return swapMaybe(out);
}

const SHEET_PER_ROW = 4; // oppgaver ved siden av hverandre på hver rad

function renderSheet() {
  sheetList.innerHTML = '';
  let row = null;
  buildSheet(sheetSource, sheetSize()).forEach((p, i) => {
    if (i % SHEET_PER_ROW === 0) {
      row = document.createElement('div');
      row.className = 'sheetrow';
      const num = document.createElement('span');
      num.className = 'rownum';
      num.textContent = `${i / SHEET_PER_ROW + 1}.`;
      row.appendChild(num);
      sheetList.appendChild(row);
    }
    const cell = document.createElement('span');
    cell.className = 'cell';
    cell.textContent = fmt(p);
    row.appendChild(cell);
  });
}

function openSheet() {
  if (selSelected.size === 0) return;
  sheetSource = selectedPairs();
  sheetTitle.textContent = `Oppgaveark – ${OPNAME[op]}`;
  renderSheet();
  show(sheetPanel);
}

// Start en økt der du kun øver på oppgavene du bommet på
function startPractice() {
  customSet = Array.from(missed.values());
  beginSession(orderedRound(customSet));
}

function beginSession(initialProblems) {
  // faller tilbake til feltenes standardverdier hvis de er tomme
  limitMs = (parseInt(document.getElementById('limit').value, 10) || 4) * 1000;
  const sessionMin = parseInt(document.getElementById('sessionMin').value, 10) || 1;

  problems = initialProblems;
  stats = { correct: 0, wrong: 0, times: [] };

  // minusknappen trengs bare i subtraksjon (svar kan bli negative)
  keypad.querySelector('.negkey').classList.toggle('hidden', op !== 'sub');

  // velg inntasting: kun den valgte metoden vises
  if (inputMode === 'pad') {
    keypad.classList.remove('hidden');   // vis tastaturet
    answerEl.classList.add('hidden');    // skjul skrivefeltet
    typedShow.classList.remove('hidden');
  } else {
    keypad.classList.add('hidden');      // skjul tastaturet
    answerEl.classList.remove('hidden'); // vis skrivefeltet
    answerEl.readOnly = false;
    typedShow.classList.add('hidden');
  }

  // start øktnedtelling
  sessionEnd = Date.now() + sessionMin * 60 * 1000;
  clearTimeout(nextId); // et gammelt spørsmålsbytte skal ikke inn i ny økt
  clearInterval(sessionId);
  updateSessionClock();
  sessionId = setInterval(updateSessionClock, 250);

  updateScore();
  show(playPanel);
  nextQuestion();
}

function updateSessionClock() {
  const left = Math.max(0, sessionEnd - Date.now());
  const totalSec = Math.ceil(left / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  sessionLeftEl.textContent = `${m}:${String(s).padStart(2, '0')}`;
  if (left <= 0) endGame();
}

function nextQuestion() {
  if (Date.now() >= sessionEnd) {
    endGame();
    return;
  }
  // gå aldri tom – bygg ny blandet runde hvis køen er brukt opp
  if (problems.length === 0) {
    problems = customSet
      ? orderedRound(customSet)
      : buildProblems(curLevel);
  }
  current = problems.shift();
  equationEl.textContent = `${fmt(current)} =`;
  answerEl.value = '';
  answerEl.disabled = false;
  typedShow.textContent = '';
  if (inputMode === 'type') answerEl.focus();
  feedbackEl.textContent = ' ';
  feedbackEl.className = 'feedback';
  updateScore();
  startTimer();
}

function startTimer() {
  clearInterval(timerId);
  questionStart = Date.now();
  timerbar.style.transition = 'none';
  timerbar.style.width = '100%';
  timerbar.style.background = '#43a047';

  timerId = setInterval(() => {
    const elapsed = Date.now() - questionStart;
    const pct = Math.max(0, 100 - (elapsed / limitMs) * 100);
    timerbar.style.transition = 'width 0.1s linear';
    timerbar.style.width = pct + '%';
    if (pct < 35) timerbar.style.background = '#e53935';
    else if (pct < 60) timerbar.style.background = '#fb8c00';

    if (elapsed >= limitMs) {
      timeUp();
    }
  }, 100);
}

function markMissed(p) {
  let q = p;
  if (op === 'add') {
    // normaliser så 3+2 og 2+3 blir samme oppgave (ingen dubletter)
    q = { a: Math.min(p.a, p.b), b: Math.max(p.a, p.b) };
  }
  missed.set(pairKey(q), q);
  saveMissed();
}

function timeUp() {
  clearInterval(timerId);
  stats.wrong++;
  markMissed(current);
  feedbackEl.textContent = `For sakte! ${fmt(current)} = ${fmtAns(answerOf(current))}`;
  feedbackEl.className = 'feedback bad';
  // legg oppgaven bakerst slik at den øves igjen
  problems.push(current);
  // lås inntastingen til neste spørsmål – ellers kan et sent svar telles
  // som riktig i tillegg, og et ekstra spørsmålsbytte hopper over en oppgave
  current = null;
  answerEl.disabled = true;
  nextId = setTimeout(nextQuestion, 1200);
}

function checkAnswer() {
  if (current === null) return;
  const val = answerEl.value.trim();
  if (val === '' || val === '-') return; // bare minus: fortsatt på vei

  const right    = answerOf(current);
  const rightStr = String(right);
  const given    = parseInt(val, 10);

  if (given === right) {
    clearInterval(timerId);
    const t = (Date.now() - questionStart) / 1000;
    stats.correct++;
    stats.times.push(t);
    feedbackEl.textContent = 'Riktig!';
    feedbackEl.className = 'feedback ok';
    current = null;
    nextId = setTimeout(nextQuestion, 350);
  } else if (val.length >= rightStr.length) {
    // like mange sifre som svaret, men feil -> låst som feil, ingen retting
    clearInterval(timerId);
    stats.wrong++;
    markMissed(current);
    feedbackEl.textContent = `Feil! ${fmt(current)} = ${fmtAns(right)}`;
    feedbackEl.className = 'feedback bad';
    answerEl.disabled = true;
    problems.push(current);
    current = null;
    nextId = setTimeout(nextQuestion, 1200);
  }
  // færre sifre enn svaret -> fortsatt mulig at de er på vei til riktig
}

function updateScore() {
  correctEl.textContent = stats.correct;
  wrongEl.textContent   = stats.wrong;
}

function endGame() {
  clearInterval(timerId);
  clearInterval(sessionId);
  clearTimeout(nextId); // ellers fortsetter spørsmålsbyttet bak resultatskjermen
  current = null;
  const avg = stats.times.length
    ? (stats.times.reduce((s, t) => s + t, 0) / stats.times.length).toFixed(1)
    : '0';
  document.getElementById('rCorrect').textContent = stats.correct;
  document.getElementById('rWrong').textContent   = stats.wrong;
  document.getElementById('rAvg').textContent     = avg;

  renderMissed();
  show(resultPanel);
}

// Tegn feillista på nytt (med ×-knapp for å slette enkeltvis)
function renderMissed() {
  const missedItems = Array.from(missed.values());

  if (missedItems.length === 0) {
    missedBox.classList.add('hidden');
    practiceBtn.classList.add('hidden');
    clearBtn.classList.add('hidden');
    return;
  }

  missedList.innerHTML = '';
  missedItems.forEach((p) => {
    const key = pairKey(p);
    const item = document.createElement('span');
    item.className = 'item';

    const label = document.createElement('span');
    label.textContent = fmt(p);

    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = '×';
    del.title = 'Slett denne';
    del.addEventListener('click', () => {
      missed.delete(key);
      saveMissed();
      renderMissed();
    });

    item.appendChild(label);
    item.appendChild(del);
    missedList.appendChild(item);
  });

  missedBox.classList.remove('hidden');
  practiceBtn.classList.remove('hidden');
  clearBtn.classList.remove('hidden');
  practiceBtn.textContent = `Øv på feilene (${missedItems.length})`;
}

// Auto-sjekk mens man skriver (som på mathsisfun)
// Skrive i felt
answerEl.addEventListener('input', checkAnswer);
answerEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') checkAnswer();
});

// Trykk på skjermtastaturet
keypad.querySelectorAll('.key').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (answerEl.disabled || current === null) return;
    const k = btn.dataset.k;
    if (k === 'back') {
      answerEl.value = answerEl.value.slice(0, -1);
    } else if (k === 'neg') {
      // slå minus av/på foran svaret
      answerEl.value = answerEl.value.startsWith('-')
        ? answerEl.value.slice(1)
        : '-' + answerEl.value;
    } else {
      answerEl.value += k;
    }
    typedShow.textContent = answerEl.value.replace('-', '−');
    if (k !== 'back') checkAnswer();
  });
});

// Bygg nivåknappene for valgt regneart
function renderLevels() {
  levelsBox.innerHTML = '';
  LEVELS[op].forEach((lvl) => {
    const btn = document.createElement('button');
    btn.className = 'level';
    btn.innerHTML = levelLabel(lvl, true);
    btn.addEventListener('click', () => openSelect(lvl));
    levelsBox.appendChild(btn);
  });
}

allBtn.addEventListener('click', () => {
  uniquePairs(selLevel).forEach((p) => selSelected.add(pairKey(p)));
  saveSelection();
  renderPairs(uniquePairs(selLevel));
});
noneBtn.addEventListener('click', () => {
  selSelected.clear();
  saveSelection();
  renderPairs(uniquePairs(selLevel));
});
// Enkel oppgave: for addisjon en med 1-tall, et 10-tall opp til 10+10
// (10+3 ... 10+10, men ikke 10+11/10+12), eller en dobbel (2+2, 5+5 ...);
// for ganging en med faktor 1, 2 eller 10 (dobling / legge til null),
// eller 11-gangen opp til 11×9; for subtraksjon en med svar 0/1, minus 1,
// eller halvering (8-4 ...). Negativt svar regnes aldri som enkelt.
function isEasy(p) {
  if (op === 'add') return p.a === 1 || p.b === 1 || Math.max(p.a, p.b) === 10 || p.a === p.b;
  if (op === 'mul') {
    return p.a <= 2 || p.b <= 2 || p.a === 10 || p.b === 10 ||
      (p.a === 11 && p.b <= 9);
  }
  const d = p.a - p.b;
  return p.b === 1 || d === 0 || d === 1 || d === p.b;
}
easyBtn.addEventListener('click', () => {
  uniquePairs(selLevel).forEach((p) => {
    if (isEasy(p)) selSelected.delete(pairKey(p));
  });
  saveSelection();
  renderPairs(uniquePairs(selLevel));
});
// Fjern alle oppgaver som hører til nivået under (begge tall innenfor området)
prevBtn.addEventListener('click', () => {
  if (!prevLevel) return;
  uniquePairs(selLevel).forEach((p) => {
    const inPrev = op === 'add'
      ? p.a >= prevLevel.min && p.b <= prevLevel.max
      : p.a >= prevLevel.aMin && p.a <= prevLevel.aMax &&
        p.b >= prevLevel.bMin && p.b <= prevLevel.bMax;
    if (inPrev) selSelected.delete(pairKey(p));
  });
  saveSelection();
  renderPairs(uniquePairs(selLevel));
});
// Bytt mellom vanlig rekkefølge og gruppering etter svar
groupBtn.addEventListener('click', () => {
  groupByAnswer = !groupByAnswer;
  groupBtn.textContent = groupByAnswer ? 'Vanlig rekkefølge' : 'Grupper etter svar';
  renderPairs(uniquePairs(selLevel));
});
playSelectedBtn.addEventListener('click', startSelected);
backBtn.addEventListener('click', () => show(startPanel));

// Ark-modus av/på
worksheetBtn.addEventListener('click', () => {
  worksheetMode = !worksheetMode;
  updateWorksheetBtn();
});
updateWorksheetBtn();

// Oppgaveark
makeSheetBtn.addEventListener('click', openSheet);
newSheetBtn.addEventListener('click', renderSheet);
printSheetBtn.addEventListener('click', () => window.print());
sheetCountEl.addEventListener('change', renderSheet);
sheetBackBtn.addEventListener('click', () => show(selectPanel));
sheetHomeBtn.addEventListener('click', () => show(startPanel));
// Prøv igjen: start akkurat samme oppgavesett på nytt
againBtn.addEventListener('click', () => {
  if (customSet) beginSession(orderedRound(customSet));
  else show(startPanel);
});
document.getElementById('homeBtn').addEventListener('click', () => show(startPanel));
practiceBtn.addEventListener('click', startPractice);
clearBtn.addEventListener('click', () => {
  if (!confirm('Slette alle lagrede feil?')) return;
  missed = new Map();
  saveMissed();
  renderMissed();
});
stopBtn.addEventListener('click', endGame);

// --- Velg regneart ---
const opBtns  = document.querySelectorAll('.op');
const titleEl = document.getElementById('title');

function applyOp() {
  opBtns.forEach((b) => b.classList.toggle('on', b.dataset.op === op));
  titleEl.textContent = `Math Trainer - ${OPNAME[op]}`;
  document.title = `Math Trainer - ${OPNAME[op]}`;
  renderLevels();
  loadMissed(); // feilene lagres per regneart
}

opBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    op = btn.dataset.op;
    localStorage.setItem('mathTrainerOp', op);
    applyOp();
  });
});

applyOp();
