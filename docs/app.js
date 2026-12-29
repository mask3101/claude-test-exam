'use strict';
{
/* ---------- Exam catalogue. To add an exam: put <file>.json beside this page and add a line to `exams`. ---------- */
const CERTS = {
  architect: {
    name: 'Architect Professional', code: 'CCAR-P', minutes: 120,
    domains: [['Solution design and architecture', 18], ['Models, prompting and context', 13], ['Integration', 21],
      ['Evaluation, testing and optimization', 17], ['Governance, safety and risk', 16],
      ['Stakeholders and lifecycle', 7], ['Developer productivity', 8]],
    exams: [1, 2, 3, 4, 5].map(n => [`architect-${n}`, `Practice exam ${n}`]),
  },
  developer: {
    name: 'Developer Foundations', code: 'CCDV-F', minutes: 120,
    domains: [['Agents and workflows', 17], ['Applications and integration', 20], ['Claude Code', 8],
      ['Eval, testing and debugging', 10], ['Model selection and optimization', 12],
      ['Prompt and context engineering', 15], ['Security and safety', 8], ['Tools and MCP', 10]],
    exams: [1, 2, 3].map(n => [`developer-${n}`, `Practice exam ${n}`]),
  },
};
const PASS = 720;
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = (s, r = app) => r.querySelector(s);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const hms = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return [s / 3600 | 0, s / 60 % 60 | 0, s % 60].map(n => String(n).padStart(2, '0')).join(':'); };

/* ---------- Saving: this browser at once, and the viewer's private storage so that other devices see it ---------- */
const KEY = 'claude-exams.v1';
let store = {}, col = null, cert = 'architect', cur = null, view = 'home', filter = 'wrong';
try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const queue = {}, timers = {};
const push = id => { if (col) queue[id] = (queue[id] || Promise.resolve()).then(() => col.doc(id).set(JSON.parse(JSON.stringify(store[id])))).catch(() => {}); };
function save(a, now) {
  a.t = Date.now(); store[a.id] = a;
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {}
  clearTimeout(timers[a.id]);
  if (now) push(a.id); else timers[a.id] = setTimeout(push, 4000, a.id);
}
async function sync() {
  if (!window.claude?.use) return;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const uid = db && user && await user.id();
  if (!uid) return;
  col = db.collection('data/users/' + uid);
  const seen = {}, snap = await col.get();
  snap.docs.forEach(d => { const v = d.data(); seen[d.id] = v.t; if (v.exam && v.id !== cur?.id && (!store[v.id] || v.t > store[v.id].t)) store[v.id] = JSON.parse(JSON.stringify(v)); });
  Object.values(store).forEach(a => { if (!(seen[a.id] >= a.t)) push(a.id); });
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {}
  if (view === 'home') home(true);
}

/* ---------- Questions ---------- */
const bank = {};
async function load(exam) {
  if (!bank[exam]) {
    const r = await fetch(exam + '.json');
    if (!r.ok) throw Error('HTTP ' + r.status);
    bank[exam] = Object.fromEntries((await r.json()).map(q => [q.id, q]));
  }
  return bank[exam];
}
const Q = (a, i = a.i) => bank[a.exam][a.qs[i]];
const rightOnes = q => q.o.flatMap((o, i) => o.ok ? [i] : []);
const isRight = (a, q) => { const p = a.ans[q.id] || [], r = rightOnes(q); return p.length === r.length && r.every(i => p.includes(i)); };
const full = (a, q) => (a.ans[q.id] || []).length === rightOnes(q).length;
const certOf = a => CERTS[a.cert];
const examName = a => certOf(a).exams.find(e => e[0] === a.exam)?.[1] || a.exam;

function show(html, v, quiet) {
  view = v; app.innerHTML = html;
  if (!quiet) { scrollTo(0, 0); app.focus({ preventScroll: true }); }
}

/* ---------- Home ---------- */
let pick = { exam: null, mode: 'exam' };
function home(quiet) {
  cur = null;
  const c = CERTS[cert];
  if (!c.exams.some(e => e[0] === pick.exam)) pick.exam = c.exams[0][0];
  const all = Object.values(store).filter(a => a.status !== 'del' && CERTS[a.cert]).sort((a, b) => b.t - a.t);
  const open = all.filter(a => a.status === 'run'), done = all.filter(a => a.status === 'done');
  const max = Math.max(...c.domains.map(d => d[1]));
  show(`<section class="band">
    <h1>Claude exam simulator</h1>
    <p>Choose a certificate, then take the full exam against the clock or study at your own pace.</p>
    ${open.map(a => `<div class="resume row"><span><b>${esc(certOf(a).name)}, ${esc(examName(a))}</b><br>${a.mode === 'exam' ? hms(a.limit - a.used) + ' left' : 'Study session'}, ${Object.keys(a.ans).length} of ${a.qs.length} answered</span>
      <span class="push row"><button class="btn" data-open="${esc(a.id)}">Continue</button><button class="link" data-del="${esc(a.id)}">Discard</button></span></div>`).join('')}
    <div class="certs" role="group" aria-label="Certificate">${Object.entries(CERTS).map(([k, v]) => `<button id="cert-${k}" data-cert="${k}" aria-pressed="${k === cert}"><b>${v.name}</b><span>${v.code}</span><small style="color:inherit">70 questions, ${v.minutes} minutes</small></button>`).join('')}</div>
    <div class="setup">
      <form id="setup">
        <fieldset><legend>Exam</legend>${c.exams.map(([k, n]) => `<label class="pick"><input type="radio" name="exam" id="ex-${k}" value="${k}" ${k === pick.exam ? 'checked' : ''}><span><b>${n}</b><small>70 original questions${best(done, k)}</small></span></label>`).join('')}</fieldset>
        <fieldset><legend>How do you want to take it?</legend>
          <label class="pick"><input type="radio" name="mode" id="m-exam" value="exam" ${pick.mode === 'exam' ? 'checked' : ''}><span><b>Exam simulation</b><small>${c.minutes}-minute countdown. Answers stay hidden until you submit.</small></span></label>
          <label class="pick"><input type="radio" name="mode" id="m-study" value="study" ${pick.mode === 'study' ? 'checked' : ''}><span><b>Study mode</b><small>No clock. Check each answer and read why it is right or wrong.</small></span></label></fieldset>
        <button class="btn go" id="start">Start ${c.name}</button> <span id="err" role="alert"></span>
      </form>
      <div><h3>What the exam covers</h3>${c.domains.map(([n, w]) => `<div class="bar"><span>${n}</span><b>${w}%</b><i style="--w:${100 * w / max}%"></i></div>`).join('')}</div>
    </div>
  </section>
  ${done.length ? `<section class="band"><h2>Your results</h2><ul class="hist">${done.map(a => `<li><b>${a.sub ? a.right + '/' + a.qs.length : pct(a.right, a.qs.length) + '%'}</b><span>${esc(certOf(a).name)}, ${esc(examName(a))}${a.sub ? ' (missed questions)' : ''}<br><small>${new Date(a.t0).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${a.mode === 'exam' ? 'exam simulation' : 'study mode'}</small></span><button class="btn" data-open="${esc(a.id)}">Review</button><button class="link" data-del="${esc(a.id)}">Delete</button></li>`).join('')}</ul></section>` : ''}
  <section class="band"><h2>How close is this to the real exam?</h2>
    <p>The format follows Anthropic's exam guides effective December 7, 2026: 70 questions in 120 minutes, with topics in the published proportions and a passing score of ${PASS} on a scale of 100 to 1,000. In the real exam 10 of the 70 questions don't count and aren't marked. Here all 70 count.</p>
    <p>The questions are original and written for practice. They are not taken from the real exam, and this page is not an Anthropic product.</p></section>`, 'home', quiet);
}
const best = (done, k) => { const s = done.filter(a => a.exam === k && !a.sub).map(a => pct(a.right, a.qs.length)); return s.length ? `. Best so far: ${Math.max(...s)}%` : ''; };

async function start(exam, mode, only) {
  const b = await load(exam), c = CERTS[cert];
  const ids = shuffle(only || Object.keys(b));
  cur = { id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cert, exam, mode, sub: !!only, status: 'run', qs: ids,
    ord: Object.fromEntries(ids.map(id => [id, shuffle(b[id].o.map((_, i) => i))])),
    ans: {}, flag: {}, chk: {}, i: 0, used: 0, limit: c.minutes * 6e4, t0: Date.now() };
  save(cur, true); last = Date.now(); question();
}
async function open(id) {
  const a = store[id]; await load(a.exam);
  // A question removed from the bank later is dropped from old attempts instead of breaking them.
  a.qs = a.qs.filter(q => bank[a.exam][q]); a.i = Math.min(a.i, a.qs.length - 1);
  cur = a; cert = a.cert; last = Date.now(); filter = 'wrong';
  a.status === 'done' ? results() : question();
}

/* ---------- Taking the exam ---------- */
let last = 0;
setInterval(() => {
  if (!cur || cur.status !== 'run' || (view !== 'q' && view !== 'gate')) return;
  const now = Date.now(); cur.used += now - last; last = now;
  if (cur.mode !== 'exam') return;
  const left = cur.limit - cur.used, el = $('.clock');
  if (el) { el.textContent = hms(left); el.classList.toggle('low', left < 6e5); }
  if (left <= 0) finish(); else if (Math.floor(now / 1000) % 15 === 0) save(cur);
}, 1000);

const stem = q => q.q.map(([k, t]) => k === 'c' ? `<pre tabindex="0">${esc(t)}</pre>` : `<p>${esc(t)}</p>`).join('');
function options(a, q, reveal) {
  const p = a.ans[q.id] || [], n = rightOnes(q).length;
  return a.ord[q.id].map((oi, k) => {
    const o = q.o[oi], on = p.includes(oi), cls = reveal ? 'done ' + (o.ok ? 'right' : on ? 'wrong' : '') : '';
    return `<label class="opt ${cls}"><input type="${n > 1 ? 'checkbox' : 'radio'}" name="o-${q.id}" id="o-${q.id}-${oi}" value="${oi}" ${on ? 'checked' : ''} ${reveal ? 'disabled' : ''}><span><b>${'ABCDE'[k]}.</b> ${esc(o.t)}${reveal ? `${o.ok || on ? `<em>${o.ok ? on ? 'Correct, your answer' : 'Correct answer' : 'Your answer'}</em>` : ''}<span class="why">${esc(o.w)}</span>` : ''}</span></label>`;
  }).join('');
}
const map = a => `<div class="map">${a.qs.map((id, i) => {
  const q = bank[a.exam][id], shown = a.chk[id];
  return `<button data-go="${i}" class="${shown ? isRight(a, q) ? 'good' : 'bad' : full(a, q) ? 'a' : ''} ${a.flag[id] ? 'f' : ''} ${i === a.i && view === 'q' ? 'here' : ''}" aria-label="Question ${i + 1}${full(a, q) ? ', answered' : ''}${a.flag[id] ? ', flagged' : ''}" ${i === a.i && view === 'q' ? 'aria-current="true"' : ''}>${i + 1}</button>`;
}).join('')}</div>`;
const bar = a => `<div class="top"><div class="row"><span>${esc(certOf(a).name)}, ${esc(examName(a))}</span>
  ${a.mode === 'exam' ? `<span class="clock push" role="timer" aria-label="Time left">${hms(a.limit - a.used)}</span>` : '<span class="push">Study mode</span>'}<button class="btn" data-act="exit">Save and exit</button></div></div>`;

function question(keep) {
  const a = cur, q = Q(a), n = rightOnes(q).length, shown = !!a.chk[q.id]; view = 'q';
  show(`${bar(a)}<section class="band"><div class="exam"><div>
    <div class="row"><h2 style="margin:0">Question ${a.i + 1} of ${a.qs.length}</h2><button class="btn push" data-act="flag" aria-pressed="${!!a.flag[q.id]}">${a.flag[q.id] ? 'Remove flag' : 'Flag for review'}</button></div>
    ${a.mode === 'study' ? `<p class="small">${esc(certOf(a).domains[q.d - 1][0])}</p>` : '<br>'}
    <div class="stem">${stem(q)}</div>
    <p id="how"><b>${n > 1 ? `Select ${n} answers.` : 'Select one answer.'}</b></p>
    <div role="group" aria-labelledby="how">${options(a, q, shown)}</div>
    <div class="row nav" style="margin-top:20px"><button class="btn" data-go="${a.i - 1}" ${a.i ? '' : 'disabled'}>Previous</button>
      ${a.mode === 'study' && !shown ? `<button class="btn go" data-act="check" ${full(a, q) ? '' : 'disabled'}>Check answer</button>` : ''}
      ${a.i < a.qs.length - 1 ? `<button class="btn ${a.mode === 'exam' || shown ? 'go' : ''}" data-go="${a.i + 1}">Next</button>` : `<button class="btn ${a.mode === 'exam' || shown ? 'go' : ''}" data-act="gate">Finish</button>`}</div>
  </div><aside><h3>All questions</h3>${map(a)}<p class="small" style="margin-top:12px">Filled means answered. A red corner means flagged.</p><button class="btn" data-act="gate">Review and submit</button></aside></div></section>`, 'q', keep);
}
function gate() {
  const a = cur, miss = a.qs.filter(id => !full(a, bank[a.exam][id])).length, fl = a.qs.filter(id => a.flag[id]).length;
  view = 'gate';
  show(`${bar(a)}<section class="band"><h1>Ready to submit?</h1>
    <div class="gate"><p>${miss ? `<b>${miss} ${miss === 1 ? 'question has' : 'questions have'} no complete answer</b> and will count as wrong.` : 'Every question has an answer.'} ${fl ? `You flagged ${fl} to look at again.` : ''}</p>
    <div class="row"><button class="btn go" data-act="submit">Submit and see my score</button><button class="btn" data-go="${a.i}">Back to the questions</button></div></div>
    <h2>Go to a question</h2>${map(a)}</section>`, 'gate');
}
function finish() {
  const a = cur; a.status = 'done'; a.used = Math.min(a.used, a.mode === 'exam' ? a.limit : a.used);
  a.right = a.qs.filter(id => isRight(a, bank[a.exam][id])).length;
  save(a, true); filter = 'wrong'; results();
}

/* ---------- Results ---------- */
function results(keep) {
  const a = cur, b = bank[a.exam], c = certOf(a), n = a.qs.length;
  a.right = a.qs.filter(id => isRight(a, b[id])).length;
  const scaled = Math.round(100 + 900 * a.right / n), pass = scaled >= PASS, need = Math.ceil((PASS - 100) / 900 * n);
  const dom = c.domains.map(([name], i) => { const ids = a.qs.filter(id => b[id].d === i + 1); return { name, n: ids.length, r: ids.filter(id => isRight(a, b[id])).length }; }).filter(d => d.n);
  const weak = [...dom].sort((x, y) => x.r / x.n - y.r / y.n).filter(d => d.r / d.n < .7).slice(0, 2);
  const wrong = a.qs.filter(id => !isRight(a, b[id]));
  if (filter === 'wrong' && !wrong.length) filter = 'all';
  const list = a.qs.map((id, i) => [b[id], i]).filter(([q]) => filter === 'all' || (filter === 'wrong' ? !isRight(a, q) : filter === 'flag' ? a.flag[q.id] : q.d === +filter));
  show(`<section class="band"><div class="score"><div>
      <h1>${a.sub ? 'Missed questions, second try' : pass ? 'Above the passing line' : 'Below the passing line'}</h1>
      <span class="big">${pct(a.right, n)}%</span>
      <div class="facts"><span><b>${a.right} of ${n}</b>correct</span>${a.sub ? '' : `<span><b>about ${scaled}</b>estimated score</span>`}<span><b>${Math.round(a.used / 6e4)} min</b>used</span></div>
      ${a.sub ? '' : `<p class="small">The estimate spreads your percentage evenly over the 100 to 1,000 scale, so ${PASS} means ${need} of ${n} correct. Anthropic doesn't publish its own conversion.</p>`}
      <div class="row">${wrong.length ? `<button class="btn go" data-act="again">Practice the ${wrong.length} I missed</button>` : ''}<button class="btn" data-act="home">Back to start</button></div>
    </div><div><h2>Score by topic</h2>${dom.map(d => `<div class="bar" style="--c:${d.r / d.n < .7 ? 'var(--red)' : 'var(--slate)'}"><span>${esc(d.name)}</span><b>${d.r} of ${d.n}</b><i style="--w:${pct(d.r, d.n)}%"></i></div>`).join('')}
      ${weak.length ? `<p><b>Study next:</b> ${weak.map(d => esc(d.name)).join(' and ')}.</p>` : ''}</div></div></section>
    <section class="band"><div class="row"><h2 style="margin:0">Answers explained</h2><label class="push">Show <select id="filter">${[['wrong', `Wrong (${wrong.length})`], ['flag', `Flagged (${a.qs.filter(id => a.flag[id]).length})`], ['all', `All (${n})`], ...c.domains.map((d, i) => [String(i + 1), d[0]])].map(([v, t]) => `<option value="${v}" ${v === filter ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
    <div id="rv">${list.map(([q, i]) => `<article class="rev"><h3>Question ${i + 1}</h3><p class="small">${esc(c.domains[q.d - 1][0])}${(a.ans[q.id] || []).length ? '' : '. You left this one blank.'}</p>${stem(q)}${options(a, q, true)}</article>`).join('') || '<p>No questions in this list.</p>'}</div></section>`, 'res', keep);
}
addEventListener('claude:export', e => {
  if (view !== 'res') return;
  const a = cur, b = bank[a.exam];
  e.detail.setRows('#rv', a.qs.map((id, i) => { const q = b[id], t = ix => ix.map(k => q.o[k].t).join('; '); return { '#': i + 1, Topic: certOf(a).domains[q.d - 1][0], Question: q.q.map(x => x[1]).join(' '), 'Your answer': t(a.ans[id] || []), 'Correct answer': t(rightOnes(q)), Why: rightOnes(q).map(k => q.o[k].w).join(' ') }; }));
});

/* ---------- Events ---------- */
const go = i => { if (i < 0 || i >= cur.qs.length) return; cur.i = i; save(cur); question(); };
const fail = () => { const e = $('#err'); if (e) e.textContent = "The questions didn't load. Check your connection and try again."; };
app.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.cert) { cert = d.cert; home(true); $('#cert-' + cert).focus(); }
  else if (d.open) { b.disabled = true; await open(d.open).catch(() => { b.disabled = false; fail(); }); }
  else if (d.del) {
    if (!d.sure) { d.sure = 1; b.textContent = 'Really ' + b.textContent.toLowerCase() + '?'; return; }
    store[d.del] = { id: d.del, exam: store[d.del].exam, status: 'del' }; save(store[d.del], true); home(true);
  }
  else if (d.go !== undefined) go(+d.go);
  else if (d.act === 'flag') { const id = Q(cur).id; cur.flag[id] ? delete cur.flag[id] : cur.flag[id] = 1; save(cur); question(true); $('[data-act=flag]').focus(); }
  else if (d.act === 'check') { cur.chk[Q(cur).id] = 1; save(cur); question(true); $('.nav .go').focus({ preventScroll: true }); }
  else if (d.act === 'gate') gate();
  else if (d.act === 'submit') finish();
  else if (d.act === 'exit') { save(cur, true); home(); }
  else if (d.act === 'home') home();
  else if (d.act === 'again') { cert = cur.cert; start(cur.exam, 'study', cur.qs.filter(id => !isRight(cur, bank[cur.exam][id]))); }
});
app.addEventListener('submit', e => { e.preventDefault(); $('#start').disabled = true; start(pick.exam, pick.mode).catch(() => { $('#start').disabled = false; fail(); }); });
app.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'exam' || t.name === 'mode') { pick[t.name] = t.value; return; }
  if (t.id === 'filter') { filter = t.value; results(true); $('#filter').focus(); return; }
  if (view !== 'q') return;
  const q = Q(cur), n = rightOnes(q).length, v = +t.value;
  let p = cur.ans[q.id] || [];
  p = n === 1 ? [v] : t.checked ? [...p, v] : p.filter(x => x !== v);
  if (p.length > n) p = p.slice(1); // a third tick replaces the oldest one
  if (p.length) cur.ans[q.id] = p; else delete cur.ans[q.id];
  save(cur); question(true); $(`#o-${q.id}-${v}`).focus({ preventScroll: true });
});
addEventListener('keydown', e => {
  if (view !== 'q' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = 'abcde'.indexOf(e.key.toLowerCase());
  if (k >= 0) app.querySelectorAll('.opt input')[k]?.click();
  else if (e.target.type !== 'radio' && e.target.tagName !== 'PRE' && e.key === 'ArrowRight') go(cur.i + 1);
  else if (e.target.type !== 'radio' && e.target.tagName !== 'PRE' && e.key === 'ArrowLeft') go(cur.i - 1);
});
addEventListener('pagehide', () => { if (cur?.status === 'run') save(cur, true); });

/* ---------- Boot: a republish reloads the page, so go back to where the viewer was ---------- */
const hot = window.claude?.hot;
hot?.snapshot(() => { if (cur?.status === 'run') save(cur, true); return { open: view === 'home' ? null : cur?.id, cert, pick }; });
const boot = d => {
  if (d?.cert) cert = d.cert; if (d?.pick) pick = d.pick;
  if (d?.open && store[d.open]) open(d.open).catch(() => home()); else home();
  sync().catch(() => {});
};
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
