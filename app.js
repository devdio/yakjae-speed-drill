"use strict";
// 약재감별 반사 훈련 — 사진(N초) → 정답(M초) → 다음, 무작위 순서

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 환경 무시 */ } },
};

let HERBS = [];
const settings = Object.assign(
  { photoSec: 4, answerSec: 2, shuffle: true, showChars: true, onlyWrong: false, chapters: null },
  store.get("drill.settings", {})
);
// 1초 단위로 통일 (이전 0.5초 단위 설정 보정)
["photoSec", "answerSec"].forEach(k => { settings[k] = Math.min(15, Math.max(1, Math.round(+settings[k] || 1))); });
let wrong = new Set(store.get("drill.wrong", []));

// 진행 상태
let deck = [], pos = 0, phase = "photo", paused = false;
let phaseStart = 0, elapsedBeforePause = 0, raf = 0, lastShown = -1;

// ---------- 설정 화면 ----------
function chapterList() { return [...new Set(HERBS.map(h => h.chapter))]; }

function renderSetup() {
  $("photoSec").value = settings.photoSec; $("answerSec").value = settings.answerSec;
  $("photoSecOut").textContent = settings.photoSec + "초";
  $("answerSecOut").textContent = settings.answerSec + "초";
  $("shuffle").checked = settings.shuffle; $("showChars").checked = settings.showChars;
  $("onlyWrong").checked = settings.onlyWrong;
  $("wrongCount").textContent = wrong.size;
  const chips = $("chapters"); chips.innerHTML = "";
  const all = chapterList();
  if (!settings.chapters) settings.chapters = all;
  all.forEach(ch => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = ch;
    b.setAttribute("aria-pressed", settings.chapters.includes(ch));
    b.onclick = () => {
      settings.chapters = settings.chapters.includes(ch) ? settings.chapters.filter(c => c !== ch) : [...settings.chapters, ch];
      saveSettings(); renderSetup();
    };
    chips.appendChild(b);
  });
  const n = pool().length;
  $("countInfo").textContent = `이번 연습: ${n}개 약재 · 한 바퀴 약 ${Math.ceil(n * (settings.photoSec + settings.answerSec) / 60)}분`;
  $("startBtn").disabled = n === 0;
}
function saveSettings() { store.set("drill.settings", settings); }
function pool() {
  return HERBS.filter(h => settings.chapters.includes(h.chapter) && (!settings.onlyWrong || wrong.has(h.id)));
}
function setSec(key, v) {
  settings[key] = Math.min(15, Math.max(1, Math.round(v)));
  saveSettings(); renderSetup();
}

// ---------- 훈련 ----------
function shuffled(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
function start(list) {
  deck = settings.shuffle ? shuffled(list) : list.slice();
  if (!deck.length) return;
  pos = 0; show("drill"); showCard();
}
function show(id) { ["setup", "drill", "done"].forEach(s => $(s).hidden = s !== id); }

function preload(i) { const h = deck[i]; if (h) { const im = new Image(); im.src = h.img; } }

function showCard() {
  const h = deck[pos];
  $("photo").src = h.img;
  $("photo").alt = "약재 사진 " + (pos + 1);
  $("progressText").textContent = `${pos + 1} / ${deck.length}`;
  fillAnswer(h);
  $("wrongBtn").setAttribute("aria-pressed", wrong.has(h.id));
  preload(pos + 1); preload(pos + 2);
  setPhase("photo");
}
function fillAnswer(h) {
  $("aHanja").textContent = h.hanja;
  $("aHangul").textContent = `(${h.hangul})`;
  $("aOriginLabel").textContent = h.originLabel;
  $("aOrigin").textContent = h.origin;
  $("aNote").textContent = h.note;
  const box = $("aChars"); box.innerHTML = "";
  if (settings.showChars) {
    h.chars.forEach(c => {
      const d = document.createElement("span");
      d.className = "char" + (c.see ? "" : " off");
      d.innerHTML = `<b></b><span></span>`;
      d.querySelector("b").textContent = c.ch;
      d.querySelector("span").textContent = c.see ? `${c.mean} → ${c.see}` : `${c.mean} · 사진에 없음(${c.why})`;
      box.appendChild(d);
    });
    if (h.fallback) {
      const d = document.createElement("span"); d.className = "char";
      d.innerHTML = "<b>↳</b><span></span>"; d.querySelector("span").textContent = "단서: " + h.fallback;
      box.appendChild(d);
    }
  }
}
function setPhase(p) {
  phase = p; elapsedBeforePause = 0; phaseStart = performance.now();
  const isAns = p === "answer";
  $("answerHidden").hidden = isAns; $("answerBody").hidden = !isAns;
  $("phaseText").textContent = isAns ? "정답" : "사진";
  $("phaseText").classList.toggle("is-answer", isAns);
  $("countdown").classList.toggle("is-answer", isAns);
  lastShown = -1;
  tick();
}
function duration() { return (phase === "photo" ? settings.photoSec : settings.answerSec) * 1000; }
function tick() {
  cancelAnimationFrame(raf);
  const el = paused ? elapsedBeforePause : elapsedBeforePause + (performance.now() - phaseStart);
  const frac = Math.min(1, el / duration());
  // 오른쪽 위 카운트다운: 남은 시간을 1초 단위로 올림해 표시 (예: 4 → 3 → 2 → 1)
  const left = Math.max(1, Math.ceil((duration() - el) / 1000 - 1e-6));
  if (left !== lastShown) { $("countdown").textContent = left; lastShown = left; }
  if (paused) return;
  if (frac >= 1) { advance(); return; }
  raf = requestAnimationFrame(tick);
}
function advance() {
  if (phase === "photo") { setPhase("answer"); return; }
  if (pos + 1 >= deck.length) { finish(); return; }
  pos++; showCard();
}
function back() {
  if (phase === "answer") { setPhase("photo"); return; }
  if (pos > 0) { pos--; showCard(); }
}
function togglePause() {
  if ($("drill").hidden) return;
  if (paused) { paused = false; phaseStart = performance.now(); tick(); }
  else { elapsedBeforePause += performance.now() - phaseStart; paused = true; cancelAnimationFrame(raf); }
  $("pausedBadge").hidden = !paused;
  $("pauseBtn").textContent = paused ? "다시 시작" : "일시정지";
}
function toggleWrong() {
  const h = deck[pos]; if (!h) return;
  wrong.has(h.id) ? wrong.delete(h.id) : wrong.add(h.id);
  store.set("drill.wrong", [...wrong]);
  $("wrongBtn").setAttribute("aria-pressed", wrong.has(h.id));
}
function stop() {
  cancelAnimationFrame(raf); paused = false;
  $("pausedBadge").hidden = true; $("pauseBtn").textContent = "일시정지";
}
function finish() {
  stop();
  const marked = deck.filter(h => wrong.has(h.id)).length;
  $("doneText").textContent = `${deck.length}개를 모두 봤습니다. 다시 볼 약재: ${marked}개`;
  $("wrongOnlyBtn").disabled = wrong.size === 0;
  show("done");
}
function toSetup() { stop(); renderSetup(); show("setup"); }

// ---------- 이벤트 ----------
function bind() {
  ["photoSec", "answerSec"].forEach(k => $(k).addEventListener("input", e => setSec(k, +e.target.value)));
  document.querySelectorAll("[data-step]").forEach(b =>
    b.addEventListener("click", () => setSec(b.dataset.step, settings[b.dataset.step] + +b.dataset.d)));
  ["shuffle", "showChars", "onlyWrong"].forEach(k =>
    $(k).addEventListener("change", e => { settings[k] = e.target.checked; saveSettings(); renderSetup(); }));
  $("startBtn").onclick = () => start(pool());
  $("clearWrong").onclick = () => { if (confirm("다시 볼 목록을 비울까요?")) { wrong.clear(); store.set("drill.wrong", []); renderSetup(); } };
  $("backBtn").onclick = toSetup;
  $("toSetupBtn").onclick = toSetup;
  $("againBtn").onclick = () => start(pool());
  $("wrongOnlyBtn").onclick = () => start(HERBS.filter(h => wrong.has(h.id)));
  $("pauseBtn").onclick = togglePause;
  $("nextBtn").onclick = advance;
  $("prevBtn").onclick = back;
  $("wrongBtn").onclick = toggleWrong;
  $("stage").onclick = advance;
  // 버튼을 마우스로 누른 뒤 Space를 치면 버튼 클릭과 단축키가 겹치지 않도록
  document.querySelectorAll("#drill button").forEach(b => b.addEventListener("mouseup", () => b.blur()));
  document.addEventListener("keyup", e => { if (e.key === " " && !$("drill").hidden) e.preventDefault(); });
  document.addEventListener("keydown", e => {
    if ($("drill").hidden) return;
    if (e.key === " ") { e.preventDefault(); if (e.repeat) return; togglePause(); }
    else if (e.key === "ArrowRight") advance();
    else if (e.key === "ArrowLeft") back();
    else if (e.key === "x" || e.key === "X") toggleWrong();
    else if (e.key === "Escape") toSetup();
  });
  // 다른 탭으로 가면 자동 일시정지
  document.addEventListener("visibilitychange", () => { if (document.hidden && !paused && !$("drill").hidden) togglePause(); });
}

fetch("data.json")
  .then(r => r.json())
  .then(d => { HERBS = d.herbs; bind(); renderSetup(); })
  .catch(() => { document.body.innerHTML = "<p style='padding:24px'>데이터를 불러오지 못했습니다. 새로고침해 주세요.</p>"; });
