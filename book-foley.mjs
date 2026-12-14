// Small, self-ending voices. The paper, cloth and cover share one noise buffer.
const ribbonNotes={all:78,daily:81,fantasy:85,apocalypse:66,sentinel:73,simulation:76,collab:83,other:69};
const hz=note=>440*Math.pow(2,(note-69)/12);

export function createFoley(context,output) {
  const noise=context.createBuffer(1,context.sampleRate,context.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;

  function voice(source,node,start,length,volume,attack,pan,endPan=pan) {
    const gain=context.createGain(),stop=start+length;
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(volume,start+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,stop);
    node.connect(gain);
    if(context.createStereoPanner) {
      const stereo=context.createStereoPanner();
      stereo.pan.setValueAtTime(pan,start);
      stereo.pan.linearRampToValueAtTime(endPan,stop);
      gain.connect(stereo).connect(output);
    }else gain.connect(output);
    if(source.buffer)source.start(start,Math.random()*.9);
    else source.start(start);
    source.stop(stop+.005);
  }
  function tone(time,freq,volume,length,pan=0,to=freq,attack=.008) {
    const source=context.createOscillator();
    source.frequency.setValueAtTime(freq,time);
    source.frequency.exponentialRampToValueAtTime(to,time+length*.32);
    voice(source,source,time,length,volume,attack,pan);
  }
  function air(time,freq,to,volume,length,attack,pan=0,endPan=pan) {
    const source=context.createBufferSource(),filter=context.createBiquadFilter();
    source.buffer=noise;source.loop=true;filter.type='bandpass';filter.Q.value=.85;
    filter.frequency.setValueAtTime(freq,time);
    filter.frequency.exponentialRampToValueAtTime(to,time+length*.56);
    voice(source,source.connect(filter),time,length,volume,attack,pan,endPan);
  }
  function bell(time,note,volume,pan=0,tail=.87) {
    const f=hz(note);
    tone(time,f,volume*1.65,tail*1.25,pan);
    tone(time,f*2.004,volume*.53,tail*.7,pan);
    tone(time,f*3.03,volume*.23,tail*.42,pan);
    tone(time+.083,f*.998,volume*.38,tail*1.12,-pan);
  }
  return function play(cue,{direction=1,duration=800,commit=true,category}={}) {
    const t=context.currentTime+.006;
    switch(cue) {
      case 'land':
      case 'shut': {
        const pitch=cue==='land'?99:138;
        tone(t,pitch,.19,.39,0,54);
        tone(t,pitch*1.84,.06,.24,.04,96);
        air(t,840,180,.36,.26,.009);
        air(t+.026,1700,560,.14,.24,.016,-.14);
        break;
      }
      case 'open':
        air(t,270,880,.15,.58,.14,.25,-.25);
        air(t+.12,1600,420,.072,.46,.094);
        bell(t+.04,66,.072,-.19,1.2);
        bell(t+.168,73,.058,.1,1.12);
        bell(t+.29,80,.037,.3,1.3);
        break;
      case 'turn': {
        // Two sides of a leaf rubbing, then the much shorter edge contact.
        const d=Math.max(.15,Math.min(.78,duration/1100));
        const level=commit?(duration<300 ? .62 : 1):.45;
        const side=direction*(commit?1:-1)*.42;
        const pitch=.94+Math.random()*.13;
        air(t,740,2450*pitch,.19*level,d,.31*d,side,-side);
        air(t+.19*d,3900*pitch,610,.14*level,d*.81,.23*d,side*.6,-side);
        for(const k of [.06,.15,.49,.57])air(t+k*d,2900,1250,.062*level,.084,.008,side*(1-2*k));
        air(t+.73*d,1800,490,.17*level,.19,.014,-side);
        tone(t+.74*d,191,.049*level,.14,-side,93);
        break;
      }
      case 'pan':
        air(t,440,1120,.14,.44,.12,direction*.46,-direction*.46);
        break;
      case 'zoomIn':
      case 'zoomOut': {
        const out=cue==='zoomOut';
        air(t,out?1200:420,out?420:1200,.086,.55,.14);
        bell(t,out?80:73,.055,-.16);
        bell(t+.098,out?73:80,.048,.22);
        break;
      }
      case 'bookmark':
        air(t,1250,460,.16,.16,.015);
        tone(t,255,.09,.14,0,162);
        bell(t+.023,ribbonNotes[category]??78,.085);
        break;
      case 'cardOpen':
        bell(t,69,.068,-.2);
        bell(t+.065,76,.06);
        bell(t+.14,85,.043,.21,1.12);
        break;
      case 'cardClose':
        bell(t,76,.05,.14,.36);
        bell(t+.048,69,.064,-.14,.49);
        air(t,1300,430,.075,.25,.035);
        break;
      case 'tick':
        bell(t,78,.086,0,.42);
    }
  };
}
