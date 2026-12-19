// Side profiles in local body coordinates. A fish always points to the right in its own frame.
const {sin,cos,PI,abs,max,min}=Math;
function paint(c,color,outline,width=1){
  c.fillStyle=color;c.fill();
  if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke()}
}
function poly(c,color,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let n=2;n<points.length;n+=2)c.lineTo(points[n],points[n+1]);
  c.closePath();paint(c,color)
}
function oval(c,x,y,rx,ry,color){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*PI);paint(c,color)
}
function ramp(c,top,bottom,colors){
  let g=c.createLinearGradient(0,top,0,bottom);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
}
function pose(c,f,t){
  c.save();
  c.translate(f.x,f.y);
  const a=f.a,forward=cos(a),beat=sin(f.beat);
  // A turn reveals the front as the projected distance between the nose and tail shortens.
  c.rotate(Math.atan2(sin(a)*.72,abs(forward)+.25)*Math.sign(forward||1));
  c.scale((forward<0?-1:1)*f.size/300,f.size/300);
  return {beat,yaw:.43+.57*abs(forward),wave:cos(f.beat-.81)};
}
export function shark(c,f,t){
  const {beat,yaw,wave}=pose(c,f,t);
  c.scale(yaw,1);
  const tail=-104+12*beat+5*wave,tip=tail-39+9*wave,ty=6*wave;
  const flank=ramp(c,-26,25,['#70a6b7','#345e78','#3f728e','#6598ad','#c7dcd9','#94bbc7']);
  const fin=ramp(c,-12,44,['#2a526c','#39718a','#72a0af','#203b50']);
  // Far pectoral fin, forked heterocercal tail and two dorsal fins.
  poly(c,'#103e5a',67,12,25,45+3*beat,39,17);
  c.beginPath();c.moveTo(tail+5,ty-5);c.bezierCurveTo(tail-16,ty-19,tip+6,ty-41,tip-4,ty-48);
  c.quadraticCurveTo(tip,ty-26,tail-13,ty-4);c.quadraticCurveTo(tail-14,ty+9,tip+8,ty+23);
  c.quadraticCurveTo(tail-10,ty+18,tail+8,ty+4);c.closePath();paint(c,fin,'#6ba9bf',.75);
  poly(c,'#0a2b41',tip-4,ty-48,tip+6,ty-38,tip+1,ty-32);
  c.beginPath();c.moveTo(32,-23);c.quadraticCurveTo(12,-51,-10,-57);
  c.quadraticCurveTo(-6,-28,-17,-20);c.closePath();paint(c,ramp(c,-57,-17,['#142e44','#274c66','#416f86']),'#6595aa',.9);
  poly(c,'#041e31',-10,-57,4,-50,-9,-44);
  poly(c,'#25485e',-67,-10,-80,-21,-78,-7);
  poly(c,'#6b9baf',-36,12,-53,25,-49,11);
  poly(c,'#244456',-73,8,-85,14,-82,6);
  // Rounded snout, peduncle and a pale, countershaded belly.
  c.beginPath();c.moveTo(146,-2);c.bezierCurveTo(122,-19,75,-27,36,-26);
  c.bezierCurveTo(-43,-25,-54,ty-6,tail,ty-6);c.lineTo(tail-3,ty+5);
  c.bezierCurveTo(-54,ty+6,-30,25,30,24);c.bezierCurveTo(80,23,109,18,118,9);
  c.quadraticCurveTo(141,5,146,-2);c.closePath();paint(c,flank,'#77b4c4',.7);
  c.save();c.clip();
  c.beginPath();c.moveTo(142,2);c.bezierCurveTo(124,0,99,13,72,8);
  c.bezierCurveTo(55,6,31,15,11,9);c.quadraticCurveTo(-34,5,tail,ty+4);
  c.lineTo(-130,40);c.lineTo(150,36);c.closePath();paint(c,ramp(c,7,25,['#b6d3d5','#d5e6db','#78acbf']));
  c.strokeStyle='#ddfff72b';c.lineWidth=1.2;
  for(let i=0;i<10;i++){
    let x=(i*34+f.beat*6)%315-145;
    c.beginPath();c.moveTo(x,-29);c.bezierCurveTo(x+14,-17,x-9,-12,x+6,-5);c.stroke()
  }
  c.restore();
  c.strokeStyle='#1c4256';c.lineWidth=1.55;
  for(let i=0;i<5;i++){const x=75-i*4.4;c.beginPath();c.moveTo(x,-8+i*.72);c.quadraticCurveTo(x-3.8,1,x-1,10-i*.35);c.stroke()}
  c.beginPath();c.moveTo(60,8);c.quadraticCurveTo(34,40+beat*4,-10,53+beat*6);c.quadraticCurveTo(14,27,19,11);c.quadraticCurveTo(27,4,60,8);paint(c,fin);
  poly(c,'#112f43',-10,53+beat*6,5,37+beat*6,13,44+beat*5);
  c.beginPath();c.moveTo(124,7);c.quadraticCurveTo(107,10,101,6);c.strokeStyle='#11334b';c.lineWidth=1.4;c.stroke();
  oval(c,110,-5,3.7,3.6,'#82b9c8');oval(c,110.7,-5,2.8,2.8,'#061e2e');oval(c,111.5,-6,.84,.84,'#e6f5f9');
  oval(c,134,-2,1.6,.8,'#1b3b50');c.restore();
}
export function minnow(c,f,t){
  const {beat,yaw}=pose(c,f,t);
  c.scale(yaw,1);
  const tail=-139+beat*16;
  const gold=f.gold;
  const back=gold?'#de831f':'#3a8194',belly=gold?'#fff0a6':'#c3e4dd';
  poly(c,gold?'#ffb031':'#57bdc3',-67,0,tail,-45,tail+17,0,tail,41);
  poly(c,back,-36,-20,-44,-58,21,-32);
  poly(c,back,-9,15,-36,47,30,22);
  c.beginPath();c.moveTo(-95,0);c.bezierCurveTo(-40,-27,37,-68,139,-1);
  c.bezierCurveTo(80,46,16,52,-95,0);paint(c,ramp(c,-34,35,[back,gold?'#fac352':'#79b4c4',belly,'#78aeb4']));
  poly(c,gold?'#af611f':'#22688c',-83,0,68,-4,105,0,22,6);
  oval(c,95,-8,10,10,'#091f30');c.restore()
}
export function butterfly(c,f,t){
  const {beat,yaw}=pose(c,f,t);
  c.scale(yaw,1);
  const tail=-142+16*beat;
  c.beginPath();c.moveTo(-80,-12);c.quadraticCurveTo(tail+26,-45,tail,-49);
  c.quadraticCurveTo(tail-20,0,tail,48);c.lineTo(-80,14);paint(c,'#ffb526','#ffec94',4);
  c.beginPath();c.moveTo(-98,-11);c.bezierCurveTo(-110,-80,-78,-111,7,-96);c.lineTo(78,-55);c.closePath();paint(c,'#f79726','#fff2ad',3);
  c.beginPath();c.moveTo(-95,20);c.bezierCurveTo(-108,66,-58,101,35,78);c.lineTo(76,42);c.closePath();paint(c,'#f79726','#fdd86b',3);
  c.beginPath();c.moveTo(147,10);c.quadraticCurveTo(119,1,88,-45);c.bezierCurveTo(30,-109,-66,-91,-104,-19);c.lineTo(-103,24);c.bezierCurveTo(-86,83,26,112,94,42);c.quadraticCurveTo(111,17,147,16);c.closePath();
  paint(c,ramp(c,-84,90,['#ffad20','#ffd728','#ffe989','#ef8b18']),'#fff1a4',4);c.save();c.clip();
  for(let x of [-52,20,85]){
    c.lineWidth=34;c.strokeStyle='#fff2b3';c.beginPath();c.moveTo(x-24,-100);c.quadraticCurveTo(x+26,0,x-1,100);c.stroke();
    c.strokeStyle='#122d3a';c.lineWidth=22;c.stroke()
  }
  c.restore();
  oval(c,91,-10,13,13,'#ffce4e');oval(c,91,-10,9,9,'#071e28');oval(c,94,-13,3,3,'white');
  poly(c,'#fb9d31',21,12,-36+beat*17,36+beat*9,-20,6);c.restore()
}
export function jelly(c,x,y,size,t){
  c.save();c.translate(x,y);c.scale(size/50,size/50);c.lineWidth=1.15;
  for(let j=0;j<8;j++){
    c.beginPath();let length=24+j*4;
    for(let k=0;k<=15;k++){let u=k/15;let px=(j-3.5)*4+u*6*sin(t*2.3-u*4+j);c.lineTo(px,u*length+5)}
    c.strokeStyle=j%2?'#c6fff592':'#ffa4dea3';c.stroke()
  }
  c.scale(1+cos(t*2.2)*.12,1+sin(t*2.2)*.1);
  c.beginPath();c.moveTo(-25,6);c.bezierCurveTo(-24,-33,24,-33,25,6);c.quadraticCurveTo(0,14,-25,6);paint(c,ramp(c,-25,11,['#f0fef3da','#cd85d8ac','#9addff7d']),'#ccfaffbb',1.4);
  oval(c,0,4,21,5,'#eee0ff66');c.restore()
}
