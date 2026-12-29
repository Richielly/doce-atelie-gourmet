/* Customer browsing never changes an administrator's workspace or draft. */
(()=>{
 'use strict';
 if(window.DOCE_MODE!=='customer')return;
 const params=new URLSearchParams(location.search);
 const clone=value=>JSON.parse(JSON.stringify(value));
 let store,clientToken='',state={},me=null,catalog=null,catalogTag='',orders=[],quotes=[],busy=false,referral=null;
 const photos=new Map(),seenStock=new Map();
 let stateKey='';
 const labels={recebido:'Recebido',preparo:'Em preparo',pronto:'Pronto',saiu_para_entrega:'Saiu para entrega',entregue:'Entregue',cancelado:'Cancelado'};
 const apiPath=suffix=>'/public/shops/'+encodeURIComponent(store.id)+suffix;
 function persist(){if(!store)return;state.cart={};for(const [id,qty] of Object.entries(cart)){const product=db.products.find(p=>p.id===Number(id));if(product?.apiId)state.cart[product.apiId]=qty;}state.profile=clone(db.customer);localStorage.setItem(stateKey,JSON.stringify(state));}
 function request(suffix,method='GET',body,auth=true){return method==='GET'||suffix==='/me/notifications/analytics/events'?requestCore(suffix,method,body,auth):DoceLoading.run(()=>requestCore(suffix,method,body,auth));}
 async function requestCore(suffix,method='GET',body,auth=true){
  if(auth&&window.BeelieveAuth){const token=await BeelieveAuth.access(store,'customer');if(token){clientToken=token;state.token=token;}}
  // The catalogue is asked again every 30 seconds. A server that sends ETag (0.27.0+) answers 304 with no
  // body while nothing changed; older servers never expose the header, so nothing extra is sent to them.
  const storefront=suffix===''&&method==='GET',known=storefront&&catalogTag&&catalog;
  let response;try{response=await fetch(store.api+apiPath(suffix),{method,cache:'no-store',headers:{Accept:'application/json',...((suffix.includes('/passkeys/')||suffix==='/me/account')&&window.Capacitor?.isNativePlatform?.()?{'X-Elume-Passkey-Platform':'android'}:{}),...(body?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer '+clientToken}:{}),...(known?{'If-None-Match':catalogTag}:{})},...(body?{body:JSON.stringify(body)}:{})});}catch{throw Object.assign(Error('Não foi possível acessar esta loja agora. Seus dados continuam guardados. Tente novamente em instantes.'),{offline:method==='GET'});}
  if(known&&response.status===304)return catalog;
  if(storefront)catalogTag=response.ok?response.headers.get('ETag')||'':'';
  let data;try{data=await response.json();}catch{throw Error('A loja está temporariamente indisponível.');}
  if(!response.ok){const error=Error(typeof data.detail==='string'?data.detail:'Confira os dados e tente novamente.');error.status=response.status;if(auth&&[401,403].includes(response.status))window.BeelieveOffline?.revoke(store,'customer',clientToken);throw error;}return data;
 }
 async function identify(){
  if(window.BeelieveIdentity){
   const linked=await BeelieveIdentity.customer(store,state);
   state=DoceStores.switchCustomerState(localStorage,stateKey,state,linked.data.customer_id,linked.accountId);if(linked.changed)cart={};
   clientToken=linked.data.access_token;state.token=clientToken;state.customerId=linked.data.customer_id;state.identityAccountId=linked.accountId;localStorage.setItem(stateKey,JSON.stringify(state));me=await request('/me');return;
  }
  clientToken=await window.BeelieveAuth?.access(store,'customer',true)||state.token||'';
  if(clientToken){me=await request('/me');state.customerId=me.id;return;}
  const result=await request('/customers','POST',{},false);clientToken=result.access_token;state.token=clientToken;state.customerId=result.customer.id;localStorage.setItem(stateKey,JSON.stringify(state));me=result.customer;
 }
 function authContext(){return {store,role:'customer',getCustomerId:()=>state.customerId,getToken:()=>clientToken||state.token||'',setToken:async(token,replace=false,customerId)=>{if(replace&&customerId!==state.customerId){state={};cart={};}clientToken=token;state.token=token;if(customerId)state.customerId=customerId;localStorage.setItem(stateKey,JSON.stringify(state));},refresh:()=>location.reload()};}
 async function requireAccount(){if(window.BeelieveIdentity?.active())return true;if(!window.BeelieveAuth)return true;const status=await BeelieveAuth.request(store,'customer','','GET',undefined,await BeelieveAuth.access(store,'customer')||clientToken);if(status.registered)return true;BeelieveAuth.open(authContext(),'register');return false;}
 function hydrate(){
  const previousCart=state.cart||{};
  const products=catalog.products.map(p=>({id:p.local_id,apiId:p.id,name:p.name,cat:p.category||'Produtos',desc:p.description||'',price:Number.isFinite(p.unit_price)?p.unit_price:p.price_cents/100,priceBasis:p.price_basis||'unit',stock:p.stock,minQty:p.min_qty,qtyStep:p.increment,image:p.photo_url||'',emoji:p.emoji||'🛍️',active:true,promo:p.promotion||null,originalPrice:Number.isFinite(p.original_unit_price)?p.original_unit_price:null}));
  db={...DoceTenants.blank(catalog.shop,products),customer:clone(me?.profile||state.profile||{name:'',phone:'',address:'',notes:''})};
  db.settings={...db.settings,...catalog.settings};db.branding={...db.branding,...catalog.shop.branding};db.loyalty=clone(catalog.loyalty);db.booking=clone(catalog.booking);
  db.customer={name:'',phone:'',address:'',notes:'',...db.customer};
  cart={};for(const p of products){const q=Number(previousCart[p.apiId]||0);if(Number.isInteger(q)&&q>0)cart[p.id]=q;}
  fitCart(products);
  hydrateBenefits();
  DoceStores.registry.save({...store,name:catalog.shop.name,branding:catalog.shop.branding,color:catalog.settings?.color});
  document.documentElement.style.setProperty('--p',db.settings.color||'#805b10');if(!db.products.some(p=>p.cat===cat))cat='Todos';
 }
 /* Stock belongs to whoever confirms the order first; the cart reserves nothing. When other customers buy
    meanwhile, the cart follows what is left so nobody tries to order what the shop no longer has. */
 function fitCart(products){
  const changes=[];
  for(const p of products){
   const q=cart[p.id],before=seenStock.get(p.apiId);seenStock.set(p.apiId,p.stock);
   if(!q||q<=p.stock)continue;
   const min=p.minQty||1,step=p.qtyStep||1;
   if(p.stock>=min&&(before===undefined||before>=q)){cart[p.id]=min+Math.floor((p.stock-min)/step)*step;changes.push(p.name+': agora '+units(cart[p.id]));}
   else if(before!==undefined&&before>=q){
    if(canPreorder())changes.push(p.name+': esgotou; segue no carrinho como encomenda');
    else{delete cart[p.id];changes.push(p.name+': esgotou e saiu do carrinho');}
   }
  }
  if(changes.length)notify('Outros clientes compraram antes. Seu carrinho foi ajustado ao estoque. '+changes.join('. ')+'.');
  return changes.length;
 }
 function hydrateBenefits(){
  if(!me)return;const phone=loyaltyKey(db.customer.phone);
  db.loyaltyAccounts={};
  if(phone)db.loyaltyAccounts[phone]={phone,spend:me.benefits.spend_cents/100,earned:me.benefits.earned,awarded:me.benefits.awarded,creditedOrders:[]};
  db.loyaltyVouchers=me.vouchers.map(v=>({...v,phone,expires:v.expires.slice(0,10),orderId:v.order_id}));
 }
 function canRefreshView(){return !busy&&!document.hidden&&['home','orders','loyalty'].includes(page)&&!document.querySelector('dialog[open],.overlay:not(.hidden),main form,main details[open]')&&!document.activeElement?.matches('input,select,textarea');}
 async function refresh({background=false}={}){
  if(window.BeelieveOffline?.isOpen()||busy||background&&!canRefreshView())return;
  try{
   const result=await Promise.all([request('', 'GET',null,false),request('/me'),request('/me/orders'),request('/me/quotes'),loadReferral()]);
   if(background&&!canRefreshView())return;const changed=JSON.stringify([catalog,me,orders,quotes])!==JSON.stringify(result.slice(0,4));persist();catalog=result[0];me=result[1];orders=result[2];quotes=result[3];window.BeelieveOffline?.capture(store,'customer',clientToken,'orders',orders);hydrate();if(!background||changed)render();
  }catch(e){
   if(background&&(e.offline||e.status>=500||navigator.onLine===false)&&![401,403,404].includes(e.status)
      &&await window.BeelieveOffline?.show([store.api,store.id,'customer']))return;
   notify(e.message,'error');
  }
 }
 window.refreshCustomerStore=refresh;
 const baseRender=render;render=function(){baseRender();persist();void showPhotos();const accountHost=document.getElementById('customer-account-security');if(accountHost){const loginHost=document.createElement('div');accountHost.before(loginHost);void window.BeelieveAuth?.mount(loginHost,authContext());}if(accountHost)void window.ElumeCustomerAccount?.mount(accountHost,{store,request:requestCore,setToken:async(token,replace=false,customerId)=>{if(!replace&&window.BeelieveAuth?.saved(store,'customer'))return;window.BeelieveAuth?.clear(store,'customer');if(replace&&customerId!==me?.id){state={};cart={};}clientToken=token;state.token=token;localStorage.setItem(stateKey,JSON.stringify(state));},refresh:()=>location.reload()});const offers=document.getElementById('elume-offers');if(offers)void window.ElumeConsent?.mount(offers,{key:JSON.stringify([store.api,store.id]),request:(path,method='GET',body)=>method==='GET'?requestCore(path):request(path,method,body),notify:(text,error)=>notify(text,error?'error':undefined)});};
 // Servers before 0.19.0 have no referral program; the Benefits page simply omits it.
 async function loadReferral(){try{referral=await requestCore('/me/referral');}catch{referral=null;}return referral;}
 // Ready-order photos need the customer token, so they are fetched once per version.
 async function showPhotos(){
  for(const img of document.querySelectorAll('img[data-order-photo]')){
   const key=img.dataset.orderPhoto+':'+img.dataset.version;
   if(!photos.has(key))photos.set(key,fetch(store.api+apiPath('/me/orders/'+encodeURIComponent(img.dataset.orderPhoto)+'/photo'),{cache:'no-store',headers:{Authorization:'Bearer '+clientToken}}).then(r=>r.ok?r.blob():null).then(b=>b?URL.createObjectURL(b):'').catch(()=>''));
   const url=await photos.get(key);if(url)img.src=url;else img.closest('figure')?.remove();
  }
 }
 function referralPanel(){
  if(!referral?.enabled)return '';
  return '<section class="panel referral-panel" aria-label="Indique e ganhe"><h3>🎁 Indique e ganhe</h3><p>Convide um amigo para '+esc(catalog.shop.name)+'. Quando ele '+(catalog.modules?.salon&&!catalog.modules.products?'concluir o primeiro atendimento':'receber o primeiro pedido')+', você ganha <b>'+esc(referral.prize)+'</b>.</p>'+
   '<p>Seu código: <b class="referral-code">'+esc(referral.code)+'</b></p><button class="btn primary" onclick="shareReferral()">Compartilhar convite</button>'+
   '<p class="muted tiny">'+referral.invited+' indicação(ões) · '+referral.rewarded+' prêmio(s) recebido(s). O prêmio vale por '+referral.validDays+' dias.</p>'+
   (referral.can_apply?'<form class="stack" onsubmit="applyReferral(event)"><label class="field">Recebeu um código de um amigo?<input name="code" maxlength="20" autocomplete="off" placeholder="Código de indicação" required></label><button class="btn">Usar código</button></form>':referral.referred?'<p class="muted tiny">Você entrou por indicação de um amigo.</p>':'')+'</section>';
 }
 window.shareReferral=async function(){
  const link=new URL(DoceStores.qr(store));link.searchParams.set('ref',referral.code);
  const text='Conheça '+catalog.shop.name+'! Use meu código '+referral.code+' na primeira compra: '+link.href;
  try{if(navigator.share){await navigator.share({title:catalog.shop.name,text});return;}}catch(e){if(e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(text);notify('Convite copiado. Cole no WhatsApp para enviar.');}catch{notify(text);}
 };
 async function useReferral(code){referral=await request('/me/referral','POST',{code});render();notify('Código aplicado. Seu amigo ganha o prêmio quando sua primeira compra for concluída.');}
 window.applyReferral=async function(event){event.preventDefault();try{await useReferral(String(new FormData(event.target).get('code')||'').trim());}catch(e){notify(e.message,'error');}};
 save=function(){persist();};
 getStoreId=function(){return store.id;};
 const accountCart=renderCart;renderCart=function(){return accountCart()+'<section class="panel"><h3>Seu histórico após trocar de celular</h3><p>Em Minha conta, proteja o acesso para recuperar compras e benefícios após reinstalar o aplicativo. Essa proteção não autoriza campanhas.</p><button class="btn" onclick="navigate(\'profile\')">Proteger meu acesso</button></section>';};
 walletPanel=function(){return '<div class="panel"><h3>'+esc(catalog.shop.name)+'</h3><p>Seus dados, pedidos e benefícios nesta loja ficam separados das outras lojas.</p><a class="btn full" href="minhas-lojas.html">Voltar à minha vitrine</a></div>';};
 const originalProfile=renderProfile;renderProfile=function(){return originalProfile().replace('Dados salvos apenas neste navegador, sem login real ou sincronização entre aparelhos.','Seus dados são enviados somente para esta loja.')+'<div id="customer-account-security"></div><div id="elume-offers"></div>'+window.BeelieveContact.panel();};
 saveProfile=async function(event){event.preventDefault();const f=new FormData(event.target),profile=Object.fromEntries(['name','phone','address','notes'].map(k=>[k,String(f.get(k)||'').trim()]));try{if(!await requireAccount())return;me=await request('/me','PUT',profile);db.customer=me.profile;hydrateBenefits();persist();render();notify('Dados atualizados nesta loja.');}catch(e){notify(e.message,'error');}};
 const originalContact=renderContact;renderContact=function(){return originalContact().replace('Catálogo, carrinho e pedidos demonstrativos. Os dados ficam somente neste navegador até conectar um backend.','Você está acessando os dados publicados por '+esc(catalog.shop.name)+'.')+window.BeelieveContact.panel();};
 function customerDashboard(){
  const pending=orders.filter(o=>!['entregue','cancelado'].includes(o.status));
  const quotesToAnswer=quotes.filter(q=>q.status==='Aguardando cliente').length;
  if(!pending.length&&!quotesToAnswer)return '';
  const priority={pronto:0,saiu_para_entrega:1,preparo:2,recebido:3};
  const next=pending.sort((a,b)=>(priority[a.status]??4)-(priority[b.status]??4))[0];
  const due=next?.details?.scheduledDate;
  const date=/^\d{4}-\d{2}-\d{2}$/.test(due)?' · '+due.split('-').reverse().join('/'):'';
  const row=(title,detail,screen,action)=>'<div class="client-next-row"><div><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div>'+
   '<button type="button" class="btn" onclick="navigate(\''+screen+'\')">'+action+' <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button></div>';
  return '<section class="panel client-next" aria-label="Atividade nesta loja">'+
   (next?row(next.status_label||labels[next.status]||'Pedido em andamento',pending.length+(pending.length===1?' pedido em aberto':' pedidos em aberto')+date,'orders','Ver pedidos'):'')+
   (quotesToAnswer?row('Orçamento para responder',quotesToAnswer+(quotesToAnswer===1?' proposta aguardando sua decisão':' propostas aguardando sua decisão'),'quotes','Ver propostas'):'')+'</section>';
 }
 const originalHome=renderHome;renderHome=function(){const html=customerDashboard()+originalHome();if(!catalog?.modules?.salon)return html;const target=new URL('salon.html',document.baseURI);target.searchParams.set('loja',store.id);target.searchParams.set('api',store.api);return '<div class="panel"><h2>Serviços e agendamentos</h2><p>Reserve seu cuidado e acompanhe sua agenda.</p><a class="btn primary" href="'+esc(target.href)+'">Ver serviços e horários</a></div>'+html;};
 const originalCheckout=checkout;checkout=function(){originalCheckout();const note=document.querySelector('#modalhost .note');if(note)note.textContent='O pedido será enviado para esta loja. O pagamento é confirmado pelo lojista, não pelo aplicativo.';};
 function cartItems(){return Object.entries(cart).filter(([,qty])=>Number(qty)>0).map(([id,qty])=>{const p=db.products.find(p=>p.id===Number(id));if(!p)throw Error('Um produto mudou. Atualize o cardápio.');return {product_id:p.apiId,qty:Number(qty)};});}
 function formBody(form){const f=new FormData(form);return {customer:{name:String(f.get('customer')||'').trim(),phone:String(f.get('phone')||'').trim(),address:String(f.get('address')||'').trim(),notes:String(f.get('notes')||'').trim()},method:String(f.get('method')||'Retirada'),address:String(f.get('address')||'').trim(),notes:String(f.get('notes')||'').trim(),payment:String(f.get('payment')||'Na retirada'),voucher_code:String(f.get('voucherCode')||'').trim().toUpperCase(),items:cartItems()};}
 async function submit(form,kind){
  if(!await requireAccount())return;
  if(busy)return;busy=true;const button=form.querySelector('button[type="submit"],button.btn.primary');if(button)button.disabled=true;
  try{
   const body=formBody(form);if(!body.items.length)throw Error('Adicione um produto ao carrinho.');
   if(kind==='quote')body.date=String(new FormData(form).get('date')||'');
   const fingerprint=JSON.stringify(body),pending=state[kind+'Request'];
   body.request_id=pending?.fingerprint===fingerprint?pending.id:crypto.randomUUID();state[kind+'Request']={id:body.request_id,fingerprint};persist();
   await request(kind==='quote'?'/me/quotes':'/orders','POST',body);if(kind==='order')window.DoceNotify?.track('order_created');
   db.customer=body.customer;cart={};delete state[kind+'Request'];persist();closeModal();page=kind==='quote'?'quotes':'orders';
   busy=false;await refresh();notify(kind==='quote'?'Solicitação enviada para a loja.':'Pedido recebido pela loja. Acompanhe por aqui.');
  }catch(e){
   // Someone else confirmed first: show what is left now instead of leaving the old quantities on screen.
   if(e.status===409&&kind==='order'){busy=false;closeModal();page='cart';await refresh();notify(e.message+'. Outro cliente confirmou antes. Atualizamos o carrinho com o que está disponível agora.','error');}
   else notify(e.message,'error');
  }finally{busy=false;if(button)button.disabled=false;}
 }
 placeOrder=function(event){event.preventDefault();void submit(event.target,'order');};
 submitQuote=function(event){event.preventDefault();void submit(event.target,'quote');};
 renderOrders=function(){return '<div class="section"><h2>Meus pedidos nesta loja</h2><button class="btn" onclick="refreshCustomerStore()">Atualizar</button></div>'+(orders.length?orders.map(o=>{const d=o.details||{},view={id:o.id,method:d.method||'Retirada',status:o.status_label||labels[o.status]||o.status};const preorder=!!(d.quoteId||d.madeToOrder);return '<article class="panel kind-card '+(preorder?'kind-preorder':'kind-order')+'" data-order-id="'+esc(o.id)+'"><b><span class="kind-chip">'+(preorder?'Encomenda':'Pedido')+'</span>#'+esc(o.id.slice(0,8))+' · '+money(o.total_cents/100)+'</b><p>'+o.items.map(i=>i.qty+' × '+esc(i.name)).join(', ')+'</p>'+orderFlow(view,true)+'<p>'+esc(view.status)+'</p>'+(d.scheduledDate?'<p>'+(preorder?'Encomenda para ':'Agendado: ')+esc(new Date(d.scheduledDate+'T12:00:00').toLocaleDateString('pt-BR'))+'</p>':'')+(d.payment==='Pix'&&!['entregue','cancelado'].includes(o.status)?(window.ElumePix?.block(db.settings,o.total_cents/100,'pedido'+o.id.slice(0,8))||'<div class="note">Pix: '+esc(db.settings.pixKey||'Consulte a loja')+' · '+esc(db.settings.pixName||'')+'</div>')+'<p class="muted tiny">Pagamento ainda depende de confirmação da loja.</p>':'')+(d.readyPhoto?'<figure class="order-photo"><img data-order-photo="'+esc(o.id)+'" data-version="'+esc(d.readyPhoto)+'" alt="Foto do pedido enviada pela loja"><figcaption>Foto enviada pela loja</figcaption></figure>':'')+(o.status==='pronto'&&d.method!=='Entrega'&&!d.customerOnWay?'<button class="btn" onclick="customerOnWay('+esc(JSON.stringify(o.id))+')">Estou indo buscar</button>':'')+(d.customerOnWay?'<p>Você avisou que está indo buscar.</p>':'')+receiptButton(o)+'</article>';}).join(''):'<div class="panel">Você ainda não fez pedidos nesta loja.</div>');};
 function receiptButton(o){
  if(o.details?.deliveryConfirmedByQR)return '<p class="note">Recebimento confirmado por você via QR Code.</p>';
  const steps=flowConfig(o.details?.method||'Retirada');
  if(['cancelado','entregue'].includes(o.status)||(o.status_label||labels[o.status]||o.status)!==steps[steps.length-2])return '';
  return '<button type="button" class="btn primary" onclick="scanReceipt('+esc(JSON.stringify(o.id))+')">Confirmar recebimento por QR Code</button>';
 }
 window.scanReceipt=async function(id){
  const order=orders.find(o=>o.id===id);
  if(!order||!receiptButton(order)||document.querySelector('#delivery-scanner'))return;
  const home=store,owner=clientToken,expected=order.status;
  const dialog=document.createElement('dialog');
  dialog.id='delivery-scanner';dialog.setAttribute('aria-labelledby','receipt-heading');
  dialog.innerHTML='<div class="stack"><h2 id="receipt-heading">Confirmar recebimento</h2><strong></strong><p></p><div class="receipt-camera"><video muted autoplay playsinline></video></div><p role="status"></p><button type="button" class="btn primary" hidden>Recebi este pedido</button><button type="button" class="btn">Cancelar</button></div>';
  const video=dialog.querySelector('video'),hint=dialog.querySelector('[role=status]'),[submit,close]=dialog.querySelectorAll('button');
  dialog.querySelector('strong').textContent=home.name+' · #'+id.slice(0,8)+' · '+money(order.total_cents/100);
  dialog.querySelector('p').textContent=order.items.map(item=>item.qty+' × '+item.name).join(', ');
  hint.textContent='Aponte a câmera para o QR da loja mostrado por quem entregou seu pedido.';
  let stream,timer,raw='',sending=false;
  function stopCamera(){
   clearInterval(timer);
   stream?.getTracks().forEach(track=>track.stop());video.srcObject=null;
  }
  function hide(){if(document.hidden&&!sending)dialog.close()}
  close.onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(sending)e.preventDefault()};
  dialog.onclose=()=>{stopCamera();document.removeEventListener('visibilitychange',hide);dialog.remove()};
  document.addEventListener('visibilitychange',hide);
  document.body.append(dialog);dialog.showModal();
  submit.onclick=async()=>{
   if(sending||!raw||!dialog.open)return;
   if(store!==home||owner!==clientToken){dialog.close();return}
   sending=true;submit.disabled=close.disabled=true;hint.textContent='Confirmando com a loja…';
   try{
    const updated=await request('/me/orders/'+encodeURIComponent(id)+'/receive','POST',{qr:raw,expected,confirmed:true});
    if(store!==home||updated.id!==id||!updated.details?.deliveryConfirmedByQR)throw Error('Atualize o pedido para conferir a entrega.');
    orders=orders.map(o=>o.id===id?updated:o);
    dialog.close();render();notify('Recebimento confirmado pelo QR Code.');
   }catch(error){
    submit.hidden=true;close.disabled=false;close.textContent='Fechar';
    hint.textContent=error.message+' Atualize Meus pedidos antes de tentar novamente.';
   }finally{sending=false}
  };
  try{
   if(!navigator.mediaDevices?.getUserMedia||!window.jsQR)throw Error();
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(!dialog.open){stopCamera();return}
   video.srcObject=stream;await video.play();
   if(!dialog.open){stopCamera();return}
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
   timer=setInterval(()=>{
    if(!dialog.open||raw||!video.videoWidth)return;
    const scale=Math.min(1,900/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.floor(video.videoWidth*scale);canvas.height=Math.floor(video.videoHeight*scale);
    ctx.drawImage(video,0,0,canvas.width,canvas.height);
    const match=window.jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
    if(!match)return;
    try{
     const found=DoceStores.parse(match.data,home.api);
     if(found.id!==home.id)throw Error();
    }catch{hint.textContent='Código diferente. Leia o QR da loja deste pedido.';return}
    raw=match.data;stopCamera();video.parentElement.hidden=true;
    hint.textContent='Confira os itens acima. Confirme apenas se já recebeu o pedido. Essa confirmação é definitiva e não comprova pagamento.';
    submit.hidden=false;submit.focus();
   },300);
  }catch{
   stopCamera();video.parentElement.hidden=true;
   hint.textContent='Não foi possível usar a câmera. Verifique a permissão ou peça à loja para registrar a entrega manualmente.';
  }
 };
 window.customerOnWay=async function(id){try{await request('/me/orders/'+encodeURIComponent(id)+'/on-way','POST',{});await refresh();}catch(e){notify(e.message,'error');}};
 const originalLoyalty=renderLoyalty;renderLoyalty=function(){return '<button class="btn" onclick="refreshCustomerStore()">Atualizar benefícios desta loja</button>'+referralPanel()+originalLoyalty().replace('Programa demonstrativo neste aparelho. Informe seu WhatsApp em Minha conta para identificar seu cartão.','Benefícios desta loja, calculados pelo servidor a partir de pedidos entregues.').replace('DOCE ATELIÊ · CLUBE DE CARINHO',esc(db.settings.name)+' · BENEFÍCIOS');};
 requestLoyaltyVoucher=async function(){if(busy)return;if(!confirm('Resgatar o prêmio de '+catalog.shop.name+'?'))return;busy=true;try{me=await request('/me/vouchers','POST',{});hydrateBenefits();render();notify('Voucher criado para esta loja.');}catch(e){notify(e.message,'error');}finally{busy=false;}};
 renderQuotes=function(){return '<div class="section"><h2>Meus orçamentos nesta loja</h2><button class="btn" onclick="refreshCustomerStore()">Atualizar</button></div>'+(quotes.length?quotes.map(q=>'<article class="panel kind-card kind-quote" data-quote-id="'+esc(q.id)+'"><b><span class="kind-chip">Orçamento</span>#'+esc(q.id.slice(0,8))+' · '+esc(q.status)+'</b><p>'+esc(q.date)+' · '+esc(q.method)+'</p><p>'+q.items.map(i=>i.qty+' × '+esc(i.name)).join(', ')+'</p><p>Proposta: '+money(q.subtotal+q.fee)+'</p>'+(q.status==='Aguardando cliente'?'<button class="btn primary" onclick="decideCustomerQuote('+esc(JSON.stringify(q.id))+',\'accept\')">Aceitar e criar encomenda</button>':'')+(['Solicitado','Aguardando cliente'].includes(q.status)?'<button class="btn" onclick="decideCustomerQuote('+esc(JSON.stringify(q.id))+',\'cancel\')">Cancelar orçamento</button>':'')+(q.orderId?'<p>Pedido criado: #'+esc(q.orderId.slice(0,8))+'</p>':'')+'</article>').join(''):'<div class="panel">Monte seu carrinho e escolha Solicitar orçamento.</div>');};
 window.decideCustomerQuote=async function(id,decision){const quote=quotes.find(q=>q.id===id);if(!quote||busy||!confirm(decision==='accept'?'Aceitar a proposta de '+money(quote.subtotal+quote.fee)+' e criar a encomenda?':'Cancelar este orçamento?'))return;busy=true;try{await request('/me/quotes/'+encodeURIComponent(id)+'/decision','POST',{revision:quote.revision,decision});busy=false;await refresh();}catch(e){notify(e.message,'error');}finally{busy=false;}};
 openAccess=function(){const target=new URL('index.html',document.baseURI);target.searchParams.set('admin','1');target.searchParams.set('shop',store.id);target.searchParams.set('api',store.api);location.href=target.href;};
 (async()=>{
  await window.BeelieveIdentity?.ready;
  try{
   store=DoceStores.parse(params.get('loja')||'',params.get('api')||location.origin);store=await DoceStores.identify(store);window.BeelieveConnection?.mount(store.api);stateKey='doce-customer-v2:'+DoceStores.key(store);
   try{state=JSON.parse(localStorage.getItem(stateKey)||'{}');}catch{state={};}
   catalog=await request('','GET',null,false);
   if(catalog.modules?.salon&&!catalog.modules.products){const target=new URL('salon.html',document.baseURI);target.search=location.search;target.searchParams.set('role','customer');location.replace(target.href);return;}
   await identify();
   window.ElumeArea?.show({role:'customer',name:catalog.shop.name});
   const result=await Promise.all([request('/me/orders'),request('/me/quotes'),loadReferral()]);orders=result[0];quotes=result[1];window.BeelieveOffline?.capture(store,'customer',clientToken,'orders',orders);hydrate();page='home';admin=false;render();
   // Invitation links carry ?ref=; it is applied once, only while this customer is new.
   const invite=params.get('ref');if(invite&&referral?.can_apply&&state.referralTried!==invite){state.referralTried=invite;persist();try{await useReferral(invite);}catch{}}
   const ctx=window.DoceNotify?.connect({store:{...store,name:catalog.shop.name},role:'customer',request:(suffix,method,body)=>request('/me/notifications'+suffix,method,body)});
   if(ctx)ctx.navigate=async target=>{if(target.screen==='salon'){location.href=DoceNotificationCore.route(store,'customer',target,document.baseURI);return;}await refresh();page=DoceNotificationCore.pages.customer[target.screen]||'orders';render();window.DoceNotify?.focusTarget(target);};
   const notificationPage=params.get('notification_page');if(['orders','quotes','loyalty','home','profile'].includes(notificationPage)){page=notificationPage;render();window.DoceNotify?.focusTarget({order_id:params.get('notification_item')});}if(ctx)void window.DoceNotify.consume(ctx);

   document.documentElement.dataset.loading='false';
   document.addEventListener('visibilitychange',()=>{if(canRefreshView())void refresh({background:true});});
   setInterval(()=>{if(canRefreshView())void refresh({background:true});},30000);
  }catch(e){document.documentElement.dataset.loading='false';
   if(store&&![401,403,404].includes(e.status)&&(e.offline||e.status>=500||navigator.onLine===false)&&await window.BeelieveOffline?.show([store.api,store.id,'customer']))return;
   document.getElementById('main').replaceChildren();const title=document.createElement('h2');title.textContent='Não foi possível abrir esta loja';const text=document.createElement('p');text.textContent=e.message;const back=document.createElement('a');back.href='minhas-lojas.html';back.textContent='Voltar à minha vitrine';document.getElementById('main').append(title,text,back);if(e.status===401&&store){const login=document.createElement('button');login.className='btn primary';login.textContent='Entrar ou recuperar minha conta';login.onclick=()=>BeelieveAuth.open(authContext());document.getElementById('main').append(login);const recovery=document.createElement('div');document.getElementById('main').append(recovery);window.ElumeCustomerAccount?.recover(recovery,{store,request:requestCore,setToken:async(...args)=>{BeelieveAuth.clear(store,'customer');await authContext().setToken(...args);},refresh:()=>location.reload()});}document.getElementById('nav').replaceChildren();}
 })();
})();
