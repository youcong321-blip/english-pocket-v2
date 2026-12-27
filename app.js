'use strict';
const VOCAB = window.VOCAB_DATA || [];
const PHRASES = window.PHRASES_DATA || [];
const DIALOGUES = window.DIALOGUES_DATA || [];
const GRAMMAR = window.GRAMMAR_DATA || [];
const CATEGORY_NAMES = {family:'家庭',body:'身体',food:'食物',home:'家居日常',clothes:'衣服',school:'学校',work:'工作',travel:'旅行交通',nature:'自然天气',time:'时间数字',verbs:'常用动词',adjectives:'形容词',adverbs:'副词',feelings:'情绪',health:'健康',tech:'科技社会',animals:'动物',materials:'材料',colors:'颜色',shapes:'形状数字',sports:'运动爱好',music:'音乐',people:'人物'};
const PAGE_TITLES = {home:'首页',words:'单词',phrases:'口语',grammar:'语法',me:'我的'};
const LS_KEY = 'eng_pocket_v2_state';

function todayStr(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
// 使用本地日历年月日计算日序号，与 todayStr() 保持同一时区语义。
function dayIndex(d=new Date()){return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);}
function pickDaily(list,count,seedMul){if(!list.length)return[];const start=(dayIndex()*seedMul)%list.length;const out=[];for(let i=0;i<count;i++)out.push(list[(start+i)%list.length]);return out;}

let state, storageRecoveryNotice=false, storageBackupSucceeded=false, storageWriteWarning=false;
try{
  const raw=localStorage.getItem(LS_KEY);
  state=raw?JSON.parse(raw):null;
  if(raw&&(!state||typeof state!=='object'||Array.isArray(state)))throw new Error('Invalid saved state');
}catch(e){
  try{
    const raw=localStorage.getItem(LS_KEY);
    if(raw){localStorage.setItem(LS_KEY+'_corrupt_backup',raw);storageBackupSucceeded=true;}
  }catch(_){}
  state=null;storageRecoveryNotice=true;
}
if(!state||typeof state!=='object'||Array.isArray(state))state={};
const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
state.mastered=Array.isArray(state.mastered)?state.mastered:[];
// 隐藏仅影响词库展示，不会删除掌握记录或单词数据。
state.hiddenMasteredWords=Array.isArray(state.hiddenMasteredWords)?[...new Set(state.hiddenMasteredWords.filter(Number.isFinite))]:[];
state.reviewWords=Array.isArray(state.reviewWords)?[...new Set(state.reviewWords.filter(Number.isFinite))]:[];
state.reviewLog=Array.isArray(state.reviewLog)?state.reviewLog.filter(x=>isRecord(x)&&Number.isFinite(Number(x.wordId))&&Number.isFinite(Number(x.rating))&&typeof x.reviewedAt==='string').slice(-5000):[];
state.readingCompleted=Array.isArray(state.readingCompleted)?[...new Set(state.readingCompleted.filter(Number.isFinite))]:[];
state.courseCompleted=Array.isArray(state.courseCompleted)?[...new Set(state.courseCompleted.filter(id=>window.BEGINNER_COURSE&&window.BEGINNER_COURSE.lessons.some(lesson=>lesson.id===id)))]:[];
state.fsrsDesiredRetention=Number.isFinite(state.fsrsDesiredRetention)?Math.min(0.97,Math.max(0.8,state.fsrsDesiredRetention)):0.9;
state.customLists=Array.isArray(state.customLists)?state.customLists.filter(x=>isRecord(x)&&typeof x.id==='string'&&typeof x.name==='string'&&Array.isArray(x.wordIds)).map(x=>({id:x.id,name:x.name.slice(0,40),context:typeof x.context==='string'?x.context.slice(0,80):'',wordIds:[...new Set(x.wordIds.filter(id=>VOCAB.some(w=>w.id===id)))],createdAt:x.createdAt||null})):[];
state.reviewSchedule=isRecord(state.reviewSchedule)?state.reviewSchedule:{};
Object.keys(state.reviewSchedule).forEach(id=>{
  const item=state.reviewSchedule[id];
  if(!isRecord(item)||!Number.isFinite(Number(item.interval))||!Number.isFinite(Number(item.ease))||!Number.isFinite(Number(item.reps))||typeof item.due!=='string')delete state.reviewSchedule[id];
});
state.learnedPhrases=Array.isArray(state.learnedPhrases)?state.learnedPhrases:[];
state.checkins=Array.isArray(state.checkins)?state.checkins:[];
state.quizStreak=Number.isFinite(state.quizStreak)?Math.max(0,state.quizStreak):0;
state.quizBest=Number.isFinite(state.quizBest)?Math.max(0,state.quizBest):0;
state.todayCountByDate=isRecord(state.todayCountByDate)?state.todayCountByDate:{};
Object.keys(state.todayCountByDate).forEach(d=>{
  const n=Number(state.todayCountByDate[d]);
  state.todayCountByDate[d]=Number.isFinite(n)?Math.max(0,n):0;
});
state.todayCountedByDate=isRecord(state.todayCountedByDate)?state.todayCountedByDate:{};
Object.keys(state.todayCountedByDate).forEach(d=>{
  if(!Array.isArray(state.todayCountedByDate[d]))state.todayCountedByDate[d]=[];
});
state.speechRate=Number.isFinite(state.speechRate)?Math.min(1.5,Math.max(0.5,state.speechRate)):0.9;
// 每日任务：校验结构后按本地日历日期生成或恢复。
if(!isRecord(state.daily)||state.daily.date!==todayStr()
  ||!Array.isArray(state.daily.wordIds)||!Array.isArray(state.daily.phraseIds)
  ||!Array.isArray(state.daily.doneWords)||!Array.isArray(state.daily.donePhrases)){
  state.daily={date:todayStr(),
    wordIds:pickDaily(VOCAB,10,10).map(w=>w.id),
    phraseIds:pickDaily(PHRASES,3,3).map(p=>p.id),
    dialogueId:DIALOGUES.length?DIALOGUES[dayIndex()%DIALOGUES.length].id:null,
    grammarId:GRAMMAR.length?GRAMMAR[dayIndex()%GRAMMAR.length].id:null,
    doneWords:[],donePhrases:[],dialogueDone:false,grammarDone:false};
}else{
  state.daily.wordIds=state.daily.wordIds.filter(id=>VOCAB.some(w=>w.id===id));
  state.daily.phraseIds=state.daily.phraseIds.filter(id=>PHRASES.some(p=>p.id===id));
  state.daily.doneWords=[...new Set(state.daily.doneWords.filter(id=>state.daily.wordIds.includes(id)))];
  state.daily.donePhrases=[...new Set(state.daily.donePhrases.filter(id=>state.daily.phraseIds.includes(id)))];
  state.daily.dialogueDone=!!state.daily.dialogueDone;
  state.daily.grammarDone=!!state.daily.grammarDone;
}
function save(){try{localStorage.setItem(LS_KEY,JSON.stringify(state));storageWriteWarning=false;return true;}catch(e){storageWriteWarning=true;return false;}}
save();

const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let toastTimer;
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.add('hidden'),2200);}
function pickVoice(){
  const vs=speechSynthesis.getVoices().filter(v=>v.lang&&v.lang.toLowerCase().startsWith('en'));
  if(!vs.length)return null;
  const score=v=>{
    let n=0;const name=(v.name||'').toLowerCase();
    if(v.lang==='en-US')n+=40; else if(v.lang&&v.lang.startsWith('en'))n+=20;
    if(v.localService)n+=30; // 本地语音离线可用、延迟低，避免离线时切到慢速兜底语音
    if(name.includes('google us english'))n+=25;
    if(name.includes('samantha')||name.includes('zira')||name.includes('aria')||name.includes('jenny'))n+=15;
    if(name.includes('compact')||name.includes('novelty')||name.includes('whisper'))n-=30;
    return n;
  };
  return vs.sort((a,b)=>score(b)-score(a))[0];
}
if('speechSynthesis' in window){speechSynthesis.getVoices();speechSynthesis.onvoiceschanged=()=>speechSynthesis.getVoices();}
let warnedNoEnglishVoice=false,warnedRemoteVoice=false;
function speak(text){
  if(!('speechSynthesis' in window)){toast('此浏览器不支持语音发音');return;}
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.lang='en-US';
  const words=String(text).trim().split(/\s+/).length;
  // 单词慢一点听清，句子接近正常语速；可在「我的」里调速
  u.rate=words<=2?state.speechRate:Math.min(1.05,state.speechRate+0.1);
  u.pitch=1;
  const v=pickVoice();
  if(v){
    u.voice=v;
    if(v.localService===false&&!warnedRemoteVoice){
      toast('当前英文语音可能需要网络，离线发音请在手机语音设置中下载英文语音包');
      warnedRemoteVoice=true;
    }
  }else if(!warnedNoEnglishVoice){
    toast('未检测到可用英文语音；请检查浏览器语音服务并下载英文语音包');
    warnedNoEnglishVoice=true;
  }
  // Web Speech API 无法保证设备已安装离线语音包；保留系统默认语音兜底。
  speechSynthesis.speak(u);
}
// 今日学习计数：同一项目同一天只计一次，取消标记时同步减回，避免反复点把数字刷高
function bumpToday(key){
  const d=todayStr();
  if(key){
    const set=state.todayCountedByDate[d]=state.todayCountedByDate[d]||[];
    if(set.includes(key))return;
    set.push(key);
  }
  state.todayCountByDate[d]=(state.todayCountByDate[d]||0)+1;save();updateStats();
}
function unbumpToday(key){
  const d=todayStr();const set=state.todayCountedByDate[d]||[];
  const i=set.indexOf(key); if(i<0)return;
  set.splice(i,1);
  state.todayCountByDate[d]=Math.max(0,(state.todayCountByDate[d]||0)-1);save();updateStats();
}
function streak(){
  const set=new Set(state.checkins);let n=0;const d=new Date();
  if(!set.has(todayStr(d)))d.setDate(d.getDate()-1);
  while(set.has(todayStr(d))){n++;d.setDate(d.getDate()-1);}
  return n;
}
function isMastered(id){return state.mastered.includes(id);}
function toggleMaster(id){
  if(isMastered(id)){
    state.mastered=state.mastered.filter(x=>x!==id);
    state.hiddenMasteredWords=state.hiddenMasteredWords.filter(x=>x!==id);
    state.reviewWords=state.reviewWords.filter(x=>x!==id);
    state.daily.doneWords=state.daily.doneWords.filter(x=>x!==id);
    unbumpToday('word:'+id);toast('已取消掌握标记');
  }else{
    state.mastered.push(id);toast('🎉 已标记为掌握');bumpToday('word:'+id);
    if(state.daily.wordIds.includes(id)&&!state.daily.doneWords.includes(id))state.daily.doneWords.push(id);
  }
  save();renderVocab(false);renderDaily();updateStats();updateFlashcardMasterBtn();
}

// ---------- 导航 ----------
function switchPage(page){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  $('page-'+page).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  $('header-title').textContent=PAGE_TITLES[page];
  if(page==='me')renderBeginnerCourse();
  window.scrollTo(0,0);
}
document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.page)));

// ---------- 首页 / 每日任务 ----------
function dailyProgress(){
  const total=state.daily.wordIds.length+state.daily.phraseIds.length+2;
  const done=state.daily.doneWords.length+state.daily.donePhrases.length+(state.daily.dialogueDone?1:0)+(state.daily.grammarDone?1:0);
  return{done,total};
}
function renderDaily(){
  const now=new Date();
  $('daily-date').textContent=now.getFullYear()+'年'+(now.getMonth()+1)+'月'+now.getDate()+'日 · Beginner 每日计划';
  const{done,total}=dailyProgress();
  $('daily-progress').style.width=(total?Math.round(done/total*100):0)+'%';
  $('daily-progress-text').textContent='今日任务完成 '+done+' / '+total;
  const dlg=DIALOGUES.find(d=>d.id===state.daily.dialogueId);
  const grm=GRAMMAR.find(g=>g.id===state.daily.grammarId);
  const tasks=[
    {done:state.daily.doneWords.length>=state.daily.wordIds.length,title:'学习 10 个新单词',sub:'已掌握 '+state.daily.doneWords.length+' / '+state.daily.wordIds.length,act:()=>switchPage('words')},
    {done:state.daily.donePhrases.length>=state.daily.phraseIds.length,title:'练习 3 条实用口语',sub:'已学 '+state.daily.donePhrases.length+' / '+state.daily.phraseIds.length,act:()=>switchPage('phrases')},
    {done:state.daily.dialogueDone,title:'场景对话跟读',sub:dlg?dlg.title:'',act:()=>{switchPage('phrases');switchPhraseMode('dialogues');if(dlg)openDialogue(dlg.id);}},
    {done:state.daily.grammarDone,title:'今日语法',sub:grm?grm.title:'',act:()=>switchPage('grammar')}
  ];
  $('daily-tasks').innerHTML='';
  tasks.forEach(t=>{
    const b=document.createElement('button');b.className='task-row'+(t.done?' done':'');
    b.innerHTML='<span class="check">'+(t.done?'✓':'')+'</span><span><strong>'+esc(t.title)+'</strong><small>'+esc(t.sub)+'</small></span>';
    b.addEventListener('click',t.act);$('daily-tasks').appendChild(b);
  });
  const checked=state.checkins.includes(todayStr());
  $('checkin-btn').textContent=checked?'✅ 今日已打卡（连续 '+streak()+' 天）':'✅ 今日打卡';
  // 今日词/口语卡片
  $('daily-words').innerHTML=state.daily.wordIds.map(id=>{const w=VOCAB.find(v=>v.id===id);return w?wordCardHTML(w):'';}).join('');
  bindWordCards($('daily-words'));
  $('daily-phrases').innerHTML=state.daily.phraseIds.map(id=>{const p=PHRASES.find(x=>x.id===id);return p?phraseCardHTML(p):'';}).join('');
  bindPhraseCards($('daily-phrases'));
}
$('checkin-btn').addEventListener('click',()=>{
  if(!state.checkins.includes(todayStr())){state.checkins.push(todayStr());save();toast('🎉 打卡成功！连续 '+streak()+' 天');}
  else toast('今天已经打过卡啦');
  renderDaily();updateStats();
});

// ---------- 单词 ----------
let currentCategory='all', vocabShown=60, showHiddenMastered=false;
function filteredVocab(){
  const q=$('vocab-search').value.trim().toLowerCase();
  const only=$('toggle-only-mastered').checked;
  return VOCAB.filter(w=>(currentCategory==='all'||w.category===currentCategory)
    &&(showHiddenMastered?state.hiddenMasteredWords.includes(w.id):!state.hiddenMasteredWords.includes(w.id))
    &&(!only||isMastered(w.id))
    &&(!q||w.word.toLowerCase().includes(q)||w.meaning.includes(q)));
}
function wordCardHTML(w,showListActions=false){
  const m=isMastered(w.id), hidden=state.hiddenMasteredWords.includes(w.id);
  return '<div class="word-card"><div class="word-head"><span class="w">'+esc(w.word)+'</span><span class="pos">'+esc(w.pos)+'</span><span class="muted">'+esc(w.phonetic)+'</span><span class="chip">'+esc(CATEGORY_NAMES[w.category]||w.category)+'</span></div>'
    +'<div class="meaning">'+esc(w.meaning)+'</div>'
    +'<p class="example">'+esc(w.en)+'</p><p class="example muted">'+esc(w.zh)+'</p>'
    +'<div class="card-actions"><button class="icon-btn" data-speak="'+esc(w.word)+'">🔊 发音</button>'
    +'<button class="icon-btn" data-review="'+w.id+'">↻ 加入智能复习</button>'
    +'<button class="icon-btn" data-add-list="'+w.id+'">＋ 加入我的词单</button>'
    +'<button class="icon-btn'+(m?' mastered':'')+'" data-master="'+w.id+'">'+(m?'★ 已掌握':'☆ 未掌握 · 标记掌握')+'</button>'
    +(showListActions&&m?'<button class="icon-btn '+(hidden?'restore-word':'hide-word')+'" '+(hidden?'data-restore-master':'data-hide-master')+'="'+w.id+'">'+(hidden?'↩ 恢复显示':'⊖ 从词库隐藏')+'</button>':'')
    +'</div></div>';
}
function bindWordCards(root){
  root.querySelectorAll('[data-add-list]').forEach(b=>b.addEventListener('click',()=>openWordlistDialog(Number(b.dataset.addList))));
  root.querySelectorAll('[data-review]').forEach(b=>b.addEventListener('click',()=>{
    const id=Number(b.dataset.review);window.EnglishPocketSRS.add(state,id);save();renderReviewSummary();toast('已加入智能复习队列');
  }));
  root.querySelectorAll('[data-speak]').forEach(b=>b.addEventListener('click',()=>speak(b.dataset.speak)));
  root.querySelectorAll('[data-master]').forEach(b=>b.addEventListener('click',()=>toggleMaster(Number(b.dataset.master))));
  root.querySelectorAll('[data-hide-master]').forEach(b=>b.addEventListener('click',()=>{
    const id=Number(b.dataset.hideMaster);
    if(!isMastered(id))return;
    if(!state.hiddenMasteredWords.includes(id))state.hiddenMasteredWords.push(id);
    save();renderVocab(false);toast('已从当前词库隐藏，学习记录仍保留');
  }));
  root.querySelectorAll('[data-restore-master]').forEach(b=>b.addEventListener('click',()=>{
    const id=Number(b.dataset.restoreMaster);
    state.hiddenMasteredWords=state.hiddenMasteredWords.filter(x=>x!==id);
    save();renderVocab(false);toast('已恢复到词库');
  }));
}
function renderCategoryPills(){
  const cats=['all',...new Set(VOCAB.map(w=>w.category))];
  $('category-pills').innerHTML=cats.map(c=>'<button class="pill'+(c===currentCategory?' active':'')+'" data-cat="'+c+'">'+(c==='all'?'全部':(CATEGORY_NAMES[c]||c))+'</button>').join('');
  $('category-pills').querySelectorAll('.pill').forEach(b=>b.addEventListener('click',()=>{currentCategory=b.dataset.cat;vocabShown=60;renderCategoryPills();renderVocab();resetFlashcards();}));
}
function renderVocab(reset=true){
  if(reset)vocabShown=60;
  const list=filteredVocab();
  const hiddenCount=state.hiddenMasteredWords.length;
  $('vocab-count-label').textContent='共 '+list.length+' 个';
  $('hidden-words-btn').textContent=showHiddenMastered?'↩ 返回正常词库':'显示已隐藏词汇 ('+hiddenCount+')';
  $('hidden-words-btn').classList.toggle('hidden',!showHiddenMastered&&hiddenCount===0);
  $('toggle-only-mastered').disabled=showHiddenMastered;
  $('vocab-list').innerHTML=list.slice(0,vocabShown).map(w=>wordCardHTML(w,true)).join('')||'<p class="muted center">'+(showHiddenMastered?'暂无隐藏的已掌握单词。':'没有找到单词，换个关键词试试。')+'</p>';
  bindWordCards($('vocab-list'));
  $('vocab-more').style.display=list.length>vocabShown?'block':'none';
}
$('vocab-search').addEventListener('input',()=>{renderVocab();resetFlashcards();});
$('clear-search').addEventListener('click',()=>{$('vocab-search').value='';renderVocab();resetFlashcards();});
$('toggle-only-mastered').addEventListener('change',()=>{showHiddenMastered=false;renderVocab();resetFlashcards();});
$('hidden-words-btn').addEventListener('click',()=>{
  showHiddenMastered=!showHiddenMastered;
  $('toggle-only-mastered').checked=false;
  vocabShown=60;renderVocab();resetFlashcards();
});
$('vocab-more').addEventListener('click',()=>{vocabShown+=60;renderVocab(false);});

// 单词子模式
document.querySelectorAll('#page-words .mode-tab').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('#page-words .mode-tab').forEach(x=>x.classList.toggle('active',x===b));
  ['list','flashcard','quiz','review','lists'].forEach(m=>$('mode-'+m).classList.toggle('hidden',m!==b.dataset.mode));
  if(b.dataset.mode==='flashcard')renderFlashcard();
  if(b.dataset.mode==='quiz')newQuiz();
  if(b.dataset.mode==='review')renderReviewSummary();
  if(b.dataset.mode==='lists')renderCustomLists();
}));

// ---------- 闪卡 ----------
let fcIndex=0, flashcardReviewOnly=false;
function fcList(){const list=filteredVocab();return flashcardReviewOnly?list.filter(w=>state.reviewWords.includes(w.id)):list;}
function resetFlashcards(){fcIndex=0;}
function renderFlashcard(){
  const list=fcList();
  $('fc-review-filter').textContent=flashcardReviewOnly?'显示全部单词':'只复习待复习 ('+state.reviewWords.length+')';
  $('fc-review-filter').classList.toggle('active',flashcardReviewOnly);
  if(!list.length){
    $('fc-counter').textContent='当前筛选下没有可复习的单词';
    $('fc-word').textContent='没有单词';
    $('fc-phonetic').textContent='请调整词库筛选条件';
    $('fc-meaning').textContent='返回词库选择其他单词';
    $('fc-example-en').textContent='';$('fc-example-zh').textContent='';
    $('fc-master-btn').disabled=true;$('fc-review-btn').disabled=true;
    return;
  }
  $('fc-master-btn').disabled=false;$('fc-review-btn').disabled=false;
  fcIndex=((fcIndex%list.length)+list.length)%list.length;
  const w=list[fcIndex];
  $('flashcard-inner').classList.remove('flipped');
  $('fc-category').textContent=CATEGORY_NAMES[w.category]||w.category;
  $('fc-word').textContent=w.word;$('fc-phonetic').textContent=w.phonetic+' · '+w.pos;
  $('fc-meaning').textContent=w.meaning;$('fc-example-en').textContent=w.en;$('fc-example-zh').textContent=w.zh;
  $('fc-counter').textContent=(fcIndex+1)+' / '+list.length;
  updateFlashcardMasterBtn();
}
function updateFlashcardMasterBtn(){
  const list=fcList();if(!list.length)return;const w=list[((fcIndex%list.length)+list.length)%list.length];
  $('fc-master-btn').textContent=isMastered(w.id)?'★ 已掌握（取消标记）':'✓ 认识，标记掌握并下一张';
}
let fcTouchStartX=null,fcTouchStartY=null,fcSuppressClickUntil=0;
function flipFlashcard(){$('flashcard-inner').classList.toggle('flipped');}
$('flashcard').addEventListener('click',()=>{if(Date.now()<fcSuppressClickUntil)return;flipFlashcard();});
$('flashcard').addEventListener('touchstart',e=>{
  const t=e.changedTouches[0];fcTouchStartX=t.clientX;fcTouchStartY=t.clientY;
},{passive:true});
$('flashcard').addEventListener('touchend',e=>{
  if(fcTouchStartX===null)return;
  const t=e.changedTouches[0],dx=t.clientX-fcTouchStartX,dy=t.clientY-fcTouchStartY;
  fcTouchStartX=fcTouchStartY=null;
  if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.2){
    fcSuppressClickUntil=Date.now()+450;
    if(dx<0)fcIndex++;else fcIndex--;
    renderFlashcard();
  }
},{passive:true});
$('fc-next').addEventListener('click',()=>{fcIndex++;renderFlashcard();});
$('fc-prev').addEventListener('click',()=>{fcIndex--;renderFlashcard();});
$('fc-review-btn').addEventListener('click',()=>{
  const l=fcList();if(!l.length)return;
  const w=l[((fcIndex%l.length)+l.length)%l.length];
  if(!state.reviewWords.includes(w.id))state.reviewWords.push(w.id);
  save();toast('已加入待复习列表');
  // 在待复习模式下标记后回到完整词库，避免单张待复习卡片循环出现。
  if(flashcardReviewOnly)flashcardReviewOnly=false;
  fcIndex++;renderFlashcard();
});
$('fc-review-filter').addEventListener('click',()=>{
  flashcardReviewOnly=!flashcardReviewOnly;fcIndex=0;renderFlashcard();
});
document.addEventListener('keydown',e=>{
  if($('mode-flashcard').classList.contains('hidden'))return;
  if(e.key==='ArrowRight'){e.preventDefault();fcIndex++;renderFlashcard();}
  else if(e.key==='ArrowLeft'){e.preventDefault();fcIndex--;renderFlashcard();}
  else if(e.key===' '||e.key==='Enter'){
    if(e.target===$('flashcard')){e.preventDefault();flipFlashcard();}
  }
});
$('fc-speak').addEventListener('click',()=>{const l=fcList();if(l.length)speak(l[((fcIndex%l.length)+l.length)%l.length].word);});
$('fc-master-btn').addEventListener('click',()=>{
  const l=fcList();if(!l.length)return;
  const w=l[((fcIndex%l.length)+l.length)%l.length];
  if(!isMastered(w.id)){toggleMaster(w.id);fcIndex++;renderFlashcard();}
  else toggleMaster(w.id);
});

// ---------- 自定义主题词单：按真实场景整理词汇 ----------
let pendingWordForList=null,activeCustomListId=null;
function openWordlistDialog(wordId){
  pendingWordForList=Number.isFinite(wordId)?wordId:null;
  $('wordlist-name').value='';$('wordlist-context').value='';
  renderWordlistDialogOptions();
  const dialog=$('wordlist-dialog');
  if(typeof dialog.showModal==='function')dialog.showModal();
  else toast('当前浏览器不支持词单弹窗，请更新浏览器');
}
function renderWordlistDialogOptions(){
  $('wordlist-dialog-options').innerHTML=pendingWordForList===null
    ?'<p class="muted center">创建词单后，可回到词库把单词加入其中。</p>'
    :state.customLists.map(list=>
      '<button class="wordlist-option" data-select-wordlist="'+esc(list.id)+'"><strong>'+esc(list.name)+'</strong><small>'+list.wordIds.length+' 个单词'+(list.context?' · '+esc(list.context):'')+'</small></button>'
    ).join('')||'<p class="muted center">还没有词单，请在下方创建。</p>';
  $('wordlist-dialog-options').querySelectorAll('[data-select-wordlist]').forEach(b=>b.addEventListener('click',()=>{
    if(pendingWordForList===null)return;
    addWordToCustomList(b.dataset.selectWordlist,pendingWordForList);
    $('wordlist-dialog').close();
  }));
}
function addWordToCustomList(listId,wordId){
  const list=state.customLists.find(x=>x.id===listId);if(!list)return;
  if(!list.wordIds.includes(wordId)){list.wordIds.push(wordId);save();toast('已加入「'+list.name+'」');}
  else toast('这个单词已经在词单里了');
  renderCustomLists();
}
$('create-wordlist-btn').addEventListener('click',()=>openWordlistDialog(null));
$('wordlist-dialog-close').addEventListener('click',()=>$('wordlist-dialog').close());
$('wordlist-create-save').addEventListener('click',()=>{
  const name=$('wordlist-name').value.trim(),context=$('wordlist-context').value.trim();
  if(!name){toast('请先填写词单名称');$('wordlist-name').focus();return;}
  const id='list-'+Date.now();
  const list={id,name:name.slice(0,40),context:context.slice(0,80),wordIds:[],createdAt:new Date().toISOString()};
  state.customLists.push(list);
  if(pendingWordForList!==null)list.wordIds.push(pendingWordForList);
  save();$('wordlist-dialog').close();renderCustomLists();
  if(pendingWordForList!==null)toast('已创建词单并添加当前单词');else toast('词单创建成功');
  activeCustomListId=id;renderCustomLists();
});
function renderCustomLists(){
  $('custom-list-collection').innerHTML=state.customLists.map(list=>
    '<button class="custom-list-card'+(activeCustomListId===list.id?' active':'')+'" data-open-custom-list="'+esc(list.id)+'"><span class="custom-list-icon">📚</span><span class="custom-list-copy"><strong>'+esc(list.name)+'</strong><small>'+esc(list.context||'自定义词汇集合')+' · '+list.wordIds.length+' 个词</small></span><span>›</span></button>'
  ).join('')||'<div class="card center"><p class="muted">还没有自己的词单。可以按工作、旅行、阅读或生活场景创建主题词单。</p></div>';
  $('custom-list-collection').querySelectorAll('[data-open-custom-list]').forEach(b=>b.addEventListener('click',()=>showCustomList(b.dataset.openCustomList)));
  if(activeCustomListId&&state.customLists.some(x=>x.id===activeCustomListId))showCustomList(activeCustomListId);
  else $('custom-list-detail').innerHTML='';
}
function showCustomList(id){
  const list=state.customLists.find(x=>x.id===id);if(!list)return;
  activeCustomListId=id;
  const words=list.wordIds.map(id=>VOCAB.find(w=>w.id===id)).filter(Boolean);
  $('custom-list-detail').innerHTML='<div class="card custom-list-detail-card"><div class="custom-list-detail-head"><div><h3>'+esc(list.name)+'</h3><p class="muted">'+esc(list.context||'自定义主题词单')+' · '+words.length+' 个单词</p></div><button id="custom-list-review" class="ghost-btn small">↻ 加入智能复习</button></div>'
    +'<div class="custom-list-tools"><button id="custom-list-practice" class="primary-btn small" type="button" '+(words.length<2?'disabled':'')+'>开始词单练习</button><button id="custom-list-export" class="ghost-btn small" type="button">导出词单</button><button id="custom-list-import" class="ghost-btn small" type="button">导入单词</button><input id="custom-list-import-file" class="hidden" type="file" accept=".json,.txt,.csv,text/plain,text/csv,application/json"></div>'
    +(words.map(w=>'<div class="custom-list-word"><div><strong>'+esc(w.word)+'</strong><small>'+esc(w.meaning)+'</small></div><button class="ghost-btn small" data-remove-custom-word="'+w.id+'">移除</button></div>').join('')||'<p class="muted center">词单还是空的。回到词库，把相关单词加入这里，或导入 TXT / CSV / JSON 文件。</p>')
    +'<button id="custom-list-delete" class="danger-btn">删除这个词单</button></div>';
  $('custom-list-detail').querySelectorAll('[data-remove-custom-word]').forEach(b=>b.addEventListener('click',()=>{
    list.wordIds=list.wordIds.filter(x=>x!==Number(b.dataset.removeCustomWord));save();showCustomList(id);renderCustomLists();
  }));
  $('custom-list-practice').addEventListener('click',()=>{
    if(words.length<2){toast('至少需要 2 个单词才能开始练习');return;}
    quizWordIds=words.map(w=>w.id);
    $('quiz-scope-text').textContent='当前词单：'+list.name+' · '+words.length+' 个单词';
    $('quiz-scope-note').classList.remove('hidden');
    switchPage('words');document.querySelector('[data-mode="quiz"]').click();
  });
  $('custom-list-review').addEventListener('click',()=>{
    words.forEach(w=>window.EnglishPocketSRS.add(state,w.id));save();renderReviewSummary();toast('已将 '+words.length+' 个单词加入智能复习');
  });
  $('custom-list-export').addEventListener('click',()=>{
    const payload=window.EnglishPocketWordlists.exportData(list,words);
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=(list.name.replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'word-list')+'.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast('词单已导出，可保存或发送到其他设备');
  });
  const importInput=$('custom-list-import-file');
  $('custom-list-import').addEventListener('click',()=>importInput.click());
  importInput.addEventListener('change',e=>{
    const file=e.target.files&&e.target.files[0];e.target.value='';
    if(!file)return;
    if(file.size>1024*1024){toast('文件超过 1 MB，已取消导入');return;}
    const reader=new FileReader();
    reader.onerror=()=>toast('文件读取失败，请重试');
    reader.onload=()=>{
      try{
        const result=window.EnglishPocketWordlists.parseImport(reader.result,VOCAB);
        const before=list.wordIds.length;
        const existing=new Set(list.wordIds);
        result.ids.forEach(wordId=>{if(!existing.has(wordId)){existing.add(wordId);list.wordIds.push(wordId);}});
        const added=list.wordIds.length-before;
        if(!save()){list.wordIds.splice(before);toast('存储空间不足，导入未能保存');return;}
        renderCustomLists();
        const unknownText=result.unknown.length?'；未匹配 '+result.unknown.length+' 个词':'';
        toast('导入完成：新增 '+added+' 个，重复 '+(result.ids.length-added)+' 个'+unknownText);
      }catch(err){
        toast(err.message==='unsupported-format'?'不支持此 JSON 格式，请使用本应用导出的词单文件':err.message==='invalid-json'?'JSON 文件格式错误':'文件为空或内容无法识别');
      }
    };
    reader.readAsText(file);
  });
  $('custom-list-delete').addEventListener('click',()=>{
    if(!confirm('删除词单「'+list.name+'」？不会删除原始词汇或学习记录。'))return;
    state.customLists=state.customLists.filter(x=>x.id!==id);activeCustomListId=null;save();renderCustomLists();toast('词单已删除');
  });
}
// ---------- 智能复习：离线间隔重复（SM-2 风格） ----------
let reviewSessionIds=[],reviewIndex=0,reviewCurrentId=null;
function renderReviewSummary(){
  const ids=window.EnglishPocketSRS.queue(state).filter(id=>VOCAB.some(w=>w.id===id));
  $('review-due-count').textContent=ids.length;
  const historyCount=$('review-history-count');if(historyCount)historyCount.textContent=state.reviewLog.length;
  const homeCount=$('home-review-count');if(homeCount)homeCount.textContent=ids.length;
  const statDue=$('stat-review-due');if(statDue)statDue.textContent=ids.length;
  const homeButton=$('home-review-btn');if(homeButton)homeButton.disabled=!ids.length;
  $('review-start-btn').disabled=!ids.length;
  $('review-start-btn').textContent=ids.length?'开始智能复习 ('+ids.length+')':'暂时没有待复习单词';
  $('review-empty').classList.toggle('hidden',ids.length>0);
  return ids;
}
function renderReviewCard(){
  const ids=reviewSessionIds;
  if(reviewIndex>=ids.length){
    $('review-session').classList.add('hidden');
    $('review-empty').classList.remove('hidden');
    renderReviewSummary();updateStats();return;
  }
  const id=ids[reviewIndex],w=VOCAB.find(x=>x.id===id);
  if(!w){reviewSessionIds.splice(reviewIndex,1);renderReviewCard();return;}
  reviewCurrentId=id;
  $('review-session').classList.remove('hidden');$('review-empty').classList.add('hidden');
  $('review-counter').textContent=(reviewIndex+1)+' / '+ids.length;
  $('review-category').textContent=CATEGORY_NAMES[w.category]||w.category;
  $('review-word').textContent=w.word;$('review-phonetic').textContent=w.phonetic+' · '+w.pos;
  $('review-meaning').textContent=w.meaning;$('review-example-en').textContent=w.en;$('review-example-zh').textContent=w.zh;
  $('review-answer').classList.add('hidden');$('review-ratings').classList.add('hidden');$('review-show-answer').classList.remove('hidden');
}
$('review-start-btn').addEventListener('click',()=>{
  reviewSessionIds=renderReviewSummary();reviewIndex=0;
  if(reviewSessionIds.length)renderReviewCard();
});
$('home-review-btn').addEventListener('click',()=>{
  switchPage('words');document.querySelector('[data-mode="review"]').click();
});
$('review-show-answer').addEventListener('click',()=>{
  $('review-answer').classList.remove('hidden');$('review-ratings').classList.remove('hidden');$('review-show-answer').classList.add('hidden');
});
$('review-speak').addEventListener('click',()=>{
  const w=VOCAB.find(x=>x.id===reviewCurrentId);if(w)speak(w.word);
});
document.querySelectorAll('[data-rating]').forEach(b=>b.addEventListener('click',async()=>{
  if(reviewCurrentId===null)return;
  const id=reviewCurrentId;
  const ratingButtons=[...document.querySelectorAll('[data-rating]')];
  ratingButtons.forEach(button=>button.disabled=true);
  try{
    await window.EnglishPocketSRS.rate(state,id,Number(b.dataset.rating));
    bumpToday('srs:'+id);save();
    reviewSessionIds.splice(reviewIndex,1);
    reviewCurrentId=null;
    renderReviewCard();renderReviewSummary();updateStats();
  }catch(error){
    toast('FSRS-7 复习模块暂时无法使用，请检查页面是否已更新后重试。');
  }finally{
    ratingButtons.forEach(button=>button.disabled=false);
  }
}));

// ---------- 测验 ----------
let quizAnswer=null,quizLocked=false,quizWordIds=null;
function quizPool(){
  if(!Array.isArray(quizWordIds))return VOCAB;
  const ids=new Set(quizWordIds.map(Number));
  return VOCAB.filter(w=>ids.has(w.id));
}
function quizSample(count,excludeId=null){
  const pool=quizPool().filter(w=>w.id!==excludeId);
  const out=[];
  while(out.length<Math.min(count,pool.length)){
    const w=pool[Math.floor(Math.random()*pool.length)];
    if(!out.some(x=>x.id===w.id))out.push(w);
  }
  return out;
}
function finishQuiz(ok,detail=''){
  quizLocked=true;
  if(ok){
    state.quizStreak++;state.quizBest=Math.max(state.quizBest,state.quizStreak);
    $('quiz-feedback').textContent='✅ 回答正确！'+detail;
    if(quizAnswer)bumpToday('quiz-word:'+quizAnswer.id);
  }else{
    state.quizStreak=0;
    $('quiz-feedback').textContent='❌ '+(detail||('正确答案：'+(quizAnswer?quizAnswer.word:'')));
  }
  save();$('quiz-streak').textContent=state.quizStreak;$('quiz-best').textContent=state.quizBest;
  $('quiz-next-btn').classList.remove('hidden');updateStats();
}
function newQuiz(){
  const pool=quizPool();
  if(pool.length<2){$('quiz-word').textContent='单词不足';$('quiz-options').innerHTML='<p class="muted center">当前练习至少需要 2 个单词，请向词单添加更多词汇。</p>';$('quiz-next-btn').classList.add('hidden');return;}
  quizLocked=false;$('quiz-feedback').textContent='';$('quiz-next-btn').classList.add('hidden');
  const type=$('quiz-type').value||'choice';
  quizAnswer=pool[Math.floor(Math.random()*pool.length)];
  $('quiz-word').textContent=quizAnswer.word;$('quiz-phonetic').textContent=quizAnswer.phonetic;
  $('quiz-word').parentElement.classList.remove('hidden');
  $('quiz-options').innerHTML='';
  if(type==='choice'){
    const opts=[quizAnswer,...quizSample(3,quizAnswer.id)].sort(()=>Math.random()-0.5);
    $('quiz-options').innerHTML=opts.map(w=>'<button class="quiz-opt" data-id="'+w.id+'">'+esc(w.meaning)+'</button>').join('');
    $('quiz-options').querySelectorAll('.quiz-opt').forEach(b=>b.addEventListener('click',()=>{
      if(quizLocked)return;
      const ok=Number(b.dataset.id)===quizAnswer.id;
      b.classList.add(ok?'correct':'wrong');
      if(!ok){const correct=$('quiz-options').querySelector('[data-id="'+quizAnswer.id+'"]');if(correct)correct.classList.add('correct');}
      finishQuiz(ok,'正确释义：'+quizAnswer.meaning);
    }));
  }else if(type==='meaning'||type==='sentence'){
    $('quiz-word').parentElement.classList.add('hidden');
    const prompt=type==='meaning'?'<p class="meaning quiz-prompt">'+esc(quizAnswer.meaning)+'</p>':
      '<p class="example quiz-prompt">'+esc(quizAnswer.en.replace(new RegExp(quizAnswer.word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),'________'))+'</p>';
    $('quiz-options').innerHTML=prompt+'<input id="quiz-answer-input" class="quiz-answer-input" type="text" autocomplete="off" autocapitalize="none" placeholder="输入英文单词"><button id="quiz-check-answer" class="primary-btn">提交答案</button>';
    const check=()=>{
      if(quizLocked)return;
      const value=$('quiz-answer-input').value.trim().toLowerCase().replace(/[^a-z'-]/g,'');
      const expected=quizAnswer.word.toLowerCase().replace(/[^a-z'-]/g,'');
      finishQuiz(value===expected,'正确答案：'+quizAnswer.word);
    };
    $('quiz-check-answer').addEventListener('click',check);
    $('quiz-answer-input').addEventListener('keydown',e=>{if(e.key==='Enter')check();});
    $('quiz-answer-input').focus();
  }else if(type==='truefalse'){
    const isTrue=Math.random()<0.5;
    const candidate=isTrue?quizAnswer:quizSample(1,quizAnswer.id)[0];
    $('quiz-options').innerHTML='<p class="meaning quiz-prompt">'+esc(candidate.meaning)+'</p><div class="btn-row"><button class="quiz-opt" data-truth="true">正确</button><button class="quiz-opt" data-truth="false">不正确</button></div>';
    $('quiz-options').querySelectorAll('[data-truth]').forEach(b=>b.addEventListener('click',()=>{
      if(quizLocked)return;
      const ok=(b.dataset.truth==='true')===isTrue;
      b.classList.add(ok?'correct':'wrong');finishQuiz(ok,'该单词的正确释义：'+quizAnswer.meaning);
    }));
  }else if(type==='matching'){
    const words=[quizAnswer,...quizSample(3,quizAnswer.id)];
    const meanings=[...words].sort(()=>Math.random()-0.5);
    let selected=null;const matched=new Set();
    $('quiz-word').parentElement.classList.add('hidden');
    $('quiz-options').innerHTML='<p class="muted center">先选左侧单词，再选择右侧对应的中文释义。</p><div class="matching-grid"><div>'+words.map(w=>'<button class="match-word" data-id="'+w.id+'">'+esc(w.word)+'</button>').join('')+'</div><div>'+meanings.map(w=>'<button class="match-meaning" data-id="'+w.id+'">'+esc(w.meaning)+'</button>').join('')+'</div></div>';
    $('quiz-options').querySelectorAll('.match-word').forEach(b=>b.addEventListener('click',()=>{
      if(quizLocked||matched.has(Number(b.dataset.id)))return;
      selected=Number(b.dataset.id);
      $('quiz-options').querySelectorAll('.match-word').forEach(x=>x.classList.toggle('selected',x===b));
    }));
    $('quiz-options').querySelectorAll('.match-meaning').forEach(b=>b.addEventListener('click',()=>{
      if(quizLocked||selected===null||matched.has(Number(b.dataset.id)))return;
      const wordBtn=$('quiz-options').querySelector('.match-word[data-id="'+selected+'"]');
      if(selected===Number(b.dataset.id)){
        matched.add(selected);wordBtn.classList.add('correct');b.classList.add('correct');
        wordBtn.disabled=true;b.disabled=true;selected=null;
        if(matched.size===words.length)finishQuiz(true,'四组全部配对成功');
      }else{
        b.classList.add('wrong');if(wordBtn)wordBtn.classList.add('wrong');
        selected=null;$('quiz-options').querySelectorAll('.match-word').forEach(x=>x.classList.remove('selected'));
        setTimeout(()=>{b.classList.remove('wrong');if(wordBtn)wordBtn.classList.remove('wrong');},500);
      }
    }));
  }
  $('quiz-streak').textContent=state.quizStreak;$('quiz-best').textContent=state.quizBest;
}
$('quiz-type').addEventListener('change',newQuiz);
$('quiz-next-btn').addEventListener('click',newQuiz);
$('quiz-clear-scope').addEventListener('click',()=>{quizWordIds=null;$('quiz-scope-note').classList.add('hidden');newQuiz();});
$('quiz-speak').addEventListener('click',()=>{if(quizAnswer)speak(quizAnswer.word);});

// ---------- 口语 ----------
let currentScene='all',phraseShown=60;
function phraseCardHTML(p){
  const learned=state.learnedPhrases.includes(p.id);
  return '<div class="phrase-card"><div class="word-head"><span class="w" style="font-size:18px">'+esc(p.en)+'</span><span class="chip">'+esc(p.scene)+'</span></div>'
    +'<div class="meaning">'+esc(p.zh)+'</div><p class="muted">语气：'+esc(p.tone)+'</p>'
    +'<p class="example">'+esc(p.example)+'</p><p class="example muted">'+esc(p.exampleZh)+'</p>'
    +'<div class="card-actions"><button class="icon-btn" data-pspeak="'+esc(p.en)+'">🔊 发音</button>'
    +'<button class="icon-btn'+(learned?' mastered':'')+'" data-plearn="'+p.id+'">'+(learned?'★ 已学':'☆ 标记已学')+'</button></div></div>';
}
function bindPhraseCards(root){
  root.querySelectorAll('[data-pspeak]').forEach(b=>b.addEventListener('click',()=>speak(b.dataset.pspeak)));
  root.querySelectorAll('[data-plearn]').forEach(b=>b.addEventListener('click',()=>{
    const id=Number(b.dataset.plearn);
    if(state.learnedPhrases.includes(id)){
      state.learnedPhrases=state.learnedPhrases.filter(x=>x!==id);
      state.daily.donePhrases=state.daily.donePhrases.filter(x=>x!==id);
      unbumpToday('phrase:'+id);toast('已取消已学标记');
    }else{
      state.learnedPhrases.push(id);bumpToday('phrase:'+id);
      if(state.daily.phraseIds.includes(id)&&!state.daily.donePhrases.includes(id))state.daily.donePhrases.push(id);
      toast('🎉 已标记为已学');
    }
    save();renderPhrases(false);renderDaily();updateStats();
  }));
}
function filteredPhrases(){
  const q=$('phrase-search').value.trim().toLowerCase();
  return PHRASES.filter(p=>(currentScene==='all'||p.scene===currentScene)&&(!q||p.en.toLowerCase().includes(q)||p.zh.includes(q)));
}
function renderScenePills(){
  const scenes=['all',...new Set(PHRASES.map(p=>p.scene))];
  $('scene-pills').innerHTML=scenes.map(s=>'<button class="pill'+(s===currentScene?' active':'')+'" data-scene="'+esc(s)+'">'+(s==='all'?'全部':esc(s))+'</button>').join('');
  $('scene-pills').querySelectorAll('.pill').forEach(b=>b.addEventListener('click',()=>{currentScene=b.dataset.scene;renderScenePills();renderPhrases();}));
}
function renderPhrases(reset=true){
  if(reset)phraseShown=60;
  const list=filteredPhrases();
  $('phrase-count-label').textContent='共 '+list.length+' 条';
  $('phrase-list').innerHTML=list.slice(0,phraseShown).map(phraseCardHTML).join('')||'<p class="muted center">没有找到口语表达。</p>';
  bindPhraseCards($('phrase-list'));
  $('phrase-more').style.display=list.length>phraseShown?'block':'none';
}
$('phrase-search').addEventListener('input',()=>{renderPhrases();$('phrase-clear').classList.toggle('hidden',!$('phrase-search').value);});
$('phrase-clear').addEventListener('click',()=>{$('phrase-search').value='';$('phrase-clear').classList.add('hidden');renderPhrases();$('phrase-search').focus();});
$('phrase-more').addEventListener('click',()=>{phraseShown+=60;renderPhrases(false);});

function switchPhraseMode(mode){
  document.querySelectorAll('#page-phrases .mode-tab').forEach(x=>x.classList.toggle('active',x.dataset.pmode===mode));
  $('pmode-phrases').classList.toggle('hidden',mode!=='phrases');
  $('pmode-dialogues').classList.toggle('hidden',mode!=='dialogues');
  $('pmode-reading').classList.toggle('hidden',mode!=='reading');
  if(mode==='reading')renderReadingList();
}
document.querySelectorAll('#page-phrases .mode-tab').forEach(b=>b.addEventListener('click',()=>switchPhraseMode(b.dataset.pmode)));

// ---------- 对话 ----------
function renderDialogueList(){
  $('dialogue-list').innerHTML=DIALOGUES.map(d=>'<button class="task-row" data-dialogue="'+d.id+'"><span class="check">💬</span><span><strong>'+esc(d.title)+'</strong><small>'+esc(d.scene)+' · '+d.lines.length+' 句</small></span></button>').join('');
  $('dialogue-list').querySelectorAll('[data-dialogue]').forEach(b=>b.addEventListener('click',()=>openDialogue(Number(b.dataset.dialogue))));
}
function openDialogue(id){
  const d=DIALOGUES.find(x=>x.id===id);if(!d)return;
  $('dialogue-detail').innerHTML='<div class="card"><h3>'+esc(d.title)+'</h3><p class="muted">'+esc(d.scene)+'</p>'
    +d.lines.map(l=>'<div class="dialogue-line"><div class="avatar">'+esc((l.role||'?')[0])+'</div><div class="bubble"><div class="muted">'+esc(l.speaker)+' · '+esc(l.role)+'</div><div class="en">'+esc(l.en)+'<button class="speak-mini" data-say="'+esc(l.en)+'">🔊</button></div><div class="zh">'+esc(l.zh)+'</div></div></div>').join('')
    +'<h4>重点词汇</h4><p>'+d.keyWords.map(k=>'<span class="chip">'+esc(k.en)+' '+esc(k.zh)+'</span>').join(' ')+'</p>'
    +'<h4>重点句型</h4><p class="example">'+esc(d.keySentence.en)+'<button class="speak-mini" data-say="'+esc(d.keySentence.en)+'">🔊</button></p><p class="muted">'+esc(d.keySentence.zh)+'</p>'
    +'<button class="primary-btn" id="dialogue-done-btn">✅ 跟读完成</button></div>';
  $('dialogue-detail').querySelectorAll('[data-say]').forEach(b=>b.addEventListener('click',()=>speak(b.dataset.say)));
  $('dialogue-done-btn').addEventListener('click',()=>{
    if(state.daily.dialogueId===id)state.daily.dialogueDone=true;
    bumpToday('dialogue:'+id);save();renderDaily();toast('🎉 对话跟读完成');
  });
  $('dialogue-detail').scrollIntoView({behavior:'smooth'});
}

// ---------- 语境阅读：在真实句子中理解和复习词汇 ----------
let readingLevel='all',currentReadingId=null;
function filteredReadings(){
  return (window.READING_DATA||[]).filter(p=>readingLevel==='all'||p.level===readingLevel);
}
function renderReadingList(){
  const list=filteredReadings();
  $('reading-list').innerHTML=list.map(p=>{
    const done=state.readingCompleted.includes(p.id);
    return '<button class="reading-list-item" data-open-reading="'+p.id+'"><span class="reading-level">'+esc(p.level)+'</span><span class="reading-list-copy"><strong>'+esc(p.title)+'</strong><small>'+esc(p.topic)+' · '+p.minutes+' 分钟</small></span><span class="reading-done">'+(done?'✓':'›')+'</span></button>';
  }).join('')||'<p class="muted center">该等级暂时没有阅读材料。</p>';
  $('reading-list').querySelectorAll('[data-open-reading]').forEach(b=>b.addEventListener('click',()=>openReading(Number(b.dataset.openReading))));
  document.querySelectorAll('[data-reading-level]').forEach(b=>b.classList.toggle('active',b.dataset.readingLevel===readingLevel));
}
document.querySelectorAll('[data-reading-level]').forEach(b=>b.addEventListener('click',()=>{
  readingLevel=b.dataset.readingLevel;renderReadingList();$('reading-detail').innerHTML='';
}));
function openReading(id){
  const p=(window.READING_DATA||[]).find(x=>x.id===id);if(!p)return;
  currentReadingId=id;
  const words=new Map(VOCAB.map(w=>[w.word.toLowerCase(),w]));
  const html=p.en.replace(/\b([A-Za-z][A-Za-z'-]*)\b/g,(token)=>{
    const w=words.get(token.toLowerCase());
    return w?'<button class="reading-token'+(isMastered(w.id)?' known':'')+'" data-reading-word="'+w.id+'">'+esc(token)+'</button>':esc(token);
  });
  const done=state.readingCompleted.includes(id);
  $('reading-detail').innerHTML='<article class="reading-article card"><div class="reading-article-meta">'+esc(p.level)+' · '+esc(p.topic)+' · '+p.minutes+' 分钟</div><h3>'+esc(p.title)+'</h3><div class="reading-english">'+html+'</div><div class="reading-translation"><strong>中文参考</strong><p>'+esc(p.zh)+'</p></div><div id="reading-word-detail" class="reading-word-detail hidden"></div><button id="reading-complete-btn" class="primary-btn">'+(done?'✓ 已完成阅读':'标记阅读完成')+'</button></article>';
  $('reading-detail').querySelectorAll('[data-reading-word]').forEach(b=>b.addEventListener('click',()=>showReadingWord(Number(b.dataset.readingWord))));
  $('reading-complete-btn').addEventListener('click',()=>{
    if(!state.readingCompleted.includes(id)){state.readingCompleted.push(id);bumpToday('reading:'+id);save();toast('🎉 阅读完成，继续保持！');}
    renderReadingList();$('reading-complete-btn').textContent='✓ 已完成阅读';
    updateStats();
  });
  $('reading-detail').scrollIntoView({behavior:'smooth',block:'start'});
}
function showReadingWord(id){
  const w=VOCAB.find(x=>x.id===id);if(!w)return;
  const target=$('reading-word-detail');
  target.innerHTML='<div class="reading-word-head"><strong>'+esc(w.word)+'</strong><span>'+esc(w.phonetic)+'</span></div><p class="meaning">'+esc(w.meaning)+'</p><p class="example">'+esc(w.en)+'</p><p class="muted">'+esc(w.zh)+'</p><div class="card-actions"><button class="icon-btn" id="reading-word-speak">🔊 发音</button><button class="icon-btn" id="reading-word-review">↻ 加入智能复习</button></div>';
  target.classList.remove('hidden');
  $('reading-word-speak').addEventListener('click',()=>speak(w.word));
  $('reading-word-review').addEventListener('click',()=>{window.EnglishPocketSRS.add(state,id);save();renderReviewSummary();toast('已加入智能复习队列');});
}
// ---------- 语法 ----------
function renderGrammar(){
  $('grammar-list').innerHTML=GRAMMAR.map(g=>'<details class="grammar" data-grammar="'+g.id+'"><summary>'+esc(g.title)+'</summary>'
    +'<p><strong>规则：</strong>'+esc(g.rule)+'</p><p>'+esc(g.explain)+'</p>'
    +g.examples.map(e=>'<p class="example">'+esc(e.en)+'<button class="speak-mini" data-say="'+esc(e.en)+'">🔊</button></p><p class="example muted">'+esc(e.zh)+'</p>').join('')
    +'<div class="mistake">⚠️ 常见错误：'+esc(g.mistake)+'</div>'
    +'<button class="primary-btn" data-gdone="'+g.id+'">✅ 学完这个语法点</button></details>').join('');
  $('grammar-list').querySelectorAll('[data-say]').forEach(b=>b.addEventListener('click',()=>speak(b.dataset.say)));
  $('grammar-list').querySelectorAll('[data-gdone]').forEach(b=>b.addEventListener('click',()=>{
    if(state.daily.grammarId===Number(b.dataset.gdone))state.daily.grammarDone=true;
    bumpToday('grammar:'+b.dataset.gdone);save();renderDaily();toast('🎉 语法学习完成');
  }));
}

// ---------- 统计 / 我的 ----------
function renderLearningAnalytics(){
  const root=$('learning-analytics');if(!root||!window.EnglishPocketAnalytics)return;
  const data=window.EnglishPocketAnalytics.weekly(state);
  const max=Math.max(1,...data.days.map(x=>x.count));
  const bars=data.days.map(day=>{
    const height=day.count?Math.max(8,Math.round(day.count/max*100)):0;
    return '<div class="learning-bar-col"><strong>'+day.count+'</strong><div class="learning-bar-track"><div class="learning-bar-fill" style="height:'+height+'%"></div></div><span>'+day.label+'</span></div>';
  }).join('');
  const [again,hard,good,easy]=data.ratings;
  root.innerHTML='<div class="learning-analytics-summary"><div><strong>'+data.total+'</strong><span>近 7 天学习次数</span></div><div><strong>'+data.average+'</strong><span>日均学习次数</span></div><div><strong>'+data.reviewCount+'</strong><span>近 7 天复习</span></div><div><strong>'+data.allTimeReviews+'</strong><span>累计复习记录</span></div></div>'
    +'<div class="learning-chart" role="img" aria-label="近七天每日学习次数：'+data.days.map(x=>x.label+' '+x.count).join('，')+'">'+bars+'</div>'
    +'<p class="learning-rating-summary">近 7 天复习反馈：忘记 '+again+' · 困难 '+hard+' · 记得 '+good+' · 轻松 '+easy+'</p>';
}
function renderBeginnerCourse(){
  const course=window.BEGINNER_COURSE;
  if(!course||!$('course-lesson-list'))return;
  const completed=new Set(state.courseCompleted);
  const count=course.lessons.filter(lesson=>completed.has(lesson.id)).length;
  $('course-progress-summary').textContent='已完成 '+count+' / '+course.lessons.length+' 课';
  $('course-progress-bar').style.width=(course.lessons.length?Math.round(count/course.lessons.length*100):0)+'%';
  $('course-lesson-list').innerHTML=course.lessons.map((lesson,index)=>{
    const words=lesson.wordIds.map(id=>VOCAB.find(w=>w.id===id)).filter(Boolean);
    const grammar=lesson.grammarIds.map(id=>GRAMMAR.find(g=>g.id===id)).filter(Boolean);
    const phrases=PHRASES.filter(p=>lesson.phraseScenes.includes(p.scene)).slice(0,2);
    const dialogue=DIALOGUES.find(d=>d.id===lesson.dialogueId);
    const reading=(window.READING_DATA||[]).find(r=>r.id===lesson.readingId);
    const done=completed.has(lesson.id);
    return '<article class="course-lesson-card'+(done?' completed':'')+'"><div class="course-lesson-heading"><strong>第 '+(index+1)+' 课 · '+esc(lesson.title)+'</strong><span class="course-lesson-status">'+(done?'已完成':'待学习')+'</span></div>'
      +'<p>'+esc(lesson.objective)+'</p>'
      +'<p class="course-lesson-meta">本课词汇 '+words.length+' 个 · 语法：'+grammar.map(g=>esc(g.title)).join('、')+'</p>'
      +(phrases.length?'<div class="course-lesson-extras"><strong>口语表达</strong>'+phrases.map(p=>'<p>'+esc(p.en)+' <span class="muted">'+esc(p.zh)+'</span></p>').join('')+'</div>':'')
      +(dialogue?'<p class="course-lesson-meta">场景对话：'+esc(dialogue.title)+'</p>':'')
      +(reading?'<p class="course-lesson-meta">配套阅读：'+esc(reading.title)+'（'+esc(reading.level)+'）</p>':'')
      +'<div class="course-lesson-actions"><button class="ghost-btn small" data-course-practice="'+esc(lesson.id)+'">练习本课词汇</button><button class="ghost-btn small" data-course-review="'+esc(lesson.id)+'">加入智能复习</button><button class="ghost-btn small" data-course-complete="'+esc(lesson.id)+'">'+(done?'撤销完成':'标记完成')+'</button></div></article>';
  }).join('');
  $('course-lesson-list').querySelectorAll('[data-course-practice]').forEach(button=>button.addEventListener('click',()=>{
    const lesson=course.lessons.find(x=>x.id===button.dataset.coursePractice);if(!lesson)return;
    quizWordIds=lesson.wordIds.filter(id=>VOCAB.some(w=>w.id===id));
    $('quiz-scope-text').textContent='课程练习：'+lesson.title+' · '+quizWordIds.length+' 个单词';
    $('quiz-scope-note').classList.remove('hidden');
    switchPage('words');document.querySelector('[data-mode="quiz"]').click();
  }));
  $('course-lesson-list').querySelectorAll('[data-course-review]').forEach(button=>button.addEventListener('click',()=>{
    const lesson=course.lessons.find(x=>x.id===button.dataset.courseReview);if(!lesson)return;
    lesson.wordIds.forEach(id=>{if(VOCAB.some(w=>w.id===id))window.EnglishPocketSRS.add(state,id);});
    save();renderReviewSummary();toast('已将本课词汇加入 FSRS-7 智能复习');
  }));
  $('course-lesson-list').querySelectorAll('[data-course-complete]').forEach(button=>button.addEventListener('click',()=>{
    const id=button.dataset.courseComplete;
    state.courseCompleted=state.courseCompleted.includes(id)?state.courseCompleted.filter(x=>x!==id):[...state.courseCompleted,id];
    save();renderBeginnerCourse();
  }));
}
function updateStats(){
  const today=state.todayCountByDate[todayStr()]||0;
  $('header-today-count').textContent=today;
  $('stat-streak').textContent=streak();$('stat-streak-me').textContent=streak();
  $('stat-mastered-home').textContent=state.mastered.length;
  $('stat-phrases-home').textContent=state.learnedPhrases.length;
  $('stat-total').textContent=VOCAB.length;
  $('stat-mastered').textContent=state.mastered.length;
  $('stat-today').textContent=today;
  $('stat-checkins').textContent=state.checkins.length;
  $('stat-quiz-best').textContent=state.quizBest;
  const readingStat=$('stat-reading');if(readingStat)readingStat.textContent=state.readingCompleted.length;
  const dueCount=window.EnglishPocketSRS?window.EnglishPocketSRS.queue(state).filter(id=>VOCAB.some(w=>w.id===id)).length:0;
  $('review-due-count').textContent=dueCount;
  const reviewStat=$('stat-review-due');if(reviewStat)reviewStat.textContent=dueCount;
  const homeCount=$('home-review-count');if(homeCount)homeCount.textContent=dueCount;
  renderLearningAnalytics();
  $('content-counts').textContent='单词 '+VOCAB.length+' 个 · 口语 '+PHRASES.length+' 条 · 场景对话 '+DIALOGUES.length+' 组 · 语法点 '+GRAMMAR.length+' 个 · 阅读 '+(window.READING_DATA||[]).length+' 篇 · 自建词单 '+state.customLists.length+' 个 · 入门课程 '+(window.BEGINNER_COURSE?window.BEGINNER_COURSE.lessons.length:0)+' 课';
}
$('reset-btn').addEventListener('click',()=>{
  if(confirm('确定要重置全部学习进度吗？此操作不可恢复。')){
    localStorage.removeItem(LS_KEY);location.reload();
  }
});

// 学习进度备份：导出 / 导入（进度只在本机，换手机或清数据前先导出）
$('export-btn').addEventListener('click',()=>{
  save();
  const payload={app:'english-pocket-v2',version:1,exportedAt:new Date().toISOString(),state:state};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='english-pocket-backup-'+todayStr()+'.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  toast('✅ 备份文件已导出，请保存好');
});
$('import-btn').addEventListener('click',()=>$('import-file').click());
$('import-file').addEventListener('change',e=>{
  const file=e.target.files&&e.target.files[0];
  e.target.value='';
  if(!file)return;
  if(file.size>5*1024*1024){toast('⚠️ 备份文件超过 5 MB，已取消导入');return;}
  const reader=new FileReader();
  reader.onerror=()=>toast('⚠️ 无法读取备份文件，请重试');
  reader.onload=()=>{
    try{
      const data=JSON.parse(reader.result);
      const s=data&&data.app==='english-pocket-v2'?data.state:data;
      if(!s||typeof s!=='object'||Array.isArray(s)
        ||!Array.isArray(s.mastered)||!Array.isArray(s.learnedPhrases)
        ||(s.reviewSchedule!==undefined&&!isRecord(s.reviewSchedule))
        ||(s.reviewWords!==undefined&&!Array.isArray(s.reviewWords))
        ||(s.reviewLog!==undefined&&!Array.isArray(s.reviewLog)))throw new Error('bad backup');
      const serialized=JSON.stringify(s);
      if(!confirm('导入会覆盖当前学习进度，确定继续吗？建议先导出当前备份。'))return;
      localStorage.setItem(LS_KEY,serialized);
      toast('✅ 备份已导入，正在刷新');
      setTimeout(()=>location.reload(),600);
    }catch(err){toast('⚠️ 备份无效、格式不兼容或存储空间不足，当前进度未更改');}
  };
  reader.readAsText(file);
});

// PWA 安装提示
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('install-btn').classList.remove('hidden');});
$('install-btn').addEventListener('click',async()=>{
  if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$('install-btn').classList.add('hidden');
});
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
  window.addEventListener('load',async()=>{
    try{
      const reg=await navigator.serviceWorker.register('service-worker.js',{updateViaCache:'none'});
      reg.update();
      let reloaded=false;
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(reloaded||sessionStorage.getItem('sw_reloaded'))return;
        reloaded=true;sessionStorage.setItem('sw_reloaded','1');location.reload();
      });
    }catch(e){}
  });
}

// FSRS-7 目标保留率设置
function renderFsrsRetention(){
  document.querySelectorAll('[data-fsrs-retention]').forEach(button=>{
    button.classList.toggle('active',Math.abs(Number(button.dataset.fsrsRetention)-state.fsrsDesiredRetention)<0.001);
  });
  const summary=$('fsrs-retention-summary');
  if(summary)summary.textContent='当前目标：'+Math.round(state.fsrsDesiredRetention*100)+'%。调整后只影响之后的新复习安排，不会清空已有 FSRS 卡片。';
}
document.querySelectorAll('[data-fsrs-retention]').forEach(button=>button.addEventListener('click',async()=>{
  const previous=state.fsrsDesiredRetention;
  const next=Number(button.dataset.fsrsRetention);
  const controls=[...document.querySelectorAll('[data-fsrs-retention]')];
  controls.forEach(control=>control.disabled=true);
  try{
    const engine=await window.EnglishPocketFSRS.configure(next);
    state.fsrsDesiredRetention=engine.desiredRetention;
    state.fsrsMeta={algorithm:'FSRS-7',library:'ts-fsrs',libraryVersion:'6.0.1',desiredRetention:engine.desiredRetention};
    if(!save())throw new Error('storage');
    renderFsrsRetention();
    toast('FSRS-7 目标保留率已调整为 '+Math.round(engine.desiredRetention*100)+'%');
  }catch(error){
    state.fsrsDesiredRetention=previous;
    try{await window.EnglishPocketFSRS.configure(previous);}catch(_){}
    renderFsrsRetention();
    toast('设置未能保存，已恢复原来的复习目标');
  }finally{
    controls.forEach(control=>control.disabled=false);
  }
}));
renderFsrsRetention();

// 发音语速设置
function renderSpeechRate(){
  document.querySelectorAll('[data-rate]').forEach(b=>b.classList.toggle('active',Math.abs(Number(b.dataset.rate)-state.speechRate)<0.01));
}
document.querySelectorAll('[data-rate]').forEach(b=>b.addEventListener('click',()=>{
  state.speechRate=Number(b.dataset.rate);save();renderSpeechRate();speak('Hello, let us practice English together.');
}));
renderSpeechRate();

// 初始化
renderCategoryPills();renderVocab();renderScenePills();renderPhrases();
renderDialogueList();renderReadingList();renderGrammar();renderDaily();renderReviewSummary();updateStats();
if(storageRecoveryNotice)toast(storageBackupSucceeded?'检测到损坏的学习记录，原数据已备份并初始化进度':'检测到损坏的学习记录，无法备份原数据，已初始化进度');
else if(storageWriteWarning)toast('学习记录暂时无法保存，请检查手机存储空间或浏览器设置');
