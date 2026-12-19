import {createPond} from './pond.js';
import {audioPond} from './sound.js';
import {species as original} from './species.js';
import {extraSpecies} from './extra-species.js';
import {createReef} from './reef.js';
const species=[...original,...extraSpecies].sort((a,b)=>a.name.localeCompare(b.name));

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icon=(name)=>'<svg class="icon" aria-hidden="true"><use href="#'+name+'"/></svg>';
const get=id=>species.find(s=>s.id===id);
const sound=audioPond();
const pondReady=createPond($('#pond'),sound);
const habitats=[
  {id:'freshwater',name:'Freshwater',lead:'neon-tetra',copy:'A shaft of sunlight slips between the trees. In the shaded streams of the Amazon, a whole school of fish flashes blue as it turns.'},
  {id:'estuary',name:'Estuaries',lead:'archerfish',copy:'Here a river meets the tide. Salt levels change with the hour, and a tangle of mangrove roots gives young fish a place to hide.'},
  {id:'reef',name:'Coral reefs',lead:'manta',copy:'A reef can grow from generations of tiny coral animals. Small fish work the crevices while rays sweep through the open water above.'},
  {id:'ocean',name:'Open ocean',lead:'great-white',copy:'Beyond the continental shelf, there are few places to hide. Sharks can follow a trail of scent through the water and sense faint electrical signals from nearby prey.'},
  {id:'deep',name:'The deep sea',lead:'vampire-squid',copy:'Far below the reach of sunlight, flakes of organic matter drift down like snow. For some animals, each flake is a meal.'}
];
const getHabitat=id=>habitats.find(h=>h.id===id);
const allIds=species.map(s=>s.id);
const groupIds=id=>species.filter(s=>s.habitat===id).map(s=>s.id);
let paused=false,immersive=false;

$('#habitats-nav').innerHTML=habitats.map(h=>`<a href="#${h.id}"><img src="${get(h.lead).image}" alt="">${h.name}</a>`).join('');
$('#filter').insertAdjacentHTML('beforeend',habitats.map(h=>`<option value="${h.id}">${h.name}</option>`).join(''));
$('#journey').innerHTML=habitats.map(h=>{
  const group=species.filter(a=>a.habitat===h.id);
  return `<section class="habitat" id="${h.id}" aria-label="${h.name}">
    <div class="tank">${group.map(s=>`<img data-animal="${s.id}" class="${s.id===h.lead?'show':''}" src="${s.image}" alt="" loading="lazy">`).join('')}</div>
    <div class="waterline"></div>
    <div class="inspect">
      <button type="button" class="magnify" aria-pressed="false" aria-label="Magnify ${get(h.lead).name}">${icon('search')}<span>Look closer</span></button>
      <div class="lens" hidden aria-hidden="true"></div>
    </div>
    <div class="motes" aria-hidden="true">${Array.from({length:40},(_,i)=>`<i style="left:${(i*47+13)%101}%;animation-delay:-${(i*7.3)%21}s;animation-duration:${11+i%12}s;scale:${.4+(i*7%14)/10}"></i>`).join('')}</div>
    <div class="chapter">
      <h2>${h.name}</h2><p>${h.copy}</p>
      <div class="roster" role="group" aria-label="Choose an animal to see">
        ${group.map(s=>`<button type="button" aria-pressed="${s.id===h.lead}" data-show="${s.id}"><img src="${s.image}" alt="" loading="lazy">${s.name}${icon('wave')}</button>`).join('')}
      </div>
    </div>
    <button type="button" class="specimen" data-profile="${h.lead}" aria-live="polite">
      <span><strong>${get(h.lead).name}</strong><small>View species profile</small></span><span class="circle">${icon('plus')}</span>
    </button>
  </section>`;
}).join('');
$('#reef').before($('#live-reef'));
createReef({sound,openShark:()=>openProfile('blacktip',groupIds('reef'))});
function selectAnimal(button){
  const parent=button.closest('.habitat'),s=get(button.dataset.show);
  closeLens(parent);
  parent.querySelector('.magnify').setAttribute('aria-label','Magnify '+s.name);
  parent.querySelectorAll('[data-show]').forEach(b=>b.setAttribute('aria-pressed',b===button));
  parent.querySelectorAll('[data-animal]').forEach(im=>im.classList.toggle('show',im.dataset.animal===s.id));
  const feature=parent.querySelector('.specimen');
  feature.dataset.profile=s.id;feature.querySelector('strong').textContent=s.name;
}
// Match the loupe to the actual image crop, including parallax, portrait images and device rotation.
function moveLens(parent,x,y){
  const area=parent.querySelector('.inspect'), lens=parent.querySelector('.lens');
  const image=parent.querySelector('.tank .show'),r=image.getBoundingClientRect(), box=area.getBoundingClientRect();
  if(!image.naturalWidth)return;
  const fit=getComputedStyle(image).objectFit==='contain'?Math.min:Math.max;
  const ratio=fit(r.width/image.naturalWidth,r.height/image.naturalHeight);
  const iw=image.naturalWidth*ratio,ih=image.naturalHeight*ratio,zoom=1.95,half=lens.offsetWidth/2;
  x=clamped(x,box.left+half*.5,box.right-half*.5);y=clamped(y,box.top+half*.6,box.bottom-half*.55);
  const u=clamped(x-r.left-(r.width-iw)*.5,half/zoom,iw-half/zoom);
  const v=clamped(y-r.top-(r.height-ih)*.5,half/zoom,ih-half/zoom);
  lens.style.left=(x-box.left)+'px';lens.style.top=(y-box.top)+'px';
  lens.style.backgroundImage='url("'+image.src+'")';
  lens.style.backgroundSize=iw*zoom+'px '+ih*zoom+'px';
  lens.style.backgroundPosition=(half-u*zoom)+'px '+(half-v*zoom)+'px';
}
function closeLens(parent){
  parent.querySelector('.lens').hidden=true;parent.classList.remove('looking');
  const b=parent.querySelector('.magnify');
  b.setAttribute('aria-pressed','false');b.innerHTML=icon('search')+'<span>Look closer</span>';
}
for(const area of $$('.inspect')){
  const parent=area.closest('.habitat'),b=area.querySelector('.magnify'),lens=area.querySelector('.lens');
  b.addEventListener('click',()=>{
    if(!lens.hidden){closeLens(parent);return}
    $$('.looking').forEach(closeLens);parent.classList.add('looking');lens.hidden=false;
    b.setAttribute('aria-pressed','true');b.innerHTML=icon('close')+'<span>Close lens</span>';
    const box=area.getBoundingClientRect();
    moveLens(parent,box.left+box.width*.49,box.top+box.height*.52);
  });
  b.addEventListener('keydown',e=>{
    if(lens.hidden||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();let r=lens.getBoundingClientRect();
    moveLens(parent,r.x+r.width/2+({'ArrowLeft':-30,'ArrowRight':30}[e.key]||0),r.y+r.height/2+({'ArrowUp':-30,'ArrowDown':30}[e.key]||0));
  });
  for(const ev of ['pointermove','pointerdown'])area.addEventListener(ev,e=>{
    if(!lens.hidden&&!e.target.closest('button'))moveLens(parent,e.clientX,e.clientY)
  });
}
window.addEventListener('resize',()=>$$('.looking').forEach(closeLens));
for(const b of $$('[data-show]')){
  b.addEventListener('click',()=>{
    const parent=b.closest('.habitat');
    if(b.getAttribute('aria-pressed')==='true')openProfile(b.dataset.show,groupIds(parent.id));
    else {
      selectAnimal(b);
      if(matchMedia('(max-width:760px)').matches)parent.scrollIntoView();
    }
  });
}
for(const b of $$('.specimen'))b.addEventListener('click',()=>openProfile(b.dataset.profile,groupIds(b.closest('.habitat').id)));

let filtered=species;
function index(){
  const text=$('#search-input').value.trim().toLowerCase(),where=$('#filter').value;
  filtered=species.filter(a=>(where==='all'||a.habitat===where)&&[a.name,a.scientific,a.group,a.range,getHabitat(a.habitat).name].join(' ').toLowerCase().includes(text));
  $('#count').textContent=filtered.length+' of '+species.length+' species';
  $('#no-results').hidden=filtered.length>0;
  $('#animals').innerHTML=filtered.map(a=>`<button type="button" class="entry" data-id="${a.id}">
    <img src="${a.image}" loading="lazy" alt=""><span><strong>${a.name}</strong><i>${a.scientific}</i></span>${icon('plus')}
  </button>`).join('');
}
index();
$('#animals').addEventListener('click',e=>{const b=e.target.closest('.entry');if(b)openProfile(b.dataset.id,filtered.map(s=>s.id))});
$('#search-input').addEventListener('input',index);
$('#filter').addEventListener('change',index);
$('#reset').addEventListener('click',()=>{$('#search-input').value='';$('#filter').value='all';index();$('#search-input').focus()});
let current='',sequence=allIds;
const profile=$('#profile');
function license(s){
  const cc=s.license.match(/^CC (BY(?:-SA)?) ([\d.]+)$/);
  return cc?`<a href="https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/" target="_blank" rel="noopener">${s.license}</a>`:s.license;
}
function openProfile(id,ids=allIds){
  current=id;sequence=ids;
  const s=get(id);
  $('.pages').innerHTML=`<figure><img src="${s.image}" alt="${s.name}"><figcaption>Photo by <a href="${s.source}" target="_blank" rel="noopener">${s.credit}</a> · ${license(s)} · Resized for web</figcaption></figure>
    <div class="details">
      <h2 id="profile-name">${s.name}</h2><em>${s.scientific}</em>
      <p>${s.story}</p><p>${s.observation}</p>
      <dl><div><dt>Habitat</dt><dd>${getHabitat(s.habitat).name}</dd></div><div><dt>Range</dt><dd>${s.range}</dd></div><div><dt>Size</dt><dd>${s.size}</dd></div><div><dt>Diet</dt><dd>${s.diet}</dd></div></dl>
      <a href="${s.reference}" target="_blank" rel="noopener">Further reading${s.reference.endsWith('.pdf')?' (PDF)':''}</a>
      ${ids.length>1?`<div class="profile-tools"><button type="button" data-step="-1">${icon('down')}Previous species</button><button type="button" data-step="1">Next species${icon('down')}</button></div>`:''}
    </div>`;
  if(!profile.open)profile.showModal();
  profile.scrollTop=0;
}
function advance(step){
  const id=sequence[(sequence.indexOf(current)+step+sequence.length)%sequence.length];
  openProfile(id,sequence);
  profile.querySelector('[data-step="'+step+'"]')?.focus({preventScroll:true});
}
profile.addEventListener('click',e=>{
  let nav=e.target.closest('[data-step]');
  if(nav)advance(Number(nav.dataset.step));
  else if(e.target===profile||e.target.closest('.close'))profile.close();
});
profile.addEventListener('keydown',e=>{
  if(sequence.length>1&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();advance(e.key==='ArrowRight'?1:-1)}
});

function menu(state){
  $('#mast').classList.toggle('open',state);
  $('#mobile-menu').setAttribute('aria-expanded',state);
  $('#mobile-menu').setAttribute('aria-label',state?'Close navigation':'Open navigation');
  $('#mobile-menu').innerHTML=icon(state?'close':'menu');
  if(!state)habitatMenu(false);
}
function habitatMenu(state){
  $('#habitats-button').setAttribute('aria-expanded',state);
  $('#habitats-nav').hidden=!state;
}
$('#habitats-button').onclick=()=>habitatMenu($('#habitats-nav').hidden);
$('#mobile-menu').onclick=e=>{e.stopPropagation();menu(!$('#mast').classList.contains('open'))};
$('.index-open').onclick=()=>{location.hash='index';$('#index').scrollIntoView()};
document.addEventListener('click',e=>{
  if(!e.target.closest('.habitat-wrap'))habitatMenu(false);
  if($('#mast').classList.contains('open')&&(e.target.closest('a,.index-open')||!e.target.closest('#mast')))menu(false);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    $$('.looking').forEach(closeLens);
    if(!$('#habitats-nav').hidden){habitatMenu(false);$('#habitats-button').focus()}
    else menu(false);
    if(immersive)setView(false);
  }
});
$('#sound').onclick=async()=>{
  const on=await sound.toggle();
  $('#sound').setAttribute('aria-pressed',on);$('#sound-label').textContent=on?'Sound on':'Sound off';
};
function motion(state){
  paused=state;document.body.classList.toggle('still',state);
  const b=$('#motion');b.title=state?'Resume motion':'Pause motion';b.setAttribute('aria-label',b.title);
  b.innerHTML=icon(state?'play':'pause');
}
pondReady.then(pond=>motion(pond.paused));
$('#motion').onclick=async()=>motion((await pondReady).toggle());
$('#feed').onclick=async()=>{
  const pond=await pondReady;if(pond.paused)motion(pond.toggle(false));pond.feed();
};
function setView(view){
  immersive=view;
  document.body.classList.toggle('immersive',view);
  const b=$('#immersive');
  b.setAttribute('aria-pressed',view);b.title=view?'Show interface':'Hide interface';b.setAttribute('aria-label',b.title);
  b.innerHTML=icon(view?'shrink':'expand');
  if(view){menu(false);window.scrollTo({top:0,behavior:'instant'})}
}
$('#immersive').onclick=()=>setView(!immersive);

const chapters=$$('.habitat');
function scroll(){
  const pos=window.scrollY, height=innerHeight;
  const away=pos>height*.17;
  $('#mast').classList.toggle('away',away);
  if(away)$('#home').removeAttribute('aria-current');else $('#home').setAttribute('aria-current','location');
  if(immersive&&pos>70)setView(false);
  if(!paused)for(const h of chapters){
    const box=h.getBoundingClientRect();
    if(box.top<height&&box.bottom>0)h.style.setProperty('--shift',clamped((height*.5-(box.top+box.height*.5))/height*3.1,-2.4,2.4)+'%');
  }
}
function clamped(n,l,h){return Math.min(h,Math.max(l,n))}
let pending=false;
window.addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(()=>{scroll();pending=false})}},{passive:true});
scroll();
