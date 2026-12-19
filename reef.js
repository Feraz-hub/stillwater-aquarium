import {shark,minnow,butterfly,jelly} from './reef-life.js';
const {sin,cos,PI,abs,hypot,min,max,random,atan2,exp}=Math;
const clamp=(v,lo,hi)=>max(lo,min(v,hi)),turn=a=>atan2(sin(a),cos(a)),dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
const rand=(a,b)=>a+random()*(b-a);
const $=s=>document.querySelector(s);
const heart='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21 3 12C-3 4 7-2 12 5 17-2 27 4 21 12Z"/></svg>';
export function createReef({sound,openShark}){
  const stage=$('#seascape'),slot=$('#live-reef'),game=$('#game'),canvas=$('#swim'),c=canvas.getContext('2d');
  const observe=stage.querySelector('.observe'),ui=stage.querySelector('.game-ui'),sheet=$('#game-sheet');
  let W,H,S,fish=[],predators=[],cloud=[],bits=[],swirls=[],jellies=[],player,goal,spawn=0;
  let mode='watch',frame=0,visible=false,last=0,t=0,tide=1,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let score=0,left=60,lives=3,cooldown=0,dashing=0,grace=0,hit=0,best=0,lastState='';
  const keys=new Set(),target={x:0,y:0,valid:false};
  try{best=Number(localStorage.getItem('stillwater.reef.best'))||0}catch{}
  function addFish(edge=false){
    const n=fish.length, family=n%3;
    fish.push({x:edge?(tide>0?-15:W+15):rand(.05,.95)*W,y:rand(.28,.76)*H,
      a:tide>0?rand(-.5,.5):PI,beat:rand(0,7),size:rand(20,43)*S,base:rand(39,70)*S,
      speed:48*S,family,gold:family===1,depth:rand(.52,.99),id:random()*30});
  }
  function addShark(i){
    const x=[.72,.21,.86][i]*W,y=[.405,.666,.57][i]*H;
    predators.push({x,y,size:(mode==='watch'?[309,237,198]:[204,181,164])[i]*S,a:i%2?0:PI,
      beat:i*2,id:i,hunger:1+i,charge:0,recover:0,goal:{x:W-x,y:H-y},cruise:62+i*4,speed:52*S});
  }
  function layout(force=false){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h||(!force&&w===W&&h===H))return;
    let oldW=W||w,oldH=H||h;
    W=w;H=h;S=clamp(min(W/1090,H/690),.57,1.45);
    const dpr=min(window.devicePixelRatio||1,1.8);
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);c.setTransform(dpr,0,0,dpr,0,0);
    const count=W<650?30:52;
    fish=[];predators=[];bits=[];cloud=[];jellies=[];swirls=[];
    for(let i=0;i<count;i++)addFish();
    addShark(0);addShark(1);
    for(let i=0;i<95;i++)bits.push({x:rand(0,W),y:rand(0,H),a:rand(0,7),s:rand(.5,2.1)});
    for(let i=0;i<3;i++)jellies.push({x:(.13+i*.35)*W,y:rand(.25,.72)*H,s:rand(24,53)*S,id:i});
    if(player){player.x*=w/oldW;player.y*=h/oldH;player.size=68*S}
    if(goal){goal.x*=w/oldW;goal.y*=h/oldH}
    target.valid=false;
    draw()
  }
  function scatter(x,y){
    if(still)toggleStill();
    for(let i=0;i<15;i++)cloud.push({x:x+rand(-60,60)*S,y:y+rand(-35,35)*S,life:rand(5,10)});
    if(cloud.length>90)cloud.splice(0,15);
    swirls.push({x,y,r:12,a:.8});sound.splash();run()
  }
  function toggleTide(){
    tide=-tide;stage.classList.toggle('flood',tide===-1);
    $('#tide').setAttribute('aria-pressed',tide===-1);$('#tide').textContent=tide===-1?'Restore tide':'Change tide';
    if(still)toggleStill();
  }
  function toggleStill(){
    still=!still;const b=$('#still-reef');b.setAttribute('aria-label',still?'Resume reef':'Pause reef');
    b.querySelector('use').setAttribute('href',still?'#play':'#pause');run()
  }
  $('#tide').onclick=toggleTide;$('#scatter').onclick=()=>scatter(W*.5,H*.54);
  $('#still-reef').onclick=toggleStill;
  $('#still-reef').setAttribute('aria-label',still?'Resume reef':'Pause reef');
  $('#still-reef use').setAttribute('href',still?'#play':'#pause');
  function swim(f,direction,rate,speed,dt){
    f.a+=clamp(turn(direction-f.a),-rate*dt,rate*dt);
    f.speed+=(speed-f.speed)*(1-exp(-dt*5.6));
    f.beat+=dt*(2.8+f.speed/f.size*2.2);
    f.x+=cos(f.a)*f.speed*dt;f.y+=sin(f.a)*f.speed*dt;
  }
  function moveShoal(dt){
    for(let i=cloud.length-1;i>=0;i--){
      const p=cloud[i];p.life-=dt;p.x+=6*S*tide*dt;p.y+=7*dt;
      if(p.life<=0||p.y>H)cloud.splice(i,1)
    }
    for(const f of fish){
      let vx=tide*.65,vy=sin(t*.89+f.id)*.34,m=0,cx=0,cy=0,panic=0;
      for(const other of fish){
        if(f===other)continue;
        const dx=other.x-f.x,dy=other.y-f.y,d2=dx*dx+dy*dy;
        if(d2<650*S*S){vx-=dx*33/(d2+5);vy-=dy*33/(d2+5)}
        else if(d2<21000*S*S&&f.family===other.family){
          cx+=dx;cy+=dy;m++;vx+=.16*cos(other.a);vy+=.16*sin(other.a)
        }
      }
      if(m){vx+=cx/m*.012;vy+=cy/m*.012}
      let d=W,pellet;
      for(const p of cloud){const r=dist(f,p);if(r<d){d=r;pellet=p}}
      if(pellet&&d<390*S){
        vx+=(pellet.x-f.x)/max(1,d)*3.5;vy+=(pellet.y-f.y)/max(1,d)*3.5;
        if(d<14*S){cloud.splice(cloud.indexOf(pellet),1);swirls.push({x:f.x,y:f.y,r:3,a:.41})}
      }
      for(const s of predators){
        const dx=f.x-s.x,dy=f.y-s.y,d=hypot(dx,dy);
        if(d<s.size*.78){panic=max(panic,1-d/(s.size*.8));vx+=dx/max(1,d)*8*panic;vy+=dy/max(1,d)*8*panic}
      }
      vy+=max(0,.27-f.y/H)*10-max(0,f.y/H-.78)*12;
      swim(f,atan2(vy,vx),4.8,f.base*(1+panic*3),dt);
      if(f.x>W+38)f.x=-29;if(f.x<-38)f.x=W+29;
      f.y=clamp(f.y,12,H-18);
    }
    if(fish.length<(W<650?30:52)&&(spawn-=dt)<0){addFish(true);spawn=2.3}
  }
  function hunt(s,dt){
    const playerMode=mode==='play',snout=()=>({x:s.x+cos(s.a)*s.size*.4,y:s.y+sin(s.a)*s.size*.28});
    s.hunger-=dt;s.recover-=dt;s.charge-=dt;
    let mouth=snout();
    const chase=playerMode&&grace<=0&&s.recover<=0;
    let closest,near=Infinity;
    if(!chase&&s.hunger<=0&&!playerMode){
      for(const f of fish){let d=dist(mouth,f);if(d<near){near=d;closest=f}}
      if(closest&&near<s.size*.105){
        swirls.push({x:closest.x,y:closest.y,r:5,a:.65});
        fish.splice(fish.indexOf(closest),1);s.hunger=rand(1.8,3.8);closest=null;
      }
    }
    const target=chase?player:closest||s.goal;
    if(target===s.goal&&dist(s,target)<98*S)s.goal={x:s.x>W/2?W*.12:W*.88,y:rand(.26,.77)*H};
    let dir=atan2(target.y-s.y,target.x-s.x);
    const d=dist(s,target);
    if(s.recover>0||(!chase&&s.hunger>0))dir+=.17*sin(t*1.6+s.id);
    if(chase&&d<310*S&&d>135*S&&abs(turn(dir-s.a))<.32&&s.charge< -2.1){s.charge=.74;s.recover=0}
    if(s.charge>0)dir=s.a;
    if(s.x<-s.size*.16||s.x>W+s.size*.16||s.y<22||s.y>H-22)dir=atan2(H*.5-s.y,W*.5-s.x);
    let pace=chase?93+min(42,score*4)+s.id*5:closest?118:s.cruise;
    swim(s,dir,playerMode?1.86:1.22,(s.charge>0?249:pace)*S,dt);
    mouth=snout();
    if(playerMode&&grace<=0&&dashing<=0&&
      (dist(mouth,player)<(s.size*.083+player.size*.37)||dist(s,player)<s.size*.155)){
      lives--;grace=2.15;hit=.38;s.recover=2.8;s.charge=-1;
      swirls.push({x:player.x,y:player.y,r:12,a:1});sound.splash();
      if(lives<=0)end(false)
    }
  }
  function nextGoal(){
    for(let i=0;i<36;i++){
      goal={x:rand(W*.085,W*.915),y:rand(max(78,H*.16),H*.78)};
      let d=dist(goal,player);
      if(d>min(200*S,W*.25)&&d<max(W*.59,H*.55)&&predators.every(s=>dist(goal,s)>s.size*.55))break;
    }
  }
  function movePlayer(dt){
    cooldown=max(0,cooldown-dt);dashing=max(0,dashing-dt);grace=max(0,grace-dt);hit=max(0,hit-dt);
    const axis=(pos,neg)=>Number(pos.some(k=>keys.has(k)))-Number(neg.some(k=>keys.has(k)));
    let dx=axis(['ArrowRight','KeyD'],['ArrowLeft','KeyA']),dy=axis(['ArrowDown','KeyS'],['ArrowUp','KeyW']);
    let speed=0;
    if(dx||dy){target.valid=false;speed=248*S}
    else if(target.valid){dx=target.x-player.x;dy=target.y-player.y;speed=min(265*S,hypot(dx,dy)*7.5)}
    if(speed>1)player.a+=turn(atan2(dy,dx)-player.a)*(1-exp(-dt*21));
    if(dashing>0)speed=675*S;
    player.x=clamp(player.x+cos(player.a)*speed*dt,22*S,W-22*S);
    player.y=clamp(player.y+sin(player.a)*speed*dt,76,H-23*S);
    player.beat+=dt*(5+speed*.027);
    if(dist(player,goal)<max(26,40*S)){
      swirls.push({x:goal.x,y:goal.y,r:7,a:.93});score++;sound.nibble();
      if(score===12){end(true);return}
      if(score===6)addShark(2);
      nextGoal();
    }
    left=max(0,left-dt);if(left<=0)end(false);
  }
  function dash(){
    if(mode!=='play'||cooldown>0)return;
    cooldown=2.1;dashing=.23;swirls.push({x:player.x,y:player.y,r:7,a:.96});sound.nibble()
  }
  function update(dt){
    t+=dt;
    if(mode==='play')movePlayer(dt);
    if(mode!=='watch'&&mode!=='play')return;
    moveShoal(dt);
    for(const s of predators){hunt(s,dt);if(mode==='end')break}
    for(const b of bits){b.x+=dt*(tide*10+sin(t+b.a)*5);b.y-=dt*(10+b.s*6);if(b.y<-4)b.y=H;if(b.x>W)b.x=0;if(b.x<0)b.x=W}
    for(const j of jellies){j.y-=dt*(5+sin(t+j.id)*4);j.x+=dt*3*tide;if(j.y< -50){j.y=H+10;j.x=rand(0,W)}}
    for(const s of swirls){s.r+=dt*62;s.a-=dt*.91}swirls=swirls.filter(s=>s.a>0);
  }
  function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=col;c.fill()}
  function draw(){
    if(!W)return;
    c.clearRect(0,0,W,H);
    for(const b of bits)dot(b.x,b.y,b.s,'rgba(195,242,255,'+(.27+sin(t+b.a)*.14)+')');
    for(const j of jellies){c.globalAlpha=.56;jelly(c,j.x+10*sin(t*.53+j.id),j.y,j.s,t+j.id)}
    c.globalAlpha=1;
    for(const p of cloud)dot(p.x,p.y,2.75*S,'#ffdd83');
    for(const f of fish){c.globalAlpha=f.depth*(mode==='watch'?1:.67);minnow(c,f,t)}
    c.globalAlpha=1;
    for(const s of predators)shark(c,s,t);
    for(const s of swirls){c.strokeStyle='rgba(223,251,249,'+s.a*.63+')';c.lineWidth=1.6;c.beginPath();c.arc(s.x,s.y,s.r,0,PI*2);c.stroke()}
    if(mode!=='watch'&&player&&goal){
      const r=clamp(S*13,10,20)+1.3*sin(t*5);
      c.shadowColor='#ffbd3b';c.shadowBlur=22;dot(goal.x,goal.y,r,'#ffcd37');c.shadowBlur=0;
      c.strokeStyle='#fff7cc';c.lineWidth=2;c.stroke();dot(goal.x-3,goal.y-3,r*.38,'#fff3ac');
      c.beginPath();c.arc(goal.x,goal.y,r+7,0,PI*2);c.strokeStyle='#ffe596a1';c.lineWidth=1.5;c.stroke();
      c.globalAlpha=grace>0?.68+.3*sin(t*19):1;
      c.shadowColor='#ffed87';c.shadowBlur=dashing>0?29:8;butterfly(c,player,t);c.shadowBlur=0;c.globalAlpha=1;
      if(hit>0){c.strokeStyle='rgba(255,124,84,'+hit*1.9+')';c.lineWidth=17;c.strokeRect(0,0,W,H)}
    }
    const key=[mode,fish.length,predators.length,lives,score,Math.ceil(left),Math.ceil(cooldown*10)].join('/');
    if(key!==lastState){
      lastState=key;
      $('#reef-count').textContent=fish.length+' shoal fish · '+predators.length+' sharks';
      $('.lives').innerHTML=Array.from({length:3},(_,i)=>i<lives?heart:heart.replace('<svg','<svg class="spent"')).join('');
      $('.lives').setAttribute('aria-label',lives+' lives left');
      $('#seconds').textContent=Math.ceil(left)+' s';$('#harvest').textContent=score+' / 12';
      $('#burst').disabled=cooldown>0;$('#burst').textContent=cooldown>0?cooldown.toFixed(1)+'s':'Dash';
    }
  }
  function running(){return !document.hidden&&(mode==='play'||(mode==='watch'&&visible&&!still&&!$('#profile').open))}
  function step(now){
    frame=0;if(!running())return;
    const dt=clamp((now-last)*.001,0,.09);last=now;
    let n=Math.max(1,Math.ceil(dt/.024));
    for(let k=0;k<n;k++)update(dt/n);
    draw();if(running())frame=requestAnimationFrame(step)
  }
  function run(){if(!frame&&running()){last=performance.now();frame=requestAnimationFrame(step)}}
  function showSheet(title,body,start){
    sheet.hidden=false;$('#game-title').textContent=title;$('#result').textContent=body;
    $('#instructions').hidden=mode!=='ready';$('#game-keys').hidden=mode==='end';
    $('#game-keys').textContent=matchMedia('(pointer:coarse)').matches?'Drag anywhere to steer. Tap Dash to slip past a shark.':'Steer with the mouse, arrow keys or WASD. Click or press Space to dash.';
    $('.best').textContent='Best catch  '+best+' / 12';$('.best').hidden=!best;
    $('#start-swim').textContent=start;$('#start-swim').focus({preventScroll:true});
  }
  function record(){
    best=max(best,score);
    try{localStorage.setItem('stillwater.reef.best',String(best))}catch{}
  }
  function end(won){
    mode='end';record();
    showSheet(won?'Reef survivor':lives?'Time’s up':'Caught by a shark',
      won?'All 12 plankton collected with '+Math.ceil(left)+' seconds to spare.':'You collected '+score+' of 12 plankton. A dash lets you pass through a shark unharmed.','Swim again');
  }
  function pause(){
    if(mode!=='play')return;
    mode='paused';keys.clear();target.valid=false;showSheet('Swim paused',score+' of 12 collected with '+Math.ceil(left)+' seconds left.','Resume swim')
  }
  function start(){
    if(mode!=='paused'){
      left=60;lives=3;score=0;cooldown=0;dashing=0;grace=2.5;hit=0;
      player={x:W*.5,y:H*.53,a:0,beat:0,size:68*S};predators=[];addShark(0);addShark(1);nextGoal();
    }
    keys.clear();target.valid=false;sheet.hidden=true;mode='play';$('#game-pause').focus({preventScroll:true});$('#game-pause').blur();run()
  }
  $('#survival').onclick=()=>{
    mode='ready';observe.hidden=true;ui.hidden=false;game.append(stage);game.showModal();
    layout(true);showSheet('Survival swim','','Start swim')
  };
  function quit(){if(game.open)game.close()}
  game.addEventListener('cancel',e=>{if(mode==='play'){e.preventDefault();pause()}});
  game.addEventListener('close',()=>{
    if(mode!=='ready')record();mode='watch';keys.clear();slot.append(stage);observe.hidden=false;ui.hidden=true;
    player=null;goal=null;layout(true);run();$('#survival').focus({preventScroll:true})
  });
  $('#start-swim').onclick=start;$('#game-end').onclick=quit;$('#watch').onclick=quit;
  $('#game-pause').onclick=pause;$('#burst').onclick=dash;
  window.addEventListener('keydown',e=>{
    if(mode!=='play')return;
    if(e.code==='KeyP'){pause();return}
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space'].includes(e.code)){
      e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)dash();
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  function point(e){
    const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  canvas.addEventListener('pointermove',e=>{if(mode==='play')Object.assign(target,point(e),{valid:true})});
  canvas.addEventListener('pointerdown',e=>{
    if(mode!=='play')return;
    Object.assign(target,point(e),{valid:true});
    if(e.pointerType==='mouse')dash();else canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('click',e=>{
    if(mode!=='watch')return;
    const p=point(e);
    if(predators.some(s=>{const x=p.x-s.x,y=p.y-s.y;
      return ((x*cos(s.a)+y*sin(s.a))/(s.size*.51))**2+((y*cos(s.a)-x*sin(s.a))/(s.size*.2))**2<1
    }))openShark();else scatter(p.x,p.y)
  });
  $('#profile').addEventListener('close',run);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else run()});
  window.addEventListener('blur',pause);
  new IntersectionObserver(e=>{visible=e[0].isIntersecting;run()}).observe(slot);
  new ResizeObserver(()=>{layout();run()}).observe(stage);
  layout();run()
}
