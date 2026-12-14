import {createFoley} from './book-foley.mjs?v=dream-2';

const track=new URL('./petal-nocturne.mp3?v=dream-2',import.meta.url);
const storageKey='ne.book.sound.v1';

function loadLevels() {
  const levels={music:26,effects:50,muted:false};
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey));
    for(const key of ['music','effects']) {
      if(Number.isInteger(saved?.[key])&&saved[key]>=0&&saved[key]<=100)levels[key]=saved[key];
    }
    levels.muted=saved?.muted===true;
  }catch{}
  return levels;
}

export function setupAudio() {
  const root=document.querySelector('#sound'),button=document.querySelector('#sound-button');
  const panel=document.querySelector('#sound-panel'),mute=document.querySelector('#sound-mute');
  const info=document.querySelector('#sound-info'),levels=loadLevels();
  const AudioEngine=window.AudioContext||window.webkitAudioContext;
  let context,music,effects,play,media,trackRequested=false,started=false,away=false,suspendTimer;
  const audible=()=>started&&!document.hidden&&!away&&!levels.muted;

  function notice(message) {
    info.hidden=false;info.textContent=message;
  }
  function initialize(coverOnly=false) {
    if(AudioEngine) {
      try {
        context=new AudioEngine();
        music=context.createGain();effects=context.createGain();
        music.gain.value=0;effects.gain.value=0;
        music.connect(context.destination);effects.connect(context.destination);
        play=createFoley(context,effects);
        return;
      }catch{context?.close().catch(()=>{});context=null;}
    }
    if(coverOnly)return;
    // Some embedded browsers expose HTML media playback only.
    document.querySelector('#effects-level').closest('label').hidden=true;
    media=new Audio(track.href);media.loop=true;
    media.addEventListener('error',()=>notice('배경음악을 불러오지 못했어요.'));
  }

  async function startLoop() {
    trackRequested=true;
    try {
      const response=await fetch(track);
      if(!response.ok)throw Error('Audio unavailable');
      const buffer=await context.decodeAudioData(await response.arrayBuffer());
      const source=context.createBufferSource();
      source.buffer=buffer;source.loop=true;source.connect(music);
      music.gain.cancelScheduledValues(context.currentTime);
      music.gain.setValueAtTime(0,context.currentTime);
      music.gain.setTargetAtTime(audible()?levels.music/100:0,context.currentTime,.32);
      source.start();
    }catch{notice('배경음악을 불러오지 못했어요. 음표를 다시 열면 재시도해요.');}
  }

  function mix() {
    if(!started) {
      if(context&&(away||document.hidden))effects.gain.setTargetAtTime(0,context.currentTime,.012);
      return;
    }
    const on=audible(),bgm=on?levels.music/100:0,fx=on?levels.effects/100:0;
    if(!context&&!media) {
      if(!bgm&&!fx)return;
      initialize();
    }
    if(media) {
      media.volume=bgm;
      if(!bgm)media.pause();
      else if(media.paused)media.play().catch(()=>{});
      return;
    }
    clearTimeout(suspendTimer);
    const now=context.currentTime;
    music.gain.setTargetAtTime(bgm,now,.022);
    effects.gain.setTargetAtTime(fx,now,.012);
    if(!bgm&&!fx) {
      suspendTimer=setTimeout(()=>context.suspend().catch(()=>{}),150);
      return;
    }
    if(context.state!=='running')context.resume().catch(()=>{});
    if(bgm&&!trackRequested)startLoop();
  }
  // Resume in the native gesture, including touch release on iOS. One graph
  // persists across turns, orientation changes and back/forward cache restores.
  function activate(event) {
    if(!event.isTrusted||event.metaKey||event.ctrlKey||event.altKey)return;
    if(!started||context&&context.state!=='running'||media?.paused) {
      started=true;mix();
    }
  }
  for(const name of ['pointerdown','pointerup','touchend','keydown','click']) {
    window.addEventListener(name,activate,{capture:true,passive:true});
  }
  document.addEventListener('visibilitychange',mix);
  window.addEventListener('pagehide',()=>{away=true;mix();});
  window.addEventListener('pageshow',()=>{away=false;mix();});

  // Only the opening animation may sound before interaction, and only when
  // the browser starts the context itself. Never queue it for a later tap.
  function prepareCover() {
    if(started||context||!AudioEngine||document.hidden||levels.muted||!levels.effects)return;
    if(navigator.getAutoplayPolicy?.('audiocontext')==='disallowed')return;
    initialize(true);
    if(context)effects.gain.value=levels.effects/100;
  }
  function cue(name,options) {
    if(!play||!levels.effects||levels.muted||document.hidden||away)return false;
    if(!started&&context.state!=='running')return false;
    play(name,options);
    return true;
  }
  function reflect() {
    root.classList.toggle('silent',levels.muted||!levels.music&&!levels.effects);
    mute.setAttribute('aria-pressed',String(levels.muted));
    mute.textContent=levels.muted?'음소거 해제':'전체 음소거';
  }
  function save() {
    try{localStorage.setItem(storageKey,JSON.stringify(levels));}catch{}
    reflect();mix();
  }
  function show(value) {
    panel.hidden=!value;
    button.setAttribute('aria-expanded',String(value));
    if(value&&context&&!info.hidden) {
      trackRequested=false;info.hidden=true;mix();
    }
  }
  button.addEventListener('click',()=>show(panel.hidden));
  mute.addEventListener('click',()=>{levels.muted=!levels.muted;save();});
  for(const key of ['music','effects']) {
    const slider=document.querySelector('#'+key+'-level');
    const update=()=>{
      slider.value=levels[key];
      slider.nextElementSibling.value=levels[key]+'%';
      slider.setAttribute('aria-valuetext',levels[key]+'%');
    };
    slider.addEventListener('input',()=>{
      levels[key]=slider.valueAsNumber;
      update();save();
    });
    if(key==='effects')slider.addEventListener('change',()=>cue('tick'));
    update();
  }
  window.addEventListener('pointerdown',e=>{if(!panel.hidden&&!root.contains(e.target))show(false);});
  document.addEventListener('focusin',e=>{if(!panel.hidden&&!root.contains(e.target))show(false);});
  document.addEventListener('keydown',e=>{
    if(!panel.hidden&&e.key==='Escape') {
      e.preventDefault();show(false);button.focus({preventScroll:true});
    }
  });
  reflect();root.hidden=false;
  return {cue,prepareCover};
}
