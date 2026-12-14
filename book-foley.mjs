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
  // The little brass clasp has two pieces. Each impact excites the same
  // inharmonic modes, with a shorter ring once the cover clamps it down.
  function metal(t,pitch,level,damped=false) {
    const pan=.19,ring=damped ? .48:1;
    air(t,4700,1320,.32*level,.078,.001,pan);
    air(t+.003,1140,510,.25*level,.094,.002,pan);
    for(const [f,v,d] of [[541,.096,.137],[1392,.067,.257],[2478,.057,.55],[4011,.042,.32],[6013,.023,.27]]) {
      tone(t,f*pitch,v*level,d*ring,pan,f*pitch,.0012);
    }
  }
  function clasp(t,lock) {
    // A short sliding bolt with two stops. The final click seats lower.
    metal(t,lock?1.09:.84,.58,true);
    air(t+.012,lock?2800:970,lock?650:3400,.105,.17,.062,.22,.12);
    metal(t+.057,.72,.31,true);
    metal(t+.087,1.21,.22,true);
    const catchAt=t+(lock ? .121:.15);
    metal(catchAt,lock ? .78:1,1,lock);
    tone(catchAt,lock?320:441,.117,.15,.14,lock?191:280,.002);
    metal(catchAt+.032,lock ? .98:1.19,.32,true);
    // A faint, high glint as the pin springs free.
    tone(catchAt+.017,lock?2650:3133,.025,lock ? .39:.67,.09);
    if(!lock) {
      tone(catchAt+.012,hz(85),.033,.95,.15);
      tone(catchAt+.077,hz(92),.018,.74,-.16);
    }
  }
  function swing(t,opening,compact=false) {
    const d=compact ? .24:opening ? .72:.5,side=opening ? .28:-.28;
    // Leather flexes near the hinge, then the flyleaf brushes the board.
    air(t,295,650,.21,d,d*.24,side,-side);
    air(t+d*.12,560,215,.17,d*.82,d*.39,side,-side);
    air(t+d*.2,2090,820,.052,d*.76,d*.27,side,-side);
    air(t+d*.41,865,270,.12,d*.66,d*.22,0,-side);
    for(const k of [.06,.12,.19,.29,.43]) {
      const pitch=opening?260+k*345:430-k*330;
      air(t+d*k,pitch*1.5,pitch,.12,.09,.013,side*.5);
      tone(t+d*k,pitch,.024,.076,side*.4,pitch*.88,.005);
    }
  }
  function board(t,level,pitch,pan) {
    tone(t,pitch,.26*level,.57,pan,57,.004);
    tone(t+.003,pitch*1.81,.11*level,.3,pan,112,.003);
    tone(t+.036,98,.095*level,.43,pan,69,.011);
    air(t,741,196,.44*level,.31,.008,pan);
    air(t+.013,2180,615,.21*level,.17,.007,pan);
    air(t+.041,1370,460,.13*level,.2,.012,pan);
  }
  return function play(cue,{direction=1,duration=800,commit=true,category,compact=false}={}) {
    const t=context.currentTime+.006;
    switch(cue) {
      case 'land':
        board(t,.74,102,0);
        break;
      case 'open':
        clasp(t,false);
        swing(t+.18,true,compact);
        if(compact)board(t+.365,.42,142,-.19);
        break;
      case 'spread':
        board(t,.56,127,-.23);
        break;
      case 'close':
        swing(t,false);
        break;
      case 'shut':
        board(t,1,152,.17);
        clasp(t+.118,true);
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
