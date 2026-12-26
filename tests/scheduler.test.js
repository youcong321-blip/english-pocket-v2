'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function loadSRS(){
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../scheduler.js'),'utf8'),context);
  return context.window.EnglishPocketSRS;
}
test('add queues a word once and makes it due today',()=>{
  const srs=loadSRS(),state={};
  srs.add(state,42);srs.add(state,42);
  assert.deepEqual(Array.from(state.reviewWords),[42]);
  assert.deepEqual(Array.from(srs.queue(state)),[42]);
});
test('rating removes a word from the queue and records a durable event',()=>{
  const srs=loadSRS(),state={};
  srs.add(state,7);
  const now=new Date('2026-12-27T12:00:00.000Z');
  const result=srs.rate(state,7,2,now);
  assert.equal(result.interval,1);
  assert.equal(state.reviewWords.length,0);
  assert.equal(state.reviewLog.length,1);
  assert.equal(state.reviewLog[0].wordId,7);
  assert.equal(state.reviewLog[0].rating,2);
  assert.equal(state.reviewLog[0].algorithm,'sm2-lite-v1');
  assert.deepEqual(Array.from(srs.queue(state)),[]);
});
test('forgotten rating resets repetitions and increments lapses',()=>{
  const srs=loadSRS(),state={reviewSchedule:{9:{interval:8,ease:2.5,reps:4,lapses:1,due:'2026-12-27'}}};
  const result=srs.rate(state,9,0,new Date('2026-12-27T12:00:00.000Z'));
  assert.equal(result.interval,1);
  assert.equal(result.reps,0);
  assert.equal(result.lapses,2);
  assert.equal(result.ease,2.3);
});
test('history returns newest first and respects zero limit',()=>{
  const srs=loadSRS(),state={};
  srs.rate(state,1,2,new Date('2026-12-26T12:00:00.000Z'));
  srs.rate(state,2,3,new Date('2026-12-27T12:00:00.000Z'));
  assert.equal(srs.history(state,1)[0].wordId,2);
  assert.equal(srs.history(state,0).length,0);
});
test('review log is bounded to the latest 5000 events',()=>{
  const srs=loadSRS(),state={reviewLog:Array.from({length:5000},(_,i)=>({wordId:i}))};
  srs.rate(state,5001,2,new Date('2026-12-27T12:00:00.000Z'));
  assert.equal(state.reviewLog.length,5000);
  assert.equal(state.reviewLog.at(-1).wordId,5001);
});
