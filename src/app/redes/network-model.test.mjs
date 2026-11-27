import test from 'node:test';
import assert from 'node:assert/strict';
import { contactLabels, emptyDraft, graphLayout, networkPairs, pairKey, parseDraft, removePerson, summarize } from './network-model.ts';

const person = (id, reviewed = true) => ({ id, name: `Persona ${id}`, age: '', sex: '', relationType: 'Amigo', relationOther: '', residence: 'Barranquilla', universityContext: false, supportFunctions: { A: false, B: false, C: false, D: false, E: false, F: false, G: false }, supportReviewed: reviewed });
const network = (n) => ({ ...emptyDraft(), generalReviewed: true, people: Array.from({ length: n }, (_, i) => person(`p${i}`)) });

test('all-no answers and zero supports are legitimate completed sections', () => {
  const draft = network(3);
  draft.connections = Object.fromEntries(networkPairs(draft.people).map(({key}) => [key, 'no']));
  assert.equal(summarize(draft).finished, true);
  assert.equal(summarize(draft).known, 0);
  assert.equal(summarize(draft).counts.A, 0);
});
test('pending, no and unknown are distinct; only yes is a drawn connection', () => {
  const draft = network(3);
  draft.connections = { 'p0:p1': 'yes', 'p0:p2': 'unknown' };
  const summary = summarize(draft);
  assert.equal(summary.known, 1); assert.equal(summary.unknown, 1);
  assert.equal(summary.answered, 2); assert.equal(summary.pendingPairs, 1);
  assert.equal(summary.finished, false);
});
test('one person needs no pair answers; empty and unreviewed networks stay incomplete', () => {
  assert.equal(summarize(network(1)).finished, true);
  assert.equal(summarize(network(0)).finished, false);
  const draft = network(1); draft.people[0].supportReviewed = false;
  assert.equal(summarize(draft).finished, false);
});
test('counts include contacts with zero support and use each symmetric pair once', () => {
  const draft = network(3); draft.people[0].supportFunctions.C = true;
  draft.connections[pairKey('p2', 'p0')] = 'yes';
  assert.equal(pairKey('p2', 'p0'), pairKey('p0', 'p2'));
  assert.equal(summarize(draft).known, 1); assert.equal(summarize(draft).counts.C, 1);
  assert.equal(networkPairs(network(30).people).length, 435);
});
test('deletion removes only related edges and preserves stable identities', () => {
  const draft = network(3); draft.connections = { 'p0:p1': 'yes', 'p0:p2': 'unknown', 'p1:p2': 'no' };
  const result = removePerson(draft, 'p0');
  assert.deepEqual(result.people.map(p => p.id), ['p1', 'p2']);
  assert.deepEqual(result.connections, { 'p1:p2': 'no' });
  assert.equal(draft.people.length, 3);
});
test('saved file round-trips all questionnaire fields and pending states', () => {
  const draft = network(3); draft.generalInfo = {sex:'Femenino',age:'22',institution:'Prueba',occupation:'Estudiante',academicProgram:'Prueba'};
  draft.people[0].supportFunctions.G = true; draft.people[1].supportReviewed = false;
  draft.people[2].relationType = 'Otra'; draft.people[2].relationOther = 'Docente';
  draft.connections = { 'p0:p1': 'unknown', 'p0:p2': 'no' };
  assert.deepEqual(parseDraft(JSON.stringify(draft)), draft);
});
test('rejects corrupt files, excessive people, invalid answers and orphan edges', () => {
  assert.throws(() => parseDraft('{'));
  assert.throws(() => parseDraft(JSON.stringify(network(31))));
  const duplicate = network(2); duplicate.people[1].id = 'p0';
  assert.throws(() => parseDraft(JSON.stringify(duplicate)));
  const bad = network(2); bad.connections = { 'p0:p1': false };
  assert.throws(() => parseDraft(JSON.stringify(bad)));
  bad.connections = { 'p0:p1': ['yes'] }; assert.throws(() => parseDraft(JSON.stringify(bad)));
  bad.connections = { 'p0:missing': 'yes' }; assert.throws(() => parseDraft(JSON.stringify(bad)));
  bad.connections = {}; bad.people[0].supportFunctions.A = 'yes'; assert.throws(() => parseDraft(JSON.stringify(bad)));
  assert.throws(() => parseDraft('x'.repeat(1_000_001)));
});
test('unanswered contact details stay unanswered after saving and reopening', () => {
  const draft = network(1);
  Object.assign(draft.people[0], { relationType: "", residence: "", universityContext: null });
  assert.deepEqual(parseDraft(JSON.stringify(draft)), draft);
  draft.people[0].universityContext = "";
  assert.throws(() => parseDraft(JSON.stringify(draft)));
});
test('browser age formats normalize to whole years and reject out-of-range values', () => {
  const draft = network(1);
  draft.generalInfo.age = '2e1';
  draft.people[0].age = '022.0';
  const imported = parseDraft(JSON.stringify(draft));
  assert.equal(imported.generalInfo.age, '20');
  assert.equal(imported.people[0].age, '22');
  for (const invalid of ['9', '100', '20.5', '0x20']) {
    draft.generalInfo.age = invalid;
    assert.throws(() => parseDraft(JSON.stringify(draft)));
  }
});
test('repeated aliases get distinct labels without changing saved names', () => {
  const { people } = network(3);
  people[0].name = 'Dani';
  people[1].name = 'dani';
  people[2].name = 'Luz';
  const labels = contactLabels(people);
  assert.deepEqual([...labels.values()], ['Dani (1)', 'dani (2)', 'Luz']);
  assert.deepEqual(people.map((person) => person.name), ['Dani', 'dani', 'Luz']);
});
test('up to 30 nodes are spaced apart and fit within the SVG bounds', () => {
  for (let n = 1; n <= 30; n++) {
    const {people} = network(n);
    people.forEach((person, i) => Object.keys(person.supportFunctions).slice(0, i % 8).forEach(key => { person.supportFunctions[key] = true; }));
    const {size, positions} = graphLayout(people);
    for (const p of positions) { assert.ok(p.x >= 40 && p.x <= size - 40); assert.ok(p.y >= 40 && p.y <= size - 50); }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(positions[i].x - positions[j].x, positions[i].y - positions[j].y) > 60);
  }
});
test('more marked support types place a larger node closer to the center', () => {
  const { people } = network(4);
  people[1].supportFunctions.C = true;
  people[2].supportFunctions.G = true;
  people[3].supportFunctions = Object.fromEntries(Object.keys(people[3].supportFunctions).map(key => [key, true]));
  const { positions } = graphLayout(people);
  assert.ok(positions[0].distance > positions[1].distance && positions[1].distance > positions[3].distance);
  assert.ok(positions[0].radius < positions[1].radius && positions[1].radius < positions[3].radius);
  assert.equal(positions[1].distance, positions[2].distance);
});
