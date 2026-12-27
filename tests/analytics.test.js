'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function load(){
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../analytics.js'),'utf8'),context);
 return context.window.EnglishPocketAnalytics;
}
test('weekly analytics uses local calendar dates and chronological order',()=>{
 const a=load(),now=new Date(2026,11,27,12,0,0);
 const result=a.weekly({todayCountByDate:{'2026-12-21':2,'2026-12-27':5}},now);
 assert.equal(result.days.length,7);
 assert.equal(result.days[0].date,'2026-12-21');
 assert.equal(result.days[6].date,'2026-12-27');
 assert.equal(result.total,7);
 assert.equal(result.average,1);
});
test('review analytics counts only valid events in the seven-day window',()=>{
 const a=load(),now=new Date(2026,11,27,12);
 const result=a.weekly({todayCountByDate:{},reviewLog:[
  {reviewedAt:'2026-12-26T23:00:00.000Z',reviewDate:'2026-12-27',rating:0},
  {reviewedAt:'2026-12-25T10:00:00.000Z',rating:2},
  {reviewedAt:'2026-12-20T10:00:00.000Z',rating:3},
  {reviewedAt:'not-a-date',rating:1},
  {reviewedAt:'2026-12-26T10:00:00.000Z',rating:8}
 ]},now);
 assert.equal(result.reviewCount,3);
 assert.deepEqual(Array.from(result.ratings),[1,0,1,0]);
 assert.equal(result.allTimeReviews,5);
});
test('empty and malformed state produces zeroed analytics',()=>{
 const result=load().weekly({},new Date(2026,0,1,12));
 assert.equal(result.total,0);
 assert.equal(result.reviewCount,0);
 assert.equal(result.average,0);
 assert.deepEqual(Array.from(result.ratings),[0,0,0,0]);
});

test('weekly review analytics prefers stored local review date over UTC timestamp',()=>{
 const result=load().weekly({todayCountByDate:{},reviewLog:[
  {reviewedAt:'2026-12-26T23:30:00.000Z',reviewDate:'2026-12-27',rating:2}
 ]},new Date(2026,11,27,12));
 assert.equal(result.reviewCount,1);
 assert.equal(result.ratings[2],1);
});
