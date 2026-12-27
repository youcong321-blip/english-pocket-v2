/* Offline spaced-repetition scheduler.
 * Current production algorithm: lightweight SM-2-style scheduling (not FSRS).
 * Review events are recorded so a future algorithm migration can use real history.
 */
(function(){
  'use strict';
  const MAX_REVIEW_LOG=5000;
  function dateKey(date=new Date()){
    return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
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
    return state.reviewSchedule;
  }
  function queue(state){
    const schedules=ensure(state),today=dateKey();
    const ids=new Set(state.reviewWords.map(Number).filter(Number.isFinite));
    Object.keys(schedules).forEach(id=>{
      const item=schedules[id];
      if(item&&typeof item==='object'&&typeof item.due==='string'&&item.due<=today)ids.add(Number(id));
    });
    return [...ids].filter(id=>Number.isFinite(id)).sort((a,b)=>{
      const da=schedules[a]?.due||today,db=schedules[b]?.due||today;
      return da.localeCompare(db)||a-b;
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
  function rate(state,id,rating,now=new Date()){
    if(!Number.isFinite(Number(id)))return null;
    const schedules=ensure(state),key=String(Number(id)),today=dateKey(now);
    const item=schedules[key]||{interval:0,ease:2.5,reps:0,lapses:0,due:today,lastReviewed:null};
    const grade=Math.max(0,Math.min(3,Math.trunc(Number(rating)||0)));
    const intervalBefore=Math.max(0,Number(item.interval)||0);
    let interval=intervalBefore;
    let ease=Math.max(1.3,Number(item.ease)||2.5);
    let reps=Math.max(0,Number(item.reps)||0);
    let lapses=Math.max(0,Number(item.lapses)||0);
    if(grade===0){
      interval=1;reps=0;lapses++;ease=Math.max(1.3,ease-0.2);
    }else if(grade===1){
      interval=Math.max(1,Math.round(interval*1.2));reps++;ease=Math.max(1.3,ease-0.15);
    }else if(grade===2){
      interval=reps===0?1:reps===1?3:Math.max(1,Math.round(interval*ease));reps++;
    }else{
      interval=reps===0?3:reps===1?5:Math.max(1,Math.round(interval*ease*1.3));reps++;ease=Math.min(3.2,ease+0.15);
    }
    const result={interval,ease,reps,lapses,due:addDays(today,interval),lastReviewed:today,lastRating:grade};
    schedules[key]=result;
    state.reviewWords=state.reviewWords.filter(x=>Number(x)!==Number(id));
    const reviewedAt=now.toISOString();
    state.reviewLog.push({wordId:Number(id),reviewedAt,reviewDate:today,rating:grade,intervalBefore,intervalAfter:interval,due:result.due,algorithm:'sm2-lite-v1'});
    if(state.reviewLog.length>MAX_REVIEW_LOG)state.reviewLog.splice(0,state.reviewLog.length-MAX_REVIEW_LOG);
    return result;
  }
  function history(state,limit=20){
    ensure(state);
    const requested=Number(limit);
    const n=Number.isFinite(requested)?Math.max(0,Math.min(MAX_REVIEW_LOG,Math.trunc(requested))):20;
    return (n?state.reviewLog.slice(-n):[]).reverse();
  }
  window.EnglishPocketSRS={dateKey,queue,add,rate,history};
})();
