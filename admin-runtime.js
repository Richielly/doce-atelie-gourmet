/* Configuration waits in the draft for Enviar alterações. Operation (order status, quotes, stock,
   pantry, production and order calendar) is confirmed or saved by the merchant and sent at once.
   Nothing pending is sent by opening, reloading or reconnecting. */
(()=>{
 'use strict';
 const term=(standard,clinical)=>sync.businessType==='clinic'?clinical:standard;
 if(window.DOCE_MODE!=='admin')return;
 const fields=['products','orders','settings','nextId','pantry','pantryEntries','pantryLots','pantryMovements','recipes','production','kits','kitPlans','kitAssemblies','allocations','loyalty','quotes','booking','branding','loyaltyAccounts','loyaltyVouchers'];
 // Fields the customer depends on in real time, or that record what already happened.
 const OPERATIONAL=['orders','pantry','pantryEntries','pantryLots','pantryMovements','production','kitPlans','kitAssemblies','allocations','booking','loyaltyAccounts','loyaltyVouchers'];
 const clone=value=>JSON.parse(JSON.stringify(value)),drafts=DoceTenants.create(localStorage);
 const published={config:'',ops:''};let publishing=Promise.resolve();
 const sync={businessType:'confectionery',productSales:true,store:null,token:'',expires:0,revision:0,dirty:false,running:false,error:'',sequence:0,operations:[],apiIds:new Map(),derivedChanges:false,unsent:false};
 let operationBusy=0,lastRead=0,readError=false,attentionFilter='all';
 let orderEpoch=0;
 let onlineOrders=[],activity={quotes:[],customers:[]},draftWrite=Promise.resolve();
 try{if(!localStorage.getItem('doce-legacy-snapshot-v1')&&localStorage.getItem('doce-atelier-v1'))localStorage.setItem('doce-legacy-snapshot-v1',localStorage.getItem('doce-atelier-v1'));}catch{/* The original legacy key is never modified by this runtime. */}
 const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
 // Servers before 0.23.0 refuse these fields: a shop without kits sends none and keeps working there.
 const KIT_FIELDS=['kits','kitPlans','kitAssemblies'],omitted=(src,k)=>KIT_FIELDS.includes(k)&&!(src[k]||[]).length;
 function snapshot(){const data=Object.fromEntries(fields.filter(k=>db[k]!==undefined&&!omitted(db,k)).map(k=>[k,clone(db[k])]));data.products=data.products.map(p=>({...p,...((p.apiId||sync.apiIds.get(p.id))?{apiId:p.apiId||sync.apiIds.get(p.id)}:{})}));return data;}
 const apiOf=p=>p.apiId||sync.apiIds.get(p.id);
 // Cost calculated from the recipe or kit sheet follows the pantry: it travels with the operation, not as a draft.
 const derived=p=>p.costSource==='recipe'||p.costSource==='kit';
 const quality=list=>list.filter(apiOf).flatMap(p=>[...(typeof p.inventoryCostConfigured==='boolean'?[[apiOf(p),'inventory',p.inventoryCostConfigured]]:[]),...(derived(p)&&typeof p.costConfigured==='boolean'?[[apiOf(p),'cost',p.costConfigured]]:[])]);
 function costDraftChanged(){
  const base=JSON.parse(published.config||'{}');
  if(JSON.stringify(base.recipes||[])!==JSON.stringify(db.recipes||[])||JSON.stringify(base.kits||[])!==JSON.stringify(db.kits||[]))return true;
  const locals=new Map(db.products.map(p=>[p.id,p]));return (base.products||[]).some(p=>{const local=locals.get(p.id);return local&&p.cost!==undefined&&(p.cost!==local.cost||p.costConfigured!==local.costConfigured);});
 }
 function part(src,operational){
  const out={};for(const k of fields)if(src[k]!==undefined&&!omitted(src,k)&&OPERATIONAL.includes(k)===operational&&k!=='products')out[k]=src[k];
  const list=src.products||[];
  if(operational){out.stock=list.filter(apiOf).map(p=>[apiOf(p),p.stock,p.inventoryCost]);out.quality=quality(list);out.costs=list.filter(p=>apiOf(p)&&derived(p)).map(p=>[apiOf(p),p.cost,p.costSource]);}
  else out.products=list.map(({stock,stockBase,inventoryCost,inventoryCostConfigured,...p})=>{if(derived(p)){delete p.cost;delete p.costSource;delete p.costConfigured;}return p;});
  return JSON.stringify(out);
 }
 function rebase(src){published.config=part(src,false);published.ops=part(src,true);}
 function baseline(data,shop){const t={...DoceTenants.blank(shop),...clone(data)};try{DocePantry.reconcile(t);}catch{}return t;}
 function configChanged(){return part(db,false)!==published.config;}
 function operationalChanged(){return part(db,true)!==published.ops;}
 function remember(){
  if(!sync.store)return Promise.resolve();
  const store=clone(sync.store),draft={data:snapshot(),revision:sync.revision,dirty:sync.dirty,unsent:sync.unsent,sequence:sync.sequence,operations:clone(sync.operations)};
  draftWrite=draftWrite.catch(()=>{}).then(()=>DoceAdminDrafts.save(store,draft));
  draftWrite.catch(()=>{sync.error='Não foi possível guardar o rascunho. Exporte uma cópia antes de sair.';banner();});
  return draftWrite;
 }
 function apply(data,shop){if(shop){sync.businessType=shop.business_type||'confectionery';document.documentElement.dataset.businessType=sync.businessType;}db={...DoceTenants.blank(shop),...clone(data),customer:{name:'',phone:'',address:'',notes:''}};for(const p of db.products)if(p.apiId)sync.apiIds.set(p.id,p.apiId);const beforeCosting=JSON.stringify(db);DocePantry.reconcile(db);sync.derivedChanges=JSON.stringify(db)!==beforeCosting;document.documentElement.style.setProperty('--p',db.settings.color||'#805b10');}
 function syncLabel(){return sync.running?'Enviando alterações…':sync.error?'Não enviado: '+sync.error:sync.dirty?'Configurações em rascunho neste aparelho. Envie para publicar.':'Configurações publicadas · revisão '+sync.revision+'. Pedidos, estoque e produção são enviados na hora.';}
 function failSync(error){sync.error=error.message;banner();notify(error.message,'error');}
 window.BeelieveOperationStatus=message=>sync.unsent?'Registro salvo só neste aparelho. Use Reenviar registros para enviá-lo.':message;
 function banner(){
  window.DoceAdminSync?.mount({dirty:!!admin&&sync.dirty,running:sync.running,onSend:send,onError:failSync});
  window.DoceAdminSync?.unsent?.({unsent:!!admin&&sync.unsent,running:sync.running,onRetry:retryUnsent});
  const status=document.getElementById('adminSyncStatus');if(status)status.textContent=syncLabel();
  const button=document.getElementById('adminConfigSend');if(button)button.disabled=sync.running||!sync.dirty;
  const reading=document.getElementById('merchant-read-status');if(reading)reading.textContent=operationBusy?'Enviando registro…':readError?'Não foi possível atualizar. Nova consulta automática em breve.':lastRead?'Dados consultados às '+new Date(lastRead).toLocaleTimeString('pt-BR'):'Atualização automática ativa';
 }
 window.reloadAdminStore=()=>reload().catch(failSync);
 window.publishAdminDraft=()=>send().catch(failSync);
 function salonUrl(page='dashboard'){const url=new URL('salon.html',document.baseURI);url.searchParams.set('shop',sync.store.id);url.searchParams.set('api',sync.store.api);url.searchParams.set('role','admin');url.searchParams.set('page',page);return url.href;}

 save=function(){
  if(!sync.store||!admin)return;
  sync.sequence++;
  const operational=operationalChanged();
  sync.dirty=sync.dirty||configChanged();
  // The device copy is written in the background: the screen is never locked for it.
  const pending=remember();banner();window.DoceNotify?.draft(sync.store,sync.dirty);
  if(operational){
   if(sync.unsent)notify('Salvo neste aparelho. Há registros ainda não enviados: toque em Reenviar registros para enviá-los.');
   else void publishNow([],'Registro enviado. Clientes e outros aparelhos já veem a atualização.').catch(failOperational);
  }
  return pending;
 };
 // Kits decide with the current sale balance; a difference not sent yet is kept.
 window.DoceKitSync={published:id=>{const p=db.products.find(p=>p.id===id);return !!(p&&(p.apiId||sync.apiIds.get(id)));},
  refreshStock:async()=>{const {products}=await request(prefix()+'/products');for(const p of db.products){const remote=products.find(x=>x.id===(p.apiId||sync.apiIds.get(p.id)));if(!remote)continue;p.stock=Number.isInteger(p.stockBase)?Math.max(0,p.stock+remote.stock-p.stockBase):remote.stock;p.stockBase=remote.stock;}}};
 function failOperational(error){
  // Kept on this device and in the draft: only Reenviar registros (confirmed) or Enviar alterações sends it.
  sync.unsent=true;remember();banner();
  notify(error.message+' O registro ficou salvo neste aparelho; toque em Reenviar registros para tentar de novo.','error');
 }
 async function retryUnsent(){
  if(!sync.unsent||sync.running)return;
  if(!await confirmAction('Reenviar registros?',['Estoque, despensa, produção e kits salvos só neste aparelho serão enviados agora.','Clientes e outros aparelhos passam a ver essas alterações.'],'Reenviar registros'))return;
  try{await publishNow([],'Registros enviados. Clientes e outros aparelhos já veem a atualização.',true);}
  catch(e){notify(e.message+' Os registros continuam salvos neste aparelho.','error');}
 }
 window.retryUnsentRecords=retryUnsent;
 /* Sends operation now: the published server copy plus this device's operational fields and
    the given order/quote operations. Configuration still waiting in the draft is not sent. */
 function publishNow(operations=[],done,retry=false){
  const send=()=>sync.lightOps===false?legacyPublish(operations,done,retry):lightPublish(operations,done,retry).catch(e=>{
   // Servers before 0.26.0 have no light route: fall back to the complete copy once and remember it.
   if(e.status===404&&e.detail==='Not Found'){sync.lightOps=false;return legacyPublish(operations,done,retry);}throw e;});
  operationBusy++;banner();
  const next=publishing.catch(()=>{}).then(send).finally(()=>{operationBusy--;banner();});publishing=next;return next;
 }
 // Records that failed before go only by Reenviar registros, never along with another confirmation.
 const withLocal=retry=>operationalChanged()&&(!sync.unsent||retry);
 /* Light path: only operational fields, the stock difference and calculated costs travel. Photos,
    catalog and identity stay on the server; the answer carries only what was saved. */
 async function lightPublish(operations,done,retry){
  const overlay=withLocal(retry),sequence=sync.sequence,body={revision:sync.revision,data:{},stock:[],costs:[],quality:[],operations},sent=new Map();
  if(overlay){
   const allowEstimates=!costDraftChanged();body.quality=quality(db.products).filter(line=>line[1]==='inventory'||allowEstimates);
   for(const k of OPERATIONAL)if(db[k]!==undefined&&!omitted(db,k))body.data[k]=db[k];
   for(const p of db.products){const id=apiOf(p);if(!id)continue;
    if(Number.isInteger(p.stockBase)&&Number.isInteger(p.stock)){body.stock.push([id,p.stock,p.stockBase,Number.isFinite(p.inventoryCost)?p.inventoryCost:null]);sent.set(id,p.stock);}
    if(allowEstimates&&derived(p)&&Number.isFinite(p.cost)&&p.cost>=0)body.costs.push([id,p.cost,p.costSource]);}
  }
  const endLoading=DoceLoading.begin();
  try{
   const result=await request(prefix()+'/workspace/operational','PUT',body);sync.lightOps=true;
   const untouched=sync.sequence===sequence,adopt=untouched&&(overlay||!sync.unsent);
   if(adopt)for(const k of OPERATIONAL)if(result.data[k]!==undefined)db[k]=result.data[k];
   // A change saved meanwhile, or kept unsent, keeps its own difference over the new server stock.
   for(const [id,stock] of result.stock){const p=db.products.find(x=>apiOf(x)===id);if(!p)continue;
    const base=sent.has(id)?sent.get(id):Number.isInteger(p.stockBase)?p.stockBase:p.stock;p.stock=Math.max(0,stock+(Number.isInteger(p.stock)?p.stock-base:0));p.stockBase=stock;}
   published.ops=adopt?part(db,true):untouched?published.ops:'';
   if(result.current)sync.revision=result.revision;
   if(overlay&&untouched)sync.unsent=false;
   remember();
   const painted=paintSavedStatus(operations,result);
   if(painted){
    if(done)notify(done);
    if(operations.some(op=>op.status==='Cancelado'))await live().then(()=>{if(tab==='deliveries')render()}).catch(()=>{});
   }else{
    if(operations.length)await live().catch(()=>{});
    if(window.BeelieveMerchantRefresh?.canRefresh(document))render();
    if(done)notify(done);
   }
   banner();
   return result;
  }finally{endLoading();}
 }
 async function legacyPublish(operations,done,retry){
  const remote=await request(prefix()+'/workspace');
  if(!remote.data)throw Error('Publique as configurações iniciais da loja com Enviar alterações antes de registrar a operação.');
  const current=(remote.admin_revision??remote.revision)<=sync.revision,payload=clone(remote.data),local=snapshot(),overlay=withLocal(retry);
  for(const k of ['orders','settings','branding','nextId'])if(payload[k]===undefined)payload[k]=clone(local[k]);
  if(overlay){
   if(!current)throw Error('Outro aparelho publicou alterações desta loja. Toque em Atualizar do servidor antes de registrar esta movimentação.');
   const allowEstimates=!costDraftChanged();
   for(const k of OPERATIONAL)if(local[k]!==undefined)payload[k]=clone(local[k]);
   for(const p of payload.products){const mine=local.products.find(x=>x.apiId===p.apiId);if(!mine)continue;if(Number.isInteger(mine.stockBase)){p.stock=mine.stock;p.stockBase=mine.stockBase;if(Number.isFinite(mine.inventoryCost))p.inventoryCost=mine.inventoryCost;if(typeof mine.inventoryCostConfigured==='boolean')p.inventoryCostConfigured=mine.inventoryCostConfigured;}if(allowEstimates&&derived(mine)){p.cost=mine.cost;p.costSource=mine.costSource;if(typeof mine.costConfigured==='boolean')p.costConfigured=mine.costConfigured;}}
  }
  const endLoading=DoceLoading.begin();
  try{
   const result=await request(prefix()+'/workspace','PUT',{revision:remote.revision,data:payload,operations});
   const adopt=overlay||!sync.unsent;
   if(adopt)for(const k of OPERATIONAL)if(result.data[k]!==undefined)db[k]=clone(result.data[k]);
   for(const p of db.products){const stored=result.data.products.find(x=>x.apiId===apiOf(p));if(stored&&adopt){p.stock=stored.stock;p.stockBase=stored.stockBase;}}
   if(adopt)published.ops=part(result.data,true);
   // The draft keeps its configuration; its base moves forward only if nobody else published meanwhile.
   if(current){sync.revision=result.revision;if(!sync.dirty)published.config=part(result.data,false);}
   if(overlay)sync.unsent=false;
   remember();
   const painted=paintSavedStatus(operations,result);
   if(painted){
    if(done)notify(done);
    if(operations.some(op=>op.status==='Cancelado'))await live().then(()=>{if(tab==='deliveries')render()}).catch(()=>{});
   }else{
    if(operations.length)await live().catch(()=>{});
    if(window.BeelieveMerchantRefresh?.canRefresh(document))render();
    if(done)notify(done);
   }
   banner();
   return result;
  }finally{endLoading();}
 }
 function confirmAction(title,lines,accept){
  return new Promise(resolve=>{
   const dialog=document.createElement('dialog');dialog.className='action-confirm';dialog.setAttribute('aria-label',title);
   const h=document.createElement('h2');h.textContent=title;
   const body=document.createElement('div');body.className='action-confirm-body';for(const line of lines){const p=document.createElement('p');p.textContent=line;body.append(p);}
   const actions=document.createElement('div');actions.className='action-confirm-actions';
   const back=document.createElement('button');back.type='button';back.className='btn';back.textContent='Cancelar';
   const ok=document.createElement('button');ok.type='button';ok.className='btn primary';ok.textContent=accept||'Confirmar e enviar';
   let settled=false;const finish=value=>{if(settled)return;settled=true;dialog.close();dialog.remove();resolve(value);};
   back.onclick=()=>finish(false);ok.onclick=()=>finish(true);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
   actions.append(back,ok);dialog.append(h,body,actions);document.body.append(dialog);dialog.showModal();back.focus();
  });
 }
 async function keys(){
  const database=await new Promise((resolve,reject)=>{const r=indexedDB.open('doce-atelie-admin-keys',1);r.onupgradeneeded=()=>r.result.createObjectStore('keys');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  try{return await new Promise((resolve,reject)=>{const tx=database.transaction('keys','readonly'),store=tx.objectStore('keys'),name='doce-admin-key-'+sync.store.id+'@'+sync.store.api;const privateKey=store.get(name),publicKey=store.get(name+'-public');tx.oncomplete=()=>resolve({privateKey:privateKey.result,publicKey:publicKey.result});tx.onerror=()=>reject(tx.error);});}finally{database.close();}
 }
 async function request(path,method='GET',body,auth=true){
  if(auth&&Date.now()>=sync.expires)await authenticate();
  let response;try{response=await fetch(sync.store.api+path,{method,cache:'no-store',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer '+sync.token}:{})},...(body?{body:JSON.stringify(body)}:{})});}catch{throw Object.assign(Error('Servidor indisponível. O rascunho foi preservado neste aparelho.'),{offline:method==='GET'});}
  const data=await response.json().catch(()=>({}));if(!response.ok){if([401,403].includes(response.status))window.BeelieveOffline?.revoke(sync.store,'merchant',sync.token);if(response.status===401)sync.expires=0;const error=Error(typeof data.detail==='string'?data.detail:'Não foi possível concluir a operação.');error.status=response.status;error.detail=data.detail;throw error;}return data;
 }
 function prefix(){return '/admin/shops/'+encodeURIComponent(sync.store.id);}
 window.adminApi={key:()=>DoceTenants.key(sync.store),name:()=>sync.store.name||db.settings.name,request:(path,method='GET',body)=>DoceLoading.run(()=>request(prefix()+path,method,body))};
 async function authenticate(){
  if(window.BeelieveAuth){const token=await BeelieveAuth.access(sync.store,'merchant');if(token){sync.token=token;sync.expires=BeelieveAuth.saved(sync.store,'merchant').expires;return;}}
  const pair=await keys();if(!pair.privateKey||!pair.publicKey)throw Error('Entre com seu usuário e senha em Acesso do lojista. No primeiro cadastro, use o convite do Master.');
  const base='/auth/shops/'+encodeURIComponent(sync.store.id),public_key=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
  const challenge=await request(base+'/challenge','POST',{public_key},false);
  const signature=hex(await crypto.subtle.sign('Ed25519',pair.privateKey,new TextEncoder().encode(challenge.nonce)));
  const session=await request(base+'/session','POST',{...challenge,signature},false);sync.token=session.access_token;sync.expires=Date.now()+session.expires_in_seconds*1000-10000;
 }
 function products(list){return list.map((p,i)=>({id:i+1,apiId:p.id,name:p.name,cat:'Produtos',desc:'',price:p.price_cents/100,cost:0,stock:p.stock,minQty:p.min_qty,qtyStep:p.increment,image:p.photo_url||'',emoji:'🛍️',active:p.enabled}));}
 async function allOrders(){const all=new Map();let offset=0;while(true){const page=await request(prefix()+'/orders?limit=100&offset='+offset);for(const order of page)all.set(order.id,order);if(page.length<100)break;offset+=100;}return [...all.values()];}
 async function live(){
  const store=sync.store,epoch=orderEpoch;
  const orders=await allOrders();
  if(store!==sync.store||epoch!==orderEpoch)return;
  onlineOrders=orders;
  window.BeelieveOffline?.capture(store,'merchant',sync.token,'orders',orders);
  const customers=await request(prefix()+'/customer-activity');
  if(store===sync.store&&epoch===orderEpoch)activity=customers;
 }
 function paintSavedStatus(operations,result){
  const op=operations.find(item=>item.kind==='order_status');
  if(!op)return false;
  orderEpoch++;
  const order=onlineOrders.find(o=>o.id===op.id);
  if(!order)return false;
  const value=result?.order_statuses?.[op.id]||Object.keys(labels).find(key=>labels[key]===op.status)||op.status;
  order.status=value;
  if(value==='entregue')order.details={...order.details,deliveryConfirmedByQR:false};
  if(value!=='entregue'&&order.details)delete order.details.completed_at;
  if(tab==='deliveries'&&!document.querySelector('dialog[open],#modalhost .modal')){
   const anchor=()=>Array.from(document.querySelectorAll('[data-online-order]')).find(el=>el.dataset.onlineOrder===op.id);
   const top=anchor()?.getBoundingClientRect().top;
   render();
   const card=anchor();
   if(card&&Number.isFinite(top))window.scrollBy(0,card.getBoundingClientRect().top-top);
   if(card){
    const stage=card.querySelector('.order-management-foot>span');
    stage?.setAttribute('role','status');
    stage?.setAttribute('tabindex','-1');
    stage?.focus({preventScroll:true});
   }
  }
  return true;
 }

 // Read-only polling is scoped to the current session. Recheck before adopting an answer:
 // an edit or publication may have started while its GET requests were in flight.
 window.BeelieveMerchantRefresh?.start({
  ready:()=>!!admin&&!!sync.store&&!sync.running&&!operationBusy&&!window.BeelieveOffline?.isOpen(),
  read:async()=>{
   const readEpoch=orderEpoch,store=sync.store,sequence=sync.sequence,revision=sync.revision;
   const [orders,customers,remote]=await Promise.all([allOrders(),request(prefix()+'/customer-activity'),!sync.dirty&&!sync.unsent?request(prefix()+'/workspace'):Promise.resolve(null)]);
   return {store,sequence,revision,orders,customers,remote,orderEpoch:readEpoch};
  },
  apply:async result=>{
   if(result.orderEpoch!==orderEpoch||result.store!==sync.store||result.sequence!==sync.sequence||result.revision!==sync.revision)return;
   const changed=JSON.stringify([onlineOrders,activity])!==JSON.stringify([result.orders,result.customers]);
   onlineOrders=result.orders;window.BeelieveOffline?.capture(sync.store,'merchant',sync.token,'orders',onlineOrders);activity=result.customers;lastRead=Date.now();readError=false;
   const adopt=result.remote?.data&&!sync.dirty&&!sync.unsent&&(result.remote.revision!==sync.revision||part(result.remote.data,true)!==published.ops||part(result.remote.data,false)!==published.config);
   if(adopt){apply(result.remote.data);sync.revision=result.remote.revision;rebase(db);await remember();}
   if(changed||adopt)render();else banner();
  },
  onError:error=>{
   readError=true;banner();
   if(sync.store&&admin&&!sync.running&&!operationBusy&&!sync.dirty&&!sync.unsent
      &&(error?.offline||error?.status>=500)&&window.BeelieveMerchantRefresh?.canRefresh(document))
    void window.BeelieveOffline?.show([sync.store.api,sync.store.id,'merchant']);
  }
 });
 window.openProductRecipe=id=>{
  const recipe=db.recipes.find(r=>r.product===id);editRecipe(recipe?.id,id);
 };
 // Servers before 0.20.0 have no plans: nothing is limited on the device.
 async function plan(){try{window.ElumePlan?.set(await request(prefix()+'/plan'));}catch{window.ElumePlan?.set(null);}}
 async function send(){
  if(!sync.dirty||sync.running)return;
  const sequence=sync.sequence,data=snapshot(),operations=clone(sync.operations);sync.running=true;sync.error='';banner();const endLoading=DoceLoading.begin();
  try{
   const result=await request(prefix()+'/workspace','PUT',{revision:sync.revision,data,operations});sync.revision=result.revision;
   if(sync.sequence===sequence){apply(result.data);rebase(db);sync.dirty=false;sync.unsent=false;sync.operations=[];}
   else{for(const product of db.products){const stored=result.data.products.find(p=>p.id===product.id);if(stored)product.apiId=stored.apiId;}sync.operations=sync.operations.filter(op=>!operations.some(sent=>sent.id===op.id&&sent.kind===op.kind&&JSON.stringify(sent)===JSON.stringify(op)));}
   remember();await live();render();notify('Alterações enviadas. A loja já está atualizada para os clientes.');
  }catch(e){sync.error=e.message;sync.dirty=true;remember();throw e;}
  finally{sync.running=false;banner();window.DoceNotify?.draft(sync.store,sync.dirty);endLoading();}
 }
 window.sendAdminChanges=send;
 async function reload(){
  if(sync.running)return;
  if((sync.dirty||sync.unsent)&&!confirm('Substituir o rascunho deste aparelho, inclusive registros não enviados, pela versão do servidor? Você pode exportar o rascunho antes.'))return;
  const endLoading=DoceLoading.begin();try{
  const remote=await request(prefix()+'/workspace'),catalog=await request(prefix()+'/products');sync.productSales=catalog.modules?.products!==false;
  apply(remote.data||DoceTenants.blank(catalog.shop,products(catalog.products)),catalog.shop);rebase(db);sync.revision=remote.revision;sync.operations=[];sync.dirty=false;sync.unsent=false;sync.error='';sync.sequence++;remember();await Promise.all([live(),plan()]);render();banner();
  }finally{endLoading();}
 }
 async function enter(importLocal=false){
  await window.BeelieveIdentity?.ready;
  if(sync.running)return;
  const endLoading=DoceLoading.begin();
  try{
   let store=DoceStores.parse(document.getElementById('panelShop').value,document.getElementById('panelApi').value);store=await DoceStores.identify(store,'admin');
   sync.store=store;window.BeelieveConnection?.mount(store.api);sync.token='';sync.expires=0;await authenticate();
   const remote=await request(prefix()+'/workspace'),catalog=await request(prefix()+'/products');sync.productSales=catalog.modules?.products!==false;
   const base=remote.data||DoceTenants.blank(catalog.shop,products(catalog.products));sync.apiIds=new Map(base.products.filter(p=>p.apiId).map(p=>[p.id,p.apiId]));
   let pending=await DoceAdminDrafts.load(store)||drafts.load(store);
   if(!pending&&window.BeelieveIdentity?.canMigrateDraft(store)){
    pending=await DoceAdminDrafts.loadLegacy(store);
    if(!pending){try{pending=JSON.parse(localStorage.getItem('doce-admin-draft-v2:'+JSON.stringify([store.api.replace(/\/+$/,''),store.id]))||'null');}catch{}}
   }
   if(!pending&&(!window.BeelieveIdentity||BeelieveIdentity.canMigrateDraft(store))){try{const old=JSON.parse(localStorage.getItem('doce-pending-workspace:'+store.api+':'+store.id)||'null');if(old)pending={...old,dirty:true,sequence:0,operations:[]};}catch{}}
   if(window.BeelieveIdentity?.canMigrateDraft(store)){if(pending)await DoceAdminDrafts.save(store,pending);BeelieveIdentity.finishDraftMigration(store);}
   rebase(baseline(base,catalog.shop));sync.unsent=false;
   const kept=!!(pending?.dirty||pending?.unsent);apply(kept?pending.data:base,catalog.shop);sync.revision=kept?pending.revision:remote.revision;sync.operations=kept?pending.operations||[]:[];sync.unsent=!!pending?.unsent;sync.dirty=!!pending?.dirty||(kept&&configChanged());sync.sequence=pending?.sequence||0;sync.error='';
   if(importLocal){
    const file=document.getElementById('panelBackup').files[0];let imported;
    if(file){if(file.size>32*1024*1024)throw Error('Backup excede 32 MB.');imported=JSON.parse(await file.text());}
    else imported=JSON.parse(localStorage.getItem('doce-legacy-snapshot-v1')||localStorage.getItem('doce-atelier-v1')||'{}');
    if(!imported.settings||!Array.isArray(imported.products))throw Error('Nenhum backup local compatível. Selecione o backup JSON do aplicativo.');
    if(!confirm('Preparar os dados locais de '+imported.settings.name+' como rascunho de '+catalog.shop.name+'? Nada será publicado até clicar em Enviar alterações.'))return;
    const current=clone(base);for(const field of fields)if(Object.hasOwn(imported,field))current[field]=clone(imported[field]);
    const existing=base.products||[],known=new Set(existing.map(p=>p.apiId));
    let next=Math.max(0,...current.products.map(p=>Number(p.id)||0))+1;
    for(const p of current.products)if(p.apiId&&!known.has(p.apiId))delete p.apiId;
    for(const p of existing)if(!current.products.some(local=>local.apiId===p.apiId))current.products.push({...p,id:next++});
    current.settings.name=catalog.shop.name;current.nextId=Math.max(next,Number(current.nextId)||1);apply(current,catalog.shop);sync.dirty=true;sync.sequence++;
   }
   window.BeelieveMerchantStores?.remember({...store,name:catalog.shop.name,business_type:catalog.shop.business_type});
   localStorage.setItem('doce-admin-last-store',JSON.stringify(store));
   // These compatibility values belong to the administration only; customers use a separate namespace.
   localStorage.setItem('doce-api-url',store.api);localStorage.setItem('doce-shop-id',store.id);
   admin=true;const section=new URLSearchParams(location.search).get('section');tab=['settings','branding'].includes(section)?section:['clinic','salon'].includes(sync.businessType)?'adminmenu':'dashboard';page='home';cart={};remember();await Promise.all([live(),plan()]);closeModal();render();banner();
   const notifyStore={...store,name:db.settings.name};
   const ctx=window.DoceNotify?.connect({store:notifyStore,role:'admin',request:(suffix,method,body)=>{if(sync.store?.id!==store.id||sync.store?.api!==store.api)throw Error('Abra a administração desta loja para atualizar seus avisos.');return request('/admin/shops/'+encodeURIComponent(store.id)+'/notifications'+suffix,method,body);}});
   if(ctx)ctx.navigate=async target=>{if(target.screen==='salon'){location.href=DoceNotificationCore.route(store,'admin',target,document.baseURI);return;}tab=DoceNotificationCore.pages.admin[target.screen]||'dashboard';if(tab==='deliveries'||tab==='booking')await live();render();if(target.order_id)onlineOrderDetails(target.order_id);else window.DoceNotify?.focusTarget(target);};
   window.DoceNotify?.draft(notifyStore,sync.dirty);
   const notificationParams=new URLSearchParams(location.search),notificationTab=notificationParams.get('notification_page');
   if(['deliveries','booking','stock','pantry','dashboard','campaigns','settings'].includes(notificationTab)){tab=notificationTab;render();if(notificationTab==='deliveries'&&notificationParams.get('notification_item'))onlineOrderDetails(notificationParams.get('notification_item'));else window.DoceNotify?.focusTarget({quote_id:notificationParams.get('notification_item')});}if(ctx)void window.DoceNotify.consume(ctx);

  }catch(e){
   if(!importLocal&&sync.store&&(e.status>=500||e.offline||navigator.onLine===false)&&![401,403,404].includes(e.status)
      &&await window.BeelieveOffline?.show([sync.store.api,sync.store.id,'merchant']))return;
   notify(e.message,'error');
  }finally{endLoading();}
 }
 window.openConnectedPanel=enter;
 window.loginConnectedPanel=async function(){try{const store=await DoceStores.identify(DoceStores.parse(document.getElementById('panelShop').value,document.getElementById('panelApi').value),'admin');BeelieveAuth.open({store,role:'merchant',refresh:()=>{localStorage.setItem('doce-admin-last-store',JSON.stringify(store));location.href='index.html?admin=1&entrar=1&shop='+encodeURIComponent(store.id)+'&api='+encodeURIComponent(store.api);}});}catch(e){notify(e.message,'error');}};
 openAccess=async function(){
  if(admin){await remember();if(window.BeelieveAuth?.saved(sync.store,'merchant')){await BeelieveAuth.logout({store:sync.store,role:'merchant',setToken:async()=>{admin=false;sync.token='';sync.expires=0;},refresh:()=>{location.href='minhas-lojas.html';}});return;}admin=false;sync.token='';sync.expires=0;banner();location.href='minhas-lojas.html';return;}
  let last;try{last=JSON.parse(localStorage.getItem('doce-admin-last-store')||'null');}catch{}
  const p=new URLSearchParams(location.search),store={api:p.get('api')||last?.api||((location.hostname!=='localhost'||location.port==='6001')?location.origin:''),id:p.get('shop')||last?.id||localStorage.getItem('doce-shop-id')||''};
  showModal('<h2>Administração da loja</h2><p>Somente o lojista configura este acesso. As alterações ficam como rascunho até serem enviadas.</p><label class="field">Servidor da loja<input id="panelApi" value="'+esc(store.api)+'" placeholder="https://servidor-da-loja.com"></label><p class="muted tiny">Conexão publicada pelo Master: '+esc(window.ElumeServerRouting?.currentApi(store.api)||store.api)+'</p><label class="field">ID ou link da loja<input id="panelShop" value="'+esc(store.id)+'"></label><label class="field">Backup anterior, se precisar importar<input id="panelBackup" type="file" accept=".json,application/json"></label><div class="stack"><button class="btn primary full" onclick="loginConnectedPanel()">Entrar com usuário e senha</button><button class="btn full" onclick="openConnectedPanel()">Continuar acesso salvo ou anterior</button><button class="btn full" onclick="openConnectedPanel(true)">Preparar dados locais como rascunho</button><button class="btn full" onclick="configureAdminDevice()">Usuário, senha e primeiro cadastro</button><a class="btn full" href="minhas-lojas.html">Voltar à vitrine</a></div>');
 };
 window.configureAdminDevice=function(){location.href='gestao-conectada.html?api='+encodeURIComponent(document.getElementById('panelApi').value)+'&shop='+encodeURIComponent(document.getElementById('panelShop').value);};
 const originalMenu=adminMenu;adminMenu=function(){
  if(!['clinic','salon'].includes(sync.businessType))return originalMenu().replace('>Ajustes<','>Configurações<').replace('>Agenda<','>Encomendas e orçamentos<');
  const pages=[['storeqr','QR do estabelecimento','qr-code'],['branding','Identidade','palette'],['bonuses','Benefícios','gift'],['settings','Configurações','settings'],...(sync.productSales?[['products','Produtos','package-check'],['stock','Estoque de produtos','clipboard-list'],['deliveries','Pedidos de produtos','workflow']]:[])];
  return '<div class="section"><h2>Outros recursos do '+term('salão', 'consultório')+'</h2></div><div class="bee-tile-grid"><button class="bee-action-tile" onclick="window.DoceNotify?.open()"><span>Mensagens</span><span class="bee-tile-icon" aria-hidden="true">✉</span></button><button class="bee-action-tile" onclick="window.BeelieveAppearance?.open()"><span>Aparência</span><span class="bee-tile-icon" aria-hidden="true">◐</span></button></div><div class="admin-menu-grid"><a class="admin-menu-tile" href="'+esc(salonUrl('setup'))+'"><span class="admin-menu-icon">'+flowSvg('chart')+'</span><span>'+term('Serviços', 'Consultas')+', equipe e funcionamento</span></a>'+pages.map(([id,label,icon])=>'<button class="admin-menu-tile" onclick="tab=\''+id+'\';render()"><span class="admin-menu-icon">'+flowSvg(icon)+'</span><span>'+label+'</span></button>').join('')+'</div>';
 };
 const originalRender=render;render=function(){
  document.getElementById('main')?.removeAttribute('data-user-edit');
  const isSalon=admin&&sync.store&&['clinic','salon'].includes(sync.businessType);
  if(isSalon&&!['adminmenu','storeqr','branding','bonuses','settings',...(sync.productSales?['products','stock','deliveries']:[])].includes(tab))tab='adminmenu';
  originalRender();
  document.getElementById('main').classList.toggle('merchant-settings-page',!!admin&&tab==='settings');
  if(admin&&sync.store&&tab==='settings'){const host=document.createElement('div');host.className='merchant-security-panel';(document.querySelector('.merchant-settings-grid')||document.getElementById('main')).append(host);void window.BeelieveAuth?.mount(host,{store:sync.store,role:'merchant',getToken:()=>sync.token,setToken:async token=>{sync.token=token;sync.expires=0;},refresh:()=>location.reload()});}
  if(admin&&sync.store&&tab==='settings'){const host=document.createElement('div');host.className='merchant-privacy-panel';host.id='salon-privacy';(document.querySelector('.merchant-settings-grid')||document.getElementById('main')).append(host);void window.ElumeAdminPrivacy?.mount(host,{store:sync.store,request:(path,method='GET',body)=>request('/admin/shops/'+sync.store.id+path,method,body)});}
  if(isSalon){const nav=document.getElementById('nav');nav.innerHTML=[['dashboard','chart','Meu painel'],['agenda','calendar','Agenda'],['setup','settings','Configurações'],['marketing','megaphone','Divulgação']].map(([page,icon,label])=>'<button class="'+(page==='setup'?'on':'')+'" onclick="openSalonOwnerPage(\''+page+'\')"><b>'+(window.ElumeSalonIcons?.svg(icon)||flowSvg(icon))+'</b><span>'+label+'</span></button>').join('');}
  if(admin){
   const main=document.getElementById('main'),bar=document.createElement('section');bar.className='merchant-workspace-bar';bar.setAttribute('aria-label','Atalhos de trabalho');
   const targets=isSalon?[]:[['deliveries','Atendimento'],['booking','Orçamentos e datas'],['products','Produtos e preços'],['stock','Estoque'],['pantry','Despensa'],['planner','Produção e fichas']];
   for(const [target,label] of targets){const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=label;button.setAttribute('aria-current',tab===target?'page':'false');button.onclick=()=>{tab=target;render();};bar.append(button);}
   if(sync.store&&window.BeelieveMerchantUI?.marketingButton){
    const shop=sync.store;
    if(window.BeeNearby)bar.append(window.BeeNearby.manager((method,body)=>{
     if(sync.store!==shop)throw Error('Reabra a loja atual.');
     return request('/admin/shops/'+encodeURIComponent(shop.id)+'/nearby',method,body);
    }));
    bar.append(window.BeelieveMerchantUI.marketingButton(method=>{
     if(sync.store!==shop)throw Error('Reabra a solicitação na loja atual.');
     return request('/admin/shops/'+encodeURIComponent(shop.id)+'/marketing-request',method,method==='POST'?{}:undefined);
    },db.settings.name));
   }
   const status=document.createElement('p');status.id='merchant-read-status';status.setAttribute('role','status');bar.append(status);main.prepend(bar);
  }
  if(isSalon&&tab==='settings'&&location.hash==='#salon-privacy'){document.getElementById('salon-privacy')?.scrollIntoView({block:'start'});const url=new URL(location.href);url.hash='';history.replaceState(null,'',url);}
  banner();window.ElumeArea?.show({role:'owner',name:db.settings.name,kind:sync.businessType});
  if(admin)window.BeelieveMerchantUI?.decorate(document.getElementById('main'));
  if(admin)window.BeelieveMerchantStores?.mount({store:sync.store,beforeSwitch:async()=>{if(sync.running)throw Error('Aguarde o envio em andamento.');await remember();return true;}});
 };
 const originalAdmin=renderAdmin;renderAdmin=function(){const salonOnly=['clinic','salon'].includes(sync.businessType)&&!sync.productSales;return originalAdmin().replace(/onclick="admin=false;page='home';render\(\)"/,'onclick="openAccess()"').replace('Modo demonstração · acesso não protegido','Configurações vão por Enviar alterações · '+(salonOnly?'agenda e atendimentos vão na hora':'pedidos e estoque vão na hora')).replace('Gestão da loja',['clinic','salon'].includes(sync.businessType)?term('Gestão do salão', 'Gestão do consultório'):'Gestão da loja');};
 window.openSalonOwnerPage=async page=>{
  if(sync.running){notify('Aguarde o envio em andamento.','error');return;}
  if(document.getElementById('main')?.dataset.userEdit){notify('Salve o formulário aberto antes de mudar de seção.','error');return;}
  try{await remember();location.href=salonUrl(page);}catch(error){failSync(error);}
 };
 document.addEventListener('click',event=>{
  if(!admin||!['clinic','salon'].includes(sync.businessType))return;
  const link=event.target.closest('a[data-owner-settings]');if(!link)return;
  event.preventDefault();if(sync.running||document.getElementById('main')?.dataset.userEdit){notify('Salve o formulário e aguarde o envio antes de mudar de seção.','error');return;}
  // Preserve the requested subsection, after saving this device's draft only.
  if(!sync.running&&!document.getElementById('main')?.dataset.userEdit)void remember().then(()=>{location.href=link.href;}).catch(failSync);
 });
 const originalSettings=adminSettings;adminSettings=function(){
  let html=originalSettings().replace('<h3>Dados de demonstração</h3>','<h3>Backup do rascunho</h3>').replace(/<button class="btn danger"[\s\S]*?<\/button>/,'').replace('Sem autenticação real. Qualquer pessoa com acesso ao código pode alterar os dados locais. Para produção, use API, autenticação e autorização de papéis no servidor.','Configurações ficam disponíveis para clientes após Enviar alterações. Pedidos, orçamentos, estoque e produção são enviados na hora.');
  html=html.replace('<div class="section"><h2>Configurações</h2></div>','').replace('<div class="panel"><form','<div class="panel merchant-store-settings"><h2>Dados da loja</h2><form');
  if(['clinic','salon'].includes(sync.businessType)&&!sync.productSales)html=html.replace(/<div class="two"><label class="field">Taxa de entrega[\s\S]*?<\/div><div class="field">Paletas/,'<div class="field">Paletas').replace(/<p class="muted tiny">\* Pedido mínimo[\s\S]*?<\/p>/,'');
  html=html.replace(/<div class="field">Paletas harmônicas[\s\S]*?<input type="color" name="color"[^>]*><\/label>/,'<button type="button" class="btn" onclick="tab=\'branding\';render()">Editar identidade visual</button>');
  const heading=['clinic','salon'].includes(sync.businessType)?'<div class="salon-settings-heading"><h1>Configurações do '+term('salão', 'consultório')+'</h1><p>Dados e acesso: nome, contato, Pix, conta e segurança.</p></div>'+(window.BeelieveSalonSettings?.render({store:{...sync.store,business_type:sync.businessType},baseURI:document.baseURI,current:'business'})||'')+'<p class="salon-settings-status">'+term('Serviços', 'Consultas')+', equipe e funcionamento ficam nas seções acima. Enviar alterações publica os ajustes salvos nesta seção.</p><button class="btn" onclick="tab=\'adminmenu\';render()">Outros recursos: QR, identidade e benefícios</button>':'<div class="merchant-page-heading"><div><h1>Configurações da loja</h1><p>Dados, acesso e publicação em um só lugar.</p></div></div>' ;
  return heading+'<div class="merchant-settings-grid"><div class="elume-platform-signature"><img src="elume-logo-horizontal.svg" alt="Beelieve" width="240" height="74"></div><div class="panel stack merchant-publish-panel"><h2>Publicação e rascunho</h2><p>Tipo: <strong>'+(['clinic','salon'].includes(sync.businessType)?term('Salão', 'Consultório'):'Doçaria')+'</strong> · definido no Master.</p><p id="adminSyncStatus" role="status">'+esc(syncLabel())+'</p><button id="adminConfigSend" class="btn primary full" onclick="publishAdminDraft()" '+(sync.running||!sync.dirty?'disabled':'')+'>Enviar alterações</button><button class="btn full" onclick="reloadAdminStore()">Atualizar do servidor</button><button class="btn full" onclick="exportData()">Exportar rascunho</button></div>'+html+window.BeelieveContact.panel()+'</div>';
 };
 getStoreId=function(){return sync.store?.id||'';};
 qrImageUrl=function(){if(!sync.store)throw Error('Entre na administração da loja.');const code=qrcode(0,'M');code.addData(DoceStores.qr(sync.store));code.make();return code.createDataURL(8,32);};
 const originalStoreQr=storeQr;storeQr=function(){return originalStoreQr().replace('QR demonstrativo vinculado ao armazenamento deste navegador. Não use para divulgação comercial definitiva: a versão multi-loja precisará gerar o QR a partir de um identificador permanente registrado no servidor.','Este QR identifica a loja no servidor. O cliente vê as configurações publicadas e a operação registrada.');};
 async function sendOperation(operation,title,lines,done,accept){
  if(sync.running||operationBusy)return;
  const store=sync.store;
  if(!await confirmAction(title,lines,accept))return;
  if(store!==sync.store||sync.running||operationBusy)return;
  const card=operation.kind==='order_status'?Array.from(document.querySelectorAll('[data-online-order]')).find(el=>el.dataset.onlineOrder===operation.id):null;
  const controls=card?Array.from(card.querySelectorAll('button:enabled')):[];
  if(card){
   card.setAttribute('aria-busy','true');
   controls.forEach(b=>b.disabled=true);
   const stage=card.querySelector('.order-management-foot>span');if(stage)stage.textContent='Atualizando pedido…';
  }
  try{await publishNow([operation],done);}
  catch(e){
   if(store!==sync.store)return;
   let read=false;
   try{await live();read=true}catch{}
   render();
   notify(e.message+(read?' Confira a etapa exibida.':' Não foi possível conferir a etapa. Atualize os pedidos antes de tentar novamente.'),'error');
  }finally{
   if(card?.isConnected){
    controls.forEach(b=>b.disabled=false);
    card.removeAttribute('aria-busy');
    const order=onlineOrders.find(o=>o.id===operation.id);
    const stage=card.querySelector('.order-management-foot>span');if(order&&stage)stage.textContent=labels[order.status]||order.status;
   }
  }
 }
 // Made-to-order items have their own production; they do not enter the demand over the sale balance.
 window.getProductionOrders=()=>onlineOrders.map(o=>({id:o.id,status:labels[o.status]||o.status,items:o.items.filter(i=>!i.made_to_order).map(i=>({id:db.products.find(p=>p.apiId===i.product_id)?.id,qty:i.qty}))}));
 const reservedFor=(orderId,productId)=>window.DocePantry?.orderProduced(db,orderId,productId)||0;
 const hasReserved=id=>(db.production||[]).some(r=>r.orderId===id&&!r.released&&r.reservedUnits>0);
 function madeItems(o){return o.items.filter(i=>i.made_to_order).map(i=>{const p=db.products.find(p=>p.apiId===i.product_id),taken=i.stock_taken||0,made=p?reservedFor(o.id,p.id):0;return {id:p?.id,apiId:i.product_id,name:i.name,qty:i.qty,taken,made,need:Math.max(0,i.qty-taken-made),stock:p?.stock||0};});}
 window.getMadeToOrder=()=>onlineOrders.filter(o=>o.items.some(i=>i.made_to_order)&&(o.status==='cancelado'?hasReserved(o.id):o.status!=='entregue')).map(o=>({id:o.id,customer:o.details?.customer?.name||'Cliente',date:o.details?.scheduledDate,cancelled:o.status==='cancelado',items:madeItems(o)})).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 window.takeOrderStock=function(id){
  const order=onlineOrders.find(o=>o.id===id);if(!order)return;
  const items=madeItems(order).filter(i=>i.need>0);
  if(!items.some(i=>i.stock>0))return notify('Não há estoque de venda destes produtos para usar nesta encomenda.');
  window.orderStockSubmit=event=>{
   event.preventDefault();const f=new FormData(event.target),chosen=items.map(i=>({i,qty:Number(f.get('q'+i.id)||0)})).filter(x=>x.qty>0);
   if(!chosen.length)return notify('Informe ao menos uma quantidade.');
   if(chosen.some(x=>!Number.isInteger(x.qty)||x.qty>Math.min(x.i.need,x.i.stock)))return notify('Quantidade acima do estoque ou do que a encomenda precisa.');
   closeModal();
   void sendOperation({kind:'order_stock',id,expected:order.status,items:chosen.map(x=>({product_id:x.i.apiId,qty:x.qty}))},'Usar estoque de venda nesta encomenda?',['Encomenda #'+id.slice(0,6)+' · '+(order.details?.customer?.name||'Cliente'),...chosen.map(x=>x.qty+'× '+x.i.name+' saem do estoque de venda'),'Essas unidades deixam de aparecer para os clientes da vitrine na hora.'],'Estoque separado para a encomenda.','Usar do estoque');
  };
  showModal('<h2>Usar do estoque de venda</h2><p class="muted">Por padrão a encomenda é uma produção nova. Aqui você escolhe atender parte dela com o que já está pronto para venda.</p><form class="stack" onsubmit="orderStockSubmit(event)">'+items.map(i=>'<label class="field">'+esc(i.name)+' · falta '+i.need+' · em estoque '+i.stock+'<input name="q'+i.id+'" type="number" inputmode="numeric" min="0" max="'+Math.min(i.need,i.stock)+'" step="1" value="0" '+(i.stock?'':'disabled')+'></label>').join('')+'<button class="btn primary full">Revisar e confirmar</button><button type="button" class="btn full" onclick="closeModal()">Voltar</button></form>');
 };
 const labels={recebido:'Recebido',preparo:'Em preparo',pronto:'Pronto',saiu_para_entrega:'Saiu para entrega',entregue:'Entregue',cancelado:'Cancelado'};
 function onlineFlow(o){
  const current=labels[o.status]||o.status,steps=flowConfig(o.details?.method||'Retirada'),done=['Entregue','Concluído'].includes(current);
  let index=steps.indexOf(current);if(done)index=steps.length-1;
  return '<div class="order-flow" role="group" aria-label="Etapas do pedido">'+steps.map((s,i)=>{const next=current!=='Cancelado'&&!done&&i===index+1,label=flowLabel(s);
   return '<div class="order-flow-step '+(i<index||done&&i===index?'flow-done':i===index?'flow-current':'flow-next')+'"><button type="button" '+(next?'onclick="advanceOnlineOrder('+esc(JSON.stringify(o.id))+','+i+')" title="Avançar para '+esc(label)+'" aria-label="Avançar para '+esc(label)+'"':'disabled title="'+esc(label)+'" aria-label="'+esc(label)+'"')+'>'+flowSvg(allFlowSteps()[s]?.[0])+'</button><small>'+esc(label)+'</small></div>';}).join('')+'</div>';
 }
 function onlineCard(o){
  const d=o.details||{},current=labels[o.status]||o.status,open=!['Entregue','Concluído','Cancelado'].includes(current);
  const made=open?madeItems(o):[],preorder=!!(d.quoteId||d.madeToOrder),need=made.some(i=>i.need>0);
  const progress=made.length?'<div class="order-need">'+made.map(i=>'<p>'+esc(i.name)+': produzido '+i.made+' · do estoque '+i.taken+' · <b>'+(i.need?'falta '+i.need+' un':'completo')+'</b></p>').join('')+(need?'<span class="order-actions">'+(!['clinic','salon'].includes(sync.businessType)?'<button class="btn" onclick="tab=\'planner\';render()">Produzir encomenda</button>':'')+'<button class="btn" onclick="takeOrderStock('+esc(JSON.stringify(o.id))+')">Usar do estoque</button></span>':'')+'</div>':'';
  const steps=flowConfig(d.method||'Retirada'),previous=steps.indexOf(current)-1;
  const qrAction=d.deliveryConfirmedByQR?'<small role="status">Recebimento confirmado pelo cliente via QR · definitivo</small>':current==='Entregue'?'<small>Entrega manual</small>':current!=='Cancelado'&&steps.indexOf(current)===steps.length-2?'<button type="button" class="btn" onclick="showDeliveryQR('+esc(JSON.stringify(o.id))+')">Mostrar QR da loja</button>':'';
  const undo=previous>=0&&!d.deliveryConfirmedByQR&&current!=='Cancelado'?'<button type="button" class="btn order-step-back" onclick="backOnlineOrder('+esc(JSON.stringify(o.id))+','+previous+')" aria-label="Voltar uma etapa no pedido '+esc(o.id.slice(0,6))+'">↶ Voltar uma etapa</button>':'';
  return '<article data-online-order="'+esc(o.id)+'" class="panel order-management-card kind-card '+(preorder?'kind-preorder':'kind-order')+'"><div class="order-management-head"><div><span class="kind-chip">'+(preorder?'Encomenda':'Pedido')+'</span><strong>#'+esc(o.id.slice(0,6))+' · '+esc(d.customer?.name||'Cliente')+'</strong><small>'+esc(d.method||'Retirada')+(d.scheduledDate?' · '+esc(new Date(d.scheduledDate+'T12:00:00').toLocaleDateString('pt-BR')):'')+'</small></div><b>'+money(o.total_cents/100)+'</b></div><p>'+o.items.map(i=>i.qty+'× '+esc(i.name)).join(', ')+'</p>'+(current==='Cancelado'?'<p class="order-cancelled">Pedido cancelado</p>':onlineFlow(o))+progress+'<div class="order-management-foot"><span>'+esc(current)+(d.customerOnWay?' · Cliente a caminho':'')+'</span><span class="order-actions">'+qrAction+undo+'<button class="btn" onclick="onlineOrderDetails('+esc(JSON.stringify(o.id))+')">Detalhes</button>'+(current!=='Cancelado'?'<button class="btn" onclick="attachOrderPhoto('+esc(JSON.stringify(o.id))+')">📷 '+(d.readyPhoto?'Trocar foto':'Foto do pedido')+'</button>':'')+(d.readyPhoto?'<button class="btn" onclick="viewOrderPhoto('+esc(JSON.stringify(o.id))+')">Ver foto</button>':'')+''+(open?'<button class="btn danger" onclick="cancelOnlineOrder('+esc(JSON.stringify(o.id))+')">Cancelar pedido</button>':'')+'</span></div></article>';
 }
 window.showAttention=filter=>{attentionFilter=filter;tab='deliveries';render();};
 function attentionTabs(){return '<div class="section"><h2>Atendimento</h2></div><div class="merchant-attention" role="group" aria-label="Tipo de atendimento">'+[['all','Todos'],['order','Pedidos'],['preorder','Encomendas'],['quote','Orçamentos e datas']].map(([id,label])=>'<button type="button" class="btn" aria-pressed="'+(attentionFilter===id)+'" onclick="showAttention(\''+id+'\')">'+label+'</button>').join('')+'</div>';}
 const originalOrders=adminOrders;adminOrders=function(){
  const navigation=attentionTabs();if(attentionFilter==='quote')return navigation+adminBooking();
  const visibleOrders=onlineOrders.filter(o=>attentionFilter==='all'||(!!(o.details?.quoteId||o.details?.madeToOrder)===(attentionFilter==='preorder')));
  const open=visibleOrders.filter(o=>!['entregue','cancelado'].includes(o.status));
  return navigation+'<div class="section"><h2>Pedidos dos clientes</h2><button class="btn" onclick="refreshOnlineOrders()">Atualizar pedidos</button></div><div class="order-stats"><div><strong>'+open.length+'</strong><small>Na fila</small></div><div><strong>'+open.filter(o=>o.status==='preparo').length+'</strong><small>Em preparo</small></div><div><strong>'+open.filter(o=>o.status==='pronto').length+'</strong><small>Prontos</small></div></div><p class="muted tiny">Toque na próxima etapa para avançar ou use Voltar uma etapa para corrigir. Confira o pedido antes de confirmar. O cliente recebe a atualização na hora.</p>'+(visibleOrders.map(onlineCard).join('')||'<div class="empty">Nenhum pedido de cliente ainda.</div>')+(attentionFilter==='all'&&db.orders.length?originalOrders():'');
 };
 function orderLines(o,from,to){const d=o.details||{};return ['Pedido #'+o.id.slice(0,6)+' · '+(d.customer?.name||'Cliente'),o.items.map(i=>i.qty+'× '+i.name).join(', '),'Etapa atual: '+from,'Nova etapa: '+to];}
 window.showDeliveryQR=function(id){
  const order=onlineOrders.find(o=>o.id===id),store=sync.store;
  if(!order||!store)return;
  const expected=order.status;
  showModal('<h2>QR da loja</h2><strong>'+esc(orderLines(order,'','')[0])+' · '+money(order.total_cents/100)+'</strong><p>O cliente abre Meus pedidos, escolhe o pedido e toca em Confirmar recebimento por QR Code.</p><img style="display:block;width:100%;max-width:300px;margin:auto" alt="QR Code da loja" src="'+esc(qrImageUrl())+'"><p role="status" id="receipt-watch">Aguardando confirmação do cliente. A leitura confirmada é definitiva.</p><button type="button" class="btn" onclick="closeModal()">Fechar</button>');
  const message=document.getElementById('receipt-watch');
  const watching=()=>message?.isConnected&&store===sync.store;
  async function watch(){
   if(!watching())return;
   if(!document.hidden){
    try{
     const result=await request(prefix()+'/orders/'+encodeURIComponent(id)+'/receipt');
     if(!watching())return;
     if(result.status!==expected||result.qr){
      closeModal();
      order.details={...order.details,deliveryConfirmedByQR:result.qr};
      order.status=result.status;
      orderEpoch++;
      if(tab==='deliveries')render();
      notify(result.qr?'Pedido #'+id.slice(0,6)+' confirmado pelo cliente via QR Code.':'Etapa alterada em outro aparelho. Confira o pedido.');
      return;
     }
     message.textContent='Aguardando confirmação do cliente. A confirmação é definitiva.';
    }catch(e){if(watching())message.textContent='Sem confirmação da loja. Verifique a conexão.'}
   }
   if(watching())setTimeout(watch,4000);
  }
  setTimeout(watch,2000);
 };
 window.backOnlineOrder=function(id,index){
  const order=onlineOrders.find(o=>o.id===id);if(!order)return;
  const current=labels[order.status]||order.status,steps=flowConfig(order.details?.method||'Retirada');
  if(order.details?.deliveryConfirmedByQR)return notify('Recebimento definitivo confirmado pelo cliente.');
  if(current==='Cancelado'||index<0||index!==steps.indexOf(current)-1)return notify('Confira a etapa atual antes de voltar.');
  const previous=steps[index],lines=orderLines(order,flowLabel(current),flowLabel(previous));
  if(current==='Entregue')lines.push('O pedido será reaberto. Confira os benefícios e o pagamento com o cliente. O estoque continua reservado.');
  lines.push('O cliente verá a correção no pedido.');
  void sendOperation({kind:'order_status',id,expected:order.status,status:previous,back:true},'Voltar uma etapa?',lines,'Pedido #'+id.slice(0,6)+' corrigido para '+flowLabel(previous)+'.','Confirmar retorno');
 };
 window.advanceOnlineOrder=function(id,index){
  const order=onlineOrders.find(o=>o.id===id);if(!order)return;
  const current=labels[order.status]||order.status,steps=flowConfig(order.details?.method||'Retirada');
  if(index!==steps.indexOf(current)+1)return notify('Avance uma etapa de cada vez.');
  const next=steps[index];
  if(!next||current==='Cancelado'||current==='Entregue')return;
  if(next==='Entregue'){
   void sendOperation({kind:'order_status',id,expected:order.status,status:next},'Confirmar entrega manual?',[
    ...orderLines(order,flowLabel(current),flowLabel(next)),'Para o cliente confirmar no celular, cancele e escolha Mostrar QR da loja. Esta ação conclui a entrega manualmente.'
   ],'Entrega manual confirmada.','Confirmar entrega manual');
   return;
  }
  void sendOperation({kind:'order_status',id,expected:order.status,status:next},'Confirmar nova etapa',[...orderLines(order,flowLabel(current),flowLabel(next)),'O cliente verá a nova etapa assim que você confirmar.'],'Pedido atualizado. O cliente já vê: '+flowLabel(next)+'.');
 };
 window.cancelOnlineOrder=function(id){
  const order=onlineOrders.find(o=>o.id===id);if(!order)return;
  void sendOperation({kind:'order_status',id,expected:order.status,status:'Cancelado'},'Cancelar este pedido?',[...orderLines(order,labels[order.status]||order.status,'Cancelado'),order.items.some(i=>i.made_to_order)?'Volta ao estoque só o que foi retirado dele; a produção feita para a encomenda pode ser enviada ao estoque em Produção. O cliente é avisado. Não é possível desfazer.':'Os itens voltam ao estoque e o cliente é avisado. Não é possível desfazer.'],'Pedido cancelado e cliente avisado.','Cancelar pedido');
 };
 window.stageOrderStatus=function(id,status){
  const order=onlineOrders.find(o=>o.id===id);if(!order)return;
  if(status==='Cancelado')return window.cancelOnlineOrder(id);
  const index=flowConfig(order.details?.method||'Retirada').indexOf(status);if(index>=0)window.advanceOnlineOrder(id,index);
 };
 window.setOnlineOrderStatus=window.stageOrderStatus;
 window.onlineOrderDetails=function(id){const order=onlineOrders.find(o=>o.id===id);if(!order)return;const d=order.details||{};showModal('<h2>Pedido #'+esc(id.slice(0,8))+'</h2><p><b>'+esc(d.customer?.name||'Cliente')+'</b></p><p>WhatsApp: '+esc(d.customer?.phone||'Não informado')+'</p><p>'+esc(d.method||'Retirada')+' · '+esc(d.address||'Retirada na loja')+'</p><p>Observações: '+esc(d.notes||'Nenhuma')+'</p><p>Pagamento: '+esc(d.payment||'A combinar')+' · '+esc(d.paymentStatus||'Não confirmado')+'</p>'+(d.scheduledDate?'<p>Agendado: '+esc(d.scheduledDate)+'</p>':'')+(d.voucherCode?'<p>Voucher: '+esc(d.voucherCode)+'</p>':'')+'<p>'+money(order.total_cents/100)+'</p><button class="btn full" onclick="closeModal()">Fechar</button>');};
 // The photo goes to the customer at once (operational), after the shop confirms it.
 window.attachOrderPhoto=function(id){
  const order=onlineOrders.find(o=>o.id===id);if(!order||sync.running)return;
  const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.setAttribute('capture','environment');
  input.onchange=async()=>{
   try{
    const file=input.files?.[0];if(!file)return;
    const image=await DoceImages.prepare(file,{maxSide:1280,maxBytes:450000});
    if(!await confirmAction('Enviar foto ao cliente?',['Pedido #'+id.slice(0,6)+' · '+(order.details?.customer?.name||'Cliente'),'O cliente recebe um aviso e vê a foto no acompanhamento do pedido.'+(order.details?.readyPhoto?' A foto anterior será substituída.':'')],'Enviar foto'))return;
    await DoceLoading.run(()=>request(prefix()+'/orders/'+encodeURIComponent(id)+'/photo','POST',{photo:image.src}));
    await live();render();notify('Foto enviada. O cliente já pode ver no pedido.');
   }catch(e){notify(e.message,'error');}
  };
  input.click();
 };
 window.viewOrderPhoto=async function(id){
  try{
   if(Date.now()>=sync.expires)await authenticate();
   const response=await fetch(sync.store.api+prefix()+'/orders/'+encodeURIComponent(id)+'/photo',{cache:'no-store',headers:{Authorization:'Bearer '+sync.token}});
   if(!response.ok)throw Error('Foto indisponível.');
   const url=URL.createObjectURL(await response.blob());
   showModal('<h2>Foto do pedido #'+esc(id.slice(0,6))+'</h2><figure class="order-photo"><img src="'+url+'" alt="Foto enviada ao cliente"></figure><button class="btn full" onclick="closeModal()">Fechar</button>');
  }catch(e){notify(e.message,'error');}
 };
 window.refreshOnlineOrders=async()=>{try{await live();render();}catch(e){notify(e.message,'error');}};
 const originalBooking=adminBooking;adminBooking=function(){return '<div class="panel"><h2>Orçamentos recebidos</h2><button class="btn" onclick="refreshOnlineOrders()">Atualizar solicitações</button>'+activity.quotes.map(q=>{const pending=sync.operations.find(op=>op.kind==='quote'&&op.id===q.id);return '<article class="panel kind-card kind-quote" data-quote-id="'+esc(q.id)+'"><b><span class="kind-chip">Orçamento</span>'+esc(q.customer?.name||'Cliente')+' · '+esc(q.status)+'</b><p>'+esc(q.date)+' · '+q.items.map(i=>i.qty+' × '+esc(i.name)).join(', ')+'</p><p>'+money(q.subtotal+q.fee)+'</p>'+(pending?'<p>Alteração antiga ainda no rascunho deste aparelho. Use Enviar alterações para concluí-la.</p>':'')+(['Solicitado','Aguardando cliente'].includes(q.status)?'<form class="stack" onsubmit="stageQuote(event,'+esc(JSON.stringify(q.id))+')"><label class="field">Data<input name="date" type="date" required value="'+esc(q.date)+'"></label><label class="field">Produtos (R$)<input name="subtotal" type="number" min="0" step="0.01" required value="'+q.subtotal+'"></label><label class="field">Entrega (R$)<input name="fee" type="number" min="0" step="0.01" required value="'+q.fee+'"></label><button class="btn primary">Enviar proposta</button><button type="button" class="btn" onclick="rejectRemoteQuote('+esc(JSON.stringify(q.id))+')">Recusar orçamento</button></form>':'')+'</article>';}).join('')+'</div>'+originalBooking();};
 window.stageQuote=function(event,id){
  event.preventDefault();const quote=activity.quotes.find(q=>q.id===id),f=new FormData(event.target);if(!quote)return;
  const date=String(f.get('date')),subtotal=Number(f.get('subtotal')),fee=Number(f.get('fee'));
  void sendOperation({kind:'quote',id,revision:quote.revision,decision:'propose',date,subtotal,fee},'Enviar proposta ao cliente?',[(quote.customer?.name||'Cliente')+' · '+quote.items.map(i=>i.qty+'× '+i.name).join(', '),'Data: '+new Date(date+'T12:00:00').toLocaleDateString('pt-BR'),'Produtos: '+money(subtotal)+' · Entrega: '+money(fee)+' · Total: '+money(subtotal+fee),'O cliente recebe a proposta na hora e precisa aceitar para virar pedido.'],'Proposta enviada ao cliente.','Enviar proposta');
 };
 window.rejectRemoteQuote=function(id){const quote=activity.quotes.find(q=>q.id===id);if(quote)void sendOperation({kind:'quote',id,revision:quote.revision,decision:'reject'},'Recusar este orçamento?',[(quote.customer?.name||'Cliente')+' · '+quote.items.map(i=>i.qty+'× '+i.name).join(', '),'O cliente é avisado da recusa na hora. Não é possível desfazer.'],'Orçamento recusado e cliente avisado.','Recusar orçamento');};
 const originalBonuses=adminBonuses;adminBonuses=function(){return originalBonuses().replace('Atenção: esta demonstração usa armazenamento local. Para impedir fraude e sincronizar entre aparelhos, a validação deverá ocorrer no servidor.','Os benefícios de clientes são validados no servidor e separados por loja.')+'<div class="panel"><h3>Clientes e benefícios desta loja</h3><button class="btn" onclick="refreshOnlineOrders()">Atualizar benefícios</button>'+activity.customers.map(c=>'<p>'+esc(c.profile.name||'Cliente')+' · '+c.benefits.earned+' carimbos · '+c.vouchers.length+' vouchers</p>').join('')+'</div>';};
 let managementReport=null;
 window.exportManagementReport=async()=>{
  if(!admin||!managementReport||managementReport.shop!==sync.store?.id||window.ElumePlan&&!ElumePlan.included('management'))return;
  const M=window.BeelieveManagement;try{const result=await M?.download(M.confectioneryReport(managementReport.model,{shop:db.settings.name,dirty:sync.dirty}),'docaria-gerencial-'+managementReport.model.today+'.csv');if(result?.saved)notify('Relatório salvo no destino escolhido.');}catch(error){notify(error.message,'error');}
 };
 const originalDashboard=adminDashboard;adminDashboard=function(){
  const oldOrders=db.orders,oldVouchers=db.loyaltyVouchers;
  const projected=onlineOrders.map(o=>{const d=o.details||{};return {id:o.id,created:o.created_at,customer:d.customer?.name||'Cliente',phone:d.customer?.phone||'',method:d.method||'Retirada',status:labels[o.status]||o.status,scheduledDate:d.scheduledDate,subtotal:(d.subtotal_cents??(o.total_cents-(d.fee_cents||0)))/100,fee:(d.fee_cents||0)/100,items:o.items.map(i=>{const p=db.products.find(p=>p.apiId===i.product_id);return {id:p?.id||i.product_id,name:i.name,qty:i.qty,price:i.unit_price??i.unit_price_cents/100,cost:i.unit_cost!==undefined?i.unit_cost:i.cost_cents!==undefined?i.cost_cents/100:0,costRecorded:(i.unit_cost!==undefined||i.cost_cents!==undefined)&&((i.unit_cost??i.cost_cents/100)>0||i.cost_configured===true),costSource:i.cost_source||null};})};});
  db.orders=[...oldOrders.filter(o=>!projected.some(p=>p.id===o.id)),...projected];db.loyaltyVouchers=[...oldVouchers,...activity.customers.flatMap(c=>c.vouchers)];
  try{
   let html=originalDashboard().replace('Dados demonstrativos deste navegador.','Pedidos publicados no servidor e registros do rascunho desta loja.');
   managementReport=null;
   if(window.BeelieveManagement&&(!window.ElumePlan||ElumePlan.included('management'))){
    const model=BeelieveManagement.confectionery({orders:db.orders,products:db.products,pantry:db.pantry,lots:db.pantryLots,quotes:activity.quotes,days:dashboardPeriod});
    managementReport={shop:sync.store?.id,model};
    html=html.replace('<div class="business-kpis">',BeelieveManagement.confectioneryView(model)+'<div class="business-kpis">');
   }
   return html;
  }finally{db.orders=oldOrders;db.loyaltyVouchers=oldVouchers;}
 };
 document.documentElement.dataset.loading='false';
 db={...DoceTenants.blank(),customer:{name:'',phone:'',address:'',notes:''}};render();openAccess();
 // Arriving from the access page, where the merchant asked to enter: open the panel without a second tap.
 // Only signs in and loads; drafts and failed records still wait for the merchant's own action.
 const arrival=new URL(location.href);
 if(arrival.searchParams.get('entrar')==='1'||(()=>{try{const store=DoceStores.parse(document.getElementById('panelShop')?.value,document.getElementById('panelApi')?.value);return !!window.BeelieveAuth?.saved(store,'merchant');}catch{return false;}})()){
  arrival.searchParams.delete('entrar');history.replaceState(null,'',arrival);
  if(document.getElementById('panelShop')?.value&&document.getElementById('panelApi')?.value)void enter();
 }
})();
