'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function load(file,context){vm.runInNewContext(fs.readFileSync(require.resolve(file),'utf8'),context);}
test('beginner course references existing words, grammar, phrases, dialogues and readings',()=>{
  const context={window:{}};
  for(const file of ['../vocab.js','../phrases.js','../grammar.js','../dialogues.js','../reading.js','../course.js'])load(file,context);
  const course=context.window.BEGINNER_COURSE;
  const ids=new Set(context.window.VOCAB_DATA.map(x=>x.id));
  const grammar=new Set(context.window.GRAMMAR_DATA.map(x=>x.id));
  const scenes=new Set(context.window.PHRASES_DATA.map(x=>x.scene));
  const dialogues=new Set(context.window.DIALOGUES_DATA.map(x=>x.id));
  const readings=new Set(context.window.READING_DATA.map(x=>x.id));
  assert.equal(course.lessons.length,12);
  for(const lesson of course.lessons){
    assert.ok(lesson.wordIds.length>=10,lesson.id+' needs vocabulary');
    assert.ok(lesson.wordIds.every(id=>ids.has(id)),lesson.id+' has unknown word id');
    assert.ok(lesson.grammarIds.every(id=>grammar.has(id)),lesson.id+' has unknown grammar id');
    assert.ok(lesson.phraseScenes.every(scene=>scenes.has(scene)),lesson.id+' has unknown phrase scene');
    assert.ok(dialogues.has(lesson.dialogueId),lesson.id+' has unknown dialogue');
    assert.ok(readings.has(lesson.readingId),lesson.id+' has unknown reading');
  }
});
test('course note avoids claiming official CEFR vocabulary certification',()=>{
  const context={window:{}};
  load('../course.js',context);
  assert.match(context.window.BEGINNER_COURSE.note,/不代表官方 CEFR 单词分级/);
});
