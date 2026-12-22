(()=>{
 const intro=document.querySelector('.signature-intro');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let arrival,cleanup;
 function finish(){clearTimeout(arrival);clearTimeout(cleanup);intro?.remove();document.documentElement.classList.add('hero-enter')}
 function schedule(){clearTimeout(arrival);clearTimeout(cleanup);arrival=setTimeout(()=>document.documentElement.classList.add('hero-enter'),reduced?0:2350);cleanup=setTimeout(finish,reduced?400:3400)}
 schedule();
 addEventListener('pageshow',e=>{if(e.persisted)finish()});
 const hero=document.querySelector('.hero-shell');
 if(hero&&!reduced&&matchMedia('(pointer:fine)').matches){
  let frame=0;
  hero.addEventListener('pointermove',e=>{if(frame)return;frame=requestAnimationFrame(()=>{const r=hero.getBoundingClientRect();hero.style.setProperty('--hero-x',((e.clientX-r.left)/r.width*100)+'%');hero.style.setProperty('--hero-y',((e.clientY-r.top)/r.height*100)+'%');frame=0})},{passive:true});
 }
})();
