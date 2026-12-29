/* Device-only appearance. No business data, requests, credentials or draft writes. */
(()=>{
 'use strict';
 const KEY='beelieve-appearance-v1',modes=['system','light','dark'],root=document.documentElement;
 const media=window.matchMedia?.('(prefers-color-scheme: dark)');
 let choice='system',dialog,returnFocus,ready=false,nativeTheme;
 try{const saved=localStorage.getItem(KEY);if(modes.includes(saved))choice=saved;}catch{}
 function resolved(){return choice==='system'?(media?.matches?'dark':'light'):choice;}
 function apply(){
  const theme=resolved();root.dataset.beeTheme=theme;root.style.colorScheme=theme;
  if(window.Capacitor?.isNativePlatform?.()===true){try{nativeTheme=nativeTheme||window.Capacitor.registerPlugin?.('BeelieveAppearance')||window.Capacitor.Plugins?.BeelieveAppearance;void nativeTheme?.apply({theme,preference:choice}).catch(()=>{});}catch{}}
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='dark'?'#171c18':'#FFF9ED';
  if(ready){logos();if(dialog)for(const radio of dialog.querySelectorAll('input[name="appearance"]'))radio.checked=radio.value===choice;window.dispatchEvent(new CustomEvent('beelieveappearancechange',{detail:{preference:choice,theme}}));}
 }
 function setPreference(value){if(!modes.includes(value))return false;choice=value;try{localStorage.setItem(KEY,value);}catch{}apply();return true;}
 function logos(){
  for(const image of document.querySelectorAll('img[src]')){
   const original=image.getAttribute('src');if(!/(?:^|\/)elume-(?:icon|logo-horizontal|logo-vertical)(?:-dark)?\.svg(?:\?|$)/.test(original||''))continue;
   const next=original.replace(/(-dark)?\.svg(?=\?|$)/,resolved()==='dark'?'-dark.svg':'.svg');if(next!==original)image.setAttribute('src',next);
  }
 }
 function button(){const b=document.createElement('button');b.type='button';b.className='bee-appearance-button';b.textContent='◐ Aparência';b.addEventListener('click',open);return b;}
 function decorate(){
  if(!document.body)return;
  for(const slot of document.querySelectorAll('[data-bee-appearance-slot]'))if(!slot.querySelector('.bee-appearance-button'))slot.append(button());
  // Navigation pages have the entry in Gestão/Conta. Public pages use their footer.
  if(!document.querySelector('nav.bottom,#salon-nav')){
   let footer=document.querySelector('footer,.footer');
   if(!footer){footer=document.createElement('footer');footer.className='bee-theme-footer';document.body.append(footer);}
   if(!footer.querySelector('.bee-appearance-button'))footer.append(button());
  }
  logos();
 }
 function close(){if(dialog?.open)dialog.close();}
 function open(){
  returnFocus=document.activeElement;
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='beelieve-appearance';dialog.setAttribute('aria-labelledby','bee-appearance-title');
   const heading=document.createElement('h2');heading.id='bee-appearance-title';heading.textContent='Aparência';
   const help=document.createElement('p');help.textContent='Escolha como a Beelieve aparece neste aparelho.';
   const fields=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='Tema';fields.append(legend);
   for(const [value,title,description]of [['light','Claro','Creme, mel e grafite'],['dark','Escuro','Grafite, mel e contraste suave'],['system','Automático','Acompanha o tema do aparelho']]){
    const label=document.createElement('label');label.className='bee-theme-option';const input=document.createElement('input');input.type='radio';input.name='appearance';input.value=value;input.checked=choice===value;input.addEventListener('change',()=>{if(input.checked)setPreference(value);});
    const words=document.createElement('span'),strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=title;small.textContent=description;words.append(strong,small);label.append(input,words);fields.append(label);
   }
   const note=document.createElement('p');note.className='bee-theme-note';note.textContent='Preferência salva neste navegador ou aplicativo.';
   const done=document.createElement('button');done.type='button';done.className='bee-theme-done';done.textContent='Concluir';done.addEventListener('click',close);
   dialog.append(heading,help,fields,note,done);dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus();});document.body.append(dialog);
  }
  apply();if(!dialog.open)dialog.showModal();
 }
 apply();
 const systemChanged=()=>{if(choice==='system')apply();};
 if(media?.addEventListener)media.addEventListener('change',systemChanged);else media?.addListener?.(systemChanged);
 window.addEventListener('storage',event=>{if(event.key!==KEY&&event.key!==null)return;try{const saved=localStorage.getItem(KEY);choice=modes.includes(saved)?saved:'system';}catch{}apply();});
 function start(){ready=true;apply();decorate();new MutationObserver(decorate).observe(document.body,{childList:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 window.BeelieveAppearance={open,close,setPreference,getPreference:()=>choice,getTheme:resolved,decorate};
})();
