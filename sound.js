// Soft filtered water noise and short bubble resonances, generated locally on demand.
export function audioPond(){
  let context,master,enabled=false,loop,timer;
  function tone(base,level,lag=0){
    if(!enabled)return;
    let now=context.currentTime+lag;
    const osc=context.createOscillator(),gain=context.createGain();
    osc.frequency.setValueAtTime(base,now);osc.frequency.exponentialRampToValueAtTime(base*1.6,now+.11);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(level,now+.009);gain.gain.exponentialRampToValueAtTime(.0001,now+.23);
    osc.connect(gain).connect(master);osc.start(now);osc.stop(now+.24);
  }
  function init(){
    const c=context=new AudioContext();
    master=c.createGain();master.gain.value=0;master.connect(c.destination);
    const sound=c.createBuffer(2,c.sampleRate*7,c.sampleRate);
    for(let i=0;i<2;i++){let ch=sound.getChannelData(i);for(let k=0;k<ch.length;k++)ch[k]=Math.random()*2-1}
    for(let [hz,q,vol,rate] of [[360,.45,.16,.18],[940,.65,.058,.32],[2850,1,.015,.23]]){
      let src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();
      src.buffer=sound;src.loop=true;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=vol;
      const mod=c.createOscillator(),depth=c.createGain();mod.frequency.value=rate;depth.gain.value=vol*.33;
      mod.connect(depth).connect(gain.gain);mod.start();src.connect(filter).connect(gain).connect(master);src.start(0,Math.random()*4);
    }
    loop=()=>{if(!enabled)return;tone(290+Math.random()*660,.005+Math.random()*.012);timer=setTimeout(loop,370+Math.random()*1450)};
  }
  return {
    async toggle(){
      if(!context)init(); await context.resume();enabled=!enabled;
      master.gain.setTargetAtTime(enabled?.74:0,context.currentTime,.13);
      clearTimeout(timer);if(enabled)loop();return enabled;
    },
    splash(){tone(318,.072);tone(510,.042,.075);tone(740,.027,.13)},
    nibble(){tone(420+Math.random()*420,.022)}
  };
}
