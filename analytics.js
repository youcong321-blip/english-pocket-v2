/* Local learning analytics derived only from saved study data. */
(function(){
  'use strict';
  function dateKey(date){
    return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
  }
  function weekly(state,now=new Date()){
    const days=[];
    for(let offset=6;offset>=0;offset--){
      const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-offset);
      const key=dateKey(d);
      const count=Number(state.todayCountByDate&&state.todayCountByDate[key]);
      days.push({date:key,label:(d.getMonth()+1)+'/'+d.getDate(),count:Number.isFinite(count)?Math.max(0,count):0});
    }
    const first=days[0].date,last=days[6].date;
    const reviews=(Array.isArray(state.reviewLog)?state.reviewLog:[]).filter(x=>{
      if(!x||typeof x.reviewedAt!=='string')return false;
      const key=typeof x.reviewDate==='string'?x.reviewDate:x.reviewedAt.slice(0,10);
      return key>=first&&key<=last&&Number.isFinite(Date.parse(x.reviewedAt));
    });
    const ratings=[0,0,0,0];
    reviews.forEach(x=>{const n=Math.trunc(Number(x.rating));if(n>=0&&n<=3)ratings[n]++;});
    const total=days.reduce((sum,x)=>sum+x.count,0);
    return {days,total,average:Math.round(total/7*10)/10,reviewCount:reviews.length,ratings,allTimeReviews:Array.isArray(state.reviewLog)?state.reviewLog.length:0};
  }
  window.EnglishPocketAnalytics={weekly};
})();
