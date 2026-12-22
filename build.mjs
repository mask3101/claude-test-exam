// Turns src/<exam>.txt into docs/<exam>.json. Run: node build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const src = new URL('./src/', import.meta.url);
const out = new URL('./docs/', import.meta.url);

// Questions per topic in a 70-question exam, following the official weights.
const TOPICS = { architect: [13, 9, 15, 12, 11, 5, 5], developer: [12, 14, 6, 7, 8, 10, 6, 7] };

function parse(text, fail) {
  const questions = [];
  let q;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    if (line.startsWith('@')) {
      q = { d: Number(line.slice(1)), q: [], o: [] };
      questions.push(q);
      return;
    }
    if (!q) fail(`line ${i + 1}: expected "@<topic number>" first`);
    if (/^[+-] /.test(line)) {
      const parts = line.slice(2).split(' || ');
      if (parts.length !== 2) fail(`line ${i + 1}: an option needs "text || reason"`);
      q.o.push({ t: parts[0].trim(), w: parts[1].trim(), ...(line[0] === '+' && { ok: 1 }) });
    } else {
      const code = line.startsWith('| ');
      const value = code ? line.slice(2) : line;
      const last = q.q.at(-1);
      if (code && last?.[0] === 'c') last[1] += '\n' + value;
      else q.q.push([code ? 'c' : 'p', value]);
    }
  });
  return questions;
}

// Mixes the topics, always in the same way for the same exam.
function mix(list, name) {
  let seed = [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

for (const file of readdirSync(src).filter(f => /^(architect|developer)-\d+\.txt$/.test(f)).sort()) {
  const exam = file.slice(0, -4);
  const fail = message => { throw new Error(`${file}: ${message}`); };
  const questions = parse(readFileSync(new URL(file, src), 'utf8'), fail);
  const topics = TOPICS[exam.split('-')[0]];
  let longest = 0, single = 0;

  questions.forEach((q, i) => {
    q.id = `${exam}-${i + 1}`;
    const right = q.o.filter(o => o.ok).length;
    const two = q.q.some(([, text]) => text.includes('TWO'));
    if (!(q.d >= 1 && q.d <= topics.length)) fail(`question ${i + 1}: unknown topic ${q.d}`);
    if (right !== (two ? 2 : 1) || q.o.length !== (two ? 5 : 4)) {
      fail(`question ${i + 1}: needs ${two ? '2 right and 3 wrong' : '1 right and 3 wrong'} options`);
    }
    if (!two) {
      single++;
      if (Math.max(...q.o.map(o => o.t.length)) === q.o.find(o => o.ok).t.length) longest++;
    }
  });

  const counts = topics.map((_, i) => questions.filter(q => q.d === i + 1).length);
  if (counts.join() !== topics.join()) {
    console.warn(`${exam}: questions per topic are ${counts.join(', ')}; the real exam's mix is ${topics.join(', ')}`);
  }
  writeFileSync(new URL(`${exam}.json`, out), JSON.stringify(mix(questions, exam), null, 1));
  console.log(`${exam}: ${questions.length} questions. The right answer is the longest option in ${longest} of ${single}.`);
}
