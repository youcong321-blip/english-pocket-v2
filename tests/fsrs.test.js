'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {DefaultScheduler,Rating}=require('ts-fsrs');

test('official ts-fsrs library runs the FSRS-7 model for all four ratings',async()=>{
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
