// Runs static/js/quest.js outside a browser for the engine's newer parts, and prints as JSON what
// tests/test_questengine.py looks at: an SVG given the namespace a picture needs, and a chapter told when a step
// is said by somebody there is not. (tests/quest_harness.js has the rest.)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
globalThis.QuizDex = { register() {}, level: () => 8 };
const CAST = ['bigfoot', 'nessie', 'mothman', 'skunkape'].map(id => ({ id }));                // (the cast, as far as these tests need it)
globalThis.CryptidFriends = { LIST: CAST, byId: id => CAST.find(f => f.id === id) || null };
const load = file => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', file), 'utf8'), { filename: file });
load('vary.js');
load('questbook.js');
load('questch1.js');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'quest_practice.js'), 'utf8'), { filename: 'quest_practice.js' });
load('quest.js');
const B = globalThis.QuestBook, Q = globalThis.Quest;
const out = {};
out.svg = [
  '<svg viewBox="0 0 10 10"><circle r="3"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>',
  '<?xml version="1.0"?><svg width="2"><use xlink:href="#a"/></svg>',
  '<svg\nviewBox="0 0 4 4"><g/></svg>',
  '',
].map(Q.fullSvg);
const sayer = who => Q.checkChapter(B.shape({ id: 'c7', n: 7, home: 'treehouse', stops: { treehouse: {}, a: {} }, sites: {
  a: { stages: [{ steps: [{ id: 'hi', say: 'Hello, Agent.', who }] }] } } }));
out.who = { fairy: sayer('dewdrop'), cast: sayer('nessie'), storyteller: sayer('storyteller'), professor: sayer('professor'), nobody: sayer('moonfairy') };
const PR = B.shape(Object.assign({}, globalThis.QuestPractice));
out.practice = { problems: Q.checkChapter(PR), said: PR.sites.pond.stages[0].steps.filter(x => x.who).map(x => [x.id, x.who]) };
process.stdout.write(JSON.stringify(out));
