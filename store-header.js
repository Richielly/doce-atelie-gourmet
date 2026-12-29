/* Display the published shop artwork intact. Reading the logo never writes shop data. */
(()=>{
 'use strict';
 let dialog,photo,caption,returnFocus;
 function close(){dialog.close();returnFocus?.focus();}
 function open(source,name){
  returnFocus=document.activeElement;
  if(!dialog){
   dialog=document.createElement('dialog');dialog.className='store-logo-dialog';dialog.setAttribute('aria-label','Logotipo da loja');
   const heading=document.createElement('div');heading.className='store-logo-dialog-head';
   caption=document.createElement('h2');const exit=document.createElement('button');exit.type='button';exit.className='btn';exit.textContent='Fechar';exit.onclick=close;
   photo=document.createElement('img');heading.append(caption,exit);dialog.append(heading,photo);document.body.append(dialog);
  }
  caption.textContent=name;photo.src=source;photo.alt='Logotipo de '+name;dialog.showModal();
 }
 function render({branding={},name=''}){
  const host=document.getElementById('brandAvatar')||document.getElementById('salon-logo');if(!host)return;
  const source=branding.icon||branding.logo;host.classList.toggle('store-logo-present',!!source);
  if(!source)return;
  host.removeAttribute('aria-hidden');
  const button=document.createElement('button');button.type='button';button.className='store-logo-button';button.title='Ampliar logotipo de '+name;button.setAttribute('aria-label',button.title);
  const image=document.createElement('img');image.src=source;image.alt='';image.decoding='async';
  if(branding.icon){
   const fit=branding.iconFit==='contain'?'contain':'cover';
   const x=Math.max(0,Math.min(100,Number(branding.iconX??50)));
   const y=Math.max(0,Math.min(100,Number(branding.iconY??50)));
   image.style.objectFit=fit;image.style.objectPosition=x+'% '+y+'%';
  }
  button.append(image);button.onclick=event=>{event.preventDefault();event.stopPropagation();open(branding.logo||source,name);};host.replaceChildren(button);
 }
 function color(value,fallback){
  const match=typeof value==='string'&&/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if(!match)return fallback;
  const hex=match[1];
  return '#'+(hex.length===3?[...hex].map(digit=>digit+digit).join(''):hex).toUpperCase();
 }
 function luminance(hex){
  const channels=color(hex,'#000000').slice(1).match(/../g).map(pair=>parseInt(pair,16)/255);
  const linear=channels.map(channel=>channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
  return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
 }
 function contrast(first,second){
  const a=luminance(first),b=luminance(second);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 }
 function foreground(background){return contrast(background,'#FFFFFF')>=4.5?'#FFFFFF':'#000000';}
 function bannerInk(background,text){return contrast(background,text)>=4.5?text:foreground(background);}
 function gradientEdge(background,text){
  const tone=luminance(text)>luminance(background)?'#000000':'#FFFFFF';
  return `color-mix(in srgb,${background} 76%,${tone})`;
 }
 function applyTheme(branding={},accent){
  const root=document.documentElement,main=color(accent,color(branding.bannerColor,'#805B10'));
  const banner=color(branding.bannerColor,main);
  const paper=color(branding.backgroundColor,'#FFF9ED');
  const text=color(branding.bannerTextColor,'#FFFFFF');
  const actionInk=foreground(main),heroInk=bannerInk(banner,text);
  const theme={'--store-accent':main,'--store-accent-ink':actionInk,'--store-action-edge':gradientEdge(main,actionInk),'--store-banner':banner,
   '--store-banner-ink':heroInk,'--store-banner-edge':gradientEdge(banner,heroInk),'--store-paper':paper,
   '--store-light-paper':contrast(paper,'#292D29')>=4.5?paper:`color-mix(in srgb,${paper} 28%,white)`};
  for(const [property,value] of Object.entries(theme))root.style.setProperty(property,value);
  root.style.setProperty('--p','var(--store-accent)');
  root.dataset.storeTheme='true';
 }
 window.BeelieveStoreHeader={render,applyTheme,color,foreground,contrast,bannerInk,gradientEdge};
})();
