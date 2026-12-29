/* Visual welcome only: never starts requests, publishes drafts or delays app startup. */
(()=>{
 'use strict';
 const key='beelieve-intro-v1';
 function start(){
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{}
  if(!document.body||document.getElementById('beelieve-intro'))return;
  const style=document.createElement('style');
  style.textContent=`#beelieve-intro{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:var(--bee-bg,#FFF9ED);color:var(--bee-ink,#292D29);pointer-events:none;animation:bee-intro-away .2s ease 1.8s forwards}#beelieve-intro .bee-intro-content{text-align:center;padding:24px}#beelieve-intro .bee-intro-word{display:flex;align-items:baseline;justify-content:center;font:750 clamp(44px,12vw,86px)/1.2 'Segoe UI',system-ui,sans-serif;letter-spacing:-.055em}#beelieve-intro .bee-intro-extra{display:inline-block;max-width:0;opacity:0;overflow:hidden;color:var(--bee-accent,#805B10);animation:bee-intro-letter 1.1s cubic-bezier(.2,.8,.2,1) .25s forwards}#beelieve-intro p{font:14px/1.5 system-ui,sans-serif;color:var(--bee-muted,#666B60);margin:18px 0 0;letter-spacing:0}#beelieve-intro .bee-intro-wings{display:block;margin:0 auto 12px;width:50px;height:36px;opacity:0;animation:bee-intro-wings .4s ease 1.15s forwards}@keyframes bee-intro-letter{0%{max-width:0;opacity:0;transform:translateY(-.45em) rotate(-12deg)}65%{max-width:.65em;opacity:1;transform:translateY(.04em) rotate(3deg)}100%{max-width:.65em;opacity:1;transform:none}}@keyframes bee-intro-wings{from{opacity:0;transform:translateY(6px) scale(.85)}to{opacity:1;transform:none}}@keyframes bee-intro-away{to{opacity:0;visibility:hidden}}@media(prefers-reduced-motion:reduce){#beelieve-intro{display:none;animation:none}}`;
  document.head.append(style);
  const intro=document.createElement('div');intro.id='beelieve-intro';intro.setAttribute('aria-hidden','true');
  // The extra e is its own animated element: b + e + (e) + lieve.
  intro.innerHTML='<div class="bee-intro-content"><svg class="bee-intro-wings" viewBox="0 0 60 40" fill="none" stroke="#292D29" stroke-width="3" aria-hidden="true"><path d="M29 34C5 33 3 3 16 6C27 8 29 25 30 34M31 34C55 33 57 3 44 6C33 8 31 25 30 34" fill="#E9B541"/></svg><div class="bee-intro-word"><span>be</span><span class="bee-intro-extra">e</span><span>lieve</span></div><p>Acredite no que você faz.</p></div>';
  document.body.append(intro);
  let timer;
  function remove(){clearTimeout(timer);intro.remove();style.remove();window.removeEventListener('pagehide',remove);window.removeEventListener('keydown',remove);}
  intro.addEventListener('animationend',event=>{if(event.target===intro)remove();});
  window.addEventListener('pagehide',remove,{once:true});window.addEventListener('keydown',remove,{once:true});
  timer=setTimeout(remove,2300);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
