'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function loadSRS(){
  const engine={
    newCard(id,now){return {cardId:String(id),state:0,dueAt:new Date(now).toISOString(),lastReviewAt:null,reps:0,lapses:0,stability:0,difficulty:0};},
    review(card,grade,now){
      const days=[1,1,3,4][grade];
      const due=new Date(now);due.setUTCDate(due.getUTCDate()+days);
      return {card:{...card,state:1,dueAt:due.toISOString(),lastReviewAt:new Date(now).toISOString(),reps:card.reps+1,lapses:card.lapses+(grade===0?1:0),stability:2+grade,difficulty:5-grade},revlog:{rating:grade+1,reviewTime:new Date(now).toISOString()}};
    }
  };
  const context={window:{EnglishPocketFSRS:{ready:Promise.resolve(engine)}},Date,Promise};
  vm.runInNewContext(fs.readFileSync(require.resolve('../scheduler.js'),'utf8'),context);
  return context.window.EnglishPocketSRS;
}
test('adds a word once and makes it due immediately',()=>{
  const srs=loadSRS(),state={};
  srs.add(state,42);srs.add(state,42);
  assert.deepEqual(Array.from(state.reviewWords),[42]);
  assert.deepEqual(Array.from(srs.queue(state)),[42]);
});
test('FSRS review persists the card, revlog and model metadata',async()=>{
  const srs=loadSRS(),state={};
  srs.add(state,7);
  const now=new Date('2026-12-27T12:00:00.000Z');
  const card=await srs.rate(state,7,2,now);
  assert.equal(card.cardId,'7');
  assert.equal(state.fsrsMeta.algorithm,'FSRS-7');
  assert.equal(state.fsrsCards['7'].stability,4);
  assert.equal(state.reviewLog[0].algorithm,'fsrs-7');
  assert.equal(state.reviewLog[0].fsrsGrade,3);
  assert.equal(state.reviewWords.length,0);
  assert.deepEqual(Array.from(srs.queue(state)),[]);
});
test('legacy SM-2 due dates remain active until the first FSRS rating',async()=>{
  const srs=loadSRS(),state={reviewSchedule:{9:{interval:8,ease:2.5,reps:4,lapses:1,due:'2026-12-27'}}};
  assert.deepEqual(Array.from(srs.queue(state)),[9]);
  await srs.rate(state,9,0,new Date('2026-12-27T12:00:00.000Z'));
  assert.ok(state.fsrsCards['9']);
  assert.equal(state.reviewSchedule['9'].interval,8);
  assert.deepEqual(Array.from(srs.queue(state)),[]);
});
test('manually queued FSRS cards remain due even when their scheduled date is later',async()=>{
  const srs=loadSRS(),state={};
  await srs.rate(state,12,2,new Date('2026-12-27T12:00:00.000Z'));
  srs.add(state,12);
  assert.deepEqual(Array.from(srs.queue(state)),[12]);
});
test('review history is newest-first and bounded to 5000 events',async()=>{
  const srs=loadSRS(),state={reviewLog:Array.from({length:5000},(_,i)=>({wordId:i}))};
  await srs.rate(state,5001,2,new Date('2026-12-27T12:00:00.000Z'));
  assert.equal(state.reviewLog.length,5000);
  assert.equal(state.reviewLog.at(-1).wordId,5001);
  assert.equal(srs.history(state,1)[0].wordId,5001);
  assert.equal(srs.history(state,0).length,0);
});
