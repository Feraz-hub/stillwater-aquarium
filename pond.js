import {waterRenderer} from './water.js';
const {cos,sin,PI,hypot,min,max,abs,exp,atan2}=Math,TAU=2*PI;
const clamp=(x,a,b)=>min(b,max(a,x));
const angle=x=>atan2(sin(x),cos(x));
const ease=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
class Mesh {
  constructor(capacity){this.vertices=new Float32Array(capacity*8);this.indices=new Uint16Array(capacity*6);this.clear()}
  clear(){this.count=0;this.num=0}
  vertex(x,y,z,u,v,light,opacity,tint=0){
    let n=this.count++*8,a=this.vertices;
    a[n++]=x;a[n++]=y;a[n++]=z;a[n++]=u;a[n++]=v;a[n++]=light;a[n++]=opacity;a[n]=tint;
  }
  face(a,b,c,d){
    let i=this.num,t=this.indices;
    t[i++]=a;t[i++]=b;t[i++]=c;t[i++]=a;t[i++]=c;t[i++]=d;this.num=i;
  }
}
// Texture boundaries in the botanical and koi atlases.
const regions=[[10,4,626,595],[636,1,1243,587],[2,609,615,1235],[617,599,1253,1248]];
const skins=[[224,12,426],[626,428,822],[1026,825,1241]];
function leaf(m,k,x,y,size,rot,light,tint=0,alpha=1){
  const [x0,y0,x1,y1]=regions[k],i=m.count;
  let s=sin(rot)*size*.5,c=cos(rot)*size*.5;
  for(let j=0;j<4;j++){
    const a=(j===0||j===3)?-1:1,b=j<2?-1:1;
    m.vertex(x+c*a-s*b,y+s*a+c*b,k===3?10:0,(a<0?x0:x1)/1254,(b<0?y0:y1)/1254,light,alpha,tint);
  }
  m.face(i,i+1,i+2,i+3);
}
// A koi has a traveling lateral bend, a rigid skull and independently rowing pectorals.
// Cross sections are sampled at fixed arc length. Turns propagate down the spine.
function fishMesh(m,f,dt){
  const rows=f.small?18:48,columns=f.small?4:16,L=f.length,phase=f.phase;
  const [center,left,right]=skins[f.skin],i0=m.count;
  let x=f.x,y=f.y;
  let heading=f.a, bend=clamp(f.turn,-1.5,1.5);
  for(let i=0;i<=rows;i++){
    const s=i/rows;
    const swing=sin(phase-6.8*s)*(.024+.35*s*s+.16*s**4)*f.stroke;
    const target=f.a+swing-bend*(s*s*.81+s*.34);
    let q=f.spine[i];
    if(q===undefined)q=target;
    heading=q+angle(target-q)*(1-exp(-dt*(20+26*(1-s))));
    f.spine[i]=heading;
    let dx=cos(heading),dy=sin(heading);
    if(i){x-=dx*L/rows;y-=dy*L/rows}
    if(i===rows){f.tx=x;f.ty=y}
    let r=.085-.061*ease(.31,.8,s);
    if(s<.19)r*=.38+.62*Math.sqrt(s/.19);
    const tail=ease(.77,.98,s),sweep=sin(phase*.74+.5);
    for(let j=0;j<=columns;j++){
      const v=j/columns*2-1,side=v<0?-1:1;
      const u=center+v*(v<0?center-left:right-center);
      let lateral=L*(u-center)/1254;
      const fin=ease(.077,.124,abs(lateral)/L)*ease(.17,.21,s)*(1-ease(.33,.36,s));
      const lift=sin(phase*.82+side*.5);
      const along=L*fin*(sweep*.023-.012);
      lateral*=1+fin*(lift*.16-.08)+tail*.13*cos(phase-1.7);
      const k=clamp(lateral/(r*L),-1,1);
      const z=r*L*Math.sqrt(max(0,1-k*k))*(1-tail)+L*(fin*.022*lift+tail*.018*sin(phase));
      const light=(.99-.12*k*k+.065*k*dy+.032*cos(phase+s*4))*(f.skin===2?1.04:1.025);
      m.vertex(x-dy*lateral+dx*along,y+dx*lateral+dy*along-z*.065,z,u/1254,.002+s*.996,light,f.opacity*(1-fin*.21-tail*.19));
      if(i&&j){const n=i0+i*(columns+1)+j;m.face(n-columns-2,n-columns-1,n,n-1)}
    }
  }
}
function loadImage(name){
  return new Promise((resolve,reject)=>{
    const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src='assets/'+name+'.webp';
  })
}
export async function createPond(root,noise){
  let canvas=root.querySelector('.water'),effects=root.querySelector('.effects'),pen=effects.getContext('2d');
  const images=await Promise.all(['water','koi','lilies'].map(loadImage));
  let render;
  try{render=waterRenderer(canvas,images)}catch(e){console.warn('Water renderer fallback',e)}
  // A separate Canvas 2D path keeps the pond interactive when WebGL is disabled.
  if(!render){
    const next=canvas.cloneNode();canvas.replaceWith(next);canvas=next;
    render=fallback(canvas,images);
  }
  const body=new Mesh(8500),plants=new Mesh(1200);
  let w=0,h=0,scale=1,px=1,time=0,last=0,frame=0,active=true,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let school=[],leaves=[],drops=[],pellets=[],rings=[],sparkles=[],smalls=[];
  const pointer={x:0,y:0,t:-100};
  const disturb=(x,y,r,power)=>{
    if(drops.length<32)drops.push([x,y,r,power]);
  };
  const ripple=(x,y,amp=1)=>{
    disturb(x,y,18*scale+6,.53*amp);
    rings.push({x,y,t:time,amp});
    if(rings.length>20)rings.shift();
  };
  function arrange(){
    const nw=Math.round(root.clientWidth),nh=Math.round(root.clientHeight);
    if(!nw||!nh||nw===w&&nh===h)return;
    const oldW=w||nw,oldH=h||nh;w=nw;h=nh;
    const portrait=w/h<.85;
    scale=clamp(min(w/1270,h/760),.61,1.5);
    px=min(devicePixelRatio||1,1.85,Math.sqrt(2900000/(w*h)));
    render.resize(w,h,px);effects.width=w*px;effects.height=h*px;pen.setTransform(px,0,0,px,0,0);
    const fishInfo=portrait?
      [[.355,.318,2.39,272,0,1,.9],[.655,.687,-.45,240,1,1,3.2],[.37,.782,-2.03,157,2,.93,5.1]]:
      [[.291,.324,2.34,312,0,1,3.7],[.728,.71,-.68,271,1,1,1.3],[.69,.255,1.01,182,2,.95,4.6]];
    if(!school.length){
      school=fishInfo.map(([x,y,a,len,skin,opacity,phase],n)=>({
        x:x*w,y:y*h,a,len,skin,opacity,phase,n,turn:[-.14,.35,.39][n],
        spine:[],speed:24,stroke:1,cycle:0,rest:n===2?1:-1,small:false
      }));
      for(let j=0;j<(portrait?4:7);j++){
        school.push({x:w*(.205+j*.0143),y:h*(.675+.033*sin(j*4.2)+.017*j),a:-.48+.085*j,
          len:37+(j*41)%32,skin:[2,1,0,2,2,0,1][j],opacity:.66+j*.026,phase:j*2,n:j+3,
          turn:.17,spine:[],speed:15,stroke:1,cycle:0,rest:1,small:true})
      }
    }
    for(const f of school){
      f.x*=w/oldW;f.y*=h/oldH;
      f.length=f.len*scale*(portrait?.94:1);
    }
    const coords=portrait?[
      [-.02,.132,149,0,-1],[.11,.186,112,1,-1.4],[.035,.26,73,2,-.62],[.14,.23,79,3,-.5],
      [.974,.322,139,0,1],[.895,.381,79,1,.45],[1.028,.421,93,2,2.4],
      [.064,.746,126,1,-2.4],[-.041,.815,150,0,-.85],[.122,.787,68,3,1],
      [.85,.831,96,0,1.45],[.98,.797,119,1,2.1],[1.046,.894,136,2,.39]
    ]:[
      [-.005,.275,177,2,-.6],[.071,.287,142,0,-1.34],[.025,.386,149,1,-2.2],[.113,.38,92,0,2.63],[.077,.35,106,3,.16],
      [.963,.177,155,0,.96],[1.018,.261,169,2,2.1],[.905,.254,111,1,.76],[.97,.311,95,0,1.9],[.93,.205,82,3,-1.35],
      [.952,.77,148,1,.81],[.885,.826,173,0,2.34],[.99,.884,197,2,2.94],[.816,.851,77,1,-2.45],[.917,.82,107,3,.65],
      [.068,.807,131,0,-1.65],[-.014,.723,156,1,-2.29],[.127,.755,80,2,2.46]
    ];
    leaves=coords.map(([x,y,size,k,rot],i)=>({x:x*w,y:y*h,size:size*scale,k,rot,i,ox:0,oy:0,vx:0,vy:0}));
    smalls=[];
    let seed=729;
    const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
    for(let [xx,yy] of (portrait?[[.2,.14],[.86,.432],[.1,.671],[.82,.845]]:[[.168,.3],[.858,.288],[.78,.823],[.152,.827],[.615,.124],[.04,.484],[.927,.676]])){
      for(let k=0;k<21;k++){
        let a=rand()*TAU,r=rand()**1.65*77*scale;
        smalls.push({x:xx*w+cos(a)*r,y:yy*h+sin(a)*r*.7,size:(3+rand()**2*12)*scale,k:rand()<.6?1:0,rot:a});
      }
    }
    sparkles=Array.from({length:Math.floor(110*scale)},()=>({x:rand()*w,y:rand()*h,s:rand()*.93+.3,t:rand()*TAU}));
    rings=[];drops=[];pellets=[];pointer.t=-100;
    if(!paused&&time<.1)rings.push({x:.29*w,y:.325*h,t:time-.64,amp:.83});
    draw(.016);
  }
  function feed(x=w*.5,y=h*.68){
    pointer.x=x;pointer.y=y;pointer.t=time;
    for(let i=0;i<10;i++){
      let a=i*2.4,r=(9+i*4)*scale;
      pellets.push({x:x+r*cos(a),y:y+r*sin(a),a,t:time})
    }
    if(pellets.length>60)pellets.splice(0,pellets.length-60);
    ripple(x,y,1.23);noise?.splash();
    if(paused)draw(.016);
  }
  function steer(f,dt){
    const small=f.small;
    let targetX,targetY,cruise=(small?22:30+f.n*4)*scale;
    const reaction=clamp((time-pointer.t)/2.9,0,1);
    let seek=1-ease(.44,1,reaction);
    let nearest=null,dist=Infinity;
    if(!small)for(const p of pellets){
      let d=hypot(p.x-f.x,p.y-f.y);
      if(d<dist){nearest=p;dist=d}
    }
    if(nearest){
      targetX=nearest.x;targetY=nearest.y;seek=1;
      if(dist<16*scale){
        pellets.splice(pellets.indexOf(nearest),1);ripple(targetX,targetY,.36);noise?.nibble();
      }
    }else{
      const spacing=small?110:34+20*f.n;
      targetX=pointer.x+cos(f.n*2.35+time*.53)*spacing*scale;
      targetY=pointer.y+sin(f.n*2.35+time*.53)*spacing*scale;
    }
    const portrait=w/h<.85;
    const radiusX=w*(portrait?.36:.325),radiusY=h*(portrait?.262:.307);
    let dx=(f.x-w*.5)/radiusX,dy=(f.y-h*.5)/radiusY;
    const orbit=atan2(dy,dx),r=hypot(dx,dy);
    const ring=1+.095*sin(time*.37+f.n*2.23)+(small?-.22+.075*cos(f.n):0);
    let vx=(-sin(orbit)*f.rest+cos(orbit)*(ring-r)*3.6)*radiusX;
    let vy=(cos(orbit)*f.rest+sin(orbit)*(ring-r)*3.6)*radiusY;
    let dir=atan2(vy,vx)+.23*sin(time*.88+f.phase*.07+f.n);
    if(small){
      let lead=school[3];
      if(f!==lead){
        const tx=lead.x+scale*(f.n-4)*15,ty=lead.y+scale*(f.n-5)*10+scale*sin(f.n*4)*29;
        dir+=angle(atan2(ty-f.y,tx-f.x)-dir)*clamp(hypot(tx-f.x,ty-f.y)/125,0,.72)
      }
    }
    let distance=hypot(targetX-f.x,targetY-f.y);
    if(seek>0){
      let aim=atan2(targetY-f.y,targetX-f.x);
      if(!nearest) aim+=ease(100*scale,10*scale,distance)*1.26;
      dir+=angle(aim-dir)*seek;
      cruise+=seek*min(small?118:265,distance*.8)*scale;
      if(distance<42*scale)cruise*=.71;
    }
    let ax=0,ay=0;
    for(const other of school){
      if(other===f||other.small!==small)continue;
      let dx=f.x-other.x,dy=f.y-other.y,d=max(hypot(dx,dy),1);
      let limit=(small?27:nearest?60:134)*scale;
      if(d<limit){ax+=dx/d*(1-d/limit);ay+=dy/d*(1-d/limit)}
      if(!small&&!nearest){
        const tx=dx+cos(other.a)*other.length*.4,ty=dy+sin(other.a)*other.length*.4;
        const ld=max(1,hypot(tx,ty)),avoid=max(0,1-ld/limit);
        ax+=tx/ld*avoid;ay+=ty/ld*avoid;
      }
    }
    if(abs(ax)+abs(ay)>.01)dir=atan2(sin(dir)+ay*1.65,cos(dir)+ax*1.65);
    let border=(small?32:85)*scale;
    const edgeX=max(0,1-f.x/border)-max(0,1-(w-f.x)/border);
    const edgeY=max(0,1-f.y/border)-max(0,1-(h-f.y)/border);
    if(edgeX||edgeY)dir=atan2(sin(dir)+edgeY*2.5,cos(dir)+edgeX*2.5);
    let turn=angle(dir-f.a), maxTurn=(small?2.1:1.13)+seek*1.22;
    let required=clamp(turn*(seek?3.7:1.75),-maxTurn,maxTurn);
    f.turn+=(required-f.turn)*(1-exp(-dt*(seek?6.3:3.8)));
    f.a+=f.turn*dt;
    cruise*=1+.12*sin(time*1.15+f.n*5.1);
    f.speed+=(cruise-f.speed)*(1-exp(-dt*2.85));
    f.x+=cos(f.a)*f.speed*dt;f.y+=sin(f.a)*f.speed*dt;
    f.x=clamp(f.x,3,w-3);f.y=clamp(f.y,3,h-3);
    f.phase+=dt*(small?5.7:2.3+f.speed/scale*.018+abs(f.turn)*.44);
    f.stroke=.88+min(.65,f.speed/(scale*280))+.1*sin(time*.45+f.n);
    f.cycle+=dt;
    if(!small&&f.cycle>.22){
      const power=.022+.059*min(1,f.speed/(155*scale));
      disturb(f.x,f.y,16*scale+4,power);
      if(Number.isFinite(f.tx))disturb(f.tx,f.ty,12*scale+3,-power*.92);
      f.cycle=0;
    }
  }
  function draw(dt){
    body.clear();plants.clear();
    for(const f of school){
      if(!paused)steer(f,dt);
      fishMesh(body,f,dt);
    }
    for(const p of smalls)leaf(plants,p.k,p.x+sin(time*.3+p.y)*3,p.y+cos(time*.5+p.x)*3,p.size,p.rot+time*.05,1.18,.04,.88);
    for(const p of leaves){
      let forceX=0,forceY=0;
      function push(x,y,power){
        const dx=p.x+p.ox-x,dy=p.y+p.oy-y,d=max(1,hypot(dx,dy));
        forceX+=dx/d*power;forceY+=dy/d*power;
      }
      if(time-pointer.t<.7){
        const d=hypot(pointer.x-p.x,pointer.y-p.y);
        push(pointer.x,pointer.y,max(0,1-d/(p.size*1.4))*580*scale);
      }
      for(const r of rings){
        const d=hypot(p.x-r.x,p.y-r.y),front=(time-r.t)*135;
        push(r.x,r.y,exp(-((front-d)**2)/2900)*r.amp*105*scale*max(0,1-front/390));
      }
      for(const f of school)if(!f.small){
        push(f.x,f.y,max(0,1-hypot(f.x-p.x,f.y-p.y)/(p.size*.85))*130*scale)
      }
      p.vx+=(forceX-p.ox*7-p.vx*3.25)*dt;p.vy+=(forceY-p.oy*7-p.vy*3.25)*dt;
      p.ox+=p.vx*dt;p.oy+=p.vy*dt;
      const drift=sin(time*.46+p.x*.003+p.y*.002);
      leaf(plants,p.k,p.x+p.ox+4*drift,p.y+p.oy+3*cos(time*.36+p.x*.004),p.size,
        p.rot+.039*drift+.003*(p.ox-p.oy),p.k===3?1.05:p.k===1?.94:1.21,p.k===3?0:.09);
    }
    render.draw(body,plants,drops,time,dt,scale);
    pen.clearRect(0,0,w,h);
    for(const s of sparkles){
      const a=.27+.19*sin(time*.94+s.t);
      pen.fillStyle='rgba(248,236,173,'+a+')';pen.beginPath();
      pen.arc(s.x+8*sin(s.t+time*.32),s.y+8*cos(s.x+time*.23),s.s*scale,0,TAU);pen.fill();
    }
    rings=rings.filter(r=>time-r.t<2.85);
    for(const r of rings){
      let age=time-r.t;
      for(let j=0;j<3;j++){
        let t=age-j*.155;if(t<0)continue;
        const radius=8+(1-exp(-t*.65))*226*scale;
        pen.lineWidth=(1.5-.3*j)*scale;
        const a=.48*r.amp*exp(-t*1.7)*(1-j*.22);
        pen.strokeStyle='rgba(209,248,230,'+a+')';
        pen.beginPath();pen.ellipse(r.x,r.y,radius,radius*.96,0,0,TAU);pen.stroke();
      }
    }
    pellets=pellets.filter(p=>time-p.t<8);
    for(const p of pellets){
      const dt=time-p.t;
      pen.globalAlpha=clamp(8-dt,0,1);
      pen.beginPath();pen.arc(p.x+2*sin(dt+p.a),p.y+2*cos(dt+p.a),3.1*scale,0,TAU);
      pen.fillStyle='#e8a562';pen.strokeStyle='#663314';pen.lineWidth=1.3;pen.fill();pen.stroke();
      pen.beginPath();pen.arc(p.x+2*sin(dt+p.a)-.7,p.y+2*cos(dt+p.a)-1,1*scale,0,TAU);
      pen.fillStyle='#ffe8ae';pen.fill();
    }
    pen.globalAlpha=1;
  }
  let ambient=1.6;
  function tick(now){
    if(!active||paused||document.hidden){frame=0;return}
    let dt=clamp((now-last)/1000,.001,.08);last=now;time+=dt;
    if(w>700&&time>1.1&&time<5&&dt>.042)slowFrames++;
    if(slowFrames>12&&px>.81){
      px=max(.8,px*.77);render.resize(w,h,px);slowFrames=0;
    }
    if(time>ambient){
      const f=school[Math.floor(time*.76)%3];
      ripple(f.x,f.y,.45);ambient=time+3.3+sin(time);
    }
    draw(dt);frame=requestAnimationFrame(tick);
  }
  function resume(){if(active&&!frame&&!paused&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick)}}
  function toggle(v=!paused){paused=v;resume();return paused}
  let lastTrail=-1,slowFrames=0;
  root.addEventListener('pointermove',e=>{
    if(paused||e.target.closest('button,a,nav,summary')||e.pointerType==='touch'&&!e.buttons)return;
    const b=root.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
    const d=hypot(pointer.x-x,pointer.y-y);
    pointer.x=x;pointer.y=y;pointer.t=time;
    if(d>1&&time-lastTrail>.028){
      disturb(x,y,max(11,17*scale),.13);
      if(time-lastTrail>.25||d>65)ripple(x,y,.45);
      lastTrail=time;
    }
  });
  root.addEventListener('click',e=>{
    if(e.target.closest('button,a,nav,summary')||paused)return;
    const b=root.getBoundingClientRect();feed(e.clientX-b.left,e.clientY-b.top);
  });
  root.addEventListener('pointerleave',()=>{pointer.t=min(pointer.t,time-1.2)});
  arrange();
  new ResizeObserver(arrange).observe(root);
  new IntersectionObserver(entries=>{active=entries[0].isIntersecting;resume()}).observe(root);
  document.addEventListener('visibilitychange',resume);
  canvas.addEventListener('webglcontextrestored',()=>{render=waterRenderer(canvas,images);render.resize(w,h,px);draw(.016);resume()});
  resume();
  return {toggle,feed,get paused(){return paused}};
}

function fallback(canvas,images){
  let ctx=canvas.getContext('2d'),w,h;
  function quad(tex,v,a,b,c,d){
    const x=v[a],y=v[a+1],sw=(v[b+3]-v[a+3])*1254,sh=(v[d+4]-v[a+4])*1254;
    if(sw<=0||sh<=0)return;
    ctx.save();ctx.transform((v[b]-x)/sw,(v[b+1]-y)/sw,(v[d]-x)/sh,(v[d+1]-y)/sh,x,y);
    ctx.globalAlpha=v[a+6];ctx.drawImage(tex,v[a+3]*1254,v[a+4]*1254,sw,sh,0,0,sw+.45,sh+1.5);ctx.restore();
  }
  return {
    resize(W,H,dpr){w=W;h=H;canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)},
    draw(f,p,drops){
      drops.length=0;
      const fit=max(w/images[0].width,h/images[0].height);
      ctx.drawImage(images[0],(w-images[0].width*fit)/2,(h-images[0].height*fit)/2,images[0].width*fit,images[0].height*fit);
      for(const m of [f,p]){
        const indices=m.indices,v=m.vertices;
        for(let k=0;k<m.num;k+=6){
          if(m===f){
            const first=indices[k], a=first*8;
            let end=k;
            while(end+6<m.num&&indices[end+6]===indices[end]+1)end+=6;
            quad(images[1],v,a,indices[end+1]*8,indices[end+2]*8,indices[k+5]*8);k=end;
          }else quad(images[2],v,indices[k]*8,indices[k+1]*8,indices[k+2]*8,indices[k+5]*8);
        }
      }
    }
  }
}
