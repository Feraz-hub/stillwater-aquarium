// Render the pond below the surface, refract it through a wave field, then float the plants on top.
const quad = `#version 300 es
precision highp float;
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv=p;
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const library = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D tex;
uniform vec2 screen;
uniform float time;
float decode(vec2 v){return (v.x*255.+v.y-128.)/127.;}
vec2 encode(float h){
  float f = clamp(h,-1.,1.)*127.+128.;
  return vec2(floor(f)/255.,fract(f));
}
`;
// RG stores current height, BA previous height. Fixed point works on phones without float attachments.
const simulate = library + `
uniform vec4 impulse[12];
void main(){
  vec2 stepUV = 1./vec2(textureSize(tex,0));
  vec4 current=texture(tex,uv);
  float h=decode(current.rg), old=decode(current.ba);
  float around=decode(texture(tex,uv+vec2(stepUV.x,0)).rg)
              +decode(texture(tex,uv-vec2(stepUV.x,0)).rg)
              +decode(texture(tex,uv+vec2(0,stepUV.y)).rg)
              +decode(texture(tex,uv-vec2(0,stepUV.y)).rg);
  vec2 edge=min(uv,1.-uv);
  float damping=.945+.034*smoothstep(0.,.042,min(edge.x,edge.y));
  float next=h+(h-old)*damping+(around-4.*h)*.454;
  for(int i=0;i<12;i++){
    if(impulse[i].w==0.)break;
    vec2 d=(uv*screen-impulse[i].xy)/impulse[i].z;
    float r=dot(d,d);
    next+=impulse[i].w*pow(max(0.,1.-r),3.);
  }
  color=vec4(encode(next*.9993),current.rg);
}`;
const bed = library + `
void main(){
  vec2 f=screen/vec2(textureSize(tex,0)); f/=max(f.x,f.y);
  vec2 p=(uv-.5)*f+.5;
  vec3 c=texture(tex,p).rgb;
  float light=sin(p.x*17.+p.y*12.+time*.4)*sin(p.y*22.-time*.29);
  c*=1.06+.06*light;
  c=vec3(.91*c.r, .96*c.g+.012, 1.08*c.b+.034);
  color=vec4(c,1.);
}`;
const surface = library + `
uniform sampler2D waves;
float heightAt(vec2 p) {return decode(texture(waves,p).rg);}
void main(){
  vec2 px=uv*screen;
  vec2 d=1./vec2(textureSize(waves,0));
  float l=heightAt(uv-vec2(d.x,0)),r=heightAt(uv+vec2(d.x,0));
  float a=heightAt(uv-vec2(0,d.y)),b=heightAt(uv+vec2(0,d.y));
  vec2 slope=vec2(r-l,b-a);
  float t=time;
  vec2 p=px*.031;
  vec2 flow=vec2(sin(dot(p,vec2(.86,1.13))+t*.75)+.7*sin(p.x*.81-p.y*1.54-t*.61),
                 cos(dot(p,vec2(1.23,-.55))+t*.93)+.6*cos(p.y*2.09+p.x*.67+t*.77));
  flow+=.45*sin(p.yx*3.3+flow*1.6+t*.86)+.17*cos(p*6.2-flow-t*.86);
  vec2 n=slope*2.1+flow*.036;
  vec2 offset=(n/(1.+length(n)*1.4))*25./screen;
  vec3 c=texture(tex,uv+offset).rgb;
  vec3 ca=texture(tex,uv+offset*.85-vec2(.004,.009)).rgb;
  float shines=max(0.,-.72*n.x-.68*n.y);
  float curl=l+r+a+b-4.*heightAt(uv);
  c*=1.+clamp(curl*1.4,-.25,.3);
  c+=vec3(.71,.86,.83)*(min(.58,shines)*.4+smoothstep(.17,.78,shines)*.14);
  c+=.05*ca*ca*(.9+flow.x*.32);
  c+=vec3(.85,.97,1.)*smoothstep(.088,.14,shines)*.054;
  color=vec4(c,1.);
}`;
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec2 coord;
layout(location=2) in vec3 style;
uniform vec2 screen;
uniform float shadow;
out vec2 uv;
out vec3 material;
out float elevation;
void main(){
  vec2 p=pos.xy;
  if(shadow>0.) p+=vec2(shadow*.62,shadow)*(1.+pos.z*.009);
  gl_Position=vec4(p/screen*2.-1.,0.,1.);
  material=style;
  uv=coord;
  elevation=pos.z;
}`;
const material= library + `
in vec3 material;
in float elevation;
uniform float shadow,fish;
void main(){
  vec4 c=texture(tex,uv,shadow>0. ? (fish>0.?3.5:1.55) : -.25);
  if(c.a<.025) discard;
  if(shadow>0.){
    color=vec4(.002,.024,.018,c.a*material.y*(fish>0.?.53:.63));
    return;
  }
  vec3 col=c.rgb;
  if(fish>0.){
    vec2 p=gl_FragCoord.xy;
    float caustic=sin(p.x*.026+p.y*.009+time*1.5+2.*sin(p.y*.037-time))
      +sin(p.y*.035-p.x*.013+time*.75+sin(p.x*.025+time*.82));
    float gloss=smoothstep(1.58,2.,caustic);
    col=col*vec3(1.03,1.03,.96)*material.x;
    col=mix(col,vec3(.13,.38,.32),.064+(1.-material.y)*.2);
    col+=gloss*vec3(.14,.17,.17)+max(elevation,0.)*.001;
  }else{
    col*=vec3(.91,1.,1.03)*material.x;
    col=mix(col,vec3(.05,.26,.19),material.z);
  }
  color=vec4(col,c.a*material.y);
}`;
const blit=`#version 300 es
precision highp float;
out vec2 uv;
void main() {
  vec2 p=vec2((gl_VertexID << 1)&2,gl_VertexID&2);
  uv=p; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
}`;
const finalPass=library+`void main(){color=texture(tex,uv);}`;

export function waterRenderer(canvas,images) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',depth:false});
  if(!gl) return null;
  function program(vs,fs){
    const p=gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    let loc={};
    for(let name of ['time','screen','tex','waves','impulse','shadow','fish'])loc[name]=gl.getUniformLocation(p,name);
    return {p,...loc};
  }
  const base=program(quad,bed), wave=program(quad,simulate), water=program(quad,surface);
  const solid=program(vertex,material), finish=program(blit,finalPass);
  function texture(img){
    const id=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,id);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,img?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(img){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    return id;
  }
  const [bottom,koi,lilies]=images.map(texture);
  function target(w,h,init=false){
    const id=texture(), fb=gl.createFramebuffer();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,id,0);
    if(init){gl.clearColor(128/255,0,128/255,0);gl.clear(gl.COLOR_BUFFER_BIT)}
    return {id,fb,w,h};
  }
  let w,h,s1,s2,scene,composite,elapsed=0;
  const resize=(width,height,dpr)=>{
    w=width;h=height;
    const W=canvas.width=Math.round(w*dpr),H=canvas.height=Math.round(h*dpr);
    const pitch=Math.max(2.15,Math.max(w,h)/520);
    for (const t of [s1,s2,scene,composite]) if(t){gl.deleteTexture(t.id);gl.deleteFramebuffer(t.fb)}
    scene=target(W,H);composite=target(W,H);
    s1=target(Math.round(w/pitch),Math.round(h/pitch),true);s2=target(s1.w,s1.h,true);
  };
  const mesh=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
  for(let [n,size,offset] of [[0,3,0],[1,2,12],[2,3,20]]){
    gl.enableVertexAttribArray(n);
    gl.vertexAttribPointer(n,size,gl.FLOAT,false,32,offset);
  }
  gl.bindVertexArray(null);
  function prepare(dest,p,tex){
    gl.bindFramebuffer(gl.FRAMEBUFFER,dest?.fb||null);
    gl.viewport(0,0,dest?.w||canvas.width,dest?.h||canvas.height);
    gl.useProgram(p.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.uniform1i(p.tex,0);gl.uniform2f(p.screen,w,h);gl.uniform1f(p.time,elapsed);
  }
  function drawMesh(dest,tex,m,isFish,offset){
    prepare(dest,solid,tex);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,m.vertices.subarray(0,m.count*8),gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices.subarray(0,m.num),gl.DYNAMIC_DRAW);
    gl.uniform1f(solid.fish,isFish?1:0);
    for(const pass of [offset,0]){
      gl.uniform1f(solid.shadow,pass);
      gl.drawElements(gl.TRIANGLES,m.num,gl.UNSIGNED_SHORT,0);
    }
    gl.bindVertexArray(null);gl.disable(gl.BLEND);
  }
  const impulses=new Float32Array(48);
  const triangle=()=>gl.drawArrays(gl.TRIANGLES,0,3);
  let carry=0;
  function draw(fishes,pads,splashes,seconds,dt,scale){
    elapsed=seconds;
    carry=Math.min(carry+dt*66,4);
    while(carry>=1){
      carry--;
      impulses.fill(0);
      for(let k=0;k<12&&splashes.length;k++)impulses.set(splashes.shift(),k*4);
      prepare(s2,wave,s1.id);gl.uniform4fv(wave.impulse,impulses);triangle();
      const temp=s1;s1=s2;s2=temp;
    }
    prepare(scene,base,bottom);triangle();
    drawMesh(scene,koi,fishes,true,21*scale);
    prepare(composite,water,scene.id);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,s1.id);gl.uniform1i(water.waves,1);triangle();
    drawMesh(composite,lilies,pads,false,5*scale);
    prepare(null,finish,composite.id);triangle();
  }
  return {draw,resize};
}
