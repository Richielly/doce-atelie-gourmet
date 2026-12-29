/* Foreground operations only: background refreshes never block the screen. */
(()=>{
 'use strict';
 const logoUrl=document.currentScript?.src?new URL('elume-icon.svg',document.currentScript.src).href:'elume-icon.svg';
 let count=0,overlay,shown=0,timer,initial;
 function mount(){
  if(overlay||!document.body)return;
  const style=document.createElement('style');
  style.textContent='#doce-loading{visibility:visible!important;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--bee-overlay,rgba(255,249,237,.86));backdrop-filter:blur(4px);z-index:2147483647;align-items:center;justify-content:center}#doce-loading[open]{display:flex}#doce-loading::backdrop{background:transparent}.elume-loading-mark{position:relative;display:grid;place-items:center;width:112px;height:112px;border-radius:50%;background:var(--bee-bg,#fff9ed);box-shadow:0 12px 40px #292d2915;isolation:isolate}.elume-loading-mark img{display:block;width:104px;height:104px;animation:elume-loading-pulse 1.4s ease-in-out infinite}.elume-loading-mark::after{content:"";position:absolute;inset:-6px;border:3px solid #805b101a;border-top-color:var(--bee-accent,#805b10);border-right-color:#e9b541;border-radius:50%;animation:elume-loading-orbit 1.4s linear infinite;box-sizing:border-box}@keyframes elume-loading-orbit{to{transform:rotate(360deg)}}@keyframes elume-loading-pulse{0%,100%{transform:scale(.9);opacity:.8}50%{transform:scale(1);opacity:1}}@media(prefers-reduced-motion:reduce){.elume-loading-mark img,.elume-loading-mark::after{animation:none}}';
  document.head.append(style);overlay=document.createElement('dialog');overlay.id='doce-loading';overlay.setAttribute('aria-label','Carregando');overlay.setAttribute('aria-busy','true');overlay.tabIndex=-1;
  const mark=document.createElement('span');mark.className='elume-loading-mark';mark.setAttribute('aria-hidden','true');
  const image=document.createElement('img');image.src=document.documentElement.dataset.beeTheme==='dark'?logoUrl.replace('.svg','-dark.svg'):logoUrl;image.alt='';image.width=104;image.height=104;mark.append(image);overlay.append(mark);
  overlay.addEventListener('cancel',event=>event.preventDefault());document.body.append(overlay);
 }
 function display(){const identity=document.getElementById?.('beelieve-identity-root');if(identity&&!identity.hidden){if(overlay?.open)overlay.close();return;}mount();if(!overlay||overlay.open)return;shown=Date.now();overlay.showModal();}
 function begin(){clearTimeout(timer);count++;display();let done=false;return ()=>{if(done)return;done=true;count=Math.max(0,count-1);if(count)return;timer=setTimeout(()=>{if(!count&&overlay?.open)overlay.close();},Math.max(0,320-(Date.now()-shown)));};}
 async function run(work){const end=begin();try{return await (typeof work==='function'?work():work);}finally{end();}}
 // A request that never answers would keep the blocking animation on screen forever. Requests that
 // bring no signal of their own get a deadline: 30 s plus time to upload the body at 20 KB/s, up to 10 min.
 function deadline(init){const size=typeof init?.body==='string'?init.body.length:0;return Math.min(600000,30000+Math.ceil(size/20));}
 const nativeFetch=typeof window.fetch==='function'?window.fetch.bind(window):null;
 if(nativeFetch&&typeof AbortSignal==='function'&&typeof AbortSignal.timeout==='function')window.fetch=(input,init)=>init?.signal?nativeFetch(input,init):nativeFetch(input,{...init,signal:AbortSignal.timeout(deadline(init))});
 window.addEventListener('beelieveappearancechange',()=>{const img=overlay?.querySelector?.('img');if(img)img.src=document.documentElement.dataset.beeTheme==='dark'?logoUrl.replace('.svg','-dark.svg'):logoUrl;});
 window.DoceLoading={begin,run,deadline};
 window.addEventListener('beelieveidentityvisibility',()=>{const identity=document.getElementById?.('beelieve-identity-root');if(identity&&!identity.hidden){if(overlay?.open)overlay.close();}else if(count)display();});
 function watch(){if(document.documentElement.dataset.loading==='true'){if(!initial)initial=begin();}else if(initial){initial();initial=null;}}
 new MutationObserver(watch).observe(document.documentElement,{attributes:true,attributeFilter:['data-loading']});
 document.addEventListener('DOMContentLoaded',()=>{if(count)display();watch();});
 window.addEventListener('pageshow',event=>{if(event.persisted){count=0;initial=null;clearTimeout(timer);if(overlay?.open)overlay.close();watch();}});
})();
