/* Offline FSRS-7 spaced-repetition scheduler.
 * Uses the official ts-fsrs v6 implementation, bundled locally for PWA/offline use.
 * Legacy SM-2 schedules remain intact until each card receives its first FSRS review.
 */
(function(){
  'use strict';
  const MAX_REVIEW_LOG=5000;
  function dateKey(date=new Date()){
    const d=date instanceof Date?date:new Date(date);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function dayNumber(key){
    const p=String(key).split('-').map(Number);
    return Math.floor(Date.UTC(p[0],p[1]-1,p[2])/86400000);
  }
  function addDays(key,days){
    const d=new Date((dayNumber(key)+days)*86400000);
    return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
  }
  function ensure(state){
    if(!state.reviewSchedule||typeof state.reviewSchedule!=='object'||Array.isArray(state.reviewSchedule))state.reviewSchedule={};
    if(!Array.isArray(state.reviewWords))state.reviewWords=[];
    if(!Array.isArray(state.reviewLog))state.reviewLog=[];
    if(!state.fsrsCards||typeof state.fsrsCards!=='object'||Array.isArray(state.fsrsCards))state.fsrsCards={};
    return state.reviewSchedule;
  }
  function cardDue(card){
    const value=card&&card.dueAt;
    const time=value instanceof Date?value.getTime():Date.parse(value);
    return Number.isFinite(time)?time:Infinity;
  }
  function queue(state){
    const schedules=ensure(state),now=Date.now(),today=dateKey();
    const ids=new Set(state.reviewWords.map(Number).filter(Number.isFinite));
    Object.keys(schedules).forEach(id=>{
      if(state.fsrsCards[id])return;
      const item=schedules[id];
      if(item&&typeof item.due==='string'&&item.due<=today)ids.add(Number(id));
    });
    Object.keys(state.fsrsCards).forEach(id=>{
      if(cardDue(state.fsrsCards[id])<=now)ids.add(Number(id));
    });
    const manuallyQueued=new Set(state.reviewWords.map(Number));
    return [...ids].filter(id=>Number.isFinite(id)).sort((a,b)=>{
      if(manuallyQueued.has(a)!==manuallyQueued.has(b))return manuallyQueued.has(a)?-1:1;
      const ca=state.fsrsCards[a],cb=state.fsrsCards[b];
      const da=ca?cardDue(ca):(schedules[a]?.due?Date.parse(schedules[a].due+'T00:00:00'):now);
      const db=cb?cardDue(cb):(schedules[b]?.due?Date.parse(schedules[b].due+'T00:00:00'):now);
      return da-db||a-b;
    });
  }
  function add(state,id){
    if(!Number.isFinite(Number(id)))return null;
    const schedules=ensure(state),key=String(Number(id)),today=dateKey();
    if(!schedules[key])schedules[key]={interval:0,ease:2.5,reps:0,lapses:0,due:today,lastReviewed:null};
    schedules[key].due=today;
    if(!state.reviewWords.some(x=>Number(x)===Number(id)))state.reviewWords.push(Number(id));
    return schedules[key];
  }
  async function rate(state,id,rating,now=new Date()){
    if(!Number.isFinite(Number(id)))return null;
    const schedules=ensure(state),key=String(Number(id)),today=dateKey(now);
    const engine=await window.EnglishPocketFSRS.ready;
    const previous=state.fsrsCards[key]||null;
    const card=previous||engine.newCard(key,now);
    const result=engine.review(card,rating,now);
    const dueAt=new Date(result.card.dueAt);
    const intervalAfter=Math.max(0,(dueAt.getTime()-now.getTime())/86400000);
    const previousDue=previous?cardDue(previous):NaN;
    const intervalBefore=Number.isFinite(previousDue)?Math.max(0,(previousDue-now.getTime())/86400000):Math.max(0,Number(schedules[key]?.interval)||0);
    state.fsrsCards[key]=result.card;
    state.fsrsMeta={algorithm:'FSRS-7',library:'ts-fsrs',libraryVersion:'6.0.1',desiredRetention:engine.desiredRetention};
    state.reviewWords=state.reviewWords.filter(x=>Number(x)!==Number(id));
    state.reviewLog.push({
      wordId:Number(id),reviewedAt:now.toISOString(),reviewDate:today,
      rating:Math.max(0,Math.min(3,Math.trunc(Number(rating)||0))),
      fsrsGrade:Math.max(1,Math.min(4,Math.trunc(Number(rating)||0)+1)),
      intervalBefore,intervalAfter,due:dateKey(dueAt),algorithm:'fsrs-7',
      fsrsRevlog:result.revlog
    });
    if(state.reviewLog.length>MAX_REVIEW_LOG)state.reviewLog.splice(0,state.reviewLog.length-MAX_REVIEW_LOG);
    return result.card;
  }
  function history(state,limit=20){
    ensure(state);
    const requested=Number(limit);
    const n=Number.isFinite(requested)?Math.max(0,Math.min(MAX_REVIEW_LOG,Math.trunc(requested))):20;
    return (n?state.reviewLog.slice(-n):[]).reverse();
  }
  window.EnglishPocketSRS={dateKey,queue,add,rate,history};
})();
