(function(){
  'use strict';
  const carousel=document.getElementById('scp-home-carousel');
  if(!carousel)return;
  const slides=Array.from(carousel.querySelectorAll('[data-scp-slide]'));
  const dots=Array.from(carousel.querySelectorAll('[data-scp-dot]'));
  const previous=carousel.querySelector('.lp-scp-carousel-prev');
  const next=carousel.querySelector('.lp-scp-carousel-next');
  const playback=carousel.querySelector('.lp-scp-carousel-toggle');
  const playbackIcon=playback?.querySelector('.lp-scp-carousel-toggle-icon');
  const playbackLabel=playback?.querySelector('.lp-scp-carousel-toggle-label');
  if(slides.length<2||dots.length!==slides.length||!previous||!next||!playback||!playbackIcon||!playbackLabel)return;
  let active=0;
  let timer=null;
  let touchTimer=null;
  let userPaused=false;
  const pauses=new Set();
  const duration=()=>Number(slides[active].dataset.scpDuration)||6000;
  const schedule=()=>{
    window.clearTimeout(timer);
    if(userPaused||pauses.size||document.hidden)return;
    timer=window.setTimeout(()=>show(active+1),duration());
  };
  const pause=reason=>{pauses.add(reason);window.clearTimeout(timer);};
  const resume=reason=>{pauses.delete(reason);schedule();};
  function show(index,direction){
    const target=(index+slides.length)%slides.length;
    if(direction===undefined){
      const forward=(target-active+slides.length)%slides.length;
      const backward=(active-target+slides.length)%slides.length;
      direction=forward<=backward?1:-1;
    }
    carousel.dataset.transitionDirection=direction>0?'next':'previous';
    active=target;
    slides.forEach((slide,i)=>{
      const selected=i===active;
      slide.classList.toggle('is-active',selected);
      slide.setAttribute('aria-hidden',String(!selected));
      if(selected)slide.removeAttribute('inert');else slide.setAttribute('inert','');
    });
    dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===active)));
    schedule();
  }
  const updatePlayback=()=>{
    playback.setAttribute('aria-pressed',String(userPaused));
    playback.setAttribute('aria-label',userPaused?'Reanudar el carrusel':'Pausar el carrusel');
    playbackIcon.textContent=userPaused?'▶':'Ⅱ';
    playbackLabel.textContent=userPaused?'Reproducir':'Pausar';
  };
  playback.addEventListener('click',()=>{
    userPaused=!userPaused;
    updatePlayback();
    if(userPaused)window.clearTimeout(timer);else schedule();
  });
  updatePlayback();
  previous.addEventListener('click',()=>show(active-1,-1));
  next.addEventListener('click',()=>show(active+1,1));
  dots.forEach((dot,i)=>dot.addEventListener('click',()=>show(i)));
  carousel.addEventListener('mouseenter',()=>pause('hover'));
  carousel.addEventListener('mouseleave',()=>resume('hover'));
  carousel.addEventListener('focusin',()=>pause('focus'));
  carousel.addEventListener('focusout',event=>{if(!carousel.contains(event.relatedTarget))resume('focus');});
  carousel.addEventListener('touchstart',()=>{pause('touch');window.clearTimeout(touchTimer);},{passive:true});
  carousel.addEventListener('touchend',()=>{window.clearTimeout(touchTimer);touchTimer=window.setTimeout(()=>resume('touch'),6000);},{passive:true});
  carousel.addEventListener('touchcancel',()=>{window.clearTimeout(touchTimer);touchTimer=window.setTimeout(()=>resume('touch'),6000);},{passive:true});
  carousel.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'){event.preventDefault();show(active-1,-1);}
    if(event.key==='ArrowRight'){event.preventDefault();show(active+1,1);}
  });
  document.addEventListener('visibilitychange',()=>document.hidden?pause('hidden'):resume('hidden'));
  window.addEventListener('scp-publicaciones-visible',e=>e.detail?pause('publicaciones'):resume('publicaciones'));
  schedule();
})();
;(()=>{
const hero=document.querySelector('#scp-home-carousel')
if(!hero||document.getElementById('publicaciones'))return
const cleanup=document.createElement('style')
cleanup.textContent='html body .lp-scp-hero .lp-scp-signin-hint,html body .scp-prueba-b-promise,html body .scp-prueba-b-roles,html body .scp-prueba-b-areas,html body .lp-scp-hero-inner #publicaciones ~ #scp-home-under-carousel-actions,html body #scp-publication-promos,html body #scp-demo-marketplace,html body .lp-scp-hero .lp-scp-entry-choices{display:none!important}html body .lp-scp-hero:has(#publicaciones),html body .lp-scp-hero-inner:has(#publicaciones),html body #scp-home-carousel{padding-bottom:0!important;margin-bottom:0!important}html body .lp-scp-hero-inner #publicaciones~nav{display:none!important}html body .lp-home-hero{margin-top:0!important}html body #publicaciones{grid-column:1/-1;min-width:0;max-width:100%;margin:0!important}'
document.head.append(cleanup)
const f=document.createElement('iframe');f.title='Publicaciones de servicios · Demostración';f.id='publicaciones';f.style.cssText='display:block;width:100%;height:900px;transition:none!important;animation:none!important;border:0;scroll-margin-top:94px'
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==f.contentWindow)return
if(e.data==='cpads-dialog'){const y=f.getBoundingClientRect().top;if(y>120)f.scrollIntoView({block:'start',behavior:'instant'});f.contentWindow.postMessage({cpTop:Math.max(10,110-f.getBoundingClientRect().top),cpHeight:Math.max(180,innerHeight-135)},location.origin)}
if(Number.isFinite(e.data?.adsHeight)){const h=Math.ceil(e.data.adsHeight);if(h>0&&h!==f.offsetHeight)f.style.height=h+'px'}})
f.src='/publicaciones.html?v=cuenta1';hero.after(f)
new IntersectionObserver(es=>{for(const e of es)window.dispatchEvent(new CustomEvent('scp-publicaciones-visible',{detail:e.isIntersecting}))},{threshold:0}).observe(f)
const clearActions=()=>document.getElementById('scp-home-under-carousel-actions')?.style.setProperty('display','none','important');clearActions();new MutationObserver(clearActions).observe(hero.parentElement,{childList:true})
if(location.hash==='#publicaciones')f.scrollIntoView()
})();
;(()=>{function connect(){const r=document.getElementById('cp-aina')?.shadowRoot,b=r?.querySelector('.signup');if(b)b.onclick=()=>location.assign('/cuenta-titular-demo.html')}
connect();window.addEventListener('DOMContentLoaded',connect);window.addEventListener('load',connect)})();