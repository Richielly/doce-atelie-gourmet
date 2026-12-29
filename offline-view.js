/* Read-only copies of successful responses. No credential, form or request body is copied. */
(()=>{
 'use strict';
 const prefix='beelieve-readonly-v1:',latest=new Map(),removed=new Set();
 const roles={customer:'Cliente',professional:'Profissional',merchant:'Responsável'};
 const states={confirmed:'Agendado',arrived:'Na recepção',in_service:'Em atendimento',in_progress:'Em atendimento',received:'Recebido',preparing:'Em preparo',ready:'Pronto',out_for_delivery:'A caminho',delivered:'Entregue',completed:'Concluído',cancelled:'Cancelado',no_show:'Falta'};
 const encoder=new TextEncoder();
 let identity,visible=false;
 const now=()=>Date.now();
 function valid(account,scope){
  const [api,id,role]=scope,g=account?.grants?.[JSON.stringify(scope)];
  return !!(account?.account_id&&account.access_token&&account.expires>now()&&account.api===identity.api
   &&identity.sameServer(api)&&id&&Object.hasOwn(roles,role)&&!removed.has(JSON.stringify(scope))&&g?.account_id===account.account_id&&g.shop_id===id
   &&g.role===role&&g.access_token&&g.expires>now()&&(role==='merchant'||(role==='professional'?g.professional_id:g.customer_id)));
 }
 function allowed(scope,account){
  const current=identity.read();
  return valid(current,scope)&&current.account_id===account.account_id&&current.access_token===account.access_token
    &&current.grants[JSON.stringify(scope)].access_token===account.grants[JSON.stringify(scope)].access_token;
 }
 const encode=bytes=>btoa(Array.from(new Uint8Array(bytes),x=>String.fromCharCode(x)).join(''));
 const decode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
 async function vault(account,scope,at){
  const grant=account.grants[JSON.stringify(scope)];
  const associated=JSON.stringify([account.api,account.account_id,...scope,grant.customer_id,grant.professional_id]);
  const digest=async value=>crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(value)));
  const key=await crypto.subtle.importKey('raw',await digest([prefix,account.access_token,grant.access_token,associated]),'AES-GCM',false,['encrypt','decrypt']);
  return {id:prefix+encode(await digest(associated)),key,additionalData:encoder.encode(JSON.stringify([associated,at]))};
 }
 function clean(value){return typeof value==='string'?value.slice(0,128):'';}
 function capture(store,role,access,kind,items,timezone){
  if(!identity||!globalThis.crypto?.subtle||!store||!access||!Array.isArray(items)||!['agenda','orders'].includes(kind))return;
  const account=identity.read(),scope=[store.api,store.id,role];

  if(!valid(account,scope)||account.grants[JSON.stringify(scope)].access_token!==access)return;
  const at=now(),index=JSON.stringify(scope),operation={};
  latest.set(index,operation);
  const rows=items.filter(Boolean).map(item=>kind==='agenda'?{
   start:clean(item.start),end:clean(item.end),service:clean(item.service),
   name:clean(role==='customer'?item.professional:item.customer_name),
   status:states[item.status]||'Atendimento'
  }:{
   start:clean(item.created_at),service:(Array.isArray(item.items)?item.items:[]).map(i=>clean(i?.name)).filter(Boolean).join(', ').slice(0,220),
   name:'Pedido '+clean(item.id).slice(0,8),status:clean(item.status_label||states[item.status]||item.status)
  }).filter(r=>Number.isFinite(Date.parse(r.start))).sort((x,y)=>Date.parse(x.start)-Date.parse(y.start));
  const data={at,kind,rows,timezone:clean(timezone),shop:clean(store.name)||store.id,role};
  return (async()=>{
   const {id,key,additionalData}=await vault(account,scope,at),iv=crypto.getRandomValues(new Uint8Array(12));
   const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,encoder.encode(JSON.stringify(data)));
   if(latest.get(index)!==operation||!allowed(scope,account))return;
   localStorage.setItem(id,JSON.stringify({at,iv:encode(iv),body:encode(body)}));
  })().catch(()=>{}); // Local capacity must never affect an online operation.
 }
 function clear(){
  latest.clear();removed.clear();
  try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k);}catch{}
 }
 function revoke(store,role,access){
  if(!store||!identity)return;
  const scope=[store.api,store.id,role],account=identity.read();
  if(!valid(account,scope)||account.grants[JSON.stringify(scope)].access_token!==access)return;
  latest.delete(JSON.stringify(scope));removed.add(JSON.stringify(scope));
  void vault(account,scope,0).then(({id})=>{if(removed.has(JSON.stringify(scope)))localStorage.removeItem(id);}).catch(()=>{});
 }
 async function restore(account,scope){
  if(!valid(account,scope))return;
  const {id}=await vault(account,scope,0);
  const saved=JSON.parse(localStorage.getItem(id)||'null');
  if(!saved||!Number.isFinite(saved.at)||saved.at>now()||now()-saved.at>86400000)return;
  const {key,additionalData}=await vault(account,scope,saved.at);
  const buffer=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(saved.iv),additionalData},key,decode(saved.body));
  const data=JSON.parse(new TextDecoder().decode(buffer));
  if(data.at===saved.at&&allowed(scope,account))return {...data,scope};
 }
 async function list(target){
  const account=identity?.read();
  if(!account||!globalThis.crypto?.subtle)return [];
  const rows=[];
  for(const key of Object.keys(account.grants||{})){
   try{
    const scope=JSON.parse(key);
    if(!Array.isArray(scope)||scope.length!==3||JSON.stringify(scope)!==key)continue;
    if(target&&JSON.stringify(target)!==key)continue;
    const result=await restore(account,scope);
    if(result)rows.push(result);
   }catch{/* Corrupt or inaccessible records are never shown. */}
  }
  return rows.sort((a,b)=>b.at-a.at);
 }
 const make=(tag,value='')=>{const el=document.createElement(tag);el.textContent=value;return el;};
 function display(rows,selected,until){
  const host=make('section');host.className='offline-view';
  const heading=make('label','Estabelecimento e perfil'),picker=make('select');
  for(const row of rows)picker.add(new Option(row.shop+' · '+roles[row.role]+' · '+(row.kind==='agenda'?'Agenda':'Pedidos'),String(rows.indexOf(row))));
  picker.value=String(Math.max(0,rows.indexOf(selected)));heading.append(picker);
  const body=make('div');
  function paint(){
   const data=rows[Number(picker.value)];
   const date=new Date(data.at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
   body.replaceChildren(make('p','Última atualização: '+date),make('small','Consulta disponível até '+new Date(until).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' neste aparelho.'),make('h2',data.kind==='agenda'?'Agenda salva':'Pedidos salvos'));
   let format;
   try{format=new Intl.DateTimeFormat('pt-BR',{timeZone:data.timezone||undefined,dateStyle:'short',timeStyle:'short'});}catch{format=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});}
   if(!data.rows.length)body.append(make('p','Nenhum registro na última atualização.'));
   const next=data.rows.findIndex(r=>Date.parse(r.end||r.start)>=now()&&!['Cancelado','Falta','Concluído'].includes(r.status));
   const parts=data.kind==='orders'?data.rows.slice().reverse():data.rows;
   const history=make('details');history.append(make('summary','Atendimentos anteriores'));
   for(const [i,r] of parts.entries()){
    const card=make('article');
    card.append(make('small',format.format(new Date(r.start))+' · '+r.status),make('strong',r.name),make('span',r.service));
    (data.kind==='agenda'&&(next<0||i<next)?history:body).append(card);
   }
   if(history.children.length>1){history.open=next<0;body.append(history);}
  }
  picker.onchange=paint;paint();host.append(heading,body);return host;
 }
 async function show(target){
  if(visible||!identity)return false;
  const account=identity.read(),rows=await list(target);
  if(!rows.length||visible||!account||!rows.every(r=>allowed(r.scope,account)))return false;
  visible=true;
  const card=identity.frame('Consulta offline','Somente leitura. Ao reconectar, o app busca os dados atuais. Alterações pendentes continuam aguardando confirmação.');
  const view=display(rows,rows[0],Math.min(account.expires,...rows.map(row=>account.grants[JSON.stringify(row.scope)].expires)));
  const style=make('style',`
   .offline-view{display:grid;gap:12px;min-width:0;overflow-wrap:anywhere}
   .offline-view label{display:grid;min-width:0;gap:8px;font-weight:650}
   .offline-view select{box-sizing:border-box;width:100%;min-width:0;min-height:48px;padding:8px;border-radius:12px;font:inherit;background:white;color:#25302b;border:1px solid #a1ada4}
   .offline-view article{display:grid;gap:4px;margin:10px 0;padding:14px;background:#f4f7f4;border-inline-start:4px solid #346952;border-radius:13px}
   .offline-view small{font-weight:650;color:#325946}.offline-view p{font-size:.93rem}
   .offline-view summary{cursor:pointer;min-height:44px;padding:10px 0}
   .offline-view h2{font:700 1.3rem/1.3 system-ui;margin:12px 0}
  `);
  card.append(style);
  card.append(view);
  const note=make('p','Aguardando o servidor…');note.setAttribute('role','status');card.append(note);
  let timer,checking=false,delay=5000;
  function stop(){
   clearTimeout(timer);visible=false;removeEventListener('online',check);removeEventListener('storage',verify);
   document.removeEventListener('visibilitychange',verify);view.replaceChildren();
  }
  function lock(){stop();card.replaceChildren();location.reload();}
  function verify(){
   if(!visible)return;
   if(!rows.every(r=>allowed(r.scope,account))){lock();return;}
   if(document.hidden){view.hidden=true;clearTimeout(timer);timer=setTimeout(check,remaining());}
   else{view.hidden=false;void check();}
  }
  async function synchronize(row){
   if(!allowed(row.scope,account))throw Error('Sessão alterada.');
   const [api,id,role]=row.scope,shop=encodeURIComponent(id);
   const grant=account.grants[JSON.stringify(row.scope)];
   const base=api+({customer:'/public/shops/',merchant:'/admin/shops/',professional:'/professional/shops/'})[role]+shop;
   const endpoint=base+(role==='customer'?'/me':'')+(row.kind==='agenda'?'/salon'+(role==='professional'?'':'/appointments'):'/orders');
   const items=[];
   for(;;){
    if(!visible||!allowed(row.scope,account))return;
    const paged=row.kind==='orders'&&role==='merchant';
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    try{
     const res=await fetch(endpoint+(paged?'?limit=100&offset='+items.length:''),{
      method:'GET',cache:'no-store',redirect:'error',credentials:'omit',signal:controller.signal,
      headers:{Accept:'application/json',Authorization:'Bearer '+grant.access_token}
     });
     if(!res.ok)throw Object.assign(Error('Dados indisponíveis.'),{status:res.status});
     const data=await res.json(),page=row.kind==='agenda'?data.items:data;
     if(!Array.isArray(page))throw Error('Resposta incompleta.');
     if(role==='professional'&&data.professional?.id!==grant.professional_id)throw Object.assign(Error('Acesso alterado.'),{status:403});
     items.push(...page);
     if(!paged||page.length<100)break;
     if(items.length>100000)throw Error('Histórico muito extenso.');
    }finally{clearTimeout(timeout);}
   }
   if(visible&&allowed(row.scope,account))await capture({api,id,name:row.shop},role,grant.access_token,row.kind,items,row.timezone);
  }
  const remaining=()=>Math.max(1,Math.min(30000,account.expires-now(),...rows.map(r=>account.grants[JSON.stringify(r.scope)].expires-now())));
  async function check(){
   if(!visible)return;
   clearTimeout(timer);
   if(!rows.every(r=>allowed(r.scope,account))){lock();return;}
   timer=setTimeout(check,remaining());
   if(checking)return;
   if(!document.hidden&&navigator.onLine!==false){
    checking=true;
    try{
     await identity.probe(account);
     if(!visible)return;
     for(const row of rows)await synchronize(row);
     if(!visible)return;
     if(!rows.every(r=>allowed(r.scope,account))){lock();return;}
     stop();identity.resume();return;
    }catch(error){
     if([401,403,404,410].includes(error.status)){clear();lock();return;}
    }finally{checking=false;}
   }
   if(visible){clearTimeout(timer);timer=setTimeout(check,Math.min(delay,remaining()));delay=Math.min(delay*2,30000);}
  }
  addEventListener('online',check);addEventListener('storage',verify);
  document.addEventListener('visibilitychange',verify);
  card.append(identity.button('Sair neste aparelho',()=>{
   if(!confirm('Encerrar a sessão local e apagar as cópias offline?'))return;
   stop();clear();identity.exit();
  }));
  verify();return true;
 }
 function removeStore(store){
  for(const role of Object.keys(roles)){
   const token=identity?.read()?.grants?.[JSON.stringify([store.api,store.id,role])]?.access_token;
   if(token)revoke(store,role,token);
  }
 }
 window.BeelieveOffline={capture,list,show,clear,revoke,removeStore,init:settings=>{identity=settings;},isOpen:()=>visible};
})();

