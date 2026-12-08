// Runs Field Guide as a Cryptid Quest challenge (QuestMinis.field: static/js/fieldbook.js plans and runs it,
// fieldguide.js draws it) outside a browser, and prints as JSON: every challenge it plans for every form a chapter
// can ask for, at every level; every line it can say; what the runner answers the Quest, played on a stand-in
// stage (all right first go, some misses, left in the middle); and the trails it draws. Used by
// tests/test_fieldguide.py, which checks it all against facts of its own.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const js = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
globalThis.window = globalThis;
vm.runInThisContext(js('fieldbook.js'));
vm.runInThisContext(js('fieldguide.js'));               // (no QuizDex on this page: the challenge is there all the same)
const B = globalThis.FieldBook, A = globalThis.FieldGuideArt;

function seeded(seed) {
  let h = (seed * 2654435761) >>> 0 || 1;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return (h % 1000003) / 1000003; };
}
const out = { errors: [], field: typeof (globalThis.QuestMinis && globalThis.QuestMinis.field), plans: [], lines: [], runs: [], trails: [], marks: {}, pictures: {},
  tasks: B.QUEST_TASKS, titles: B.QUEST_TITLES, giants: Object.keys(B.GIANTS), tracks: B.TRACK_IDS };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 300)));
const heard = new Set();
const said = (where, text) => { if (typeof text === 'string' && text && !heard.has(where + '|' + text)) { heard.add(where + '|' + text); out.lines.push([where, text]); } };
const sayAll = (where, text, values) => B.expand(B.fill(text, values || {})).forEach(t => said(where, t));
const ids = list => (list || []).map(x => x.id);

// ---- every form a chapter can ask for ----
const FORMS = [];
['tracks', 'eats', 'rock', 'layers', 'scratch', 'pan', 'geode'].forEach(task => FORMS.push({ task }));
['woods', 'forest', 'pines', 'farm', 'pond', 'lake', 'swamp', 'river', 'sea', 'ocean', 'beach', 'arctic', 'snow', 'ice', 'desert', 'dunes'].forEach(place => FORMS.push({ task: 'chain', place }));
FORMS.push({ task: 'chain' });
B.TRACK_IDS.concat(Object.keys(B.GIANTS)).forEach(animal => FORMS.push({ task: 'tracks', animal }));
['lake', 'mountain', 'desert', 'forest', 'beach'].forEach(place => FORMS.push({ task: 'tracks', place }));
FORMS.push({ task: 'tracks', animal: 'deer', dir: 'left', gait: 'run' }, { task: 'tracks', animal: 'giant', cryptid: 'yeti' });
FORMS.push({ task: 'pan', find: 'key' }, { task: 'auto', half: 'rocks', find: 'key' });
FORMS.push({ task: 'tracks', ground: 'mud' }, { task: 'tracks', ground: 'snow', place: 'desert' }, { task: 'tracks', animal: 'almas' });
['living', 'rocks', undefined].forEach(half => FORMS.push({ task: 'auto', half }));
['sign', 'dream', 'lab', 'hike'].forEach((theme, i) => FORMS.push({ task: ['tracks', 'layers', 'geode', 'auto'][i], theme }));
FORMS.push({ task: 'no-such-thing' }, {}, null);
const SEEDS = Number(process.argv[2] || 6);

const roundOf = r => ({
  kind: r.kind, task: r.task, item: r.item, ask: r.ask, answer: r.answer === undefined ? null : r.answer,
  choices: ids(r.choices), labels: (r.choices || []).map(c => c.label), pics: (r.choices || []).map(c => c.pic), names: (r.choices || []).map(c => c.name),
  items: (r.items || []).map(it => [it.id, it.answer, it.item]), baskets: ids(r.baskets), links: ids(r.links), tray: ids(r.tray), stray: r.stray || '',
  chain: ids(r.chain), ring: ids(r.ring), gap: r.gap === undefined ? null : r.gap, arrow: r.arrow === undefined ? null : r.arrow, flecks: r.flecks || 0,
  show: r.show ? r.show.id || r.show.pic : null, trail: r.trail || null, layers: r.layers || null, form: r.form || null, pair: r.pair || null, soft: r.soft || null,
});
let seed = 1;
FORMS.forEach(data => {
  for (let level = 3; level <= 14; level++) {
    for (let k = 0; k < SEEDS; k++) {
      let plan;
      const place = k % 2 && data && !data.place ? ['woods', 'lake', 'mountain', 'desert'][k % 4] : undefined;      // (the Quest's own place, too)
      try { plan = B.questPlan(data, level, seeded(seed++), { place }); } catch (e) { bad('plan ' + JSON.stringify(data) + ' ' + level, String(e)); continue; }
      const values = { ground: B.GROUND_WORD[plan.ground] };
      sayAll('intro', plan.intro, values);
      sayAll('outro', plan.outro, values);
      if (plan.theme) sayAll('theme', plan.theme, values);
      plan.rounds.forEach(r => {
        ['ask', 'praise', 'help', 'miss'].forEach(f => { if (r[f]) sayAll(r.kind + '.' + f, r[f], values); });
        (r.choices || []).concat(r.items || [], r.baskets || [], r.tray || []).forEach(c => { if (c.name) said(r.kind + '.name', c.name); if (c.pic) out.pictures[c.pic] = ''; });
        (r.choices || []).forEach(c => { if (c.id !== r.answer) sayAll(r.kind + '.wrong', B.fill(B.QUEST_SAYS.wrong, { name: c.name })); });
        (r.items || []).forEach(it => said(r.kind + '.why', it.why));
        if (r.rule) said(r.kind + '.rule', r.rule);
      });
      out.plans.push({ data, level, place: place || null, task: plan.task, title: plan.title, ground: plan.ground, extra: plan.extra, rounds: plan.rounds.map(roundOf) });
    }
  }
});
sayAll('cheer', B.QUEST_SAYS.cheer);
Object.values(B.GIANTS).forEach(g => said('giant', g[1]));
B.FOSSILS.forEach(f => said('fossil', f[3]));

// ---- the runner, on a stand-in stage: what it answers the Quest ----
async function play(data, level, how) {
  const told = [], ahead = [];
  let alive = true, rounds = 0, opened = null, finished = null, varied = 0;
  const stage = {
    open: plan => { opened = plan; },
    tell: text => { told.push(text); return Promise.resolve(true); },
    narrate: text => { told.push(text); return Promise.resolve(true); },
    round: (r, i) => {
      rounds += 1;
      if (how === 'leave' && i === 0) { alive = false; return Promise.resolve({ misses: 0 }); }
      if (how === 'null') return Promise.resolve(null);
      if (how === 'misses') return Promise.resolve({ misses: 1 + (i % 2), helped: i % 2 === 1 });
      return Promise.resolve({ misses: 0, helped: false });
    },
    finish: (text, cheer) => { finished = [text, cheer]; return Promise.resolve(); },
  };
  const o = {
    level, data, rng: seeded(level * 31 + (data && data.task ? data.task.length : 0)), alive: () => alive, ahead: t => ahead.push(...t), friend: how === 'right' ? 'bigfoot' : '',
    vary: how === 'misses' ? text => { varied += 1; if (varied % 7 === 0) throw new Error('a picker that fails now and then'); return B.vary(text, () => 0); } : undefined,
  };
  const got = await B.runQuest(o, stage);
  const settled = opened ? opened.rounds.map(r => ({ say: r.sayLine, praise: r.praiseLine, help: r.helpLine, miss: r.missLine, wrong: r.wrongLines, along: r.along, misses: null })) : [];
  return { data, level, how, got, rounds, n: opened ? opened.rounds.length : 0, told, ahead, finished, varied, settled,
    plan: opened ? { intro: opened.introLine, outro: opened.outroLine, theme: opened.themeLine, cheer: opened.cheerLine } : null };
}

(async () => {
  for (const data of FORMS) {
    for (const level of [3, 5, 6, 8, 9, 11, 14]) {
      for (const how of ['right', 'misses', 'leave', 'null']) {
        try { out.runs.push(await play(data, level, how)); } catch (e) { bad('run ' + JSON.stringify(data) + ' ' + level + ' ' + how, String(e && e.stack || e)); }
      }
    }
  }
  // ---- the trails it draws: every maker, both ways, walking and running, on every ground ----
  Object.keys(A.GAITS).forEach(animal => {
    ['walk', 'run'].forEach(gait => {
      out.marks[`${animal}:${gait}`] = A.trailMarks(animal, gait, 600, 100).map(([x, y, part, turn, mirror, run]) => [Math.round(x * 10) / 10, y, part, turn, mirror, run]);
      ['left', 'right'].forEach(dir => ['soil', 'mud', 'snow', 'sand'].forEach(ground => {
        out.trails.push({ animal, gait, dir, ground, svg: A.trail({ animal, dir, gait, ground }) });
      }));
    });
  });
  out.gaits = Object.fromEntries(Object.entries(A.GAITS).map(([a, g]) => [a, !!g.run]));
  ['track:deer', 'track:giant', 'track:bear.hind', 'fossil:trilobite', 'fossil:ammonite', 'fossil:dinosaur', 'fossil:mammoth', 'gait:walk', 'gait:run', 'gait:stride', 'friend:bigfoot']
    .forEach(key => { out.pictures[key] = ''; });
  Object.keys(out.pictures).forEach(key => { out.pictures[key] = A.pic(key); });
  out.cliffs = [3, 4].map(n => A.cliff(n));
  process.stdout.write(JSON.stringify(out));
})().catch(e => { process.stderr.write(String(e && e.stack || e)); process.exit(1); });
