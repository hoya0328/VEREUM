import { islandLayout } from '/island-walk.js';
const screens=['home','map','question','cards','wardrobe'];
const navPaths={home:'<path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-7h6v7"/>',map:'<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/>',cards:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6m-6 4 2 2 4-3"/>',wardrobe:'<path d="m8 3-5 4 3 5 2-1v10h8V11l2 1 3-5-5-4c0 4-8 4-8 0Z"/>'};
document.querySelectorAll('.rail nav button').forEach(button=>{button.querySelector('span').innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${navPaths[button.dataset.screen]}</svg>`;});
const islands={harbor:{name:'무역항의 섬',domain:'생활경제',copy:'환율 · 구매력 · 중앙은행'},civic:{name:'시민의 섬',domain:'사회제도',copy:'입법 · 행정 · 사법'},science:{name:'별빛 연구섬',domain:'과학기술',copy:'날씨와 기후 · 광년 · 지진'}};
let activeIsland='harbor',wrongChoice=0;
const hintTitle=document.querySelector('#hint strong');hintTitle.setAttribute('role','heading');hintTitle.setAttribute('aria-level','3');
const mobileSummary=document.createElement('div');mobileSummary.className='mobile-map-summary';mobileSummary.setAttribute('role','group');mobileSummary.setAttribute('aria-label','난도 안내와 체험 카드');mobileSummary.innerHTML='<span class="grade bronze">Ⅰ 브론즈</span><span class="grade silver">Ⅱ 실버</span><span class="grade gold">Ⅲ 골드</span><p>색은 문제의 난도예요. 체험 카드 <strong>1 / 9</strong></p>';document.querySelector('.world').append(mobileSummary);
document.querySelectorAll('.collection-tabs button').forEach(button=>{button.dataset.collectionFilter=button.dataset.island??'all';delete button.dataset.island;});
document.querySelectorAll('.card-grid>.knowledge-card').forEach((card,index)=>card.dataset.region=['harbor','civic','science'][index]);
function focusReading(el){if(!el)return;el.tabIndex=-1;el.classList.add('reading-focus');el.focus({preventScroll:true});}
function show(screen,focus=true){
  if(!screens.includes(screen))screen='home';
  for(const id of screens)document.getElementById(id).hidden=id!==screen;
  document.querySelectorAll('.rail [data-screen]').forEach(b=>{if(b.dataset.screen===screen)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  const label={home:'바람길 마을',map:'섬 탐험',question:'한 장의 발견',cards:'카드 도감',wardrobe:'내 탐험가'}[screen];
  document.getElementById('screen-picker').value=screen;document.getElementById('location').textContent=label;document.title='VEREUM 디자인 검토 · '+label;
  history.replaceState(null,'','#'+screen);window.scrollTo({top:0,behavior:'instant'});
  if(focus)focusReading(document.querySelector('#'+screen+' h1'));
}
function setIsland(id){if(!islands[id])return;activeIsland=id;const r=islands[id];document.getElementById('island-image').src='/assets/'+id+'.webp';document.getElementById('island-image').alt=r.name;document.getElementById('map-domain').textContent=r.domain;document.getElementById('island-name').textContent=r.name;document.getElementById('island-copy').textContent=r.copy;document.querySelectorAll('.island-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.island===id)));const l=islandLayout(id);document.getElementById('nodes').innerHTML=l.nodes.map((key,i)=>{const grade=['bronze','silver','gold'][Math.floor(i/2)],label=['브론즈','실버','골드'][Math.floor(i/2)];return `<button class="node ${grade}" data-preview-node="${i}" aria-label="${label} 물음표 ${i%2+1}"><strong aria-hidden="true">?</strong><span>${label}</span></button>`;}).join('');document.querySelectorAll('[data-preview-node]').forEach(b=>{const [x,y]=l.points[l.nodes[Number(b.dataset.previewNode)]];b.style.left=x+'%';b.style.top=(y-7)+'%';});const player=document.querySelector('.map-explorer');player.style.left=l.points.spawn[0]+'%';player.style.top=(l.points.spawn[1]-5)+'%';}
function phase(next,focus=true){
  document.querySelectorAll('[data-phase]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.phase===next)));
  document.getElementById('question-window').hidden=next==='reward';document.getElementById('reward').hidden=next!=='reward';document.getElementById('hint').hidden=next!=='hint';document.getElementById('attempt-label').textContent=next==='hint'?'힌트 기회':'첫 도전';
  document.querySelectorAll('[data-preview-answer]').forEach((b,i)=>b.disabled=next==='hint'&&i===wrongChoice);
  if(focus&&!document.getElementById('question').hidden){
    const target=next==='hint'?hintTitle:next==='reward'?document.querySelector('#reward h2'):document.querySelector('#question-title');
    focusReading(target);
    (next==='reward'?document.getElementById('reward'):target)?.scrollIntoView({block:next==='question'?'nearest':'start',behavior:'instant'});
  }
}
document.addEventListener('click',event=>{
  const b=event.target.closest('button');if(!b)return;
  if(b.dataset.screen){show(b.dataset.screen);return;}
  if(b.dataset.island){setIsland(b.dataset.island);show('map');return;}
  if(b.dataset.phase){phase(b.dataset.phase);return;}
  if(b.dataset.previewAnswer){if(b.dataset.previewAnswer==='wrong')wrongChoice=[...document.querySelectorAll('[data-preview-answer]')].indexOf(b);phase(b.dataset.previewAnswer==='correct'?'reward':'hint');return;}
  if(b.dataset.previewNode!==undefined){show('question');phase('question');return;}
  if(b.hasAttribute('data-preview-item')){
    const img=document.querySelector('.dressing>img'),cape=!img.getAttribute('src').includes('ocean');
    img.src=cape?'/assets/female-ocean.webp':'/assets/female-base.webp';img.alt=cape?'여성형 바람길 탐험가, 바다빛 망토 미리보기':'여성형 바람길 탐험가, 기본 탐험복';
    const title=document.querySelector('.dressing h2');title.textContent=cape?'바다빛 망토 미리보기':'바람길 탐험가';b.textContent=cape?'기본 탐험복 보기':'미리 입어보기';
    focusReading(title);document.querySelector('.dressing').scrollIntoView({block:'start',behavior:'instant'});return;
  }
  if(b.id==='device'){const on=document.getElementById('study').classList.toggle('mobile-preview');b.setAttribute('aria-pressed',String(on));b.textContent=on?'기본 폭으로 보기':'모바일 폭으로 보기';}
});
setIsland(activeIsland);phase('question',false);show(location.hash.slice(1)||'home',false);
document.getElementById('screen-picker').addEventListener('change',event=>show(event.target.value));
window.addEventListener('hashchange',()=>show(location.hash.slice(1)));
document.querySelector('.collection-tabs').addEventListener('click',event=>{const button=event.target.closest('[data-collection-filter]');if(!button)return;const chosen=button.dataset.collectionFilter;document.querySelectorAll('[data-collection-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.querySelectorAll('.card-grid>.knowledge-card').forEach(card=>card.hidden=chosen!=='all'&&card.dataset.region!==chosen);});
