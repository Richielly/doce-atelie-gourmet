/* Public store membership only. Administrative credentials never belong here. */
(function(root){
 'use strict';
 const ID=/^[a-zA-Z0-9-]{10,64}$/;
 function apiOrigin(value){
  const url=new URL(String(value).trim());
  if(url.username||url.password||url.search||url.hash||!/^\/*$/.test(url.pathname)||!(url.protocol==='https:'||(url.protocol==='http:'&&url.hostname==='localhost')))throw Error('Use o endereço HTTPS da API (ou http://localhost para testes), sem caminho.');
  return url.origin;
 }
 function parse(value,fallbackApi){
  let id='',api=fallbackApi;
  const raw=String(value).trim();
  if(ID.test(raw))id=raw;
  else {
   let url;try{url=new URL(raw);}catch{throw Error('QR Code da loja não reconhecido.');}
   if(url.protocol==='doceatelie:'&&url.hostname==='loja'){
    id=decodeURIComponent(url.pathname.replace(/^\//,''));api=url.searchParams.get('api')||api;
   }else if(url.protocol==='https:'||url.protocol==='http:'){
    if(url.username||url.password)throw Error('Link de loja inválido.');
    id=url.searchParams.get('loja')||url.searchParams.get('shop')||url.pathname.match(/^\/public\/shops\/([^/]+)\/?$/)?.[1]||'';
    api=url.searchParams.get('api')||url.origin;
   }
  }
  if(!ID.test(id))throw Error('QR Code da loja não reconhecido.');
  if(!api)throw Error('Este QR antigo contém somente o ID. Informe o endereço da API da loja.');
  return {id,api:apiOrigin(api)};
 }
 function key(store){return JSON.stringify([apiOrigin(store.api),store.id]);}
 function showcaseKey(store, canonicalApi=root?.ElumeServerRouting?.canonicalApi){
  const origin=apiOrigin(store.api);
  return key({...store,api:canonicalApi?.(origin)||origin});
 }
 function switchCustomerState(storage,stateKey,previous,customerId,identityId){
  if(previous.customerId===customerId&&(!previous.identityAccountId||previous.identityAccountId===identityId))return previous;
  if(previous.customerId)storage.setItem(stateKey+':previous:'+previous.customerId,JSON.stringify(previous));
  let restored;try{restored=JSON.parse(storage.getItem(stateKey+':previous:'+customerId)||'null');}catch{}
  return restored?.customerId===customerId&&(!restored.identityAccountId||restored.identityAccountId===identityId)?restored:{};
 }
 async function identify(store,role='customer'){
  if(root?.ElumeServerRouting)store=await root.ElumeServerRouting.resolve(store,role);
  if(/^[a-f0-9]{16}$/i.test(store.id)){
   const response=await root.fetch(store.api+'/public/shop-codes/'+encodeURIComponent(store.id),{cache:'no-store'}),data=await response.json();
   if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:'Loja não encontrada.');
   if(!ID.test(data.shop_id))throw Error('Identificação de loja inválida.');store={...store,id:data.shop_id};
   if(root?.ElumeServerRouting)store=await root.ElumeServerRouting.resolve(store,role);
  }
  return store;
 }
 function qr(store){if(!ID.test(store.id))throw Error('ID inválido');const url=new URL('/app',apiOrigin(root?.ElumeServerRouting?.publicApi(store.api)||store.api));url.searchParams.set('loja',store.id);return url.href;}
 function create(storage){
  const scoped=name=>{const id=root?.BeelieveIdentity?.accountId();return id?name+':identity:'+id:name;},STORE=()=>scoped('doce-saved-shops-v1'),ACTIVE=()=>scoped('doce-active-customer-shop-v1');
  const liveBrands=new Map();
  function compact(brand){const data={};for(const name of ['bannerColor','bannerTitle','bannerSubtitle','headerSubtitle','backgroundColor','bannerTextColor'])if(typeof brand[name]==='string')data[name]=brand[name].slice(0,350);for(const name of ['icon','logo'])if(typeof brand[name]==='string'&&brand[name].length<16000)data[name]=brand[name];const slide=brand.slides?.[0];if(slide?.image&&slide.image.length<16000)data.slides=[{image:slide.image}];return data;}
  function disk(store){return {...store,branding:compact(store.branding||{})};}
  function list(){try{return JSON.parse(storage.getItem(STORE())||'[]').filter(s=>{try{return s&&ID.test(s.id)&&apiOrigin(s.api)===s.api;}catch{return false;}}).map(s=>({...s,branding:liveBrands.get(key(s))||{...(root?.DoceBrandCache?.get(key(s))||{}),...(s.branding||{})}}));}catch{return [];}}
  function showcase(){
   const selected=active(), unique=new Map();
   for(const store of list()){
    const identity=showcaseKey(store),previous=unique.get(identity);
    if(!previous||(selected&&key(selected)===key(store)))unique.set(identity,store);
   }
   return [...unique.values()];
  }
  function update(store){const normalized={id:store.id,api:apiOrigin(store.api),name:String(store.name||list().find(s=>key(s)===key(store))?.name||store.id),branding:store.branding||{},color:store.color||'#805b10',available:store.available!==false};if(!ID.test(normalized.id))throw Error('ID inválido');liveBrands.set(key(normalized),normalized.branding);if(store.branding&&store.available!==false)void root?.DoceBrandCache?.put(key(normalized),normalized.branding);const all=list(),index=all.findIndex(s=>key(s)===key(normalized));if(index<0)all.push(normalized);else all[index]=normalized;storage.setItem(STORE(),JSON.stringify(all.map(disk)));return normalized;}
  function save(store){const normalized=update(store);storage.setItem(ACTIVE(),JSON.stringify(disk(normalized)));return normalized;}
  function remove(store){root?.BeelieveOffline?.removeStore(store);void root?.DoceBrandCache?.remove(key(store));storage.setItem(STORE(),JSON.stringify(list().filter(s=>key(s)!==key(store)).map(disk)));const selected=active();if(selected&&key(selected)===key(store))storage.removeItem(ACTIVE());}
  function active(){try{return JSON.parse(storage.getItem(ACTIVE())||'null');}catch{return null;}}
  function cart(store,value){const name=scoped('doce-cart:'+key(store));if(value!==undefined)storage.setItem(name,JSON.stringify(value));try{return JSON.parse(storage.getItem(name)||'{}');}catch{return {};}}
  function tracking(store,value){const name=scoped('doce-tracking:'+key(store));if(value!==undefined)storage.setItem(name,JSON.stringify(value));try{return JSON.parse(storage.getItem(name)||'null');}catch{return null;}}
  function migrateLegacy(){if(root?.BeelieveIdentity?.accountId()||list().length)return;const id=storage.getItem('doce-shop-id'),api=storage.getItem('doce-api-url');if(id&&api){try{save({...parse(id,api),name:'Loja já conectada'});}catch{}}}
  function replaceAddress(previous,verified){if(previous.id!==verified.id)throw Error('A loja verificada precisa ter o mesmo ID.');const all=list().filter(s=>key(s)!==key(previous));storage.setItem(STORE(),JSON.stringify(all.map(disk)));return save(verified);}
  return {list,showcase,save,update,remove,active,cart,tracking,migrateLegacy,replaceAddress};
 }
 const api={apiOrigin,parse,key,showcaseKey,qr,create,identify,switchCustomerState};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(root){root.DoceStores=api;api.registry=create(root.localStorage);}
})(typeof window!=='undefined'?window:null);
