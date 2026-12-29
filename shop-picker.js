import {DoceAtelieAPI} from './api-client.js';
const $=id=>document.getElementById(id),stores=window.DoceStores,registry=stores.registry;
let stream=null,timer=null,reading=false;
function notice(text,error=false){$('notice').hidden=false;$('notice').textContent=text;$('notice').className=error?'error':'';}
async function lookup(value){
 let store;try{store=value&&typeof value==='object'?stores.parse(value.id,value.api):stores.parse(value,registry.active()?.api);}catch{throw Error('Este QR não contém um link completo da loja. Peça ao lojista para atualizar o QR Code.');}
 store=await stores.identify(store);
 try{const catalog=await new DoceAtelieAPI(store.api).catalog(store.id);if(catalog.shop.id!==store.id)throw Error('Loja inválida.');return {...store,name:catalog.shop.name,branding:catalog.shop.branding,color:catalog.settings?.color,available:true};}
 catch(e){if(e.status===404)throw Error('Esta loja não está disponível no momento. Consulte o lojista.');throw Error('Não foi possível acessar a loja agora. Confira sua conexão ou tente novamente mais tarde.');}
}
async function open(value,entry=''){const end=DoceLoading.begin();try{const store=await lookup(value);if(entry==='qr'||typeof value==='string'){try{await window.BeelieveIdentity?.showcaseWrite(store,'PUT',{marketplace:false});}catch(error){if(error.status!==404)throw error;}}registry.save(store);await window.DoceBrandCache?.put(stores.key(store),store.branding||{});location.href='index.html?loja='+encodeURIComponent(store.id)+'&api='+encodeURIComponent(store.api)+(entry==='qr'?'&entry=qr':'');}catch(e){end();throw e;}}
async function action(fn){const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await fn();}catch(e){notice(e.message,true);}finally{buttons.forEach(b=>b.disabled=false);}}
function picture(value){return typeof value==='string'&&/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(value)?value:'';}
window.nearbyStores=()=>registry.showcase().filter(s=>window.BeelieveIdentity.localStore(s));
window.nearbyOpen=store=>void action(()=>open(store));
function render(){
$('saved').replaceChildren();
 for(const store of registry.showcase()){
  const card=marketPanel(store,{saved:true});
  card.classList.add('store-card');
  card.dataset.storeKey=stores.key(store);
  const body=card.querySelector('.market-copy');
  if(store.available===false)body.append(element('p','unavailable','Temporariamente indisponível'));
  const button=element('button','enter','Entrar na loja');
  button.append(icon('next'));
  button.setAttribute('aria-label','Entrar na loja '+store.name);
  button.onclick=()=>void action(()=>open(store));
  const remove=element('button','remove','Remover da minha vitrine');
  remove.prepend(icon('remove'));
  remove.setAttribute('aria-label','Remover da minha vitrine: '+store.name);
  remove.onclick=()=>void action(async()=>{if(!confirm('Remover '+store.name+' da sua vitrine? Você poderá adicioná-la novamente pelo QR Code.'))return;try{await window.BeelieveIdentity?.showcaseWrite(store,'DELETE');}catch(error){if(error.status!==404)throw error;}for(const saved of registry.list()){if(stores.showcaseKey(saved)===stores.showcaseKey(store))registry.remove(saved);}render();});
  const actions=element('div','store-actions');
  actions.append(button);
  if(window.BeelieveIdentity?.active()&&window.BeeNearby)actions.append(window.BeeNearby.preference(store));
  actions.append(remove);card.append(actions);$('saved').append(card);
 }
 if(!registry.list().length){const empty=document.createElement('div');empty.className='empty';const title=document.createElement('h2'),text=document.createElement('p');title.textContent='Sua próxima loja começa aqui';text.textContent='Leia o QR Code disponibilizado por uma loja para adicioná-la à sua vitrine.';empty.append(title,text);$('saved').append(empty);}
}
let refreshing=false;const retryAfter=new Map();
async function refreshCards(){
 if(refreshing||document.hidden)return;refreshing=true;
 try{await window.DoceBrandCache?.ready;const queue=registry.list().filter(s=>!window.DoceBrandCache?.fresh(stores.key(s))&&Date.now()>(retryAfter.get(stores.key(s))||0));
 async function worker(){while(queue.length&&!document.hidden){const store=queue.shift(),key=stores.key(store),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{const client=new DoceAtelieAPI(store.api);let data;try{data=await client.identity(store.id,{signal:controller.signal});}catch(e){if(e.status!==404)throw e;data=await client.catalog(store.id,{signal:controller.signal});}
   if(data.shop?.id!==store.id)throw Error('Identidade inválida');if(!registry.list().some(s=>stores.key(s)===key))continue;
   registry.update({...store,name:data.shop.name,branding:data.shop.branding||{},color:data.settings?.color,available:true});await window.DoceBrandCache?.put(key,data.shop.branding||{});if(registry.list().some(s=>stores.key(s)===key))render();
  }catch(e){retryAfter.set(key,Date.now()+15*60*1000);if(e.status===404&&registry.list().some(s=>stores.key(s)===key)){registry.update({...store,available:false});render();}}
  finally{clearTimeout(timer);}
 }}await Promise.all([worker(),worker()]);
 }finally{refreshing=false;}
}
function stop(){if(timer)clearInterval(timer);timer=null;if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;$('video').srcObject=null;reading=false;}
async function scan(){
 if(!navigator.mediaDevices?.getUserMedia||typeof window.jsQR!=='function')throw Error('A câmera não está disponível. Use Tenho um link da loja ou verifique a permissão da câmera.');
 $('camera').showModal();
 try{
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(!$('camera').open){stop();return;}
  const video=$('video');video.srcObject=stream;await video.play();const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  timer=setInterval(()=>{if(reading||!video.videoWidth)return;const ratio=Math.min(1,800/video.videoWidth);canvas.width=Math.floor(video.videoWidth*ratio);canvas.height=Math.floor(video.videoHeight*ratio);ctx.drawImage(video,0,0,canvas.width,canvas.height);const image=ctx.getImageData(0,0,canvas.width,canvas.height),code=window.jsQR(image.data,image.width,image.height);if(code){reading=true;stop();$('camera').close();void action(()=>open(code.data,'qr'));}},300);
 }catch(e){stop();$('camera').close();throw Error(e.name==='NotAllowedError'?'Permita o acesso à câmera nas configurações do aplicativo.':'Não foi possível abrir a câmera. Tente novamente.');}
}
window.addEventListener('beelieve-stores-ready',()=>{render();void refreshCards();});
$('scan').onclick=()=>void action(scan);$('paste').onclick=()=>{
 const dialog=$('add');
 window.BeelieveForms?.prepare(dialog,()=>dialog.close(),'Beelieve');
 dialog.showModal();
};$('close-add').onclick=()=>$('add').close();$('close-camera').onclick=()=>$('camera').close();$('camera').addEventListener('close',stop);
$('add-form').onsubmit=e=>{e.preventDefault();void action(()=>open($('qr-value').value));};
window.addEventListener('pagehide',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();if($('camera').open)$('camera').close();}else void refreshCards();});
void (async()=>{await window.BeelieveIdentity?.ready;await window.DoceBrandCache?.ready;render();void refreshCards();if(new URLSearchParams(location.search).has('scan'))void action(scan);})();

const icons={
 scan:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M3 12h18M8 8h1m6 8h1',
 link:'M9 15l6-6M7 12l-2 2a4 4 0 0 0 5 5l3-3M17 12l2-2a4 4 0 0 0-5-5l-3 3',
 remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 back:'M19 12H5m7 7-7-7 7-7', search:'M21 21l-4.3-4.3 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 more:'m6 9 6 6 6-6', next:'M5 12h14m-7-7 7 7-7 7',
 save:'M6 4h12v17l-6-4-6 4z M9 10h6m-3-3v6', check:'m5 12 4 4L19 6',
 shop:'M3 9h18l-2-5H5z M5 9v11h14V9 M10 20v-6h4v6'
};
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',icons[name]);svg.append(path);return svg;
}
function element(tag,className,text){
 const node=document.createElement(tag);node.className=className;if(text)node.textContent=text;return node;
}
function iconAction(name,label,run){
 const button=element('button','market-icon');button.type='button';button.title=label;button.setAttribute('aria-label',label);button.append(icon(name));button.onclick=run;return button;
}
function category(store){return {clinic:'Consultório',salon:'Salão de beleza',confectionery:'Doçaria'}[store.business_type]||'Estabelecimento';}
function applyBrand(panel,store){
 const brand=store.branding||{};
 const theme=window.BeelieveStoreHeader;
 const accent=theme.color(brand.bannerColor,theme.color(store.color,'#805B10'));
 const paper=theme.color(brand.backgroundColor,'#FFFFFF');
 const ink=theme.foreground(accent);
 panel.style.setProperty('--market-brand',accent);
 panel.style.setProperty('--market-background',paper);
 panel.style.setProperty('--market-on-brand',ink);
 panel.style.setProperty('--market-edge',theme.gradientEdge(accent,ink));
 const cover=panel.querySelector('.market-cover'),badge=panel.querySelector('.market-brand-icon');
 const logo=picture(brand.icon)||picture(brand.logo);
 const image=picture(brand.slides?.find(slide=>picture(slide?.image))?.image)||(brand.logo!==logo?picture(brand.logo):'');
 function useImage(container,source){
  if(!source||container.firstElementChild?.getAttribute('src')===source)return;
  const img=new Image();img.alt='';img.decoding='async';
  img.onload=()=>container.replaceChildren(img);
  img.src=source;
 }
 useImage(cover,image);useImage(badge,logo);
}
function marketPanel(store,{detail=false,saved=false}={}){
 const panel=element('article','market-card');
 panel.append(element('div','market-cover'));
 const badge=element('div','market-brand-icon',store.name.slice(0,1).toUpperCase());
 const copy=element('div','market-copy');
 if(store.business_type)copy.append(element('span','market-category',category(store)));
 copy.append(element(detail||saved?'h2':'h3','market-name',store.name));
 const subtitle=store.branding?.bannerSubtitle||store.branding?.headerSubtitle;
 if(detail&&store.branding?.bannerTitle&&store.branding.bannerTitle!==store.name)copy.append(element('p','market-tagline',store.branding.bannerTitle));
 if(subtitle)copy.append(element('p','market-description',subtitle));
 panel.append(badge,copy);applyBrand(panel,store);return panel;
}
let marketOffset=0,marketEpoch=0,marketQuery="",marketType="",marketStarted=false,activeCard=null;
const observed=new WeakMap();
const brandObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const entry of entries){if(!entry.isIntersecting)continue;brandObserver.unobserve(entry.target);void observed.get(entry.target)();}
},{rootMargin:'180px'}):null;
function makeMarketCard(item){
 const store={...item,api:window.BeelieveIdentity.serverApi()};
 let fetchBrand;
 function brand(){return fetchBrand??=new DoceAtelieAPI(store.api).identity(store.id).then(data=>{
  if(data.shop?.id===store.id){
   store.branding={...store.branding,...data.shop.branding};
   applyBrand(card,store);
   const copy=card.querySelector('.market-copy');
   const subtitle=store.branding.bannerSubtitle||store.branding.headerSubtitle;
   if(subtitle&&!copy.querySelector('.market-description'))copy.append(element('p','market-description',subtitle));
  }
 }).catch(()=>{fetchBrand=null;});}
 const card=marketPanel(store);
 const discover=iconAction('next','Conhecer '+store.name,()=>void showMarketDetail(store,card,brand));
 discover.classList.add('market-discover');
 discover.prepend(element('span','market-discover-label','Conhecer'));
 card.append(discover);
 if(brandObserver){observed.set(card,brand);brandObserver.observe(card);}else void brand();
 return card;
}
async function showMarketDetail(store,card,brand){
 const detail=$('marketplace-detail');
 activeCard=card;$('marketplace-list').hidden=true;detail.hidden=false;
 const back=iconAction('back','Voltar aos resultados',()=>{
  activeCard=null;detail.hidden=true;detail.replaceChildren();$('marketplace-list').hidden=false;
  card.querySelector('button')?.focus();
 });
 const panel=marketPanel(store,{detail:true}),controls=element('div','market-controls');
 const status=element('p','market-detail-status');status.setAttribute('role','status');
 const exists=()=>registry.list().some(saved=>stores.showcaseKey(saved)===stores.showcaseKey(store));
 const save=iconAction('save','Adicionar à minha vitrine',async()=>{
  save.disabled=true;
  try{
   const saved=await window.BeelieveIdentity.showcaseWrite(store,'PUT',{marketplace:true,existing:exists()});
   registry.update({...saved.item,branding:{...saved.item.branding,...store.branding},api:store.api});
   render();void refreshCards();
  }catch(error){status.textContent=error.message;}
  finally{update();}
 });
 const enter=iconAction('shop','Entrar em '+store.name,async()=>{
  enter.disabled=true;
  try{await open(store);}catch(error){status.textContent=error.message;enter.disabled=false;}
 });
 function update(){
  const saved=exists(),label=saved?'Na minha vitrine':'Adicionar à minha vitrine';
  save.replaceChildren(icon(saved?'check':'save'));save.title=label;save.setAttribute('aria-label',label);save.disabled=saved;
  enter.hidden=!saved;
  caption.textContent=saved?'Na minha vitrine · Toque no ícone da loja para entrar.':'Adicione à sua vitrine para acessar quando quiser.';
 }
 const caption=element('p','market-caption');
 controls.append(save,enter);update();
 panel.append(controls,caption,status);detail.replaceChildren(back,panel);back.focus();
 await brand();
 if(activeCard!==card||detail.hidden)return;
 const updated=marketPanel(store,{detail:true});
 panel.querySelector('.market-copy').replaceWith(updated.querySelector('.market-copy'));
 applyBrand(panel,store);
}
async function loadMarketplace(reset){
 const epoch=++marketEpoch,status=$('marketplace-status'),results=$('marketplace-results'),more=$('marketplace-more');
 if(reset){marketOffset=0;marketQuery=$("marketplace-query").value.trim();marketType=$("marketplace-type").value;for(const card of results.children)brandObserver?.unobserve(card);results.replaceChildren();}
 status.textContent='Carregando estabelecimentos…';more.hidden=true;
 try{
  const data=await window.BeelieveIdentity.marketplace(marketQuery,marketOffset,marketType);
  if(epoch!==marketEpoch)return;
  marketOffset+=data.items.length;
  results.append(...data.items.map(makeMarketCard));
  status.textContent=results.children.length?'':'Nenhum estabelecimento encontrado.';
  more.hidden=!data.more;
 }catch(error){if(epoch===marketEpoch){status.textContent=error.message;more.hidden=!marketOffset;}}
}
function marketRoute(){
 const previouslyShown=!$('marketplace-view').hidden;
 const shown=location.hash==='#marketplace-view';
 $('marketplace-view').hidden=!shown;$('showcase-page').hidden=shown;
 if(shown){
  $('marketplace-title').focus();
  if(!marketStarted){marketStarted=true;void loadMarketplace(true);}
 }else{
  activeCard=null;$('marketplace-detail').hidden=true;$('marketplace-detail').replaceChildren();$('marketplace-list').hidden=false;
  if(previouslyShown)$('marketplace').focus();
 }
}
for(const [id,name] of [['scan','scan'],['paste','link'],['marketplace','shop'],['marketplace-close','back'],['marketplace-submit','search'],['marketplace-more','more']])$(id).prepend(icon(name));
window.addEventListener('hashchange',marketRoute);marketRoute();
$('marketplace-search').onsubmit=event=>{event.preventDefault();void loadMarketplace(true);};
$('marketplace-type').onchange=()=>void loadMarketplace(true);
$('marketplace-more').onclick=()=>void loadMarketplace(false);
