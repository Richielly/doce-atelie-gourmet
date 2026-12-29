/* Read-only refresh. Never publishes drafts or retries operations. */
(function(root){
 'use strict';
 function canRefresh(doc){
  return !doc.hidden&&!doc.querySelector('dialog[open],#modalhost .modal,[data-user-edit],#main details[open]')&&!doc.activeElement?.matches?.('input,select,textarea,summary,[contenteditable="true"]');
 }
 function start({read,apply,ready=()=>true,document:doc=root.document,interval=10000,onError=()=>{}}){
  let busy=false,stopped=false,interaction=0;
  const touch=()=>{interaction=Date.now();};
  const edit=e=>{const main=e.target.closest?.('#main');if(main)main.dataset.userEdit='true';touch();};
  async function tick(){
   if(stopped||busy||Date.now()-interaction<2000||!ready()||!canRefresh(doc))return;
   busy=true;
   try{const result=await read();if(!stopped&&ready()&&canRefresh(doc)&&Date.now()-interaction>=2000)await apply(result);}catch(error){onError(error);}finally{busy=false;}
  }
  doc.addEventListener('input',edit);doc.addEventListener('change',edit);doc.addEventListener('pointerdown',touch);doc.addEventListener('keydown',touch);
  const resume=()=>{if(!doc.hidden)void tick();};doc.addEventListener('visibilitychange',resume);
  const timer=root.setInterval(()=>void tick(),interval);
  return {tick,stop(){stopped=true;root.clearInterval(timer);doc.removeEventListener('input',edit);doc.removeEventListener('change',edit);doc.removeEventListener('pointerdown',touch);doc.removeEventListener('keydown',touch);doc.removeEventListener('visibilitychange',resume);}};
 }
 root.BeelieveMerchantRefresh={canRefresh,start};
})(typeof window!=='undefined'?window:globalThis);
