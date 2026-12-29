/* One verified Beelieve login. Shop data and permissions remain scoped and explicitly linked. */
(()=>{
 'use strict';
 if(window.BeelieveIdentity)return;
 const legacy=window.BeelieveAuth,KEY='beelieve-identity-v1',flights=new Map();
 const native=window.Capacitor?.isNativePlatform?.()||location.origin==='https://localhost';
 const api=window.BEELIEVE_IDENTITY_API||(native?(window.ELUME_SERVER_BOOTSTRAP?.[0]?.payload?.primary||'https://beelieve.online'):(location.hostname==='localhost'&&location.port==='6002'?'http://localhost:6001':location.origin));
 let entry=null,resolveReady,root,busy=false,overlayOpen=false,overflowBefore='',trustFlight;
 const inertBefore=new Map();
 function showRoot(){if(!overlayOpen){overflowBefore=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';overlayOpen=true;}document.body.append(root);root.hidden=false;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');for(const child of document.body.children)if(child!==root&&!inertBefore.has(child)){inertBefore.set(child,child.inert);child.inert=true;}window.dispatchEvent(new Event('beelieveidentityvisibility'));}
 function hideRoot(){root.hidden=true;if(overlayOpen){document.documentElement.style.overflow=overflowBefore;overlayOpen=false;}for(const [child,value] of inertBefore)child.inert=value;inertBefore.clear();window.dispatchEvent(new Event('beelieveidentityvisibility'));}
 const ready=new Promise(resolve=>resolveReady=resolve);
 document.documentElement.dataset.identityLocked='true';
 const css=document.createElement('style');css.textContent='html[data-identity-locked="true"] body>*:not(#beelieve-identity-root){display:none!important}#beelieve-identity-root{position:fixed;inset:0;z-index:2147483647;visibility:visible!important;overflow:auto;background:#fff9ed;color:#282b27;padding:24px;font:16px/1.5 system-ui}#beelieve-identity-root[hidden]{display:none}#beelieve-identity-root .identity-card{width:100%;max-width:480px;margin:5vh auto;background:#fff;padding:24px;border:1px solid #e6d7bc;border-radius:20px;box-sizing:border-box}#beelieve-identity-root .identity-card h1,#beelieve-identity-root .identity-card h2,#beelieve-identity-root .identity-card h3,#beelieve-identity-root .identity-card p,#beelieve-identity-root .identity-card label,#beelieve-identity-root .identity-card small,#beelieve-identity-root .identity-card strong,#beelieve-identity-root .identity-card summary{color:#282b27!important}#beelieve-identity-root .identity-card [role="alert"]{color:#a32726!important}#beelieve-identity-root label{display:block;margin:14px 0;font-weight:600}#beelieve-identity-root input{display:block;box-sizing:border-box;width:100%;padding:12px;margin-top:6px;border:1px solid #a7a79c;border-radius:10px;font:inherit;color:inherit;background:#fff}#beelieve-identity-root button{cursor:pointer;min-height:44px;padding:10px 14px;border:1px solid #d4c7af;border-radius:10px;font:600 15px system-ui;background:#fff;color:#282b27;margin:6px 6px 6px 0}#beelieve-identity-root button.primary{background:#805b10;color:#fff;border-color:#805b10;width:100%}#beelieve-identity-root button:disabled{opacity:.6;cursor:wait}#beelieve-identity-root a{color:#755000;overflow-wrap:anywhere}#beelieve-identity-root [role="alert"]{color:#a32726}#beelieve-identity-root h1{font-size:26px;line-height:1.2}#beelieve-identity-root small{display:block;color:#575b52}#beelieve-identity-root :focus-visible{outline:3px solid #805b10;outline-offset:3px}';css.textContent+='\n .beelieve-account-panel{box-sizing:border-box;min-width:0;margin:16px 0;padding:20px;border:1px solid var(--bee-line,#e6d7bc);border-radius:18px;background:var(--bee-surface,#fff);color:var(--bee-ink,#282b27);font:15px/1.5 system-ui,sans-serif}\n .beelieve-account-panel h3{margin:0 0 10px;font-size:20px}.beelieve-account-panel p{margin:8px 0}.beelieve-account-email{overflow-wrap:anywhere;font-weight:600}\n .beelieve-account-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin:18px 0}\n html button.beelieve-identity-action{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:0;min-height:44px;max-width:100%;padding:11px 16px;border:1px solid var(--bee-line,#e6d7bc);border-radius:12px;background:var(--bee-surface,#fff);color:var(--bee-ink,#282b27);font:600 14px/1.4 system-ui,sans-serif;white-space:normal;overflow-wrap:anywhere;text-align:center;cursor:pointer}\n html .beelieve-account-actions>.beelieve-identity-action{width:100%;margin:0}html button.beelieve-identity-action:disabled{opacity:.6;cursor:wait}html button.beelieve-identity-action:focus-visible,.beelieve-account-deletion:focus-visible{outline:3px solid var(--bee-accent,#805b10);outline-offset:3px}\n html button.beelieve-identity-action:hover{background:var(--bee-raised,#fff9ed)}html button.beelieve-account-shortcut{margin:8px 0;padding:9px 12px;color:var(--bee-accent,#805b10);font-size:13px}header>.beelieve-account-shortcut{margin:0 16px 10px}\n .beelieve-account-deletion{display:inline-block;color:var(--bee-accent,#755000);text-underline-offset:3px;overflow-wrap:anywhere}#beelieve-identity-root .beelieve-account-panel{background:#fff;color:#282b27}#beelieve-identity-root button.beelieve-identity-action{background:#fff;color:#282b27}#beelieve-identity-root button.primary{background:#805b10;color:#fff}\n @media(max-width:540px){.beelieve-account-panel{padding:16px}.beelieve-account-actions{grid-template-columns:1fr}header .headright .beelieve-account-shortcut{font-size:11px;min-height:36px;padding:6px 8px}}\n';document.head.append(css);
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}};
 const canonical=value=>window.ElumeServerRouting?.canonicalApi(value)||value;
 async function checkServerIdentity(){
  if(trustFlight)return trustFlight;
  trustFlight=(async()=>{const routing=window.ElumeServerRouting;await routing?.ready;const bundled=window.ELUME_SERVER_BOOTSTRAP?.[0];if(native&&bundled){if(!routing?.verify)throw Error('Não foi possível verificar a identidade do servidor.');await routing.verify(bundled);}await routing?.resolve({api,id:'beelieve-platform-identity'},'customer');})();
  try{await trustFlight;}catch(error){trustFlight=null;throw error;}
 }
 function persist(data){entry={...(entry||{}),...data,api,expires:Date.now()+(data.expires_in_seconds||1800)*1000-30000};localStorage.setItem(KEY,JSON.stringify(entry));localStorage.setItem('beelieve-has-account-v1','1');}
 async function request(path,method='GET',body,token=''){
  await checkServerIdentity();
  const timeout=path==='/me'||path==='/refresh'?new AbortController():null;
  const alarm=timeout?setTimeout(()=>timeout.abort(),8000):null;
  let response;try{response=await fetch(api+'/identity/accounts'+path,{method,cache:'no-store',...(timeout?{signal:timeout.signal}:{}),redirect:'error',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});}catch(error){throw Object.assign(Error((error.message&&!/Failed to fetch|Load failed|NetworkError/i.test(error.message)?error.message+' ':'Não foi possível conectar ao Beelieve. ')+'Seus dados continuam guardados. Tente novamente por sua ação.'),{offline:!!timeout});}finally{if(timeout)clearTimeout(alarm);}
  const data=await response.json().catch(()=>({}));if(!response.ok){const error=Error(typeof data.detail==='string'?data.detail:response.status===404?'Atualize o servidor para usar a conta com e-mail.':'Confira os dados informados.');error.status=response.status;error.offline=response.status>=500;throw error;}return data;
 }
 async function token(){
  if(!entry)throw Error('Entre com seu e-mail e senha.');
  if(canonical(entry.api)!==canonical(api))throw Error('A identidade pertence a outro servidor. Nenhuma credencial foi enviada.');
  if(entry.expires>Date.now())return entry.access_token;
  if(flights.has('refresh'))return flights.get('refresh');
  const accountId=entry.account_id,task=request('/refresh','POST',{refresh_token:entry.refresh_token}).then(data=>{if(entry?.account_id!==accountId||data.account_id!==accountId)throw Error('A conta mudou. Abra novamente o acesso correto.');persist(data);return data.access_token;}).finally(()=>flights.delete('refresh'));flights.set('refresh',task);return task;
 }
 function frame(title,description){
  showRoot();root.replaceChildren();root.setAttribute('aria-label',title);const card=el('section');card.className='identity-card';card.setAttribute('aria-label',title);card.append(el('strong','Beelieve'),el('h1',title),el('p',description));root.append(card);return card;
 }
 function button(text,fn,primary=false){const b=el('button',text);b.type='button';b.className='beelieve-identity-action'+(primary?' primary':'');b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(error){const scope=b.closest('.beelieve-account-panel,.identity-card')||root;let status=scope.querySelector('[role="alert"]');if(!status){status=el('p');status.setAttribute('role','alert');scope.append(status);}status.textContent=error.message;}finally{b.disabled=false;}};return b;}
 function field(form,label,name,type='text'){const l=el('label',label),i=el('input');i.name=name;i.type=type;i.required=true;i.autocomplete=name==='email'?'email':name==='password'?'current-password':'off';l.append(i);form.append(l);return i;}
 async function submit(form,status,fn){if(busy||!form.reportValidity())return;busy=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='Aguarde…';try{await fn();}catch(e){status.textContent=e.message;}finally{busy=false;form.querySelectorAll('button').forEach(b=>b.disabled=false);}}
 async function syncStores(){
  const accountId=entry.account_id;
  try{
   const access=await token();
   const [data,vitrine]=await Promise.all([request('/shops','GET',undefined,access),
    request('/showcase','GET',undefined,access).catch(error=>{if(error.status===404)return {items:[]};throw error;})]);
   if(entry?.account_id!==accountId)return;
   const registry=window.DoceStores?.registry;
   const selected=new Map(vitrine.items.map(store=>[store.id,store]));
   const matches=(saved,store)=>saved.id===store.id&&canonical(saved.api)===canonical(api);
   for(const store of data.items){
    if(store.role==='customer'&&!selected.has(store.id)&&!registry?.list().some(saved=>matches(saved,store)))registry?.update({...store,api});
    if(store.role==='merchant')window.BeelieveMerchantStores?.remember({...store,api});
   }
   for(const store of selected.values()){
    const existing=registry?.list().filter(saved=>matches(saved,store))||[];
    if(!store.active){for(const saved of existing)registry.remove(saved);continue;}
    const previous=existing[0];
    registry?.update({...store,...previous,id:store.id,name:store.name,api:previous?.api||api});
   }
   window.dispatchEvent(new Event('beelieve-stores-ready'));
  }catch{/* Keep the local showcase available if a read fails. */}
 }
 async function marketplace(query='',offset=0,type=''){
  await ready;
  return request('/marketplace?q='+encodeURIComponent(query)+'&offset='+offset+'&type='+encodeURIComponent(type),'GET',undefined,await token());
 }
 function localStore(store){return canonical(store.api)===canonical(api)}
 async function nearby(store,method,suffix=''){
  await ready;
  if(store)await sameServer(store);
  return request('/nearby'+(store?'/'+encodeURIComponent(store.id)+suffix:''),method,undefined,await token());
 }
 async function showcaseWrite(store,method,origin){
  await ready;
  await sameServer(store);
  return request('/showcase/'+encodeURIComponent(store.id),method,method==='DELETE'?undefined:origin,await token());
 }
 async function acceptIdentity(data){const changed=entry&&entry.account_id!==data.account_id;if(changed){try{await request('/logout','POST',{},await token());}catch(e){if(e.status!==401)throw e;}}window.BeelieveOffline?.clear();entry=null;persist({...data,grants:{}});if(changed){document.documentElement.dataset.identityLocked='true';location.href='minhas-lojas.html';return;}unlock();}
 function unlock(){hideRoot();delete document.documentElement.dataset.identityLocked;resolveReady();addAccountButton();void syncStores();}
 function accountForm(mode='register'){
  const card=frame(mode==='login'?'Entrar no Beelieve':mode==='reset'?'Recuperar minha senha':'Crie sua conta Beelieve','Use seu e-mail para entrar e recuperar a senha. Suas lojas e seus históricos continuam separados.');
  const form=el('form'),address=field(form,'E-mail','email','email');address.maxLength=254;
  let password,confirmation;if(mode!=='reset'){password=field(form,'Senha'+(mode==='register'?' (mínimo de 12 caracteres)':''),'password','password');password.maxLength=128;if(mode==='register'){password.minLength=12;password.autocomplete='new-password';confirmation=field(form,'Repita a senha','confirmation','password');confirmation.autocomplete='new-password';}}
  const status=el('p');status.setAttribute('role','alert');const send=el('button',mode==='login'?'Entrar':mode==='reset'?'Enviar código de recuperação':'Criar conta e confirmar e-mail');send.className='primary';send.type='submit';form.append(status,send);card.append(form);
  form.onsubmit=e=>{e.preventDefault();void submit(form,status,async()=>{
   if(confirmation&&confirmation.value!==password.value)throw Error('As senhas não coincidem.');
   if(mode==='login'){const data=await request('/login','POST',{email:address.value.trim(),password:password.value});await acceptIdentity(data);return;}
   const data=await request(mode==='reset'?'/recovery':'/register','POST',mode==='reset'?{email:address.value.trim()}:{email:address.value.trim(),password:password.value});if(password)password.value='';if(confirmation)confirmation.value='';verifyForm(mode,data,address.value.trim());
  });};
  card.append(button(mode==='login'?'Ainda não tenho conta':'Já tenho conta',()=>accountForm(mode==='login'?'register':'login')));
  if(mode!=='reset')card.append(button('Esqueci minha senha',()=>accountForm('reset')));
  const policy=el('a','Política de Privacidade');policy.href=api+'/privacy';policy.target='_blank';policy.rel='noopener noreferrer';card.append(el('p','O cadastro não autoriza campanhas de marketing.'),policy);address.focus();
  if(document.documentElement.dataset.identityLocked!=='true')card.append(button('Voltar ao aplicativo',hideRoot));
 }
 function verifyForm(mode,data,address){
  const card=frame('Confirme seu e-mail',data.notice+' E-mail informado: '+address),form=el('form'),code=field(form,'Código recebido por e-mail','code');code.inputMode='numeric';code.autocomplete='one-time-code';code.maxLength=8;
  let password,confirmation;if(mode==='reset'){password=field(form,'Nova senha (mínimo de 12 caracteres)','password','password');password.minLength=12;password.autocomplete='new-password';confirmation=field(form,'Repita a nova senha','confirmation','password');confirmation.autocomplete='new-password';}
  const status=el('p');status.setAttribute('role','alert');const send=el('button',mode==='reset'?'Confirmar e redefinir senha':'Confirmar e continuar');send.className='primary';send.type='submit';form.append(status,send);card.append(form,el('small','O código expira em 5 minutos. Confira também o spam. Não é necessário informar um código a cada entrada.'));
  form.onsubmit=e=>{e.preventDefault();void submit(form,status,async()=>{if(password&&password.value!==confirmation.value)throw Error('As senhas não coincidem.');const result=await request('/verify','POST',{challenge_id:data.challenge_id,code:code.value.trim(),...(password?{password:password.value}:{})});await acceptIdentity(result);});};
  card.append(button('Reenviar código',async()=>{const next=await request('/resend','POST',{challenge_id:data.challenge_id});verifyForm(mode,next,address);}),button('Voltar ao acesso',()=>accountForm('login')));code.focus();
 }
 function offlineTarget(){
  const params=new URLSearchParams(location.search);
  const shop=params.get('shop')||params.get('loja');
  if(!shop)return null;
  const role=location.pathname.endsWith('/salon.html')?params.get('role')||'customer':(location.pathname.endsWith('/gestao-conectada.html')||params.has('admin')||params.has('painel'))?'merchant':'customer';
  const store=window.DoceStores?.parse(shop,params.get('api')||location.origin);
  if(!store)return [];
  return [store.api,store.id,role==='admin'?'merchant':role];
 }
 async function readOffline(error){
  if(!window.BeelieveOffline||!(error.offline||error.status>=500))return false;
  try{return await window.BeelieveOffline.show(offlineTarget());}catch{return false;}
 }
 function resumeSession(){
  const url=new URL(location.href);
  for(const key of ['ref','invite','activation','code','convite','ativacao','proof','token'])url.searchParams.delete(key);
  url.hash='';
  location.replace(url.href);
 }
 window.BeelieveOffline?.init({
  read,api,frame,button,sameServer:origin=>canonical(origin)===canonical(api),
  probe:async saved=>{
   const user=await request('/me','GET',undefined,saved.access_token);
   if(user.account_id!==saved.account_id)throw Object.assign(Error('A conta mudou.'),{status:403});
  },
  resume:resumeSession,
  exit:()=>{window.BeelieveOffline?.clear();localStorage.removeItem(KEY);entry=null;location.replace('minhas-lojas.html');}
 });
 async function boot(){
  root=el('div');root.id='beelieve-identity-root';document.body.append(root);frame('Seu acesso Beelieve','Conferindo sua sessão…');
  try{await checkServerIdentity();const saved=read();if(saved){entry=saved;await token();await request('/me','GET',undefined,entry.access_token);localStorage.setItem('beelieve-has-account-v1','1');unlock();}else accountForm(localStorage.getItem('beelieve-has-account-v1')?'login':'register');}
  catch(e){
   if([401,403].includes(e.status))window.BeelieveOffline?.clear();
   if(await readOffline(e))return;
   const card=frame('Vamos recuperar seu acesso',e.message);
   if(read()?.refresh_token&&(e.offline||e.status>=500)){
    card.append(el('p','A consulta offline exige uma sessão e um acesso à loja válidos com dados salvos. Vamos tentar reconectar automaticamente.'));
    let wait=5000;
    const retry=async()=>{
     if(!root.isConnected||root.firstElementChild!==card)return;
     if(!document.hidden&&navigator.onLine!==false){
      try{
       await checkServerIdentity();
       const response=await fetch(api+'/identity/accounts/me',{method:'GET',cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(8000)});
       if(root.isConnected&&root.firstElementChild===card&&response.status===401){resumeSession();return;}
      }catch{}
     }
     if(root.isConnected){setTimeout(retry,wait);wait=Math.min(30000,wait*2);}
    };
    setTimeout(retry,wait);
   }
   card.append(button('Tentar novamente',()=>{root.remove();void boot();},true),button('Entrar com e-mail e senha',()=>accountForm('login')));}
 }
 async function sameServer(store){await window.ElumeServerRouting?.resolve(store,'customer');if(canonical(store.api)!==canonical(api))throw Error('Esta loja usa outra instalação do servidor. Sua conta e seus dados não serão transferidos para outro servidor.');}
 const storeKey=(s,role)=>JSON.stringify([s.api,s.id,role]);
 async function exchange(store,role){return request('/shops/'+encodeURIComponent(store.id)+'/'+role+'/access','POST',{},await token());}
 async function bindDialog(store,role,proof=''){
  return new Promise(resolve=>{
   const card=frame('Vincular acesso à loja',store.name||store.id),status=el('p');status.setAttribute('role','alert');card.append(el('p','Conta Beelieve: '+entry.email),el('p',role==='merchant'?'O convite do Master autoriza administrar esta loja.':role==='professional'?'O convite do estabelecimento autoriza sua área profissional.':'Seu perfil e suas compras continuam exclusivos desta loja.'));
   const done=async body=>{if(busy)return;busy=true;status.textContent='Conferindo vínculo…';try{await request('/shops/'+encodeURIComponent(store.id)+'/'+role+'/bind','POST',{...body,confirmed:true},await token());if(body.proof){entry.migratedStores={...(entry.migratedStores||{}),[storeKey(store,role)]:true};localStorage.setItem(KEY,JSON.stringify(entry));}hideRoot();resolve();}catch(e){status.textContent=e.message;}finally{busy=false;}};
   if(proof)card.append(button('Vincular meus dados já existentes neste aparelho',async()=>{if(confirm('Vincular o acesso já comprovado de '+(store.name||'esta loja')+' à conta '+entry.email+'? Os registros permanecem nesta loja.'))await done({proof});},true));
   if(role==='customer')card.append(button('Criar meu perfil nesta loja',async()=>{if(confirm('Criar um perfil novo nesta loja para '+entry.email+'? Históricos de contas anteriores não serão incorporados. Se já tem uma conta antiga, use o acesso anterior.'))await done({});},!proof));
   else{const form=el('form'),invite=field(form,role==='merchant'?'Convite secreto do Master':'Convite do profissional','invitation','password'),send=el('button','Conferir e vincular convite');send.type='submit';send.className='primary';form.append(send);form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())void done({invitation:invite.value.trim()});};card.append(form);}
   if(role!=='professional'){
    const details=el('details'),summary=el('summary','Já tenho usuário e senha da versão anterior'),form=el('form'),username=field(form,'Usuário anterior nesta loja','username'),password=field(form,'Senha anterior nesta loja','password','password'),send=el('button','Comprovar e vincular meu acesso');send.type='submit';form.append(send);details.append(summary,form);card.append(details);
    form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity()||busy)return;busy=true;status.textContent='Conferindo acesso anterior…';void legacy.request(store,role,'/login','POST',{username:username.value.trim(),password:password.value}).then(async data=>{password.value='';busy=false;if(confirm('Vincular este acesso comprovado à conta '+entry.email+'?'))await done({proof:data.access_token});}).catch(e=>{busy=false;status.textContent=e.message;});};
   }
   card.append(status,button('Voltar à vitrine',()=>{location.href='minhas-lojas.html';}));
  });
 }
 async function accessForStore(store,role,proof=''){
  await ready;await sameServer(store);const k=storeKey(store,role),cached=entry.grants?.[k];if(cached&&cached.expires>Date.now())return cached;
  if(flights.has(k))return flights.get(k);
  const task=(async()=>{let data;try{data=await exchange(store,role);}catch(e){if(e.status!==409&&!(role==='professional'&&e.status===403))throw e;if(!store.name){try{const r=await fetch(store.api+'/public/shops/'+encodeURIComponent(store.id)+'/identity',{cache:'no-store',headers:{Accept:'application/json'}}),publicIdentity=await r.json();if(r.ok&&publicIdentity.shop?.id===store.id)store.name=publicIdentity.shop.name;}catch{}}await bindDialog(store,role,proof.startsWith('bg_')?'':proof);data=await exchange(store,role);}
   if(data.account_id!==entry?.account_id)throw Error('A conta mudou durante a conexão. Abra novamente esta loja.');const next={...data,username:entry.email,expires:Date.now()+data.expires_in_seconds*1000-30000};entry.grants={...(entry.grants||{}),[k]:next};localStorage.setItem(KEY,JSON.stringify(entry));return next;})().finally(()=>flights.delete(k));flights.set(k,task);return task;
 }
 async function customer(store,state={}){
  await ready;const owner=state.identityAccountId,proof=!owner||owner===entry.account_id?state.token||'':'';
  const data=await accessForStore(store,'customer',proof.startsWith('bg_')?'':proof);
  return {data,changed:!!state.customerId&&state.customerId!==data.customer_id,accountId:entry.account_id};
 }
 async function professional(store){await ready;let previous;try{previous=JSON.parse(localStorage.getItem('salon-professional:'+JSON.stringify([store.api,store.id]))||'null');}catch{}return accessForStore(store,'professional',previous?.identityAccountId&&previous.identityAccountId!==entry.account_id?'':previous?.access_token||'');}
 async function logout(){if(!confirm('Sair da conta Beelieve neste aparelho? Os históricos e rascunhos continuam preservados; nada pendente será enviado.'))return;await request('/logout','POST',{},await token());window.BeelieveOffline?.clear();localStorage.removeItem(KEY);entry=null;location.href='minhas-lojas.html';}
 async function myStores(){const card=frame('Minhas lojas e acessos','Escolha o estabelecimento e a área autorizada.'),status=el('p','Carregando seus vínculos…');card.append(status);try{const data=await request('/shops','GET',undefined,await token());status.textContent=data.items.length?'':'Você ainda não vinculou uma loja. Adicione-a pelo QR Code ou pelo link fornecido pelo estabelecimento.';for(const store of data.items){
   if(store.role==='reception'){
    card.append(button(store.name+' · Recepção',()=>window.BeelieveClinic.desk(store,async(suffix,method,body)=>request('/shops/'+encodeURIComponent(store.id)+'/reception'+suffix,method,body,await token()))));
    continue;
   }
   const link=el('a',store.name+' · '+({customer:store.business_type==='clinic'?'Paciente':'Cliente',merchant:'Administração',professional:'Profissional'}[store.role]));const route=store.role==='professional'?'salon.html?role=professional&shop=':store.role==='merchant'?'index.html?admin=1&entrar=1&shop=':'index.html?loja=';link.href=route+encodeURIComponent(store.id)+'&api='+encodeURIComponent(api);const line=el('p');line.append(link);card.append(line);}}catch(e){status.textContent=e.message;}card.append(button('Voltar',hideRoot));}
 function importOldStores(){let stores=[];try{stores=JSON.parse(localStorage.getItem('doce-saved-shops-v1')||'[]');}catch{}if(!Array.isArray(stores)||!stores.length){alert('Não há lojas da versão anterior guardadas neste aparelho.');return;}if(!confirm('Adicionar as lojas públicas salvas neste aparelho à sua vitrine? Isso não vincula contas nem incorpora históricos.'))return;for(const store of stores){try{window.DoceStores?.registry.save(store);}catch{}}hideRoot();window.dispatchEvent(new Event('beelieve-stores-ready'));}
 async function workAccess(){
  const card=frame('Acessos de trabalho','Cadastre seu CPF para receber convites de lojas, salões e consultórios. Para comprar ou agendar como cliente, o CPF é dispensado.');
  const status=el('p');status.setAttribute('role','status');card.append(status,button('Voltar',hideRoot));
  const data=await request('/work-profile','GET',undefined,await token());
  if(!data.registered){
   const form=el('form');
   const cpf=field(form,'CPF','cpf');cpf.inputMode='numeric';cpf.maxLength=14;
   const password=field(form,'Confirme sua senha','password','password');
   const save=el('button','Cadastrar CPF');save.type='submit';save.className='primary';form.append(save);
   form.onsubmit=e=>{e.preventDefault();void submit(form,status,async()=>{
    try{await request('/work-profile','POST',{cpf:cpf.value.trim(),password:password.value},await token());}
    finally{password.value='';}
    await workAccess();
   });};
   card.append(form);return;
  }
  const invites=await request('/work-invitations','GET',undefined,await token());
  status.textContent=invites.items.length?'Escolha o convite que deseja aceitar.':'CPF cadastrado. Nenhum convite pendente.';
  for(const invite of invites.items){
   const role=invite.role==='reception'?'Recepção':invite.additional?'Administrador adicional':invite.role==='merchant'?'Responsável':'Profissional';
   card.append(button('Aceitar acesso · '+invite.shop+' · '+role,async()=>{
    if(!confirm('Aceitar o papel de '+role.toLowerCase()+' em '+invite.shop+'?'))return;
    await request('/work-invitations/'+encodeURIComponent(invite.id)+'/accept','POST',{},await token());
    await syncStores();
    await myStores();
   }));
  }
 }
 function mountAccount(host){
  if(!host||host.dataset.identityAccountMounted)return;host.dataset.identityAccountMounted='true';
  const panel=el('section');panel.className='beelieve-account-panel';panel.setAttribute('aria-label','Conta Beelieve');
  const email=el('p',entry.email);email.className='beelieve-account-email';
  const actions=el('div');actions.className='beelieve-account-actions';
  actions.append(button('Minhas lojas e acessos',myStores),button('Acessos de trabalho e convites',workAccess),button('Recuperar lojas salvas da versão anterior',importOldStores),button('Recuperar ou redefinir minha senha',()=>accountForm('reset')),button('Sair da conta Beelieve',logout));
  const deletion=el('a','Solicitar exclusão da conta e dos dados');deletion.className='beelieve-account-deletion';deletion.href=api+'/privacy#exclusao';deletion.target='_blank';deletion.rel='noopener noreferrer';
  panel.append(el('h3','Conta Beelieve'),email,el('p','E-mail confirmado para entrada e recuperação. Você permanece conectado neste aparelho.'),actions,deletion);host.append(panel);
 }
 function addAccountButton(){
  const actions=document.querySelector('header .headright');
  const host=actions||document.querySelector('.elume-brand,header');
  if(!host||document.getElementById('beelieve-account-button'))return;
  const label='Minha conta Beelieve';
  const shortcut=button(label,()=>{
   const card=frame('Sua conta Beelieve','Seus acessos continuam separados por loja e papel.');
   mountAccount(card);
   const back=button('Voltar',()=>{hideRoot();shortcut.focus();});
   card.append(back);back.focus();
  });
  shortcut.id='beelieve-account-button';
  shortcut.classList.add('beelieve-account-shortcut');
  if(actions){
   shortcut.setAttribute('aria-label',label);
   shortcut.title=label;
   shortcut.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>';
   const showcase=actions.querySelector('.showcase-link,#salon-showcase');
   if(showcase){showcase.insertAdjacentElement('afterend',shortcut);return;}
  }
  host.append(shortcut);
 }

 const active=()=>!!entry;
 window.BeelieveIdentity={ready,active,marketplace,localStore,nearby,showcaseWrite,customer,professional,accessForStore,mountAccount,logout,accountForm,checkServerIdentity,serverApi:()=>api,accountId:()=>entry?.account_id,canMigrateDraft:store=>!!entry?.migratedStores?.[storeKey(store,'merchant')],finishDraftMigration:store=>{if(entry?.migratedStores){delete entry.migratedStores[storeKey(store,'merchant')];localStorage.setItem(KEY,JSON.stringify(entry));}}};
 if(legacy)window.BeelieveAuth={...legacy,
  saved:(store,role)=>entry?.grants?.[storeKey(store,role)]||legacy.saved(store,role),
  access:async(store,role)=>{await ready;const old=legacy.saved(store,role);const data=await accessForStore(store,role,old?.access_token?.startsWith('bg_')?'':old?.access_token||'');return data.access_token;},
  mount:async host=>{await ready;mountAccount(host);},
  open:async(ctx,mode)=>{await ready;if(mode==='reset'||mode==='password'){accountForm('reset');return;}const old=ctx.getToken?.()||legacy.saved(ctx.store,ctx.role)?.access_token||'';const data=await accessForStore(ctx.store,ctx.role,old.startsWith('bg_')?'':old);await ctx.setToken?.(data.access_token,true,data.customer_id);await ctx.refresh?.();},
  logout
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void boot(),{once:true});else void boot();
 window.addEventListener('storage',event=>{if(event.key!==KEY||!entry)return;let next;try{next=JSON.parse(event.newValue||'null');}catch{}if(next?.account_id!==entry.account_id){document.documentElement.dataset.identityLocked='true';const card=frame('O acesso mudou em outra aba','Seus dados foram preservados. Atualize para usar a conta ativa; nada pendente será enviado.');card.append(button('Atualizar meu acesso',()=>location.reload(),true));}});
})();
