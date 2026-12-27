'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadData(file, globalName) {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve('../' + file), 'utf8'), context);
  return context.window[globalName];
}

const vocab = loadData('vocab.js', 'VOCAB_DATA');
const phrases = loadData('phrases.js', 'PHRASES_DATA');
const dialogues = loadData('dialogues.js', 'DIALOGUES_DATA');
const grammar = loadData('grammar.js', 'GRAMMAR_DATA');

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[’‘\`]/g, "'")
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function assertUniqueRecords(records, { label, textField }) {
  const ids = Array.from(records, item => item.id);
  assert.ok(ids.every(Number.isInteger), label + ': every record must have an integer id');
  assert.equal(new Set(ids).size, records.length, label + ': duplicate ids');
  assert.deepEqual(
    [...ids].sort((a, b) => a - b),
    Array.from({ length: records.length }, (_, i) => i + 1),
    label + ': ids must be continuous from 1'
  );

  const normalizedText = Array.from(records, item => normalize(item[textField]));
  assert.ok(normalizedText.every(Boolean), label + ': empty primary text');
  assert.equal(new Set(normalizedText).size, records.length, label + ': duplicate normalized primary text');

  const placeholder = /(lorem ipsum|placeholder|待补充|示例内容|test data|todo)/i;
  const placeholders = Array.from(records).filter(item =>
    Object.values(item).some(value => typeof value === 'string' && placeholder.test(value))
  );
  assert.deepEqual(Array.from(placeholders, item => item.id), [], label + ': placeholder content detected');
}

test('vocabulary contains exactly 1,000 complete, unique entries', () => {
  assert.equal(vocab.length, 1000);
  assertUniqueRecords(vocab, { label: 'vocabulary', textField: 'word' });
  for (const field of ['word', 'phonetic', 'pos', 'meaning', 'en', 'zh', 'category']) {
    assert.ok(vocab.every(item => typeof item[field] === 'string' && item[field].trim()), 'vocabulary missing ' + field);
  }
});

test('practical phrases contain exactly 500 complete, unique entries', () => {
  assert.equal(phrases.length, 500);
  assertUniqueRecords(phrases, { label: 'phrases', textField: 'en' });
  for (const field of ['en', 'zh', 'scene', 'tone', 'example', 'exampleZh']) {
    assert.ok(phrases.every(item => typeof item[field] === 'string' && item[field].trim()), 'phrases missing ' + field);
  }
});

test('dialogues contain exactly 50 complete, unique scenarios', () => {
  assert.equal(dialogues.length, 50);
  assertUniqueRecords(dialogues, { label: 'dialogues', textField: 'title' });
  for (const item of dialogues) {
    assert.ok(item.title && item.scene, 'dialogue ' + item.id + ': missing title or scene');
    assert.ok(Array.isArray(item.lines) && item.lines.length >= 2, 'dialogue ' + item.id + ': insufficient lines');
    for (const [index, line] of item.lines.entries()) {
      for (const field of ['role', 'speaker', 'en', 'zh']) {
        assert.ok(typeof line[field] === 'string' && line[field].trim(), 'dialogue ' + item.id + ', line ' + (index + 1) + ': missing ' + field);
      }
    }
    assert.ok(Array.isArray(item.keyWords) && item.keyWords.length > 0, 'dialogue ' + item.id + ': missing key words');
    assert.ok(item.keySentence && item.keySentence.en && item.keySentence.zh, 'dialogue ' + item.id + ': missing key sentence');
  }
});

test('grammar contains exactly 30 complete, unique learning points', () => {
  assert.equal(grammar.length, 30);
  assertUniqueRecords(grammar, { label: 'grammar', textField: 'title' });
  for (const item of grammar) {
    for (const field of ['title', 'rule', 'explain', 'mistake']) {
      assert.ok(typeof item[field] === 'string' && item[field].trim(), 'grammar ' + item.id + ': missing ' + field);
    }
    assert.ok(Array.isArray(item.examples) && item.examples.length > 0, 'grammar ' + item.id + ': missing examples');
    for (const example of item.examples) {
      assert.ok(example.en && example.zh, 'grammar ' + item.id + ': incomplete example');
    }
  }
});
