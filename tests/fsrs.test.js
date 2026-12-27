'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {DefaultScheduler,Rating}=require('ts-fsrs');

test('official ts-fsrs library runs FSRS-7 for all four grades',async()=>{
  const scheduler=await DefaultScheduler({version:'FSRS-7',enableFuzz:false});
  const grades=[Rating.Again,Rating.Hard,Rating.Good,Rating.Easy];
  for(const grade of grades){
    const now=new Date('2026-12-27T12:00:00.000Z');
    const card=scheduler.newCard({cardId:'test-'+grade,now});
    const result=scheduler.review({card,grade,now});
    assert.ok(result.card.dueAt instanceof Date);
    assert.ok(result.card.stability>0);
    assert.ok(result.card.difficulty>0);
    assert.equal(result.revlog.rating,grade);
  }
});

test('generated offline bundle restores serialized FSRS cards and maps four grades',async()=>{
  const context={window:{},localStorage:{getItem:()=>JSON.stringify({fsrsDesiredRetention:0.95})},Date,Promise,console};
  vm.runInNewContext(fs.readFileSync(require.resolve('../fsrs.bundle.js'),'utf8'),context);
  const api=context.window.EnglishPocketFSRS;
  const engine=await api.ready;
  assert.equal(engine.version,'FSRS-7');
  assert.equal(engine.desiredRetention,0.95);
  const now=new Date('2026-12-27T12:00:00.000Z');
  const card=engine.newCard('browser-test',now);
  assert.equal(typeof card.dueAt,'string');
  for(const grade of [0,1,2,3]){
    const result=engine.review(card,grade,now);
    assert.equal(typeof result.card.dueAt,'string');
    assert.equal(typeof result.revlog.reviewTime,'string');
    assert.equal(result.revlog.rating,grade+1);
    assert.ok(result.card.stability>0);
  }
});

test('retention defaults to 90 percent when no preference exists',async()=>{
  const context={window:{},localStorage:{getItem:()=>null},Date,Promise,console};
  vm.runInNewContext(fs.readFileSync(require.resolve('../fsrs.bundle.js'),'utf8'),context);
  assert.equal((await context.window.EnglishPocketFSRS.ready).desiredRetention,0.9);
});

test('retention can be changed and is clamped to safe supported bounds',async()=>{
  const context={window:{},localStorage:{getItem:()=>null},Date,Promise,console};
  vm.runInNewContext(fs.readFileSync(require.resolve('../fsrs.bundle.js'),'utf8'),context);
  const api=context.window.EnglishPocketFSRS;
  assert.equal((await api.configure(0.85)).desiredRetention,0.85);
  assert.equal((await api.configure(0.5)).desiredRetention,0.8);
  assert.equal((await api.configure(0.99)).desiredRetention,0.97);
});
