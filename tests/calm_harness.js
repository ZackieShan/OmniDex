// Runs static/js/calmbook.js and static/js/calm.js (registration only: no screen) outside a browser and
// prints, as JSON, what the tests look at: the game as it registers, every story at every level (the
// ideas offered, deterministic and dealt by many seeds), the tools and what the screen can practise, the
// scenes' places, things and cast, every line the game can say (the filled-in ones too), a visit's
// stories for made-up players, what is kept from junk, and the score. Used by tests/test_calm.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const out = { errors: [] };
Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
globalThis.QuizDex = { register(game) { out.game = { id: game.id, title: game.title, icon: game.icon, subject: game.subject, min: game.min, max: game.max, steps: game.steps, blurb: game.blurb, start: typeof game.start }; } };
const js = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
vm.runInThisContext(js('calmbook.js'), { filename: 'calmbook.js' });
vm.runInThisContext(js('calm.js'), { filename: 'calm.js' });
vm.runInThisContext(js('cryptidfriends.js'), { filename: 'cryptidfriends.js' });
const B = globalThis.CalmBook, S = globalThis.CalmScreen, F = globalThis.CryptidFriends;

function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const LEVELS = Array.from({ length: 12 }, (_, i) => i + 3);

out.screen = { kinds: S.KINDS, places: S.PLACES, props: S.PROPS, faces: S.FACES, keep: S.KEEP };
out.friends = F.ids();
out.tools = B.TOOLS.map(t => ({ id: t.id, name: t.name, icon: t.icon, min: t.min || 3, teach: t.teach, again: t.again, steps: t.steps, done: t.done }));
out.feelings = B.FEELINGS.map(f => f.id);
out.anyFeeling = Object.keys(B.ANY_FEELING);
out.traps = B.TRAPS.map(t => t.id);
out.deals = B.DEALS.map(d => ({ id: d.id, size: d.size, min: d.min || 3 }));
out.first = B.FIRST;
out.bands = LEVELS.map(L => [L, B.band(L), B.perVisit(L), B.helpfulCount(L), B.faceCount(L)]);
out.stories = B.STORIES.map(s => {
  const levels = {};
  LEVELS.forEach(L => {
    const fixed = B.offered(s, L).map(c => c.id);
    const dealt = new Set(), counts = [];
    for (let k = 0; k < 200; k++) {
      const o = B.offered(s, L, seeded(k * 31 + L));
      counts.push([o.filter(c => c.ok).length, o.filter(c => !c.ok).length, new Set(o.map(c => c.id)).size === o.length]);
      o.forEach(c => dealt.add(c.id));
    }
    levels[L] = { fixed, dealt: [...dealt].sort(), counts: [...new Set(counts.map(x => x.join()))], tell: B.tellOf(s, L), faces: B.facesFor(s, L), facesDealt: B.facesFor(s, L, seeded(L)) };
  });
  return { id: s.id, title: s.title, scene: s.scene, when: s.when, deal: s.deal || null, likely: s.likely, feel: Object.keys(s.feel), end: s.end,
    choices: s.choices.map(c => Object.assign({}, c)), levels };
});
// every "I feel" sentence a reader can build (any feeling, every story, every idea that is practised in words)
out.feelWords = [];
B.STORIES.forEach(s => s.choices.filter(c => c.ok && c.tool === 'words').forEach(c => B.FEELINGS.forEach(f => out.feelWords.push(B.feelWords(f.id, s.when, c.want).join(' ')))));
out.feelWords.push(B.feelWords(B.PRACTICE.feeling, B.PRACTICE.when, B.PRACTICE.want).join(' '));
// every line, and the lines made from templates
const filled = [];
B.TOOLS.forEach(t => filled.push(B.fill(B.SAYS.newTool, { tool: t.name })));
B.FEELINGS.forEach(f => { filled.push(B.fill(B.SAYS.helpWords, { feeling: f.word })); B.SIZES.more.concat(B.SIZES.little).forEach(sz => filled.push(B.fill(B.SAYS.named, { feeling: f.word, size: sz }))); });
out.lines = B.lines();
out.filled = filled;
out.templates = out.lines.filter(x => /[{}]/.test(x));
out.notHelpful = [].concat(...B.STORIES.map(s => s.choices.filter(c => !c.ok).map(c => c.says)));
out.trapThoughts = [].concat(...B.TRAPS.map(t => [t.trap].concat(t.worse)));
// a visit's stories for made-up players: never heard, some heard, everything heard
out.visits = {};
LEVELS.forEach(L => {
  const first = B.pick(L, { heard: {} }, seeded(L)).map(s => s.id);
  const some = B.pick(L, { heard: { gametime: 2, leftout: 1, share: 1, lose: 1 } }, seeded(L + 100)).map(s => s.id);
  const all = {}; B.STORIES.forEach((s, i) => { all[s.id] = 1 + (i % 3); });
  const most = B.pick(L, { heard: all }, seeded(L + 200)).map(s => s.id);
  out.visits[L] = { first, some, most, least: B.STORIES.filter(s => all[s.id] === 1).map(s => s.id) };
});
// what is kept, from anything a screen can hold
out.kept = [
  B.keptOf(null, 'Kid 1'), B.keptOf([], 'Kid 1'), B.keptOf({ 'Kid 1': 'oops' }, 'Kid 1'),
  B.keptOf({ 'Kid 1': { met: 'yes', kit: ['balloon', 'nope', 'balloon', 7, 'jar'], heard: { gametime: '3', nothing: 2, leftout: -1, share: 2.7 }, visits: '4' } }, 'Kid 1'),
  B.keptOf({ 'Kid 1': { met: true, kit: 'balloon', heard: [], visits: -3 } }, 'Kid 1'),
  B.keptOf({ 'Kid 2': { met: true, kit: ['box'] } }, 'Kid 1'),
];
out.scores = [[0, 3], [3, 3], [5, 3], [6, 3], [8, 4], [9, 3], [-1, 3]].map(([s, n]) => [s, n, B.score(s, n)]);
out.fill = [B.fill('a {x} b {y}', { x: 1 }), B.cap('hello')];
// ---- Cryptid Quest's calm challenge: every form a chapter can ask for, at every level, for one and for a group ----
const FORMS = B.QUEST_TOOLS.map(tool => ({ tool })).concat([{ tool: 'auto' }, {}, { tool: 'nope' }, { task: 'feelings' }], B.MOODS.map(mood => ({ task: 'feelings', mood })),
  B.MOODS.map(mood => ({ tool: 'balloon', mood })), ['dream', 'hike', 'lab', 'sign', 'moon'].map(theme => ({ tool: 'jar', theme })));
const WHO = [{ who: 'the Yeti', plural: false }, { who: 'the Greys', plural: true }, { who: 'Nessie', plural: false }];
out.quest = { forms: FORMS, plans: 0, tools: {}, moods: {}, faces: {}, ideas: {}, tasks: {}, themes: {}, lines: 0, longest: 0, problems: [], firstLines: {} };
const Qo = out.quest;
const problem = (what, detail) => { if (Qo.problems.length < 40) Qo.problems.push(what + ': ' + JSON.stringify(detail).slice(0, 300)); };
FORMS.forEach((data, fi) => LEVELS.forEach(L => WHO.forEach((n, wi) => {
  for (let k = 0; k < 6; k++) {
    const plan = B.questPlan(data, L, seeded(fi * 1000 + L * 10 + wi * 3 + k), n);
    Qo.plans += 1;
    Qo.tasks[plan.task] = (Qo.tasks[plan.task] || 0) + 1;
    if (plan.tool) Qo.tools[plan.tool] = (Qo.tools[plan.tool] || 0) + 1;
    Qo.moods[plan.mood] = (Qo.moods[plan.mood] || 0) + 1;
    Qo.themes[plan.theme || '-'] = (Qo.themes[plan.theme || '-'] || 0) + 1;
    const lines = Object.values(plan.lines).flat().filter(x => typeof x === 'string').concat((plan.ideas || []).map(i => i.reply));
    lines.forEach(x => { Qo.lines += 1; Qo.longest = Math.max(Qo.longest, x.length); if (x.length > 160 || /[{}]/.test(x)) problem('a line', x); });
    if (n.plural && lines.some(x => x.includes(n.who + ' is '))) problem('"is" for a group', lines.find(x => x.includes(n.who + ' is ')));
    if (!n.plural && lines.some(x => x.includes(n.who + ' are '))) problem('"are" for one', lines.find(x => x.includes(n.who + ' are ')));
    if (plan.task === 'tool') {
      if (!B.QUEST_TOOLS.includes(plan.tool)) problem('a tool', plan.tool);
      if (B.QUEST_TOOLS.includes(data.tool) && plan.tool !== data.tool) problem('the tool asked for', [data.tool, plan.tool]);
      if (!plan.lines.teach || !plan.breaths || !plan.boxes) problem('a tool plan', plan.lines);
    } else {
      const rights = plan.faces.filter(f => plan.rightFaces.includes(f));
      if (plan.faces.length !== (L <= 5 ? 4 : 6) || new Set(plan.faces).size !== plan.faces.length || !rights.length || plan.faces.some(f => !B.feelingOf(f))) problem('the faces', plan.faces);
      const good = plan.ideas.filter(i => i.ok).length, bad = plan.ideas.filter(i => !i.ok).length;
      if (good !== (L <= 5 ? 2 : 3) || bad !== 1) problem('the ideas', plan.ideas.map(i => [i.id, i.ok]));
      Qo.faces[plan.faces.length] = (Qo.faces[plan.faces.length] || 0) + 1;
      Qo.ideas[plan.ideas.length] = (Qo.ideas[plan.ideas.length] || 0) + 1;
      if (plan.lines.wrong.length !== 2 || !plan.lines.ask || !plan.lines.ideaAsk || !plan.lines.right) problem('a feelings plan', plan.lines);
    }
    if (data.mood && plan.mood !== data.mood) problem('the mood asked for', [data.mood, plan.mood]);
    if (!data.mood && plan.task === 'tool' && plan.mood !== 'grumpy') problem('a tool\'s mood unasked', plan.mood);
    if (fi === 0 && L === 7 && wi === 0) Qo.firstLines[k] = plan.lines.look;
  }
})));
// with the Quest's own picker: what it hands back is what is said
const handed = B.questPlan({ tool: 'balloon' }, 7, seeded(3), WHO[0], text => 'PICKED:' + text.length);
Qo.picked = handed.lines.look;
Qo.questLines = B.questLines().length;
Qo.ways = 0; Qo.longestWay = 0;
B.questLines().forEach(l => WHO.forEach(n => B.ways(B.fillQuest(l, n)).forEach(w => { Qo.ways += 1; Qo.longestWay = Math.max(Qo.longestWay, w.length); if (/[{}]/.test(w)) problem('a way left unfilled', w); })));
const questOnly = []; (function add(x) { if (typeof x === 'string') questOnly.push(x); else if (Array.isArray(x)) x.forEach(add); else if (x && typeof x === 'object') Object.values(x).forEach(add); })(B.QUEST);
Qo.questOnly = questOnly.length;
Qo.allWays = [].concat(...B.questLines().map(l => B.ways(B.fillQuest(l, WHO[0]))));
Qo.notHelpful = [].concat(...Object.values(B.MOOD_IDEAS).map(list => list.filter(i => !i.ok).map(i => i.says)));
Qo.fewWays = questOnly.filter(l => B.ways(B.fillQuest(l, WHO[0])).length < 3);
Qo.cueWays = ['balloon', 'starfish'].map(t => ['in', 'out'].map(k => B.ways(B.QUEST.steps[t][k]).length));
Qo.scores = [[{ task: 'tool' }, B.questScore({ task: 'tool' })], [{ task: 'tool', helped: true }, B.questScore({ task: 'tool', helped: true })],
  [{ task: 'feelings' }, B.questScore({ task: 'feelings' })], [{ task: 'feelings', faceMisses: 1 }, B.questScore({ task: 'feelings', faceMisses: 1 })],
  [{ task: 'feelings', faceMisses: 3, ideaMisses: 1 }, B.questScore({ task: 'feelings', faceMisses: 3, ideaMisses: 1 })]];
Qo.plural = [B.plural('greys', {}, []), B.plural('yeti', {}, []), B.plural('yeti', { plural: true }, []), B.plural('mantis', {}, []), B.plural('newgroup', {}, ['newgroup'])];
Qo.vary = [B.vary('{a|b}{|c}', () => 0.99), B.vary('x {one|{two|three}} y', () => 0), B.vary('{who} left alone', () => 0)];
Qo.mini = typeof (globalThis.QuestMinis || {}).calm;
const art = globalThis.CalmArt || {};
Qo.art = [typeof art.fairy === 'function' ? art.fairy(90) : null, typeof art.doctor === 'function' ? art.doctor(200) : null].map(x => (x ? [x.slice(0, 5), /height="90"|height="200"/.test(x), x.length] : null));
process.stdout.write(JSON.stringify(out));
