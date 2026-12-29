/* Owner publishes drafts; professionals confirm each action before immediate submission. */
(()=>{
 'use strict';
 const term=(standard,clinical)=>store?.business_type==='clinic'?clinical:standard;
 const params=new URLSearchParams(location.search),role=['admin','professional'].includes(params.get('role'))?params.get('role'):'customer';
 if(document.documentElement)document.documentElement.dataset.businessRole=role;
 const showcase=document.getElementById('salon-showcase');if(showcase)showcase.hidden=role!=='customer';
 const $=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const date=x=>new Date(x).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'});
 const time=x=>new Date(x).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
 const stamp=x=>date(x)+' · '+time(x),today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 const status={confirmed:'Confirmado',get arrived(){return term('Cliente chegou', 'Paciente chegou')},in_service:'Em atendimento',completed:'Concluído',cancelled:'Cancelado',no_show:'Não compareceu',pending:'Aguardando aceite',accepted:'Aceito',declined:'Recusado',expired:'Prazo encerrado',waiting:'Na espera',booked:'Agendado'};
 let store,token='',expires=0,publicData,catalog,profile={},benefits={},vouchers=[],referral=null,config={revision:0,data:{}},items=[],queue=[],offers=[],favorites=[],waits=[],gaps=[],page=role==='customer'?'home':'dashboard',selectedDay=today(),draft={commands:[],config:null},draftKey,customerState,professionalId='',working=false,ctx;
 const paths={admin:'/admin/shops/',professional:'/professional/shops/',customer:'/public/shops/'};
 const root=()=>paths[role]+encodeURIComponent(store.id),salon=()=>root()+(role==='customer'?'/me':'')+'/salon';
 function message(text,error=false){const n=$('salon-message');n.textContent=text;n.className='visible'+(error?' error':'');clearTimeout(message.timer);message.timer=setTimeout(()=>n.className='',6500);}
 const offlineRole=role==='admin'?'merchant':role;
 function offerOffline(error){
  if(store&&(error.offline||error.status>=500)&&!document.querySelector('dialog[open]')&&!working)
   return window.BeelieveOffline?.show([store.api,store.id,offlineRole]);
 }
 async function raw(path,method='GET',body,auth=true){
  if(role==='professional'&&auth&&window.BeelieveIdentity)token=(await BeelieveIdentity.professional(store)).access_token;
  if(role==='admin'&&auth&&Date.now()>=expires)await authenticate();
  if(role==='customer'&&auth&&window.BeelieveAuth){const renewed=await BeelieveAuth.access(store,'customer');if(renewed){token=renewed;if(customerState)customerState.token=token;}}
  const controller=method==='GET'?new AbortController():null;
  const timer=controller?setTimeout(()=>controller.abort(),12000):null;
  let response;try{response=await fetch(store.api+path,{method,...(controller?{signal:controller.signal}:{}),cache:'no-store',headers:{Accept:'application/json',...((path.includes('/passkeys/')||path.endsWith('/me/account'))&&window.Capacitor?.isNativePlatform?.()?{'X-Elume-Passkey-Platform':'android'}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});}catch{throw Object.assign(Error(role==='professional'?'Não foi possível confirmar o salvamento. Confira a ação pendente em Minha área.':term('Não foi possível acessar o salão. Seu rascunho foi preservado.', 'Não foi possível acessar o consultório. Seu rascunho foi preservado.')),{offline:method==='GET'});}
  finally{if(controller)clearTimeout(timer);}
  let data;try{data=await response.json();}catch{throw Object.assign(Error(term('O salão está temporariamente indisponível.', 'O consultório está temporariamente indisponível.')),{offline:method==='GET'});}
  if(!response.ok){const error=Error(typeof data.detail==='string'?data.detail:'Confira os campos e tente novamente.');error.status=response.status;if(auth&&[401,403].includes(response.status))window.BeelieveOffline?.revoke(store,offlineRole,token);
  if(response.status===401)expires=0;throw error;}return data;
 }
 async function authenticate(){
  if(window.BeelieveAuth){const next=await BeelieveAuth.access(store,'merchant');if(next){token=next;expires=BeelieveAuth.saved(store,'merchant').expires;return;}}
  const database=await new Promise((resolve,reject)=>{const r=indexedDB.open('doce-atelie-admin-keys',1);r.onupgradeneeded=()=>r.result.createObjectStore('keys');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  let keys;try{keys=await new Promise((resolve,reject)=>{const t=database.transaction('keys','readonly'),bucket=t.objectStore('keys'),name='doce-admin-key-'+store.id+'@'+store.api,p=bucket.get(name),u=bucket.get(name+'-public');t.oncomplete=()=>resolve({privateKey:p.result,publicKey:u.result});t.onerror=()=>reject(t.error);});}finally{database.close();}
  if(!keys.privateKey||!keys.publicKey)throw Error(term('Autorize este aparelho na administração da loja antes de abrir a gestão de serviços.', 'Autorize este aparelho na administração da loja antes de abrir a gestão de consultas.'));
  const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  const challenge=await raw('/auth/shops/'+store.id+'/challenge','POST',{public_key:hex(await crypto.subtle.exportKey('raw',keys.publicKey))},false);
  const result=await raw('/auth/shops/'+store.id+'/session','POST',{challenge_id:challenge.challenge_id,nonce:challenge.nonce,signature:hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(challenge.nonce)))},false);
  token=result.access_token;expires=Date.now()+20*60000;
 }
 function authContext(){return {store,role:role==='admin'?'merchant':'customer',getCustomerId:()=>customerState?.customerId,getToken:()=>token,setToken:async(next,replace=false,customerId)=>{token=next;expires=0;if(role==='customer'){if(replace&&customerId!==customerState?.customerId)customerState={};customerState=customerState||{};customerState.token=next;if(customerId)customerState.customerId=customerId;localStorage.setItem('doce-customer-v2:'+DoceStores.key(store),JSON.stringify(customerState));}},refresh:()=>location.reload()};}
 async function requireAccount(){if(window.BeelieveIdentity?.active())return true;if(role!=='customer'||!window.BeelieveAuth)return true;const status=await BeelieveAuth.request(store,'customer','','GET',undefined,await BeelieveAuth.access(store,'customer')||token);if(status.registered)return true;BeelieveAuth.open(authContext(),'register');return false;}
 function saveDraft(){localStorage.setItem(draftKey,JSON.stringify(draft));syncBanner();}
 let professionalSubmit,professionalRefreshFailed=false,management=null,financeAvailable=true,pricePolicy={authority:'salon',settlement:null};
 function confirmProfessional(summary){
  return new Promise(resolve=>{
   const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Conferir alteração profissional');
   const heading=document.createElement('h2');heading.textContent='Conferir alteração';
   const details=document.createElement('p');details.style.whiteSpace='pre-wrap';details.textContent=summary;
   const actions=document.createElement('div');actions.className='actions';
   const cancel=document.createElement('button');cancel.className='btn';cancel.textContent='Voltar e revisar';
   const accept=document.createElement('button');accept.className='btn primary';accept.textContent='Confirmar e salvar';
   let settled=false;const finish=result=>{if(settled)return;settled=true;dialog.close();dialog.remove();resolve(result);};
   cancel.onclick=()=>finish(false);accept.onclick=()=>finish(true);
   dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false);});
   actions.append(cancel,accept);dialog.append(heading,details,actions);document.body.append(dialog);window.ElumeSalonIcons?.decorate(dialog);dialog.showModal();cancel.focus();
  });
 }
 function professionalSummary(operation){
  const b=operation.body||{},p=professionals()[0],lines=[store.name,role==='admin'?term('Dono do salão', 'Responsável do consultório'):'Profissional: '+(p?.name||''),operation.label||'Confirmar ação'];
  if(role==='admin'&&b.professional_id){const staff=(config?.data?.professionals||[]).find(x=>x.id===b.professional_id);if(staff)lines.push('Profissional: '+staff.name);}
  if(operation.kind==='schedule'){
   const key=w=>Date.parse(w.start)+':'+Date.parse(w.end);
   for(const [kind,label] of [['windows','Atendimento'],['blocks','Pausa/bloqueio']]){
    const before=p?.[kind]||[],after=b[kind]||[];
    for(const w of after.filter(w=>!before.some(old=>key(old)===key(w))))lines.push('Adicionar '+label+': '+stamp(w.start)+' até '+stamp(w.end));
    for(const w of before.filter(w=>!after.some(next=>key(next)===key(w))))lines.push('Remover '+label+': '+stamp(w.start)+' até '+stamp(w.end));
   }
  }else{
   const id=operation.path.match(/\/appointments\/([^/]+)/)?.[1],appointment=items.find(a=>a.id===id)||items.find(a=>a.customer_id===b.customer_id);
   if(appointment)lines.push((appointment.customer_name||term('Cliente', 'Paciente'))+' · '+appointment.service+' · '+stamp(appointment.start),'Situação atual: '+(status[appointment.status]||appointment.status));
   if(b.service_id){const service=services().find(s=>s.id===b.service_id);if(service)lines.push(service.name+' · '+service.minutes+' min · '+money(service.price_cents));}
   if(b.service_ids)lines.push(term('Serviços: ', 'Consultas: ')+b.service_ids.map(id=>services().find(s=>s.id===id)?.name||id).join(', '));
   if(operation.path.includes('/prices/')){const s=services().find(s=>operation.path.endsWith('/prices/'+encodeURIComponent(s.id)));lines.push(s?.name||term('Serviço', 'Consulta'),'Preço definido por você: '+money(b.price_cents),professionalRuleLabel());const own=ownShareAt(b.price_cents);if(own!==null)lines.push('Seu repasse estimado por atendimento concluído: '+money(own));}
   if(operation.path.endsWith('/presence'))lines.push(b.online?'Aceitar novas reservas na jornada publicada.':'Pausar novas reservas; compromissos existentes continuam válidos. Para não cumprir um compromisso, informe uma ausência.');
   if(operation.path.endsWith('/absences'))lines.push(''+term('Salão', 'Consultório')+' e '+term('clientes', 'pacientes')+' dos atendimentos afetados serão avisados. O compromisso original fica sinalizado até uma alternativa ser aceita ou cancelamento confirmado.');
   if(b.start)lines.push('Horário: '+stamp(b.start)+(b.end?' até '+stamp(b.end):''));
   if(b.remaining_minutes)lines.push('Tempo restante: '+b.remaining_minutes+' min');
   if(b.response_minutes)lines.push(term('Resposta por cliente: ', 'Resposta por paciente: ')+b.response_minutes+' min');
   if(b.expires_minutes)lines.push('Prazo de aceite: '+b.expires_minutes+' min');
   const gap=gaps.find(g=>operation.path.endsWith('/gaps/'+g.id));if(gap)lines.push('Disponibilidade: '+stamp(gap.start)+' até '+stamp(gap.end));
  }
  lines.push('Horários no fuso deste aparelho: '+Intl.DateTimeFormat().resolvedOptions().timeZone,term('Confirmar e salvar no salão agora?', 'Confirmar e salvar no consultório agora?'));
  return lines.join('\n\n');
 }
 async function executeProfessional(operation){
  if(!['professional','admin'].includes(role)||working)return false;
  professionalRefreshFailed=false;
  professionalSubmit||=window.ElumeProfessionalSubmit.create({
   confirm:confirmProfessional,
   begin:()=>{working=true;syncBanner();const end=DoceLoading.begin();return()=>{working=false;end();syncBanner();};},
   track:op=>{if(role==='admin')return;if(op.kind==='schedule')draft.schedule=op.body;else if(!draft.commands.includes(op))draft.commands.push(op);saveDraft();},
   request:op=>{if(!op.path.startsWith(salon()+'/'))throw Error(role==='admin'?term('Ação não pertence a este salão.', 'Ação não pertence a este consultório.'):'Ação não pertence à sua área profissional.');return raw(op.path,op.method,op.body);},
   commit:(op,result)=>{if(role==='admin'){if(result?.code)setTimeout(()=>invitationModal(result.code));return;}if(op.kind==='schedule')draft.schedule=null;else draft.commands=draft.commands.filter(c=>c!==op);saveDraft();},
   refresh:()=>load(),
   onRefreshError:()=>{professionalRefreshFailed=true;message(term('Ação salva no salão. Não foi possível atualizar a tela; toque em Atualizar.', 'Ação salva no consultório. Não foi possível atualizar a tela; toque em Atualizar.'),true);}
  });
  try{const saved=await professionalSubmit.execute(operation,professionalSummary(operation));if(saved&&!professionalRefreshFailed)message(role==='admin'?term('Ação enviada. Clientes e equipe já veem a atualização.', 'Ação enviada. Pacientes e equipe já veem a atualização.'):term('Ação salva no salão.', 'Ação salva no consultório.'));return saved;}catch(error){if(role==='admin')throw Error(error.message+' Nada foi enviado; confira e tente de novo.');if($('salon-dialog').open)$('salon-dialog').close();page='account';render();throw Error(error.message+' A ação pode ser conferida em Minha área antes de tentar novamente.');}
 }
 function professionalRecoveryPanel(){
  return `<div class="elume-platform-signature"><img src="elume-logo-horizontal.svg" width="220" height="68" alt="Beelieve"></div><section class="panel stack"><h2>Confirmação por ação</h2><p>Confira o resumo e confirme para salvar diretamente ${term('no salão', 'no consultório')}. Não é necessário sincronizar depois.</p>${draft.schedule||draft.commands.length?'<div class="note">Há ações anteriores ou sem confirmação de salvamento. Nada é reenviado automaticamente. Confira o estado atual antes de tentar novamente.</div>':''}${draft.schedule?'<article><h3>Jornada e pausas pendentes</h3><pre style="white-space:pre-wrap;font:inherit">'+esc(professionalSummary({kind:'schedule',body:draft.schedule,label:'Jornada e pausas'}))+'</pre>'+button('Revisar e confirmar','retry-professional','schedule')+'</article>':''}${draft.commands.map((c,i)=>'<article><h3>'+esc(c.label||'Ação pendente')+'</h3><pre style="white-space:pre-wrap;font:inherit">'+esc(professionalSummary(c))+'</pre>'+button('Revisar e confirmar','retry-professional',String(i))+'</article>').join('')}<div class="actions">${button('Atualizar informações','refresh')}${pending()?button('Descartar ações pendentes','discard')+button('Exportar ações pendentes','export'):''}</div></section>`;
 }
 async function stage(path,method,body,label){
  if(method==='POST'&&(path.endsWith('/gaps')||path.endsWith('/proposals')||path.endsWith('/absences')))body={...body,request_id:body.request_id||crypto.randomUUID()};
  // Operation (agenda, encaixes, propostas, convites, acessos) is confirmed and sent at once by the
  // owner too; only salon configuration waits in the draft for Enviar alterações.
  if(role==='professional'||role==='admin')return executeProfessional({path,method,body,label});
  const appointmentPath=path.match(/^(.*\/appointments\/[^/]+)\/(command|estimate)$/)?.[1];
  if(appointmentPath)draft.commands=draft.commands.filter(c=>!c.path.startsWith(appointmentPath+'/'));
  draft.commands.push({path,method,body,label});saveDraft();message('Preparado neste aparelho. Toque em Enviar alterações para persistir.');render();return true;
 }
 function pending(){return !!draft.config||!!draft.schedule||draft.commands.length>0;}
 function syncText(){return working?'Enviando alterações…':pending()?'Há configurações salvas neste aparelho, ainda não enviadas.':'Configurações publicadas. Agenda, encaixes e propostas são enviados na hora, após sua confirmação.';}
 function syncBanner(){
  window.DoceAdminSync?.mount({dirty:role==='admin'&&pending(),running:working,onSend:send,onError:e=>message(e.message,true)});
  const status=$('salonSyncStatus');if(status)status.textContent=syncText();const summary=$('salonSettingsStatus');if(summary)summary.textContent=term('Serviços, equipe e funcionamento: ', 'Consultas, equipe e funcionamento: ')+syncText();
  const button=$('salonSettingsSend');if(button)button.disabled=working||!pending();
 }
 function connectionPanel(){if(role==='professional')return professionalRecoveryPanel();return `<div class="elume-platform-signature"><img src="elume-logo-horizontal.svg" width="220" height="68" alt="Beelieve"></div><section class="panel stack"><h2>Sincronização e rascunho</h2><p id="salonSyncStatus" role="status">${esc(syncText())}</p><button id="salonSettingsSend" class="btn primary" data-action="send" ${working||!pending()?'disabled':''}>Enviar alterações</button><button class="btn" data-action="refresh">Atualizar do servidor</button><button class="btn" data-action="export">Exportar rascunho</button>${pending()?'<button class="btn" data-action="discard">Descartar rascunho</button>':''}</section>`;}

 function invitationModal(code){modal(`<h2>Convite do profissional</h2><p>Válido por 24 horas e para um único uso. Compartilhe por um canal privado.</p><label class="field">Código<input readonly value="${esc(code)}"></label><p class="muted">O profissional abre este link e informa o código:</p><input readonly value="${esc(link('professional'))}"><div class="actions"><button class="btn" data-action="copy-invitation" data-code="${esc(code)}">Copiar convite</button></div>`);}
 async function send(){
  if(role!=='admin'||working)return;working=true;syncBanner();
  try{await DoceLoading.run(async()=>{
   if(draft.config){config=await raw(salon()+'/config','PUT',{...draft.config,revision:draft.configRevision});draft.config=null;saveDraft();}
   while(draft.commands.length){const c=draft.commands[0],result=await raw(c.path,c.method,c.body);draft.commands.shift();saveDraft();
    if(result.code)invitationModal(result.code);
   }
  });await load();message(term('Alterações enviadas para o salão.', 'Alterações enviadas para o consultório.'));}catch(e){message(e.message+' As ações ainda não enviadas continuam no rascunho.',true);}finally{working=false;syncBanner();}
 }
 function link(nextRole){const u=new URL('salon.html',document.baseURI);u.searchParams.set('shop',store.id);u.searchParams.set('api',store.api);u.searchParams.set('role',nextRole);return u.href;}
 function back(){const u=new URL('index.html',document.baseURI);u.searchParams.set(role==='admin'?'shop':'loja',store.id);u.searchParams.set('api',store.api);if(role==='admin'){u.searchParams.set('admin','1');u.searchParams.set('section','settings');}return u.href;}
 function modal(html){const content=$('salon-dialog-content'),dialog=$('salon-dialog');
  content.classList?.remove('bf-sheet');dialog.removeAttribute?.('aria-labelledby');
  content.innerHTML=html;
  window.BeelieveForms?.prepare(content,()=>dialog.close(),store?.name);
  window.ElumeSalonIcons?.decorate($('salon-dialog'));if(!$('salon-dialog').open)$('salon-dialog').showModal();}
 function icon(name){if(['chart','money','gift'].includes(name)&&window.ElumeSalonIcons)return window.ElumeSalonIcons.svg(name);const shapes={home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',calendar:'M4 5h16v16H4ZM8 2v6m8-6v6M4 10h16',heart:'M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-4 4 3 11 8 15 5-4 12-11 8-15Z',user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-3a8 8 0 0 1 16 0v3',settings:'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',megaphone:'M3 10v4l3 1 12 5V4L6 9Zm3-1v6m12-6a3 3 0 0 1 0 6M8 16l1 4h3l-1-3',tag:'M3 12V4h8l10 10-8 8ZM7.5 8.5h.01'};return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[name]||shapes.calendar}"/></svg>`;}
 function button(label,action,id='',primary=false){return `<button type="button" class="btn ${primary?'primary':''}" data-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`;}
 function empty(text){return `<div class="panel empty">${text}</div>`;}
 let agendaProfessional='',agendaStatus='',agendaQuery='',serviceQuery='',serviceCategory='';
 let calendarData=null,calendarMonth=today().slice(0,7),customerAgendaDay='';
 const calendarDate=value=>new Date(value).toLocaleDateString('sv-SE',{timeZone:catalog?.timezone||config?.data?.timezone||'America/Sao_Paulo'});
 const managementUi=()=>window.ElumeSalonManagement;
 const presencePanel=()=>role==='professional'?(managementUi()?.presence(professionals()[0])||''):'';
 const recoveryPanel=()=>role==='admin'?(managementUi()?.recovery(items,offers,button)||''):'';
 async function loadCalendar(){if(!['admin','professional'].includes(role))return;try{calendarData=await raw(salon()+'/calendar?month='+encodeURIComponent(calendarMonth));if(role==='professional'&&calendarData?.days&&!calendarData.days.some(d=>d.day===selectedDay&&(d.open_minutes>0||d.booked))){selectedDay=(calendarData.days.find(d=>d.editable)||calendarData.days.find(d=>d.open_minutes>0||d.booked))?.day||selectedDay;}}catch(e){if(e.status!==404)throw e;calendarData=null;}}
 function professionals(){return role==='admin'?(draft.config||config.data).professionals||[]:catalog?.professionals||[];}
 function services(){return role==='admin'?(draft.config||config.data).services||[]:catalog?.services||[];}
 function selectOptions(rows,selected=''){return rows.map(r=>`<option value="${esc(r.id)}" ${r.id===selected?'selected':''}>${esc(r.name)}</option>`).join('');}
 let ownerSettingsSection=['hours','profile','packages','priorities'].includes(params.get('settings'))?params.get('settings'):'services';
 let managementDays=30,managementRequest=0,managementLoading=false;
 let paintedSignature='';
 const dataSignature=()=>JSON.stringify([config,items,catalog,offers,gaps,management,calendarData,benefits,vouchers,profile]);
 function canBackgroundRefresh(){if(page==='dashboard'&&document.querySelector?.('.desk-row:focus-within'))return false;return window.ElumeSalonCalendarTools?.canRefresh({page,hidden:document.hidden,modal:!!$('salon-dialog')?.open||!!document.querySelector?.('dialog.clinic-sheet[open]'),working:working||managementLoading,focused:!!document.activeElement?.matches?.('input,select,textarea,summary,[contenteditable=true]'),dirty:!!document.querySelector?.('#salon-main form[data-user-edit]'),expanded:!!document.querySelector?.('#salon-main details[open]')})??false;}
 async function load({background=false}={}){
  if(window.BeelieveOffline?.isOpen()||background&&!canBackgroundRefresh())return;
  if(role==='admin'){
   const result=await Promise.all([raw(salon()+'/config'),raw(salon()+'/appointments'),raw(salon()+'/offers'),raw(salon()+'/gaps')]);config=result[0];items=result[1].items;offers=result[2].items;gaps=result[3].items;
   queue=[];if(config.data.enabled)for(const p of config.data.professionals||[]){const q=await raw(salon()+'/queue/'+encodeURIComponent(p.id));queue.push(...q.items);}
  }else if(role==='professional'){
   const result=await raw(salon());professionalId=result.professional.id;pricePolicy=result.price_policy||{authority:'salon',settlement:null};config={revision:result.schedule.revision,data:{opening_hours:result.opening_hours,timezone:result.timezone}};items=result.items;queue=result.queue;catalog={services:result.services,professionals:[{...result.professional,...result.schedule}]};
   const result2=await Promise.all([raw(salon()+'/offers'),raw(salon()+'/gaps')]);offers=result2[0].items;gaps=result2[1].items;
  }else{
   const result=await Promise.all([raw('/public/shops/'+store.id+'/salon','GET',undefined,false),raw(salon()+'/appointments'),raw(salon()+'/offers'),raw(salon()+'/favorites'),raw(salon()+'/waitlist'),raw('/public/shops/'+store.id+'/me')]);
   catalog=store.business_type==='clinic'?applyPackage(result[0],await raw(salon()+'/clinic/booking/options')):result[0];
   if(catalog.restricted&&!catalog.services.some(s=>s.category===serviceCategory))serviceCategory='';
   items=result[1].items.sort((a,b)=>{const active=x=>['confirmed','arrived','in_service'].includes(x.status);return Number(active(b))-Number(active(a))||(active(a)?Date.parse(a.start)-Date.parse(b.start):Date.parse(b.start)-Date.parse(a.start));});offers=result[2].items;favorites=result[3].items;waits=result[4].items;profile=result[5].profile;benefits=result[5].benefits;vouchers=result[5].vouchers;
   // Servers before 0.19.0 have no referral program; the Benefits page simply omits it.
   try{
    referral=await raw('/public/shops/'+store.id+'/me/referral');
    if(store.business_type==='clinic'&&(!referral?.prize?.trim()||referral.prize.trim()==='Benefício da loja'))referral=null;
   }catch{referral=null;}
   // Invitation links carry ?ref=; applied once per device, only while this customer is new.
   const invite=params.get('ref'),tried='elume-ref-tried:'+store.id;if(!background&&invite&&referral?.can_apply&&localStorage.getItem(tried)!==invite){localStorage.setItem(tried,invite);try{referral=await raw('/public/shops/'+store.id+'/me/referral','POST',{code:invite});}catch{}}
   queue=[];for(const a of items.filter(a=>['confirmed','arrived','in_service'].includes(a.status))){const estimate=await raw(salon()+'/appointments/'+a.id+'/estimate');if(estimate.estimate)queue.push(estimate.estimate);}
  }
  window.BeelieveOffline?.capture(store,offlineRole,token,'agenda',items,catalog?.timezone||config?.data?.timezone);
  if(role==='admin'&&window.ElumePlan){try{ElumePlan.set(await raw('/admin/shops/'+store.id+'/plan'));}catch{ElumePlan.set(null);}}if(role!=='customer'){try{const requestedDays=managementDays,result=await raw(salon()+'/dashboard?days='+requestedDays);if(requestedDays===managementDays)management=result;financeAvailable=true;}catch(error){if(error.status!==404)throw error;financeAvailable=false;management={unavailable:true};}}if(role!=='customer')await loadCalendar();if(!background||canBackgroundRefresh()&&dataSignature()!==paintedSignature)render();
 }
 // Keep the selection in this screen only. No patient identifiers are persisted.
 const clinicAgenda={mode:'week',date:'',visit:''};
 function lastReturn(a){
  if(role!=='professional'||a?.status!=='completed')return null;
  return offers.filter(o=>o.kind==='return'&&o.source_id===a.id)
   .sort((x,y)=>Date.parse(y.sent_at)-Date.parse(x.sent_at))[0];
 }
 function returnState(o){
  if(o.status==='pending'&&Date.parse(o.expires)<=Date.now())return 'expired';
  if(role!=='customer'&&o.status==='accepted'&&items.some(a=>a.id===o.appointment_id&&a.status==='cancelled'))return 'cancelled';
  return o.status;
 }
 function returnBadge(a,details=false){
  const o=lastReturn(a);
  if(!o)return '';
  const key=returnState(o);
  const label={pending:'Aguardando resposta',accepted:'Aceita',declined:'Recusada',expired:'Expirada sem resposta',cancelled:'Cancelada'}[key]||'Indisponível';
  const sent=o.sent_at?' · Enviada em '+stamp(o.sent_at):'';
  return '<span class="return-state" data-return-state="'+esc(key)+'">Retorno · '+esc(label+sent)+'</span>'+
   (details?'<p class="tiny">Horário proposto: '+esc(stamp(o.start))+(key==='pending'?' · Responder até '+esc(stamp(o.expires)):'')+'</p>':'');
 }
 function returnLocked(a){
  return role==='professional'&&a?.status==='completed'&&offers.some(o=>o.kind==='return'&&o.source_id===a.id&&['accepted','pending'].includes(returnState(o)));
 }
 function agendaExtras(){
  if(role==='professional')return presencePanel()+'<div class="actions">'+button('Editar jornada e pausas','windows',professionalId)+'</div>';
  const pending=offers.filter(o=>o.status==='pending'),previous=offers.filter(o=>o.status!=='pending');
  return (pending.length?'<section><h2>Propostas aguardando sua resposta</h2>'+pending.map(offerCard).join('')+'</section>':'')+(waits.some(w=>w.status==='waiting')?'<h2>Minha espera por encaixe</h2>'+waits.filter(w=>w.status==='waiting').map(w=>`<article class="panel"><strong>${esc(catalog.services.find(s=>s.id===w.service_id)?.name||term('Serviço', 'Consulta'))}</strong><p>Na espera</p>${button('Sair da espera','leave-wait',w.id)}</article>`).join(''):'')+(previous.length?'<details class="panel"><summary>Histórico de propostas</summary>'+previous.map(offerCard).join('')+'</details>':'');
 }
 function render(){
  paintedSignature=dataSignature();
  window.ElumeArea?.show({role:role==='admin'?'owner':role,name:store.name,professional:role==='professional'?catalog?.professionals?.[0]?.name:'',kind:store.business_type||'salon'});
  if(role==='admin')window.BeelieveMerchantStores?.mount({store,beforeSwitch:async()=>{if(working)throw Error('Aguarde o envio em andamento.');if([...document.querySelectorAll('form[data-form] input,form[data-form] textarea')].some(f=>f.value!==f.defaultValue&&f.type!=='hidden'&&f.type!=='checkbox'))throw Error('Salve ou conclua o formulário aberto antes de alternar de loja.');saveDraft();return true;}});
  if(role==='admin'&&!['dashboard','setup','agenda','marketing','campaigns','promotions'].includes(page))page='setup';
  if(role==='customer'&&page==='benefits'&&!showBenefits())page='appointments';
  const nav=role==='customer'?[['home','home','Início'],['appointments','calendar','Agenda'],['favorites','heart','Favoritos'],...(showBenefits()?[['benefits','gift',loyaltyActive()?'Benefícios':referral?.enabled?'Indicação':'Vouchers']]:[]),['account','user','Minha conta']]:role==='admin'?[['dashboard','chart','Meu painel'],['agenda','calendar','Agenda'],['setup','settings','Configurações'],['marketing','megaphone','Divulgação']]:[['dashboard','chart','Meu painel'],['agenda','calendar','Minha agenda'],['openings','clock','Encaixes'],['proposals','heart','Retornos'],...(role==='admin'?[['setup','settings','Configurações']]:[['account','user','Minha área']])];
  $('salon-nav').innerHTML=nav.map(([id,ic,label])=>`<button data-action="page" data-id="${id}" class="${(page===id||(id==='marketing'&&['campaigns','promotions'].includes(page)))?'active':''}" aria-current="${page===id?'page':'false'}">${icon(ic)}<span>${label}</span></button>`).join('');syncBanner();
  const timelineView=((role==='professional'&&page==='agenda')||(role==='customer'&&page==='appointments'));
  if(timelineView&&clinicAgenda.mode!=='month')$('salon-main').innerHTML=agendaExtras();
  else $('salon-main').innerHTML=role==='customer'?(page==='home'?customerHome():page==='appointments'?customerAppointments():page==='favorites'?favoritePage():page==='benefits'?benefitsPage():accountPage()):(page==='marketing'?marketingPage():page==='campaigns'?'<div id="elume-campaigns"></div>':page==='promotions'?'<div id="elume-promotions"></div>':page==='dashboard'?managementPage():page==='setup'?setupPage():page==='openings'?openingsPage():page==='proposals'?proposalPage():page==='account'?accountPage():agendaPage());
  if(store.business_type==='clinic'&&role==='admin'&&page==='setup'&&ownerSettingsSection==='priorities'){
   window.BeelieveClinic.priorities($('salon-main'),(suffix,method,body)=>raw(salon()+'/clinic/'+suffix,method,body));
  }
  if(store.business_type==='clinic'&&role==='admin'&&page==='setup'&&ownerSettingsSection==='packages'){
   window.BeelieveClinic.settings($('salon-main'),draft.config||config.data,editConfig,(suffix,method,body)=>raw(salon()+'/clinic/'+suffix,method,body));
  }
  if(store.business_type==='clinic'||timelineView)window.BeelieveClinic.mount($('salon-main'),role,page,items,(suffix,method,body)=>raw(salon()+'/clinic/'+suffix,method,body),{
   salon:store.business_type!=='clinic',returnBadge,state:clinicAgenda,calendarDate,shiftDay,timezone:catalog?.timezone||config?.data?.timezone||'America/Sao_Paulo',
   card:visit=>appointmentCard(visit,role==='professional'),
   navigate:()=>{
    page=role==='customer'?'appointments':'agenda';
    if(clinicAgenda.mode==='month'&&clinicAgenda.date){
     calendarMonth=clinicAgenda.date.slice(0,7);
     if(role==='customer')customerAgendaDay='';
     else if(calendarData?.month!==calendarMonth){
      selectedDay=clinicAgenda.date;
      void loadCalendar().then(()=>{if(page==='agenda'&&clinicAgenda.mode==='month')render();});
     }
    }
    render();window.scrollTo(0,0);
   },
   refresh:()=>runAction('refresh').catch(error=>message(error.message,true))
  });
  if(role==='customer'&&page==='account'){const host=document.createElement('div');$('salon-main').prepend(host);void window.BeelieveAuth?.mount(host,authContext());}
  if((role==='customer'&&page==='account')||(role==='professional'&&page==='account'))$('salon-main').insertAdjacentHTML('beforeend',window.BeelieveContact.panel());
  if(role==='customer'&&page==='account')void window.ElumeCustomerAccount?.mount($('customer-account-security'),{store,request:(path,method='GET',body,auth=true)=>raw('/public/shops/'+store.id+path,method,body,auth),setToken:async(next,replace=false,customerId)=>{if(!replace&&window.BeelieveAuth?.saved(store,'customer'))return;window.BeelieveAuth?.clear(store,'customer');if(replace&&customerId!==customerState?.customerId)customerState={};token=next;customerState.token=next;if(customerId)customerState.customerId=customerId;localStorage.setItem('doce-customer-v2:'+DoceStores.key(store),JSON.stringify(customerState));},refresh:()=>location.reload()});

  if(role!=='admin'&&page==='account'){const grid=document.createElement('div');grid.className='bee-tile-grid';for(const [label,mark,run]of [['Mensagens','✉',()=>window.DoceNotify?.open()],['Aparência','◐',()=>window.BeelieveAppearance?.open()]]){const entry=document.createElement('button');entry.type='button';entry.className='bee-action-tile';const title=document.createElement('span');title.textContent=label;const icon=document.createElement('span');icon.className='bee-tile-icon';icon.setAttribute('aria-hidden','true');icon.textContent=mark;entry.append(title,icon);entry.onclick=run;grid.append(entry);}$('salon-main').prepend(grid);}
  window.ElumeSalonIcons?.decorate($('salon-main'));window.BeelieveMerchantUI?.decorate($('salon-main'));window.ElumeSalonIcons?.decorate($('salon-nav'));
  if(role==='admin'&&page==='marketing'&&window.BeelieveMerchantUI?.marketingButton){
   if(window.BeeNearby)$('salon-main').querySelector('.panel').append(window.BeeNearby.manager((method,body)=>raw(root()+'/nearby',method,body)));
   $('salon-main').querySelector('.panel').append(window.BeelieveMerchantUI.marketingButton(
    method=>raw(root()+'/marketing-request',method,method==='POST'?{}:undefined),store.name));
  }
  const notifyArea=(text,error)=>message(text,!!error),areaKey=JSON.stringify([store.api,store.id]);
  if(role==='admin'&&page==='campaigns')void window.ElumeCampaigns?.mount($('elume-campaigns'),{key:areaKey,shopName:store.name,notify:notifyArea,plan:window.ElumePlan,request:(path,method='GET',body)=>DoceLoading.run(()=>raw(root()+path,method,body))});
  if(role==='admin'&&page==='promotions')void window.ElumePromotions?.mount($('elume-promotions'),{key:areaKey,notify:notifyArea,request:(path,method='GET',body)=>DoceLoading.run(()=>raw(root()+path,method,body))});
  if(role==='customer'&&page==='account')void window.ElumeConsent?.mount($('elume-offers'),{key:areaKey,notify:notifyArea,request:(path,method='GET',body)=>method==='GET'?raw(root()+path):DoceLoading.run(()=>raw(root()+path,method,body))});
 }
 function ruleLabel(rule){if(!rule)return 'Repasse ainda não configurado';return (rule.recipient==='salon'?term('Salão', 'Consultório'):'Profissional')+' recebe '+(rule.mode==='fixed'?money(rule.value):(rule.value/100).toLocaleString('pt-BR')+'%');}
 function professionalRuleLabel(){const r=pricePolicy.settlement;if(!r)return 'Seu repasse ainda não foi configurado';if(r.mode==='fixed')return 'Seu repasse: '+money(r.value)+' por atendimento';return 'Seu repasse: '+((r.recipient==='salon'?10000-r.value:r.value)/100).toLocaleString('pt-BR')+'% do preço';}
 function ownShareAt(cents){const r=pricePolicy.settlement;if(!r)return null;const share=r.mode==='fixed'?r.value:Math.round(cents*r.value/10000);return r.recipient==='salon'?cents-share:share;}
 function publicServicePrice(service){if(!catalog.pricing)return money(service.price_cents);const prices=catalog.pricing.filter(x=>x.service_id===service.id).map(x=>x.price_cents);if(!prices.length)return 'Aguardando preço';const low=Math.min(...prices),high=Math.max(...prices),was=catalog.pricing.find(x=>x.service_id===service.id&&x.price_cents===low)?.original_price_cents;return (was>low?'<span class="promo-was">de '+money(was)+'</span> por ':low!==high?'A partir de ':'')+money(low);}
 function managementPage(){
  const d=management;if(!d)return dailyBoard()+empty('Indicadores indisponíveis.')+button('Atualizar','refresh');if(d.unavailable)return dailyBoard()+`<section class="panel stack"><h1>Meu painel</h1><p>Atualize o servidor para usar painéis e regras de preço/repasse. Sua agenda continua disponível.</p><div class="actions">${button('Abrir agenda','page','agenda')}${button('Minha área','page',role==='admin'?'setup':'account')}</div></section>`;
  // Without management in the plan the owner keeps today's operation; indicators and finances are locked.
  if(role==='admin'&&window.ElumePlan&&!ElumePlan.included('management'))return dailyBoard()+presencePanel()+recoveryPanel()+`<div class="stats management-stats"><article class="panel"><strong>${d.completed_count}</strong><small>Atendimentos concluídos</small></article><article class="panel"><strong>${d.upcoming_count}</strong><small>Próximos atendimentos</small></article></div>`+ElumePlan.lockedPanel(term('Painéis gerenciais do salão', 'Painéis gerenciais do consultório'),[term('Parte estimada do salão e repasses por atendimento', 'Parte estimada do consultório e repasses por atendimento'),term('Gráficos de valor por dia, serviço e profissional', 'Gráficos de valor por dia, consulta e profissional'),'Ocupação e movimento do mês'])+`<div class="actions">${button(term('Configurar meu salão', 'Configurar meu consultório'),'page','setup')}${button('Visão da minha equipe','page','agenda')}</div>`;
  return dailyBoard()+presencePanel()+recoveryPanel()+`<section class="hero"><span class="eyebrow">${role==='admin'?term('Gestão do salão', 'Gestão do consultório'):'Gestão profissional'}</span><h1>${role==='admin'?'Resultados da equipe':'Meus resultados'}</h1><p>Indicadores da sua área · últimos ${d.period_days} dias.</p></section><div class="manager-toolbar" role="group" aria-label="Período gerencial">${[7,30,90].map(days=>`<button type="button" class="btn" data-action="management-period" data-id="${days}" aria-pressed="${managementDays===days}" ${managementLoading?'disabled':''}>${days} dias</button>`).join('')}<span role="status">${managementLoading?'Consultando período…':'Dados dos atendimentos concluídos no período selecionado'}</span></div>${window.BeelieveManagement?.salonView(window.BeelieveManagement.salon({items,offers,management:d,role,zone:config.data.timezone||catalog?.timezone||'America/Sao_Paulo'}),role)||''}<div class="stats management-stats"><article class="panel"><strong>${d.completed_count}</strong><small>Atendimentos concluídos</small></article><article class="panel"><strong>${d.upcoming_count}</strong><small>Próximos atendimentos</small></article><article class="panel financial-card"><strong>${money(d.own_amount_cents)}</strong><small>${role==='admin'?term('Parte estimada do salão', 'Parte estimada do consultório'):'Meu repasse estimado'}</small></article></div><p class="note">${esc(d.basis)}${d.unconfigured_count?' '+d.unconfigured_count+' atendimento(s) sem regra registrada, fora da estimativa financeira.':''}</p>${managementCharts(d)}${managementUi()?.calendar(calendarData,{selectedDay})||''}<div class="actions">${button('Atualizar meu painel','refresh')}${button(role==='admin'?term('Configurar meu salão', 'Configurar meu consultório'):'Meus preços e jornada','page',role==='admin'?'setup':'account')}${button(role==='admin'?'Visão da minha equipe':'Minha agenda','page','agenda')}</div>${role==='professional'?professionalPricesPanel():''}<section class="panel"><h2>${role==='admin'?term('Parte do salão por atendimento', 'Parte do consultório por atendimento'):'Meus repasses por atendimento'}</h2>${d.records.length?d.records.map(r=>`<article class="list-item"><div><strong>${esc(r.service)}</strong><small>${stamp(r.date)}${r.professional?' · '+esc(r.professional):''} · preço definido pelo ${r.price_source==='professional'?'profissional':term('salão', 'consultório')}</small></div><strong>${r.own_amount_cents===null?'Sem regra registrada':money(r.own_amount_cents)}</strong></article>`).join(''):'<p class="muted">Os atendimentos concluídos aparecerão aqui.</p>'}</section>`;
 }
 // Charts use only what this role's endpoints return: the owner sees the salon share,
 // a professional sees only their own transfers, never colleagues or salon totals.
 function managementCharts(d){
  const C=window.ElumeCharts;if(!C)return '';
  const own=role==='admin'?term('Parte do salão', 'Parte do consultório'):'Meu repasse',known=d.records.filter(r=>r.own_amount_cents!==null);
  const days=Math.min(d.period_days,90),perDay=C.daily(known,days,r=>new Date(r.date),r=>r.own_amount_cents).map(p=>({...p,tip:p.label+' · '+money(p.value)}));
  const group=key=>Object.values(known.reduce((m,r)=>{const k=r[key]||'Não informado';(m[k]||(m[k]={label:k,value:0,count:0})).value+=r.own_amount_cents;m[k].count++;return m;},{})).sort((a,b)=>b.value-a.value).map(g=>({...g,detail:money(g.value)+' · '+g.count+' atend.'}));
  const trend=days<=14?C.columns(perDay,{format:money,title:own+' por dia',empty:'Nenhum atendimento concluído no período.'}):C.area(perDay,{format:money,title:own+' por dia',empty:'Nenhum atendimento concluído no período.'});
  let html='<section class="panel chart-panel chart-wide"><div class="chart-head"><h2>'+own+' por dia</h2><span class="pill">'+days+' dias</span></div>'+trend+'</section>';
  html+='<section class="panel chart-panel"><h2>'+(role==='admin'?term('Serviços que mais rendem ao salão', 'Consultas que mais rendem ao consultório'):term('Meus serviços que mais rendem', 'Minhas consultas que mais rendem'))+'</h2>'+C.ranking(group('service'),{format:money,title:term('Por serviço', 'Por consulta'),empty:'Sem valores registrados.'})+'</section>';
  if(role==='admin'){
   html+='<section class="panel chart-panel"><h2>Parte do '+term('salão', 'consultório')+' por profissional</h2>'+C.ranking(group('professional'),{format:money,title:'Por profissional',empty:'Sem valores registrados.'})+'</section>';
   const m=calendarData;
   if(m&&m.days){
    const cur=m.comparison?.current||m.summary,prev=m.comparison?.previous,scheduled=Math.max(0,(m.summary.booked||0)-(m.summary.completed||0));
    const month=new Date(m.month+'-15').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
    html+='<section class="panel chart-panel chart-wide"><div class="chart-head"><h2>Movimento de '+esc(month)+'</h2><span class="pill">até o dia '+(m.comparison?.through_day||m.days.length)+'</span></div><div class="chart-tiles">'+
     C.tile('Concluídos',String(cur.completed),{current:cur.completed,previous:prev?.completed})+
     C.tile('Ocupação',cur.occupancy_percent===null?'Sem base':C.percent(0,cur.occupancy_percent),{current:cur.occupancy_percent??undefined,previous:prev?.occupancy_percent??undefined})+
     C.tile('Faltas',String(cur.no_show),{current:cur.no_show,previous:prev?.no_show,lowerIsBetter:true})+
     C.tile('Cancelados',String(cur.cancelled),{current:cur.cancelled,previous:prev?.cancelled,lowerIsBetter:true})+'</div>'+
     '<div class="chart-split"><div><h3>Ocupação do mês</h3>'+C.gauge(m.summary.occupancy_percent,{title:'Ocupação',sub:'da jornada',size:140,note:'Minutos marcados sobre a jornada publicada da equipe.'})+'</div><div><h3>Situação dos agendamentos</h3>'+C.donut([{label:'Concluídos',value:m.summary.completed},{label:'Agendados',value:scheduled},{label:'Cancelados',value:m.summary.cancelled},{label:'Faltas',value:m.summary.no_show}],{keepOrder:true,sub:'no mês',title:'Situação dos agendamentos',empty:'Nenhum agendamento neste mês.'})+'</div></div>'+
     '<h3>Ocupação por dia</h3>'+C.columns(m.days.map(x=>{const day=new Date(x.day+'T12:00:00');return {label:day.toLocaleDateString('pt-BR'),short:day.toLocaleDateString('pt-BR',{day:'2-digit'}),value:x.occupancy_percent||0,tip:day.toLocaleDateString('pt-BR')+' · '+(x.occupancy_percent===null?'capacidade desconhecida':C.percent(0,x.occupancy_percent)+' ocupado')+' · '+x.booked+' agend.'};}),{format:v=>C.percent(0,v),height:120,title:'Ocupação por dia',empty:'Sem ocupação registrada neste mês.'})+'</section>';
   }
  }
  return '<div class="chart-grid">'+html+'</div>';
 }
 function professionalPricesPanel(){return `<section class="panel stack" id="my-price-list" tabindex="-1"><h2> ${term('Meus serviços','Minhas consultas')} e preços</h2><p>Responsável pelo preço: <strong>${pricePolicy.authority==='professional'?term('você, autorizado pelo salão', 'você, autorizado pelo consultório'):term('salão', 'consultório')}</strong>.</p><p>${esc(professionalRuleLabel())} · acordo do seu vínculo.</p>${services().map(s=>`<article class="list-item"><div><strong>${esc(s.name)}</strong><small>${s.minutes} min · ${s.price_cents===null?'Preço ainda não definido':money(s.price_cents)} · definido pelo ${s.price_source==='professional'?'profissional':term('salão', 'consultório')}</small></div>${pricePolicy.authority==='professional'?button('Definir preço de '+s.name,'price',s.id):''}</article>`).join('')}</section>`;}
 function priceModal(id){const s=services().find(s=>s.id===id);if(pricePolicy.authority!=='professional')throw Error(term('O salão define seu preço.', 'O consultório define seu preço.'));modal(`<h2>Preço de ${esc(s.name)}</h2><p>Você é responsável por este preço. ${esc(professionalRuleLabel())}.</p><form class="stack" data-form="price"><input name="id" type="hidden" value="${esc(id)}"><label class="field">${term('Preço do serviço','Preço da consulta')} (R$)<input name="price" type="number" min="0" step="0.01" value="${s.price_cents===null?'':s.price_cents/100}" required></label><button class="btn primary">Conferir novo preço</button></form>`);}
 function marketingPage(){
  const identityUrl=new URL(window.BeelieveSalonSettings.url({store,baseURI:document.baseURI,section:'business'}));
  identityUrl.searchParams.set('section','branding');
  return `<section class="panel"><h1>Divulgação</h1><p>Escolha como apresentar seu ${term('salão', 'consultório')} aos ${term('clientes', 'pacientes')}.</p><div class="grid"><article class="panel"><h2>Identidade visual</h2><p>Edite as cores, o ícone e a apresentação do ${term('salão', 'consultório')}.</p><a class="btn" href="${esc(identityUrl.href)}">${window.ElumeSalonIcons?.svg('edit')||''} Editar identidade</a></article><article class="panel"><h2>Campanhas</h2><p>Ofertas para ${term('clientes', 'pacientes')} com consentimento válido. Revise e confirme cada envio.</p>${button('Abrir campanhas','page','campaigns')}</article><article class="panel"><h2>Promoções</h2><p>Destaque ${term('serviços publicados','consultas publicadas')} por um período. Desconto somente onde o ${term('salão', 'consultório')} define o preço.</p>${button('Abrir promoções','page','promotions')}</article></div></section>`;}
 function bookingSteps(step){return '<ol class="booking-steps" aria-label="Etapas do agendamento">'+[term('Serviço', 'Consulta'),'Profissional','Horário','Confirmar'].map((label,i)=>`<li class="${i+1===step?'current':i+1<step?'done':''}" ${i+1===step?'aria-current="step"':''}><span>${i+1}</span>${label}</li>`).join('')+'</ol>';}
 function serviceFilters(){const categories=[...new Set(catalog.services.map(s=>s.category||'Outros'))].sort();return `<div class="salon-filters"><label class="field">Buscar ${term('serviço', 'consulta')}<input id="service-search" type="search" value="${esc(serviceQuery)}" placeholder="${term('Nome do serviço','Nome da consulta')}"></label><label class="field">Categoria<select id="service-category"><option value="">Todas</option>${categories.map(c=>`<option ${serviceCategory===c?'selected':''} value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label></div>`;}
 function visibleServices(){const q=serviceQuery.trim().toLocaleLowerCase('pt-BR');return catalog.services.filter(s=>(!serviceCategory||(s.category||'Outros')===serviceCategory)&&(!q||s.name.toLocaleLowerCase('pt-BR').includes(q)));}
 let boardFilter='all',boardVisit='',boardLimit=6;
 function dailyBoard(){
  if(!['professional','admin'].includes(role))return '';
  const zone=catalog?.timezone||config?.data?.timezone||'America/Sao_Paulo',now=Date.now();
  const model=window.BeelieveManagement?.workday?.({items,offers,zone,now,role});
  if(!model)return '';
  const owner=role==='admin',d=model,late=v=>v.status==='confirmed'&&Date.parse(v.start)<now-15*60000;
  const title=term('Agenda do salão','Agenda do consultório');
  if(boardVisit&&!d.queue.some(a=>a.id===boardVisit)&&d.next?.id!==boardVisit)boardVisit='';
  const filters=[['all','Todos',d.queue],['priority','Atenção',d.queue.filter(v=>v.needs_reassignment||late(v))],
    ['arrived','Na espera',d.queue.filter(v=>v.status==='arrived')],['in_service','Em atendimento',d.queue.filter(v=>v.status==='in_service')]];
  const group=filters.find(f=>f[0]===boardFilter)||filters[0];
  const card=v=>{
   const selected=boardVisit===v.id;
   const state=v.needs_reassignment?'Remanejar':late(v)?'Verificar chegada':status[v.status]||v.status;
   return `<div class="desk-row"><button type="button" class="desk-open" data-action="desk-visit" data-id="${esc(v.id)}" aria-expanded="${selected}">
    <time>${esc(calendarDate(v.start)===d.today?time(v.start):stamp(v.start))}</time>
    <span><strong>${esc(v.customer_name||term('Cliente','Paciente'))}</strong><small>${esc(v.service)}${owner?' · '+esc(v.professional||''):''}</small></span>
    <b data-flow="${v.needs_reassignment||late(v)?'check':esc(v.status)}">${esc(state)}</b>
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
    ${selected?appointmentCard(v,true):''}</div>`;
  };
  const ratio=d.scheduled?Math.round(d.done/d.scheduled*100):0;
  const capacity=calendarData?.days?.find(day=>day.day===d.today);
  const occupancy=capacity?.occupancy_percent;
  const usage=Number.isFinite(occupancy)?`<div class="desk-member"><span><strong>${esc(occupancy.toLocaleString('pt-BR'))}% de ocupação hoje</strong>
   <small>${owner?'Jornada da equipe':'Minha jornada'} · tempo ocupado em relação ao tempo publicado</small></span>
   ${owner?button('Conferir agenda','calendar-day',d.today):button('Ver encaixes','page','openings')}</div>`:'';
  const daily=`<section class="panel day-desk" aria-label="Operação de hoje">
   <div class="desk-heading"><div><span class="eyebrow">${owner?title:'Minha agenda'}</span>
    <h1>Hoje, ${new Date(now).toLocaleDateString('pt-BR',{timeZone:zone,day:'numeric',month:'long'})}</h1></div>
    ${button('Atualizar','refresh')}</div>
   <div class="desk-numbers">${[[d.done,'Concluídos'],[d.remaining,'Em aberto'],[d.missed,'Faltas']].map(([n,label])=>'<div><strong>'+n+'</strong><span>'+label+'</span></div>').join('')}</div>
   ${d.scheduled?'<progress aria-label="Atendimentos concluídos hoje" max="'+d.scheduled+'" value="'+d.done+'"></progress><small>'+ratio+'% concluídos · '+d.scheduled+' previstos, excluindo cancelamentos</small>':'<p>Sem atendimentos previstos hoje.</p>'}
   <div class="desk-actions">${button(owner?'Agenda da equipe':'Minha agenda','calendar-day',d.today,true)}${owner?button('Equipe e serviços','page','setup'):button('Editar jornada','windows',professionalId)+(usage?'':button('Encaixes','page','openings'))}</div>
   ${usage}<h2>Fila de atendimento</h2><div class="desk-tabs" role="group" aria-label="Filtrar atendimentos">${filters.map(([k,label,list])=>'<button type="button" data-action="desk-filter" data-id="'+k+'" aria-pressed="'+(k===group[0])+'">'+label+' <b>'+list.length+'</b></button>').join('')}</div>
   <div class="desk-queue">${group[2].slice(0,boardLimit).map(card).join('')||'<p class="muted" role="status">Nenhum atendimento neste filtro.</p>'}</div>
   ${group[2].length>boardLimit?button('Ver mais atendimentos','desk-more'):''}
   ${!d.queue.length&&d.next?'<h3>Próximo horário</h3>'+card(d.next):''}
   ${owner&&d.byStaff.length?'<h2>Equipe hoje</h2>'+d.byStaff.map(p=>'<button type="button" class="desk-member" data-action="desk-team" data-id="'+esc(p.id)+'"><strong>'+esc(p.name)+'</strong><span>'+p.done+' concluídos · '+p.left+' em aberto</span></button>').join(''):''}
   </section>`;
  const follow=owner?'':`<section class="panel day-desk"><div class="desk-heading"><h2>Retornos e propostas</h2>${button('Ver propostas','page','proposals')}</div>
   <p>${d.open.length} ${d.open.length===1?'proposta aguardando':'propostas aguardando'} resposta${d.open.length?' · primeiro prazo em '+esc(stamp(d.open[0].expires)):''}</p>
   <h3>${term('Clientes','Pacientes')} sem novo horário comigo</h3>
   ${d.returns.slice(0,4).map(v=>'<div class="desk-member"><span><strong>'+esc(v.customer_name||term('Cliente','Paciente'))+'</strong><small>'+esc(v.service)+' · '+esc(stamp(v.start))+'</small></span>'+button('Propor retorno','return',v.id)+'</div>').join('')||'<p class="muted">Nenhum retorno a propor nos registros disponíveis.</p>'}
   ${d.returns.length>4?button('Abrir histórico','desk-history'):''}</section>`;
  const ownPricing=owner?'':'<div class="desk-member desk-rule"><span><strong>'+esc(professionalRuleLabel())+'</strong><small>Regra atual para novos atendimentos</small></span>'+button('Ver preços','desk-prices')+'</div>';
  return daily+follow+ownPricing;
 }

 function groupedAppointments(list,staff){const sorted=[...list].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));const groups=[['Em atendimento',sorted.filter(a=>a.status==='in_service')],['Próximos',sorted.filter(a=>['confirmed','arrived'].includes(a.status))],['Encerrados',sorted.filter(a=>!['confirmed','arrived','in_service'].includes(a.status))]];return groups.filter(([,rows])=>rows.length).map(([label,rows])=>`<section class="agenda-group"><h2>${label} <span class="pill">${rows.length}</span></h2><div class="grid">${rows.map(a=>appointmentCard(a,staff)).join('')}</div></section>`).join('');}
 function compactActions(html){const controls=html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g)||[];if(controls.length<2)return html;const primary=controls.findIndex(b=>/class="btn primary"/.test(b)),index=primary<0?0:primary;return controls[index]+'<details class="appointment-more"><summary>Mais ações</summary><div class="actions">'+controls.filter((_,i)=>i!==index).join('')+'</div></details>';}
 function customerFocus(){
  if(role!=='customer')return '';
  const next=items.filter(a=>['confirmed','arrived','in_service'].includes(a.status)&&
   (Date.parse(a.end)>Date.now()||a.status!=='confirmed')).sort((x,y)=>Number(y.status==='in_service')-Number(x.status==='in_service')||Date.parse(x.start)-Date.parse(y.start))[0];
  const count=offers.filter(o=>o.status==='pending'&&Date.parse(o.expires)>Date.now()).length;
  if(!next&&!count)return '';
  return '<section class="panel day-desk"><div class="desk-heading"><h2>'+(next?term('Minha próxima visita','Minha próxima consulta'):'Propostas em aberto')+'</h2>'+button('Ver agenda','page','appointments')+'</div>'+
   (next?'<strong>'+esc(next.service)+'</strong><span>'+esc(stamp(next.start))+' · '+esc(next.professional)+'</span>':'')+
   (count?'<div class="desk-member"><strong>'+count+(count===1?' proposta para responder':' propostas para responder')+'</strong>'+button('Responder','desk-offers')+'</div>':'')+'</section>';
 }
 function customerHome(){const shown=visibleServices();return customerFocus()+bookingSteps(1)+(catalog.restricted?'<p class="note">Seu pacote · Somente consultas com saldo livre dentro da validade. O desconto ocorre na conclusão.</p>':'')+ `<section class="hero"><span class="eyebrow">${store.business_type==='clinic'?esc(catalog.specialty||'Consultório'):'Seu tempo, seu cuidado'}</span><h1>${term('Um horário para você.<br>Do seu jeito.','Agende sua consulta')}</h1><p>${term('Escolha seu serviço e profissional.','Escolha a consulta e o profissional.')} Acompanhe a previsão e encontre oportunidades de encaixe.</p><button class="btn" data-action="page" data-id="appointments">Ver meus agendamentos</button></section>`+
  (catalog.openings?.length?'<div class="section"><h2>Encaixes disponíveis</h2></div><div class="grid">'+catalog.openings.map(o=>`<article class="panel"><span class="pill good">Vaga aberta</span><h3 style="margin-top:15px">${esc(o.service)}</h3><p class="time">${stamp(o.start)}</p><p>${esc(o.professional)} · ${o.minutes} min · ${money(o.price_cents)}</p><button type="button" class="btn primary" data-action="slot" data-booking="${esc(JSON.stringify(o))}">Quero esse horário</button></article>`).join('')+'</div><p class="muted tiny">Disponibilidades podem mudar. A confirmação acontece ao concluir.</p>':'')+
  (offers.some(o=>o.status==='pending')?`<div class="note">Você tem uma proposta com prazo de resposta. ${button('Conferir','page','appointments')}</div>`:'')+`<div class="section"><h2>Escolha seu cuidado</h2><span class="muted">${catalog.services.length} ${catalog.services.length===1?term('serviço', 'consulta'):term('serviços', 'consultas')}</span></div>`+serviceFilters()+`<div class="grid">`+[...shown.filter(s=>s.promotion),...shown.filter(s=>!s.promotion)].map(s=>{const f=window.ElumePromotions?.frame(s.promotion,true)||{cls:'',style:'',badge:''};return `<article class="panel customer-service${f.cls}"${f.style?` style="${f.style}"`:''}>${f.badge}<span class="pill">${s.minutes} min de cuidado</span><h3>${esc(s.name)}</h3><div class="price">${publicServicePrice(s)}</div><p class="muted">Escolha um profissional e encontre o melhor horário para você.</p>${catalog.professionals.some(p=>p.online!==false&&p.service_ids.includes(s.id)&&(!catalog.pricing||catalog.pricing.some(x=>x.service_id===s.id&&x.professional_id===p.id)))?button('Encontrar horário','book',s.id,true)+' '+button('Entrar na espera','wait',s.id):'<p class="muted">O '+term('salão', 'consultório')+' ainda está preparando a disponibilidade '+term('deste serviço','desta consulta')+'.</p>'}</article>`;}).join('')+'</div>'+(shown.length?'':empty(catalog.restricted&&!catalog.services.length?'Sem consultas livres no pacote. Confira o saldo e os agendamentos em Meus pacotes.':catalog.services.length?term('Nenhum serviço corresponde à busca.', 'Nenhuma consulta corresponde à busca.'):term('O salão ainda está preparando seus serviços.', 'O consultório ainda está preparando suas consultas.')));}
 function offerCard(o){return `<article class="panel" data-offer-id="${esc(o.id)}"><div class="row"><span class="pill ${o.kind==='return'?'return-state':o.status==='pending'?'warn':'good'}" data-return-state="${esc(returnState(o))}">${esc(status[returnState(o)]||returnState(o))}</span><small>${o.kind==='gap'?'Encaixe':o.kind==='return'?'Retorno':'Novo horário proposto'}</small></div><h3 style="margin-top:15px">${esc(o.service)} · ${esc(o.professional)}</h3><p class="time">${stamp(o.start)}</p><p>${money(o.price_cents)} · até ${time(o.end)}</p>${o.status==='pending'?`<div class="note">Reserva temporária até ${stamp(o.expires)}. O horário anterior só muda depois do aceite.</div>${role==='customer'?`<div class="actions">${button('Aceitar horário','accept',o.id,true)}${button('Recusar','decline',o.id)}</div>`:`<p class="muted">Aguardando resposta do ${term('cliente', 'paciente')}.</p>`}`:''}</article>`;}
 function originalAppointmentCard(a,staff=false){const q=queue.find(q=>q.id===a.id),pending=draft.commands.some(c=>c.path.includes(a.id+'/command'));
  return `<article class="panel" data-appointment-id="${esc(a.id)}"><div class="row"><div class="appointment-status-wrap">${managementUi()?.status(a)||'<span class="pill">'+esc(status[a.status]||a.status)+'</span>'}</div><small>${date(a.start)}</small></div><h3 style="margin-top:15px">${esc(a.service)}</h3><p class="time">${time(a.start)} <small class="muted" style="font-size:13px;font-weight:400">com ${esc(a.professional)}</small></p>${staff||role==='admin'?`<p>${esc(a.customer_name||term('Cliente', 'Paciente'))} · ${money(a.price_cents)}</p>`:''}${role==='admin'&&a.customer_visits!==undefined?`<p class="muted tiny">Histórico do ${term('cliente', 'paciente')}: ${a.customer_visits} atendimento(s) concluído(s)${a.customer_no_shows?` · <strong>${a.customer_no_shows} falta(s)</strong>`:''}</p>`:''}${a.presence_confirmed&&a.status==='confirmed'?'<p class="presence-ok">✓ '+(role==='customer'?'Você confirmou presença':term('Presença confirmada pelo cliente', 'Presença confirmada pelo paciente'))+'</p>':''}${role==='customer'&&a.price_cents>0&&['confirmed','arrived','in_service'].includes(a.status)&&publicData?.settings?.pixKey?`<details class="pix-details"><summary>Pagar com Pix</summary>${window.ElumePix?.block({...publicData.settings,name:publicData.shop.name},a.price_cents/100,'atend'+a.id.slice(0,8))||''}</details>`:''}${a.needs_reassignment?'<p class="note recovery-note">O profissional ficou indisponível. O '+term('salão', 'consultório')+' precisa propor uma alternativa; acompanhe e confirme a nova proposta.</p>':''}${q&&!a.needs_reassignment&&['confirmed','arrived'].includes(a.status)?`<div class="note">Previsão: <strong>${time(q.estimated_start)}</strong>${q.delay_minutes?` · atraso estimado de ${q.delay_minutes} min`:''}<br><small>Estimativa atualizada conforme o atendimento avança.</small></div>`:''}${pending?'<p class="pill warn">Alteração preparada neste aparelho</p>':''}<div class="actions">${staff?(['confirmed','arrived'].includes(a.status)&&!a.needs_reassignment?button('Iniciar','command',a.id+':start',true):'')+(a.status==='confirmed'?button('Registrar chegada','command',a.id+':arrive')+(!a.needs_reassignment?button('Falta','command',a.id+':no_show'):''):'')+(a.status==='in_service'?button('Concluir','command',a.id+':complete',true)+button('Atualizar previsão','estimate',a.id):'')+(['confirmed','arrived'].includes(a.status)?button('Cancelar','command',a.id+':cancel')+button('Propor remanejamento','reschedule',a.id):'')+(returnLocked(a)?'':button('Propor retorno','return',a.id)):role==='admin'?(['confirmed','arrived'].includes(a.status)?button('Propor remanejamento','reschedule',a.id,true)+button('Cancelar atendimento','command',a.id+':cancel'):''):role==='customer'?(['confirmed','arrived'].includes(a.status)?(a.status==='confirmed'&&!a.presence_confirmed&&presenceOpen(a)?button('Confirmar presença','confirm-presence',a.id,true):'')+(a.status==='confirmed'?arrivalButton(a):'')+button('Cancelar','customer-command',a.id+':cancel'):''):''}</div></article>`;
 }
 function appointmentCard(a,staff=false){const hint=!staff&&role==='customer'&&a.status==='confirmed'?'<p class="arrival-window" role="status" id="arrival-'+esc(a.id)+'" data-arrival-window="'+esc(a.id)+'">'+esc(arrivalWindow(a).label)+'</p>':'';
  const html=originalAppointmentCard(a,staff).replace('<div class="actions">',hint+returnBadge(a,true)+(a.package_used?'<p class="note">Consulta descontada do pacote.</p>':'')+'<div class="actions">');const at=html.lastIndexOf('<div class="actions">');return at<0?html:html.slice(0,at)+'<div class="actions appointment-actions">'+compactActions(html.slice(at+21,-16))+'</div></article>';}
 // Confirmation opens 48 hours before the appointment, matching the server rule.
 function arrivalExample(before,grace){
  const clock=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  const start=16*60-before;
  if(!before&&!grace)return 'Exemplo para as 16:00 · Registro somente no horário marcado.';
  return 'Exemplo para as 16:00 · '+(start<0?'Desde as '+clock(start+1440)+' do dia anterior':'Das '+clock(start))+' até '+clock(960+grace)+'.';
 }
 document.addEventListener('input',event=>{
  const form=event.target.closest?.('#salon-module');
  if(!form||!event.target.name?.startsWith('arrival_'))return;
  const early=form.elements.arrival_before_minutes,late=form.elements.arrival_grace_minutes;
  form.querySelector('[data-arrival-example]').textContent=early.validity.valid&&late.validity.valid?
   arrivalExample(early.valueAsNumber,late.valueAsNumber):'Use minutos inteiros. Antecedência de 0 a 1440 e tolerância de 0 a 180.';
 });
 function arrivalWindow(a,current=Date.now()){
  const before=catalog?.arrival_before_minutes??120,grace=catalog?.arrival_grace_minutes??15;
  const start=Date.parse(a.start),opens=start-before*60000,closes=start+grace*60000;
  if(!Number.isFinite(opens)||!Number.isFinite(closes)||closes<opens)
   return {disabled:true,label:'Horário indisponível. Atualize a agenda.'};
  const zone=catalog?.timezone||config?.data?.timezone||'America/Sao_Paulo';
  const format=new Intl.DateTimeFormat('pt-BR',{timeZone:zone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  const at=t=>format.format(t).replace(',',' às');
  if(current>closes)return {disabled:true,label:'Prazo de chegada encerrado em '+at(closes)+'.'};
  const range=opens===closes?'somente em '+at(opens):'de '+at(opens)+' até '+at(closes);
  const tolerance=grace?'Tolerância de '+grace+' min após o início agendado.':'Sem tolerância após o início agendado.';
  return {disabled:current<opens,label:'Chegada '+range+'. '+tolerance};

 }
 function arrivalButton(a){
  const state=arrivalWindow(a);
  return button('Já cheguei','customer-command',a.id+':arrive',true).replace('<button ','<button aria-describedby="arrival-'+esc(a.id)+'" '+(state.disabled?'disabled data-unavailable="1" ':''));
 }
 function updateArrivalWindows(){
  if(role!=='customer'||document.hidden)return;
  for(const hint of document.querySelectorAll('[data-arrival-window]')){
   const a=items.find(item=>item.id===hint.dataset.arrivalWindow);
   if(!a||a.status!=='confirmed')continue;
   const state=arrivalWindow(a);
   const control=hint.closest('article').querySelector('[data-action="customer-command"][data-id$=":arrive"]');
   if(control&&state.disabled!==(control.dataset.unavailable==='1')){
    control.dataset.unavailable=state.disabled?'1':'0';
    control.disabled=state.disabled;
   }
   if(hint.textContent!==state.label)hint.textContent=state.label;
  }
 }
 function presenceOpen(a){const left=Date.parse(a.start)-Date.now();return left>0&&left<=48*3600000;}
 function referralPanel(){
  if(referral?.enabled!==true)return '';
  return `<section class="panel referral-panel" aria-label="Indique e ganhe"><h2>🎁 Indique e ganhe</h2><p>Convide um amigo para ${esc(store.name)}. Quando ele concluir o primeiro atendimento, você ganha <strong>${esc(referral.prize)}</strong>.</p><p>Seu código: <b class="referral-code">${esc(referral.code)}</b></p><div class="actions">${button('Compartilhar convite','share-referral','',true)}</div><p class="muted tiny">${referral.invited} indicação(ões) · ${referral.rewarded} prêmio(s) recebido(s). O prêmio vale por ${referral.validDays} dias.</p>${referral.can_apply?'<form class="stack" data-form="referral"><label class="field">Recebeu um código de um amigo?<input name="code" maxlength="20" autocomplete="off" placeholder="Código de indicação" required></label><button class="btn">Usar código</button></form>':referral.referred?'<p class="muted tiny">Você entrou por indicação de um amigo.</p>':''}</section>`;
 }
 function customerAppointments(){const pending=offers.filter(o=>o.status==='pending'),previous=offers.filter(o=>o.status!=='pending'),visible=items.filter(a=>calendarDate(a.start).startsWith(calendarMonth)&&(!customerAgendaDay||calendarDate(a.start)===customerAgendaDay)),active=visible.filter(a=>['confirmed','arrived','in_service'].includes(a.status)),closed=visible.filter(a=>!active.includes(a));const grouped=new Map();for(const a of items){const day=calendarDate(a.start);if(!day.startsWith(calendarMonth))continue;const row=grouped.get(day)||{date:day,count:0,active:0,recovery:0};row.count++;if(a.needs_reassignment)row.recovery++;if(['confirmed','arrived','in_service'].includes(a.status))row.active++;grouped.set(day,row);}const days=window.ElumeSalonCalendarUI?.datesInMonth(calendarMonth).map(date=>{const d=grouped.get(date);return {date,status:d?.active?'booked':'past',label:d?.recovery?'Rever horário':d?.active?'Agendado':d?'Histórico':'Sem agendamento',shortLabel:d?.recovery?'Rever':d?.active?'Agenda':d?'Hist.':'—',recovery:d?.recovery||0,detail:d?d.count+' atend.':'',selectable:!!d};})||[];const calendar=managementUi()?.customerAgendaCalendar({month:calendarMonth,days,selectedDay:customerAgendaDay,timezone:catalog?.timezone})||'';return `<div class="section"><h1>Minha agenda</h1>${button('Atualizar','refresh')}</div>`+calendar+`<div class="actions">${button('Ver todo o mês','customer-calendar-clear')}${button('Próximo atendimento','customer-calendar-next')}</div>`+(customerAgendaDay?'<h2>Atendimentos de '+esc(dayLabel(customerAgendaDay))+'</h2>':'')+(pending.length?'<section><h2>Propostas aguardando sua resposta</h2>'+pending.map(offerCard).join('')+'</section>':'')+'<h2>Próximos atendimentos do período</h2>'+(active.length?active.map(a=>appointmentCard(a)).join(''):empty('Nenhum atendimento ativo no período selecionado. Consulte outro mês, abra o próximo atendimento ou escolha '+term('um serviço','uma consulta')+' para agendar.'))+(waits.some(w=>w.status==='waiting')?'<h2>Minha espera por encaixe</h2>'+waits.filter(w=>w.status==='waiting').map(w=>`<article class="panel"><strong>${esc(catalog.services.find(s=>s.id===w.service_id)?.name||term('Serviço', 'Consulta'))}</strong><p>Na espera</p>${button('Sair da espera','leave-wait',w.id)}</article>`).join(''):'')+`<details class="panel"><summary>Histórico de atendimentos e propostas (${closed.length+previous.length})</summary>${closed.map(a=>appointmentCard(a)).join('')}${previous.map(offerCard).join('')}${!closed.length&&!previous.length?'<p>Seu histórico aparecerá aqui.</p>':''}</details>`;}
 function favoritePage(){return `<div class="section"><h1>Seus profissionais</h1></div><p class="muted">Favorite quem cuida de você. Os avisos de vaga são opcionais e não garantem reserva.</p><div class="grid">`+catalog.professionals.map(p=>{const favorite=favorites.find(f=>f.professional_id===p.id);return `<article class="panel"><span class="brand-mark">${esc(p.name[0])}</span><h3 style="margin-top:16px">${esc(p.name)}</h3><span class="pill ${p.online===false?'':'good'}">${p.online===false?'Offline para novas reservas':'Online para novas reservas'}</span><p class="muted">${catalog.services.filter(s=>p.service_ids.includes(s.id)).map(s=>esc(s.name)).join(' · ')}</p><div class="actions">${button(favorite?'Remover favorito':'Favoritar','favorite',p.id,!!favorite)}${favorite?button(favorite.notify?'Desativar avisos de vaga':'Avisar quando abrir vaga','favorite-notify',p.id):''}</div></article>`;}).join('')+'</div>';}
 function loyaltyActive(){
  const rules=publicData?.loyalty;
  if(store.business_type!=='clinic')return !!rules;
  return rules?.enabled===true&&!!rules.prize?.trim()&&!['prêmio da loja','benefício da loja','caixinha com 4 docinhos sortidos'].includes(rules.prize.trim().toLowerCase())
    &&rules.threshold>0&&rules.stamps>0;
 }
 function showBenefits(){
  return store.business_type!=='clinic'||loyaltyActive()||referral?.enabled===true||!!vouchers?.length;
 }
 function loyaltyCard(rules){
  const total=Math.max(1,Math.min(30,Math.trunc(Number(benefits.required||rules.stamps))||1));
  const earned=Math.max(0,Math.trunc(Number(benefits.earned))||0);
  const ready=Number(benefits.available_rewards)||0;
  // A completed card stays full until redemption. Preserve extra stamps for the next one.
  const filled=ready>0?total:earned%total;
  const goal=Math.round(rules.threshold*100);
  const stamps=Array.from({length:total},(_,i)=>{
   const stamped=i<filled;
   return '<span class="loyalty-space'+(stamped?' is-earned':'')+'">'+(stamped?
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>':i+1)+'</span>';
  }).join('');
  const remaining=total-filled;
  const hint=remaining===1?'Falta 1 carimbo para completar o cartão.':'Faltam '+remaining+' carimbos para completar o cartão.';
  const progress=ready>0?(ready===1?'Cartão completo · 1 benefício disponível.':ready+' benefícios disponíveis.')+(earned%total?' Seu próximo cartão já tem '+earned%total+' de '+total+' carimbos.':''):hint;
  return `<section class="panel loyalty-pass" aria-label="Cartão fidelidade">
   <div class="loyalty-top"><strong>Cartão fidelidade</strong><span>${filled} de ${total}</span></div>
   <h2>${esc(rules.prize)}</h2>
   <div class="loyalty-spaces" style="--stamp-columns:${Math.min(total,5)}" role="progressbar" aria-label="Carimbos no cartão" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${filled}" aria-valuetext="${filled} de ${total} carimbos"><div aria-hidden="true">${stamps}</div></div>
   <p class="loyalty-rule">1 carimbo a cada <strong>${money(goal)}</strong> em ${term('serviços concluídos','consultas concluídas')}.</p>
   <p class="loyalty-reminder">${!rules.enabled?'Novos carimbos e resgates estão temporariamente suspensos.':progress}</p>
   ${rules.enabled&&ready>0?button('Resgatar benefício','redeem','',true):''}
  </section>`;
 }
 function benefitsPage(){
  if(!showBenefits())return '';
  const rules=publicData.loyalty,hasCard=loyaltyActive();
  const card=hasCard?loyaltyCard(rules):'';
  const issued=vouchers.length?'<h2>Meus vouchers</h2>'+vouchers.map(v=>`<article class="panel"><strong>${esc(v.prize)}</strong><p>${esc(v.code)}</p><small>Validade: ${date(v.expires)} · ${esc(v.status)}</small></article>`).join(''):'';
  const info=hasCard?'<details open class="panel loyalty-terms"><summary>Regras do cartão</summary><p>'+esc(rules.rules)+'</p></details>':'';
  return (hasCard?'<h1>'+term('Benefícios do salão','Benefícios do consultório')+'</h1>':'')+card+info+referralPanel()+issued;
 }
 function agendaPage(){const dayItems=items.filter(a=>calendarDate(a.start)===selectedDay),q=agendaQuery.trim().toLocaleLowerCase('pt-BR'),list=dayItems.filter(a=>(role!=='admin'||!agendaProfessional||a.professional_id===agendaProfessional)&&(!agendaStatus||(agendaStatus==='recovery'?a.needs_reassignment:a.status===agendaStatus))&&(!q||String(a.customer_name||'').toLocaleLowerCase('pt-BR').includes(q))),active=list.filter(a=>!['cancelled','no_show','completed'].includes(a.status)),delayed=list.filter(a=>queue.find(q=>q.id===a.id)?.delay_minutes>=10);
 return presencePanel()+recoveryPanel()+(managementUi()?.calendar(calendarData,{selectedDay,compact:true})||'')+(role==='professional'?`<div class="actions">${button('Editar jornada e pausas','windows',professionalId)}</div>`:'')+`<div class="section"><h1>${role==='professional'?'Minha agenda':term('Agenda do salão', 'Agenda do consultório')}</h1>${button('Atualizar','refresh')}</div>${role==='professional'?'':`<div class="agenda-days">${button('Anterior','agenda-shift','-1')}${button('Hoje','agenda-today','',selectedDay===today())}${button('Próximo','agenda-shift','1')}</div>`}<div class="salon-filters"><label class="field">Dia${role==='professional'?`<select id="agenda-day">${(calendarData?.days||[]).filter(d=>d.open_minutes>0||d.booked).map(d=>`<option value="${d.day}" ${d.day===selectedDay?'selected':''}>${esc(dayLabel(d.day))}</option>`).join('')}</select>`:`<input id="agenda-day" type="date" value="${selectedDay}">`}</label>${role==='admin'?`<label class="field">Profissional<select id="agenda-professional"><option value="">Toda a equipe</option>${selectOptions(professionals(),agendaProfessional)}</select></label>`:''}<label class="field">Situação<select id="agenda-status"><option value="">Todas</option>${Object.entries(status).filter(([id])=>['confirmed','arrived','in_service','completed','cancelled','no_show'].includes(id)).map(([id,label])=>`<option value="${id}" ${id===agendaStatus?'selected':''}>${label}</option>`).join('')}<option value="recovery" ${agendaStatus==='recovery'?'selected':''}>Precisa de remanejamento</option></select></label><label class="field">Buscar ${term('cliente', 'paciente')}<input id="agenda-search" type="search" value="${esc(agendaQuery)}" placeholder="Nome do ${term('cliente', 'paciente')}"></label></div><p class="muted">${list.length} de ${dayItems.length} atendimentos neste dia · ${dayLabel(selectedDay)}</p><div class="stats"><div class="panel"><strong>${active.length}</strong><small>Ativos no filtro</small></div><div class="panel"><strong>${list.filter(a=>a.status==='completed').length}</strong><small>Concluídos</small></div><div class="panel"><strong>${delayed.length}</strong><small>Com atraso</small></div></div>`+(delayed.length?'<div class="note">Há previsão de atraso. Proponha alternativas; nenhum compromisso muda sem o aceite do '+term('cliente', 'paciente')+'.</div>':'')+(list.length?groupedAppointments(list,true):empty(dayItems.length?'Nenhum atendimento corresponde aos filtros.':'Nenhum atendimento neste dia.'));}
 function openingsPage(){return `<section class="hero"><span class="eyebrow">Cada espaço é uma oportunidade</span><h1>Preencha os horários livres.</h1><p>Ofereça primeiro a quem aguarda um encaixe. Cada pessoa recebe uma reserva temporária, com prazo para responder.</p>${button('Abrir disponibilidade','gap','',true)}</section><h2>Disponibilidades divulgadas</h2>`+(gaps.length?gaps.map(g=>`<article class="panel"><strong>${stamp(g.start)} — ${time(g.end)}</strong><p>${esc(g.professional)} · ${g.status==='open'?'Aberta':g.status==='filled'?'Preenchida':g.status==='closed'?'Encerrada':'Prazo encerrado'}</p>${g.status==='open'?button('Encerrar oferta de vaga','close-gap',g.id):''}</article>`).join(''):empty('Quando surgir uma vaga na jornada publicada, abra uma disponibilidade aqui.'));}
 function proposalPage(){return `<div class="section"><h1>Relacionamento e retornos</h1></div><div class="note">Na agenda, escolha um atendimento e toque em “Propor retorno”. O ${term('cliente', 'paciente')} confirma o próximo cuidado; o horário fica reservado somente até o prazo informado.</div>`+(offers.length?offers.map(offerCard).join(''):empty('As propostas de retorno e encaixe aparecerão aqui.'));}
 function accountPage(){const phone=String(publicData.settings?.whatsapp||'').replace(/\D/g,'');return role==='customer'?`<div class="section"><h1>Minha conta neste ${term('salão', 'consultório')}</h1></div><form class="panel stack" data-form="profile"><label class="field">Nome<input name="name" maxlength="80" required value="${esc(profile.name)}"></label><label class="field">WhatsApp<input name="phone" maxlength="25" required value="${esc(profile.phone)}"></label><button class="btn primary">Salvar meus dados</button></form><div class="panel stack">${phone?'<a class="btn" href="https://wa.me/'+phone+'" target="_blank" rel="noopener">Falar com o '+term('salão', 'consultório')+'</a>':''}<a class="btn" href="${esc(link('professional'))}">Sou profissional deste ${term('salão', 'consultório')}</a><a class="btn" href="${esc(link('admin'))}">Administração do ${term('salão', 'consultório')}</a><a class="btn" href="minhas-lojas.html">Minha vitrine</a>${publicData.modules.products?'<a class="btn" href="'+esc(back())+'">Produtos desta loja</a>':''}<p class="tiny muted">Aplicativo ${esc(window.DOCE_BUILD?.version||'—')}</p></div><div id="customer-account-security"></div><div id="elume-offers"></div>`:connectionPanel()+`<div class="panel"><h1>Minha área profissional</h1>${professionalPricesPanel()}${openingHoursSummary(config.data)}<button class="btn primary" data-action="windows" data-id="${esc(professionalId)}">Minha jornada e pausas</button><p class="muted">Este acesso permite somente sua agenda, seus ${term('clientes', 'pacientes')} e suas oportunidades de atendimento. Cada alteração é enviada depois da sua confirmação, sem sincronização adicional.</p>${button('Sair deste acesso','logout')}<p class="tiny muted">Aplicativo ${esc(window.DOCE_BUILD?.version||'—')}</p></div>`;}
 function setupPage(){const c=draft.config||config.data;return `<div class="salon-settings-heading"><h1>${term('Configurações do salão','Configurações do consultório')}</h1><p>${store.business_type==='clinic'?esc(store.name)+' · '+esc(c.specialty||'Nutrição'):'Escolha o que deseja ajustar em '+esc(store.name)+'.'}</p></div>${window.BeelieveSalonSettings?.render({store,baseURI:document.baseURI,current:ownerSettingsSection})||''}<div id="salonSettingsStatus" class="salon-settings-status" role="status">${esc(syncText())}</div><details class="salon-settings-readiness"><summary>Verificar disponibilidade da agenda</summary>${managementUi()?.readiness(c,{draft:!!draft.config})||''}</details>${store.business_type==='clinic'?`<form ${ownerSettingsSection==='profile'?'':'hidden'} data-form="clinic-profile" class="panel stack clinic-settings">
 <h2>Perfil do consultório</h2>
 <label class="field">Especialidade<input name="clinicSpecialty" value="${esc(c.specialty||'Nutrição')}" maxlength="60" required placeholder="Ex.: Nutrição, Psicologia, Fisioterapia"></label>
 <label class="check"><input type="checkbox" name="clinicNutrition" ${c.nutrition!==false?'checked':''}>Diário alimentar e medidas opcionais</label>
 <p class="muted">Ative para que o paciente possa enviar fotos das refeições e registrar medidas nas novas consultas. O paciente escolhe se quer participar. As consultas anteriores mantêm a configuração original.</p>
 <button class="btn">Salvar como rascunho</button></form>`:''}<form id="salon-module" ${ownerSettingsSection==='hours'?'':'hidden'} class="panel stack" data-form="module"><h2>Agenda e funcionamento</h2><p class="muted">Defina quando o ${term('salão', 'consultório')} abre. Cada profissional publica sua jornada dentro destes períodos.</p><label class="check"><input type="checkbox" name="enabled" ${c.enabled?'checked':''}>Disponibilizar agenda e ${term('serviços', 'consultas')} aos ${term('clientes', 'pacientes')}</label><label class="check"><input type="checkbox" name="product_sales" ${c.product_sales?'checked':''}>Também vender produtos neste estabelecimento</label><fieldset class="arrival-settings stack"><legend>Registro de chegada</legend>
  <p class="muted">Defina quando o botão “Já cheguei” fica disponível. Os dois prazos contam a partir do horário marcado.</p>
  <label class="field">Antecedência (minutos)<input type="number" inputmode="numeric" name="arrival_before_minutes" required min="0" max="1440" step="1" value="${esc(c.arrival_before_minutes??120)}"></label>
  <label class="field">Tolerância após o início (minutos)<input type="number" inputmode="numeric" name="arrival_grace_minutes" required min="0" max="180" step="1" value="${esc(c.arrival_grace_minutes??15)}"></label>
  <p class="note" role="status" data-arrival-example>${arrivalExample(c.arrival_before_minutes??120,c.arrival_grace_minutes??15)}</p>
  <small>Ao iniciar o atendimento, o profissional pula a etapa de chegada.</small>
 </fieldset><label class="field">Fuso dos horários<select name="timezone">${['America/Sao_Paulo','America/Manaus','America/Recife','America/Rio_Branco','America/Belem','America/Cuiaba','America/Campo_Grande','America/Porto_Velho','America/Boa_Vista','America/Noronha'].map(z=>`<option ${z===(c.timezone||'America/Sao_Paulo')?'selected':''}>${z}</option>`).join('')}</select></label><button class="btn">Salvar como rascunho</button></form><div ${ownerSettingsSection==='hours'?'':'hidden'}>${openingHoursPanel(c)}</div><section id="salon-services" ${ownerSettingsSection==='services'?'':'hidden'} class="panel"><div class="section"><h2>${term('Serviços', 'Consultas')}</h2>${button('Adicionar','service')}</div>${window.ElumePlan?.usage('services',(c.services||[]).length)||''}${(c.services||[]).map(s=>`<div class="list-item"><div><strong>${esc(s.name)}</strong><small>${s.minutes} min · ${money(s.price_cents)}${!s.enabled?' · desativado':''}</small></div>${button('Editar','service',s.id)}</div>`).join('')||'<p class="muted">Cadastre '+term('seu primeiro serviço','sua primeira consulta')+'.</p>'}</section><section id="salon-team" ${ownerSettingsSection==='services'?'':'hidden'} class="panel"><p class="note">Se o ${term('dono', 'responsável')} também atende, cadastre-o como profissional e use um convite próprio. O acesso do ${term('dono', 'responsável')} não se transforma em acesso profissional.</p><div class="section"><h2>Equipe de profissionais</h2>${button('Adicionar','professional')}</div>${window.ElumePlan?.usage('professionals',(c.professionals||[]).length)||''}${(c.professionals||[]).map(p=>`<details class="panel"><summary>${esc(p.name)}${!p.enabled?' · desativado':p.online===false?' · Offline':' · Online'}</summary><div class="actions">${button('Editar','professional',p.id)}${button('Gerar convite','invite',p.id)}${button('Revogar acessos','revoke',p.id)}</div><p><strong>Preço: ${p.price_authority==='professional'?'profissional':term('salão', 'consultório')}</strong> · ${esc(ruleLabel(p.settlement))}</p><p class="tiny muted">Agenda gerenciada pelo acesso do profissional · ${p.windows.length} períodos publicados · ${p.blocks.length} bloqueios</p></details>`).join('')||'<p class="muted">Cadastre quem realiza '+term('os serviços','as consultas')+'.</p>'}</section><details class="salon-settings-advanced"><summary>Publicação e opções avançadas</summary>${connectionPanel()}</details>`;}
 const weekdays=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
 function openingHoursSummary(c){const rules=c.opening_hours||[];return `<div class="note"><strong>Funcionamento do ${term('salão', 'consultório')}</strong><p>Fuso: ${esc(c.timezone||'America/Sao_Paulo')}</p>${rules.length?rules.map(r=>`<div>${weekdays[r.weekday]} · ${esc(r.start)}–${esc(r.end)}</div>`).join(''):'<p>O '+term('dono', 'responsável')+' ainda precisa definir o funcionamento antes de liberar agendamentos.</p>'}</div>`;}
 function openingHoursPanel(c){return `<section id="salon-opening" class="panel stack"><h2>Funcionamento do ${term('salão', 'consultório')}</h2><p>Estes são os limites para as agendas de todos os profissionais. Você pode adicionar mais de um período por dia.</p><p class="tiny muted">Fuso: ${esc(c.timezone||'America/Sao_Paulo')}</p>${(c.opening_hours||[]).length?'':'<div class="note">Defina o funcionamento antes de liberar agendamentos.</div>'}${(c.opening_hours||[]).map((r,i)=>`<div class="row"><span>${weekdays[r.weekday]} · ${esc(r.start)}–${esc(r.end)}</span>${button('Remover período','remove-opening',String(i))}</div>`).join('')}<form class="stack" data-form="opening-hours"><label class="field">Dia<select name="weekday">${weekdays.map((d,i)=>`<option value="${i}">${d}</option>`).join('')}</select></label><div class="two"><label class="field">Abertura<input name="start" type="time" value="09:00" required></label><label class="field">Fechamento<input name="end" type="time" value="18:00" required></label></div><button class="btn">Adicionar funcionamento ao rascunho</button></form></section>`;}
 async function editSchedule(fn,dates=[],description='Salvar jornada e pausas'){
  if(role!=='professional')throw Error('Use a área profissional.');
  const p=professionals()[0],next=clone(draft.schedule||{revision:config.revision,windows:p.windows||[],blocks:p.blocks||[]});
  fn(next);return executeProfessional({kind:'schedule',path:salon()+'/schedule',method:'PUT',body:next,label:dates.length?description+' · '+dates.length+(dates.length===1?' dia · ':' dias · ')+dates.map(d=>d.day.split('-').reverse().join('/')).join(', '):description});
 }

 function editConfig(fn){if(role!=='admin')throw Error(term('Esta configuração é exclusiva do dono do salão.', 'Esta configuração é exclusiva do responsável do consultório.'));if(!draft.config){draft.config=clone(config.data);draft.configRevision=config.revision;}draft.config.services||=[];draft.config.professionals||=[];draft.config.timezone||='America/Sao_Paulo';fn(draft.config);saveDraft();render();}
 function localDate(value){const d=new Date(value);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
 function iso(value){const d=new Date(value);if(!value||!Number.isFinite(+d))throw Error('Informe uma data e horário válidos.');return d.toISOString();}
 let slotRefreshBusy=false;
 function slotMarkup(result,s,p,day){return '<h3>Horários de '+esc(dayLabel(day))+'</h3><p class="tiny muted">Cada opção ocupa '+(result.minutes??s.minutes)+' minutos deste profissional. Pausas e horários ocupados ficam indisponíveis.</p>'+(result.slots.length?'<div class="slots">'+result.slots.map(slot=>`<button type="button" class="btn slot" data-action="slot" data-booking="${esc(JSON.stringify({...slot,date:day,service_id:s.id,professional_id:p.id,service:s.name,professional:p.name,price_cents:result.price_cents??s.price_cents,price_source:result.price_source||'salon',minutes:result.minutes??s.minutes}))}">${time(slot.start)}–${time(slot.end)}</button>`).join('')+'</div>':'<p class="muted">Sem horários disponíveis neste dia. A agenda pode ter sido atualizada.</p>');}
 async function refreshCustomerAvailability(){
  if(role!=='customer'||document.hidden||slotRefreshBusy||!$('salon-dialog').open)return;
  const form=document.querySelector('#salon-dialog form[data-form="find-slots"]'),confirm=document.querySelector('#salon-dialog [data-action="confirm-booking"]');
  if(!form&&!confirm||confirm?.disabled)return;
  slotRefreshBusy=true;
  try{
  if(form?.dataset?.bookingDates==='1'){await refreshBookingDates(form);if(!form.isConnected||!form.elements.date.value)return;}
  const chosen=confirm?JSON.parse(confirm.dataset.booking):null,query=form?{service_id:form.elements.service_id.value,professional_id:form.elements.professional_id.value,date:form.elements.date.value}:{service_id:chosen.service_id,professional_id:chosen.professional_id,date:chosen.date||localDate(chosen.start)};
  const key=JSON.stringify(query);
   const result=await bookingQuery('slots',query);
   if(!$('salon-dialog').open)return;
   if(form){if(!form.isConnected||key!==JSON.stringify({service_id:form.elements.service_id.value,professional_id:form.elements.professional_id.value,date:form.elements.date.value}))return;const host=$('available-slots'),fingerprint=JSON.stringify(result);if(host&&host.dataset.liveSlots!==fingerprint){const service=catalog.services.find(s=>s.id===query.service_id),staff=catalog.professionals.find(p=>p.id===query.professional_id);host.innerHTML=slotMarkup(result,service,staff,query.date);host.dataset.liveSlots=fingerprint;}}
   else if(confirm.isConnected){const available=result.slots.some(s=>Date.parse(s.start)===Date.parse(chosen.start)&&Date.parse(s.end)===Date.parse(chosen.end))&&result.price_cents===chosen.price_cents;if(!available){confirm.dataset.unavailable='1';confirm.disabled=true;const note=document.createElement('p');note.className='note';note.setAttribute('role','status');note.textContent='Este horário ou preço mudou. Volte aos horários para escolher uma opção disponível. Seus dados preenchidos foram mantidos.';confirm.before(note);}}
  }catch{/* GET-only refresh: retain current fields and let booking validation decide. */}finally{slotRefreshBusy=false;}
 }
 function paintBookingCalendar(form,{force=false}={}){
  const host=form.querySelector('[data-booking-calendar]');if(!host||!form.bookingCalendarData)return;
  const focused=document.activeElement;
  if(!force&&focused?.id==='booking-calendar-month')return;
  const focusDay=focused?.dataset?.action==='booking-calendar-day'?focused.dataset.id:'';
  const html=managementUi()?.customerCalendar(form.bookingCalendarData,{month:form.dataset.calendarMonth,selectedDay:form.elements.date.value})||'';
  if(host.innerHTML!==html){host.innerHTML=html;if(focusDay)host.querySelector?.('[data-id="'+focusDay+'"]')?.focus?.({preventScroll:true});}
 }
 async function refreshBookingDates(form,{initial=false,fromDate}={}){
  if(!form?.isConnected||form.dataset.datesBusy==='1'&&!initial)return false;
  const generation=Number(form.dataset.datesGeneration||0)+1;form.dataset.datesGeneration=String(generation);
  const preferred=form.dataset.preferredDate||form.elements.date.value,month=fromDate?.slice(0,7)||form.dataset.calendarMonth||preferred?.slice(0,7)||today().slice(0,7);
  form.dataset.calendarMonth=month;
  const query={service_id:form.elements.service_id.value,professional_id:form.elements.professional_id.value,month};
  const select=form.elements.date;form.dataset.datesBusy='1';
  try{
   const data=await bookingQuery('dates',query);
   if(Number(form.dataset.datesGeneration)!==generation||!form.isConnected||form.elements.professional_id.value!==query.professional_id||form.elements.service_id.value!==query.service_id)return false;
   const fingerprint=JSON.stringify([query,data.days,data.calendar_days]);
   const candidate=initial?preferred:select.value,chosen=data.days.some(d=>d.date===candidate&&d.date.startsWith(month))?candidate:'';
   const changed=form.dataset.datesFingerprint!==fingerprint||chosen!==select.value;
   select.value=chosen;select.disabled=false;form.bookingCalendarData=data;
   const submit=form.querySelector('[data-find-slots-submit]');if(submit)submit.disabled=!chosen;
   form.dataset.datesFingerprint=fingerprint;form.dataset.datesThrough=data.through;form.dataset.preferredDate='';
   paintBookingCalendar(form,{force:initial});
   const status=$('booking-date-range');if(status)status.textContent=chosen?'Data escolhida: '+dayLabel(chosen):'Toque em um dia com vagas no calendário.';
   if(changed&&!chosen){const host=$('available-slots');if(host)host.innerHTML='<p class="muted">'+(data.days.some(d=>d.date.startsWith(month))?'Selecione um dia disponível para ver os horários.':'Sem vagas neste mês. Consulte outro mês ou atualize a agenda após a liberação de novos períodos.')+'</p>';}
   return true;
  }finally{if(Number(form.dataset.datesGeneration)===generation)form.dataset.datesBusy='0';}
 }
 function bookingModal(serviceId,choice={}){const s=catalog.services.find(s=>s.id===serviceId),ps=catalog.professionals.filter(p=>p.online!==false&&p.service_ids.includes(serviceId)&&(!catalog.pricing||catalog.pricing.some(x=>x.service_id===serviceId&&x.professional_id===p.id)));modal(`<div id="booking-progress">${bookingSteps(2)}</div>${button(term('Escolher outro serviço', 'Escolher outra consulta'),'booking-services')}<h2>${esc(s.name)}</h2><p class="muted">${s.minutes} min · escolha o profissional e um dia com vagas no calendário.</p><form class="stack" data-form="find-slots" data-booking-dates="1" data-preferred-date="${esc(choice.date||'')}" data-calendar-month="${esc(choice.date?.slice(0,7)||today().slice(0,7))}"><input type="hidden" name="service_id" value="${esc(serviceId)}"><label class="field">Profissional<select name="professional_id">${selectOptions(ps,choice.professional_id)}</select></label><input type="hidden" name="date" value=""><div data-booking-calendar class="booking-calendar"><p role="status">Carregando calendário…</p></div><p id="booking-date-range" class="tiny muted" role="status"></p><div class="actions">${button('Atualizar calendário','booking-update-dates')}</div><button class="btn primary" data-find-slots-submit disabled>Ver horários do dia escolhido</button></form><div id="available-slots" aria-live="polite"></div>`);const form=$('salon-dialog').querySelector('form[data-form="find-slots"]');void refreshBookingDates(form,{initial:true}).then(()=>{if(form.isConnected&&form.elements.date.value)form.requestSubmit();}).catch(e=>message(e.message,true));}

 function shiftDay(value,days){const d=new Date(value+'T12:00:00');d.setDate(d.getDate()+days);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
 function dayLabel(value){return value===today()?'hoje':value===shiftDay(today(),1)?'amanhã':new Date(value+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'});}
 function waitModal(serviceId){modal(`<h2>Avise quando surgir uma vaga</h2><p class="muted">A fila respeita a disponibilidade informada. Você decide se aceita o encaixe.</p><form class="stack" data-form="wait"><input type="hidden" name="service_id" value="${esc(serviceId)}"><label class="field">Profissional<select name="professional_id"><option value="">Qualquer profissional habilitado</option>${selectOptions(catalog.professionals.filter(p=>p.service_ids.includes(serviceId)))}</select></label><label class="field">Disponível a partir de<input type="datetime-local" name="start" required></label><label class="field">Até<input type="datetime-local" name="end" required></label><button class="btn primary">Entrar na espera</button></form>`);}
 function gapModal(){modal(`<h2>Abrir uma disponibilidade</h2><p class="muted">Escolha um intervalo livre dentro da jornada publicada.</p><form class="stack" data-form="gap"><label class="field">Profissional<select name="professional_id">${selectOptions(professionals())}</select></label><label class="field">Início<input name="start" type="datetime-local" required></label><label class="field">Fim<input name="end" type="datetime-local" required></label><label class="field">Tempo de resposta por ${term('cliente', 'paciente')} (min)<input name="response_minutes" type="number" min="2" max="120" value="10" required></label><button class="btn primary">Conferir disponibilidade</button></form>`);}
 function bookingQuery(resource,params){
  const clinic=store.business_type==='clinic';
  const base=clinic?salon()+'/clinic/booking/':'/public/shops/'+store.id+'/salon/';
  return raw(base+resource+'?'+new URLSearchParams(params),'GET',undefined,clinic);
 }
 function applyPackage(data,options){
  if(!options.restricted)return data;
  const allowed=(p,s)=>options.pairs.some(([pid,sid])=>pid===p&&sid===s);
  const staff=data.professionals.map(p=>({...p,service_ids:p.service_ids.filter(s=>allowed(p.id,s))})).filter(p=>p.service_ids.length);
  return {...data,restricted:true,professionals:staff,
   services:data.services.filter(s=>staff.some(p=>p.service_ids.includes(s.id))),
   pricing:data.pricing?.filter(x=>allowed(x.professional_id,x.service_id)),
   openings:data.openings?.filter(x=>allowed(x.professional_id,x.service_id))};
 }
 function availableProposal(a,replace){
  modal('<h2>'+(replace?term('Remarcar serviço','Remarcar consulta'):'Propor retorno')+'</h2><p>'+esc(a.customer_name||term('Cliente','Paciente'))+' · '+term('O cliente','O paciente')+' confirma antes da alteração.</p>'+
   '<form class="stack" data-form="proposal"><input name="appointment_id" type="hidden" value="'+esc(a.id)+'"><input name="replace" type="hidden" value="'+(replace?'1':'')+'">'+
   '<label class="field">Profissional<select name="professional_id">'+selectOptions(professionals().filter(p=>p.enabled!==false&&p.online!==false),a.professional_id)+'</select></label>'+
   '<label class="field">'+term('Serviço','Consulta')+'<select required name="service_id"></select></label>'+
   '<div class="clinic-navigation"><button type="button" class="btn" data-previous>Anterior</button><button type="button" class="btn" data-next>Próximos 31 dias</button></div>'+
   '<strong data-period></strong><div role="status" aria-live="polite" data-availability></div>'+
   '<label class="field">Dias com vagas<select required name="day"></select></label>'+
   '<fieldset class="clinic-times"><legend>Horários livres</legend><div class="clinic-slots"></div></fieldset>'+
   '<label class="field">Prazo de aceite (horas)<input type="number" name="hours" min="1" max="168" value="24" required></label><button type="submit" class="btn primary" disabled>Conferir proposta</button></form>');
  const form=document.querySelector('#salon-dialog form[data-form="proposal"]');
  const {professional_id:staff,service_id:service,day}=form.elements;
  const status=form.querySelector('[data-availability]'),slots=form.querySelector('.clinic-slots'),submit=form.querySelector('[type=submit]');
  const prev=form.querySelector('[data-previous]'),next=form.querySelector('[data-next]');
  let request=0,first='',after='',days=[],zone;
  function showTimes(){
   slots.replaceChildren();submit.disabled=true;
   for(const instant of days.find(d=>d.date===day.value)?.slots||[]){
    const label=document.createElement('label'),radio=document.createElement('input');
    radio.type='radio';radio.name='start';radio.value=instant;radio.required=true;
    radio.onchange=()=>submit.disabled=false;
    label.append(radio,new Date(instant).toLocaleTimeString('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit'}));slots.append(label);
   }
  }
  async function load(preferred){
   const seq=++request;
   service.disabled=day.disabled=prev.disabled=next.disabled=true;
   day.replaceChildren();days=[];showTimes();status.textContent='Consultando a agenda…';
   if(!staff.value){status.textContent='Nenhum profissional disponível.';return;}
   try{
    const params=new URLSearchParams({professional_id:staff.value,service_id:preferred,replace:String(replace)});
    if(first)params.set('first',first);
    const data=await raw(salon()+term('/appointments/','/clinic/')+encodeURIComponent(a.id)+'/availability?'+params);
    if(seq!==request||!form.isConnected)return;
    zone=data.timezone;after=data.next;prev.disabled=!first;next.disabled=false;
    service.innerHTML=selectOptions(data.services,preferred);
    service.disabled=!service.value;
    if(service.value&&service.value!==preferred)return load(service.value);
    days=data.days;
    for(const d of days)day.append(new Option(d.date.split('-').reverse().join('/')+' · '+d.slots.length+(d.slots.length===1?' vaga':' vagas'),d.date));
    day.disabled=!days.length;
    const from=shiftDay(after,-31),until=shiftDay(after,-1);
    form.querySelector('[data-period]').textContent=[from,until].map(d=>d.split('-').reverse().join('/')).join(' a ');
    status.textContent=!service.value?term('Sem serviços disponíveis neste período.','Sem consultas disponíveis no período. Confira o pacote do paciente.'):!days.length?'Sem horários livres neste período. Consulte os próximos dias.':'Horários no fuso do '+term('salão','consultório')+' · '+data.timezone;
    showTimes();
   }catch(error){if(seq===request){status.textContent=error.message;prev.disabled=!first;next.disabled=false;}}
  }
  day.onchange=showTimes;
  service.onchange=()=>load(service.value);
  staff.onchange=()=>load(service.value);
  prev.onclick=()=>{first=shiftDay(first,-31);load(service.value);};
  next.onclick=()=>{first=after;load(service.value);};
  void load(a.service_id);
 }
 function proposalModal(id,replace){const a=items.find(a=>a.id===id);if(!a||(!replace&&returnLocked(a)))throw Error('Já existe uma proposta em aberto ou aceita para este atendimento.');if(store.business_type==='clinic'||role==='professional')return availableProposal(a,replace);modal(`<h2>${replace?'Propor um novo horário':'Propor o próximo cuidado'}</h2><p class="muted">${esc(a.customer_name||term('Cliente', 'Paciente'))} confirma antes de efetivar.${replace?' O compromisso atual permanece até o aceite.':''}</p><form class="stack" data-form="proposal"><input name="appointment_id" type="hidden" value="${esc(id)}"><input name="replace" type="hidden" value="${replace?'1':''}"><label class="field">${term('Serviço', 'Consulta')}<select name="service_id">${selectOptions(services(),a.service_id)}</select></label><label class="field">Profissional<select name="professional_id">${selectOptions(professionals().filter(p=>p.enabled!==false&&p.online!==false),a.professional_id)}</select></label><label class="field">Novo horário<input type="datetime-local" name="start" required></label><label class="field">Prazo de aceite (horas)<input type="number" name="hours" min="1" max="168" value="24" required></label>${replace?button('Sugerir horários disponíveis','suggestions',id):''}<div id="salon-suggestions" role="status"></div><button class="btn primary">Conferir proposta</button></form>`);if(replace)void runAction('suggestions',id).catch(e=>message(e.message,true));}
 function serviceModal(id){const s=services().find(s=>s.id===id)||{id:'',name:'',minutes:30,price_cents:0,enabled:true};modal(`<h2>${id?'Editar':'Adicionar'} ${term('serviço', 'consulta')}</h2><p class="muted">Este preço é aplicado quando o ${term('salão', 'consultório')} é o responsável. Profissionais autorizados definem o próprio preço na área deles.</p><form class="stack" data-form="service"><input type="hidden" name="id" value="${esc(s.id)}"><fieldset class="bf-group"><legend data-form-section="form">${term('Dados do serviço','Dados da consulta')}</legend>${store.business_type==='clinic'?'<p>Cadastre a primeira consulta e o retorno separadamente. Cada um pode ter duração e preço próprios.</p><datalist id="visit-types"><option value="Primeira consulta presencial"><option value="Primeira consulta online"><option value="Retorno presencial"><option value="Retorno online"></datalist>':''}<div class="bf-pair"><label class="field">Nome<input name="name" ${store.business_type==='clinic'?'list="visit-types"':''} value="${esc(s.name)}" maxlength="120" required></label><label class="field">Categoria<input name="category" value="${esc(s.category??(store.business_type==='clinic'?(draft.config||config.data).specialty||'Nutrição':''))}" maxlength="60" placeholder="${store.business_type==='clinic'?'Ex.: Nutrição, Psicologia':'Ex.: Cabelos, Unhas, Estética'}" ></label></div></fieldset><fieldset class="bf-group"><legend data-form-section="price">Duração e preço</legend><div class="two"><label class="field">Duração (min)<input name="minutes" type="number" min="5" max="720" value="${s.minutes}" required></label><label class="field">Preço do ${term('salão', 'consultório')} (R$)<input name="price" type="number" min="0" step="0.01" value="${s.price_cents/100}" required></label></div></fieldset><fieldset class="bf-group"><legend data-form-section="form">Agendamento e retorno</legend><label class="field">Lembrar o ${term('cliente', 'paciente')} de voltar após (dias)<input name="returnDays" type="number" min="0" max="365" step="1" value="${s.return_days||0}"><small class="muted">${store.business_type==='clinic'?'Ex.: 30 para lembrar o paciente de agendar o retorno.':'Ex.: 15 para manicure, 30 para corte.'} Use 0 para não lembrar. O ${term('cliente', 'paciente')} recebe um aviso se ainda não tiver novo horário.</small></label><label class="check"><input name="enabled" type="checkbox" ${s.enabled?'checked':''}>Disponível para agendar</label></fieldset><button class="btn primary">Salvar como rascunho</button></form>`);}
 function professionalModal(id){
  if(!financeAvailable)throw Error('Atualize o servidor antes de configurar profissionais e regras de preço/repasse.');
  const p=professionals().find(p=>p.id===id)||{id:'',name:'',service_ids:[],enabled:true},own=p.price_authority==='professional',r=p.settlement;
  modal(`<h2>${id?'Editar':'Adicionar'} profissional</h2><form class="stack" data-form="professional"><input name="id" type="hidden" value="${esc(p.id)}"><label class="field">Nome<input name="name" value="${esc(p.name)}" maxlength="120" required></label><strong>${term('Serviços', 'Consultas')} realizados</strong>${services().map(s=>`<label class="check"><input name="services" value="${esc(s.id)}" type="checkbox" ${p.service_ids.includes(s.id)?'checked':''}>${esc(s.name)}</label>`).join('')}<label class="check"><input name="professional_prices" type="checkbox" ${own?'checked':''}>Profissional define o preço d${term('os próprios serviços','as próprias consultas')}</label><div data-pricing-salon ${own?'hidden':''}><h3>Preço definido pelo ${term('salão', 'consultório')}</h3><p>O ${term('cliente', 'paciente')} paga o preço cadastrado ${term('no serviço','na consulta')}. Defina abaixo o repasse deste profissional.</p><label class="field">Profissional recebe<select name="salon_settlement_mode"><option value="none" ${!r?'selected':''}>Ainda não configurado</option><option value="percentage" ${!own&&r?.mode==='percentage'?'selected':''}>Porcentagem do preço</option><option value="fixed" ${!own&&r?.mode==='fixed'?'selected':''}>Valor fixo por atendimento (R$)</option></select></label><label class="field">Valor ou porcentagem do profissional<input name="salon_settlement_value" type="number" min="0" step="0.01" value="${!own&&r?r.value/100:''}" placeholder="Ex.: 40 para 40%, ou 20 para R$ 20"></label></div><div data-pricing-professional ${own?'':'hidden'}><h3>Preço definido pelo profissional</h3><p>O profissional publica seu preço na própria área. O ${term('salão', 'consultório')} recebe a porcentagem informada abaixo; o restante fica com o profissional.</p><label class="field">Percentual do ${term('salão', 'consultório')} (%)<input name="professional_settlement_value" type="number" min="0" max="100" step="0.01" value="${own&&r?r.value/100:''}" placeholder="Ex.: 20 para 20%"></label></div><label class="check"><input name="enabled" type="checkbox" ${p.enabled?'checked':''}>Profissional ativo</label><button class="btn primary">Salvar profissional como rascunho</button></form>`);
 }

 let selectedWorkdays=null;
 function pickedDays(id){
  const keys=selectedWorkdays?[...selectedWorkdays]:[id];
  const days=keys.map(key=>calendarData?.days?.find(d=>d.editable&&d.day===key));
  if(!days.length||days.some(d=>!d))throw Error('Selecione pelo menos um dia aberto neste mês.');
  return days;
 }
 function dayPicker(d){
  const batch=selectedWorkdays!==null;
  const dates=batch?[...selectedWorkdays].sort():[d.day];
  return '<div class="work-picker"><label><input type="checkbox" id="work-many" '+(batch?'checked':'')+'> Selecionar vários dias</label>'+
   '<p class="tiny" role="status">'+(batch?dates.length+' selecionados neste mês · '+dates.map(day=>day.slice(8)).join(', '):'Toque em um dia para editar sua jornada.')+'</p></div>'+
   (managementUi()?.scheduleCalendar(calendarData,{selectedDay:d.day,selectedDays:batch?dates:null})||'');
 }
 function repaintDays(id){
  const host=$('work-picker-host'),day=calendarData.days.find(d=>d.day===selectedDay);
  host.innerHTML=dayPicker(day);
  const dialog=$('salon-dialog');
  for(const item of dialog.querySelectorAll('[data-action="remove-window"]'))item.closest('.list-item')?.toggleAttribute('data-individual-period',!!selectedWorkdays);
  const notice=dialog.querySelector('[data-work-help]');
  if(notice)notice.textContent=selectedWorkdays?'O período escolhido será aplicado aos dias marcados. Para remover uma pausa específica, desmarque a seleção múltipla.':'';
  for(const btn of dialog.querySelectorAll('form[data-form="day-window"] button[type="submit"],form[data-form="day-window"] button:not([type])')){
   btn.textContent=selectedWorkdays?'Aplicar período à seleção':'Confirmar período';
  }
  window.ElumeSalonIcons?.decorate(host);
  host.querySelector(id)?.focus({preventScroll:true});
 }
 function windowsModal(id,day=selectedDay){
  if(role!=='professional'||id!==professionalId)throw Error('Use seu acesso profissional para editar sua jornada.');
  const p=professionals().find(p=>p.id===id),days=(calendarData?.days||[]).filter(d=>d.editable),d=days.find(d=>d.day===day)||days[0];
  if(!d){modal((managementUi()?.scheduleCalendar(calendarData,{selectedDay:''})||'')+'<p>Não há dias abertos neste mês para editar. Consulte outro mês ou o funcionamento do '+term('salão', 'consultório')+'.</p>');return;}
  selectedDay=d.day;
  const options=range=>{const values=[];for(let at=Date.parse(range.start);at<Date.parse(range.end);at+=15*60000)values.push(new Date(at).toISOString());values.push(range.end);return values.map(v=>`<option value="${esc(v)}">${esc(new Date(v).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:calendarData.timezone}))}</option>`).join('');};
  const periods=d.opening.map((w,i)=>`<fieldset class="panel stack"><legend>${esc(new Date(w.start).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:calendarData.timezone}))}–${esc(new Date(w.end).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:calendarData.timezone}))}</legend><form class="stack" data-form="day-window"><input name="id" type="hidden" value="${esc(id)}"><input name="weeks" type="hidden" value="1"><label class="field">Adicionar<select name="kind" required><option value="" disabled selected>Escolha o que deseja fazer</option><option value="windows">Disponibilizar atendimento ao ${term('cliente', 'paciente')}</option><option value="blocks">Bloquear horário — pausa, almoço ou folga</option></select></label><div class="two"><label class="field">Início<select name="start">${options(w)}</select></label><label class="field">Fim<select name="end">${options(w)}</select></label></div><button class="btn primary">Confirmar período</button></form></fieldset>`).join('');
  const overlaps=w=>Date.parse(w.start)<Date.parse(d.end)&&Date.parse(d.start)<Date.parse(w.end);
  modal(`<h2>Minha jornada e pausas</h2><div id="work-picker-host">${dayPicker(d)}</div><p class="tiny" data-work-help></p><p class="tiny muted">Fuso do ${term('salão', 'consultório')}: ${esc(calendarData.timezone)}. Salvar exige sua confirmação e atualiza a disponibilidade do ${term('cliente', 'paciente')}.</p><div class="actions">${button(selectedWorkdays?'Abrir nos dias selecionados':'Atender nos períodos de abertura','open-workday',d.day)}${button(selectedWorkdays?'Retirar atendimento da seleção':'Retirar meu atendimento deste dia','remove-workday',d.day)}</div>${periods}${['windows','blocks'].map(kind=>'<h3>'+(kind==='windows'?'Atendimento publicado':'Pausas e bloqueios')+'</h3>'+p[kind].map((w,i)=>overlaps(w)?`<div class="list-item"><span>${stamp(w.start)} — ${stamp(w.end)}</span>${button('Remover','remove-window',id+':'+kind+':'+i)}</div>`:'').join('')).join('')}`);
  for(const form of $('salon-dialog').querySelectorAll?.('form[data-form="day-window"]')||[])form.elements.end.selectedIndex=form.elements.end.options.length-1;
 }

 async function runAction(action,id,node){
  if(role==='customer'&&['confirm-booking','wait','favorite','favorite-notify','redeem'].includes(action)&&!await requireAccount())return;
  if(action==='management-csv'){
   if(!['admin','professional'].includes(role)||!management||management.unavailable||managementLoading||role==='admin'&&window.ElumePlan&&!ElumePlan.included('management'))return;
   const result=await window.BeelieveManagement?.download(window.BeelieveManagement.salonReport(management,{shop:store.name,role}),'salao-gerencial-'+today()+'.csv');if(result?.saved)message('Relatório salvo no destino escolhido.');return;
  }
  if(action==='management-period'){
   if(!['admin','professional'].includes(role)||![7,30,90].includes(Number(id))||role==='admin'&&window.ElumePlan&&!ElumePlan.included('management'))return;
   const request=++managementRequest,previous=managementDays;managementDays=Number(id);managementLoading=true;render();
   try{const result=await raw(salon()+'/dashboard?days='+managementDays);if(request===managementRequest)management=result;}
   catch(error){if(request===managementRequest)managementDays=previous;throw error;}
   finally{if(request===managementRequest){managementLoading=false;if(page==='dashboard')render();}}
   return;
  }
  if(action==='agenda-shift'){selectedDay=shiftDay(selectedDay,Number(id));render();return;}
  if(action==='agenda-today'){selectedDay=today();render();return;}
  if(action==='page'){if(id!==page){boardVisit='';boardFilter='all';boardLimit=6;}if(id!==page)Object.assign(clinicAgenda,{mode:'week',date:'',visit:'',limit:40});page=id;render();window.scrollTo(0,0);return;}
  if(['calendar-month','schedule-calendar-month'].includes(action)){const next=window.ElumeSalonCalendarUI.shiftMonth(calendarMonth,Number(id));if(next<'2000-01'||next>'2100-12')return;calendarMonth=next;if(role==='professional'&&page==='agenda')clinicAgenda.date=next+'-01';await loadCalendar();if(action==='schedule-calendar-month'){selectedWorkdays=null;windowsModal(professionalId);}else render();return;}
  if(action==='schedule-calendar-day'){const day=calendarData?.days?.find(d=>d.day===id&&d.editable);if(!day)return;
   if(selectedWorkdays){
    if(selectedWorkdays.has(id))selectedWorkdays.delete(id);else selectedWorkdays.add(id);
    repaintDays('[data-action="schedule-calendar-day"][data-id="'+id+'"]');
   }else windowsModal(professionalId,id);
   return;}
  if(action==='booking-calendar-month'){const form=document.querySelector('#salon-dialog form[data-form="find-slots"]');if(!form)return;const next=window.ElumeSalonCalendarUI.shiftMonth(form.dataset.calendarMonth,Number(id));if(next<'2000-01'||next>'2100-12')return;form.elements.date.value='';form.dataset.preferredDate='';await refreshBookingDates(form,{initial:true,fromDate:next+'-01'});return;}
  if(action==='booking-calendar-day'){const form=document.querySelector('#salon-dialog form[data-form="find-slots"]');if(!form?.bookingCalendarData?.days.some(d=>d.date===id&&d.slot_count>0))throw Error('Este dia não tem mais vagas. Atualize o calendário.');form.elements.date.value=id;const submit=form.querySelector('[data-find-slots-submit]');if(submit)submit.disabled=false;paintBookingCalendar(form,{force:true});form.requestSubmit();return;}
  if(action==='customer-calendar-month'){const next=window.ElumeSalonCalendarUI.shiftMonth(calendarMonth,Number(id));if(next<'2000-01'||next>'2100-12')return;calendarMonth=next;customerAgendaDay='';clinicAgenda.date=next+'-01';render();return;}
  if(action==='customer-calendar-day'){if(items.some(a=>calendarDate(a.start)===id)){customerAgendaDay=id;clinicAgenda.date=id;render();}return;}
  if(action==='customer-calendar-clear'){customerAgendaDay='';render();return;}
  if(action==='customer-calendar-next'){const next=items.filter(a=>['confirmed','arrived','in_service'].includes(a.status)&&Date.parse(a.end)>Date.now()).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))[0];if(next){customerAgendaDay=calendarDate(next.start);calendarMonth=customerAgendaDay.slice(0,7);render();}else message('Você não tem próximos atendimentos neste estabelecimento.');return;}
  if(action==='desk-prices'&&role==='professional'&&page==='dashboard'){
   const prices=$('my-price-list');
   if(prices){prices.focus({preventScroll:true});prices.scrollIntoView({block:'center'});}
   else{page='account';render();window.scrollTo(0,0);}
   return;
  }
  if(action==='desk-offers'&&role==='customer'){
   page='appointments';Object.assign(clinicAgenda,{mode:'week',visit:'',date:calendarDate(Date.now())});render();
   const target=document.querySelector('#salon-main [data-offer-id]');
   if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'center'});}
   return;
  }
  if(action==='desk-filter'||action==='desk-visit'||action==='desk-more'){
   if(page!=='dashboard'||role==='customer')return;
   if(action==='desk-filter'){boardFilter=id;boardVisit='';boardLimit=6;}
   if(action==='desk-visit')boardVisit=boardVisit===id?'':id;
   if(action==='desk-more')boardLimit+=6;
   render();
   const controls=[...$('salon-main').querySelectorAll('[data-action="'+action+'"]')];
   const current=controls.find(n=>n.dataset.id===id);
   if(action==='desk-more'){
    const rows=$('salon-main').querySelectorAll('.desk-queue .desk-open');
    rows[boardLimit-6]?.focus();
   }else current?.focus({preventScroll:true});
   return;
  }
  if(action==='desk-team'&&role==='admin'&&page==='dashboard'){
   if(!items.some(a=>a.professional_id===id))return;
   agendaProfessional=id;agendaStatus=agendaQuery='';selectedDay=calendarDate(Date.now());calendarMonth=selectedDay.slice(0,7);
   await loadCalendar();page='agenda';render();window.scrollTo(0,0);return;
  }
  if(action==='desk-history'&&role==='professional'&&page==='dashboard'){
   Object.assign(clinicAgenda,{mode:'history',visit:'',limit:40});page='agenda';render();window.scrollTo(0,0);return;
  }
  if(action==='calendar-day'){if(page==='dashboard'){agendaProfessional=agendaStatus=agendaQuery='';if(calendarMonth!==id.slice(0,7)){calendarMonth=id.slice(0,7);await loadCalendar();}}if(role==='professional')Object.assign(clinicAgenda,{mode:'day',date:id,visit:''});selectedDay=id;page='agenda';render();window.scrollTo(0,0);return;}
  if(action==='presence'){const p=professionals()[0];await stage(salon()+'/presence','PUT',{revision:p.presence_revision||0,online:!p.online},p.online?'Ficar offline e pausar novas reservas':'Ficar online para novas reservas');return;}
  if(action==='absence'){modal(`<h2>Informar ausência</h2><p>Os horários neste período ficarão indisponíveis. O ${term('salão', 'consultório')} e os ${term('clientes', 'pacientes')} dos atendimentos afetados serão avisados para buscar alternativas. Nenhum atendimento será cancelado automaticamente.</p><form class="stack" data-form="absence"><label class="field">Início<input name="start" type="datetime-local" required></label><label class="field">Fim<input name="end" type="datetime-local" required></label><button class="btn primary">Conferir ausência</button></form>`);return;}
  if(action==='end-absence'){await stage(salon()+'/absences/'+encodeURIComponent(id),'DELETE',undefined,term('Retirar ausência; atendimentos sinalizados continuam para revisão do salão', 'Retirar ausência; atendimentos sinalizados continuam para revisão do consultório'));return;}
  if(action==='refresh'){await load();return;}
  if(action==='export'){const blob=new Blob([JSON.stringify({store:{id:store.id,api:store.api},role,draft},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='rascunho-salao-'+store.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
  if(action==='confirm-presence'){const a=items.find(a=>a.id===id);await raw(salon()+'/appointments/'+id+'/presence','POST',{revision:a.revision});await load();message(term('Presença confirmada. O salão já foi avisado.', 'Presença confirmada. O consultório já foi avisado.'));return;}
  if(action==='share-referral'){const link=new URL(DoceStores.qr(store));link.searchParams.set('ref',referral.code);const text='Conheça '+store.name+'! Use meu código '+referral.code+' no primeiro atendimento: '+link.href;try{if(navigator.share){await navigator.share({title:store.name,text});return;}}catch(e){if(e.name==='AbortError')return;}try{await navigator.clipboard.writeText(text);message('Convite copiado. Cole no WhatsApp para enviar.');}catch{message(text);}return;}
  if(action==='redeem'){await raw('/public/shops/'+store.id+'/me/vouchers','POST',{});await load();message(term('Benefício resgatado neste salão.', 'Benefício resgatado neste consultório.'));return;}
  if(action==='suggestions'){const host=$('salon-suggestions');if(!host)return;host.textContent='Consultando alternativas disponíveis…';const result=await raw(salon()+'/appointments/'+id+'/suggestions');if(!host.isConnected)return;host.innerHTML=result.items.length?'<p class="muted">Alternativas livres neste momento. O '+term('cliente', 'paciente')+' precisa aceitar a proposta.</p><div class="slots">'+result.items.map(s=>`<button type="button" class="btn" data-action="choose-suggestion" data-suggestion="${esc(JSON.stringify(s))}">${stamp(s.start)} · ${esc(s.professional)}</button>`).join('')+'</div>':'<p class="muted">Sem alternativas na jornada publicada. Ajuste a disponibilidade se necessário.</p>';return;}
  if(action==='choose-suggestion'){const s=JSON.parse(node.dataset.suggestion),form=$('salon-dialog-content').querySelector('form'),d=new Date(s.start);form.elements.professional_id.value=s.professional_id;form.elements.service_id.value=s.service_id;form.elements.start.value=localDate(s.start)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');return;}
  if(action==='retry-professional'){const operation=id==='schedule'?{kind:'schedule',path:salon()+'/schedule',method:'PUT',body:draft.schedule,label:'Salvar jornada e pausas'}:draft.commands[Number(id)];if(operation?.body||operation?.method==='DELETE')await executeProfessional(operation);return;}
  if(action==='send'){await send();return;}
  if(action==='discard'){modal(`<h2>Descartar este rascunho?</h2><p>As alterações ainda não enviadas serão removidas deste aparelho.</p>${button('Descartar rascunho','confirm-discard')}`);return;}
  if(action==='confirm-discard'){draft={commands:[],config:null};saveDraft();$('salon-dialog').close();render();return;}
  if(action==='booking-update-dates'){const form=document.querySelector('#salon-dialog form[data-form="find-slots"]');if(!form)return;await refreshBookingDates(form,{initial:true});if(form.isConnected&&form.elements.date.value)form.requestSubmit();return;}
  if(action==='booking-services'){$('salon-dialog').close();page='home';render();return;}
  if(action==='booking-back'){const choice=JSON.parse(node.dataset.booking);bookingModal(choice.service_id,{professional_id:choice.professional_id,date:choice.date||calendarDate(choice.start)});return;}
  if(action==='book'){if(role==='customer'){window.DoceNotify?.track('service');window.DoceNotify?.track('booking_start');}bookingModal(id);return;}if(action==='wait'){waitModal(id);return;}
  if(action==='next-day'){const form=document.querySelector('#salon-dialog form[data-form="find-slots"]');if(form){form.elements.date.value=id;form.requestSubmit();}return;}
  if(action==='slot'){const data=JSON.parse(node.dataset.booking),current=await bookingQuery('slots',{service_id:data.service_id,professional_id:data.professional_id,date:data.date||localDate(data.start)});if(!current.slots.some(s=>Date.parse(s.start)===Date.parse(data.start)&&Date.parse(s.end)===Date.parse(data.end))||current.price_cents!==data.price_cents){const host=$('available-slots'),service=catalog.services.find(s=>s.id===data.service_id),staff=catalog.professionals.find(p=>p.id===data.professional_id);if(host&&service&&staff){host.innerHTML=slotMarkup(current,service,staff,data.date||localDate(data.start));host.dataset.liveSlots=JSON.stringify(current);}message('A disponibilidade mudou. Escolha um dos horários atualizados.',true);return;}modal(`${bookingSteps(4)}<h2>Confirmar seu cuidado</h2><p>${esc(data.service)} · ${esc(data.professional)}</p><p class="time">${stamp(data.start)}</p><p>Até ${time(data.end)} · ${data.minutes} min</p><p>${money(data.price_cents)} · preço definido pelo ${data.price_source==='professional'?'profissional':term('salão', 'consultório')}</p><p class="muted">A vaga será confirmada pelo servidor ao concluir.</p><div class="actions"><button type="button" class="btn" data-action="booking-back" data-booking="${esc(JSON.stringify(data))}">Voltar aos horários</button></div><div class="stack"><label class="field">Seu nome na agenda<input id="booking-name" maxlength="80" value="${esc(profile.name)}" required></label><label class="field">WhatsApp (opcional)<input id="booking-phone" type="tel" maxlength="25" value="${esc(profile.phone)}"></label></div><button class="btn primary full" data-action="confirm-booking" data-booking="${esc(JSON.stringify(data))}">Confirmar agendamento</button>`);return;}
  if(action==='confirm-booking'){const name=$('booking-name').value.trim(),phone=$('booking-phone').value.trim();if(name.length<2)throw Error(term('Informe seu nome para o salão identificar seu atendimento.', 'Informe seu nome para o consultório identificar seu atendimento.'));if(name!==profile.name||phone!==profile.phone){const updated=await raw('/public/shops/'+store.id+'/me','PUT',{...profile,name,phone});profile=updated.profile;}const data=JSON.parse(node.dataset.booking),key='salon-booking-request:'+DoceStores.key(store),fingerprint=JSON.stringify(data);let pending;try{pending=JSON.parse(localStorage.getItem(key));}catch{}if(pending?.fingerprint!==fingerprint){pending={fingerprint,id:crypto.randomUUID()};localStorage.setItem(key,JSON.stringify(pending));}try{await raw(salon()+'/appointments','POST',{request_id:pending.id,service_id:data.service_id,professional_id:data.professional_id,start:data.start,expected_price_cents:data.price_cents,expected_minutes:data.minutes});}catch(error){if(error.status===409){node.dataset.unavailable='1';node.disabled=true;const warning=document.createElement('p');warning.className='note';warning.setAttribute('role','status');warning.textContent='Este horário não está mais disponível ou foi alterado. Volte aos horários e escolha outra opção. Seus dados continuam preenchidos.';node.before(warning);}throw error;}window.DoceNotify?.track('booking_created');localStorage.removeItem(key);$('salon-dialog').close();customerAgendaDay=data.date||calendarDate(data.start);calendarMonth=customerAgendaDay.slice(0,7);page='appointments';await load();message('Seu agendamento está confirmado.');return;}
  if(action==='accept'||action==='decline'){const o=offers.find(o=>o.id===id);await raw(salon()+'/offers/'+id+'/decision','POST',{revision:o.revision,decision:action==='accept'?'accept':'decline'});await load();message(action==='accept'?'Horário confirmado.':'Proposta recusada.');return;}
  if((action==='customer-command'||action==='confirmed-customer-command')&&id.endsWith(':arrive')){
   const visit=items.find(item=>item.id===id.slice(0,-7));
   if(!visit||visit.status!=='confirmed')throw Error('Atualize a agenda para conferir a consulta.');
   const state=arrivalWindow(visit);
   if(state.disabled){updateArrivalWindows();throw Error(state.label);}
  }
  if(action==='customer-command'||action==='command'){const [appointmentId,command]=id.split(':'),a=items.find(a=>a.id===appointmentId),body={revision:a.revision,action:command};if(action==='customer-command'){modal(`<h2>${command==='cancel'?'Cancelar este atendimento?':'Confirmar sua chegada?'}</h2><p>${esc(a.service)} · ${stamp(a.start)}</p><button class="btn primary" data-action="confirmed-customer-command" data-id="${esc(id)}">${command==='cancel'?'Confirmar cancelamento':term('Já estou no salão', 'Já estou no consultório')}</button>`);}else await stage(salon()+'/appointments/'+appointmentId+'/command','POST',body,{start:'Iniciar atendimento',arrive:'Confirmar chegada',complete:'Concluir atendimento',cancel:'Cancelar atendimento',no_show:'Marcar ausência'}[command]||command);return;}
  if(action==='confirmed-customer-command'){const [appointmentId,command]=id.split(':'),a=items.find(a=>a.id===appointmentId);await raw(salon()+'/appointments/'+appointmentId+'/command','POST',{revision:a.revision,action:command});$('salon-dialog').close();await load();return;}
  if(action==='favorite'||action==='favorite-notify'){const f=favorites.find(f=>f.professional_id===id);await raw(salon()+'/favorites/'+id,'PUT',{favorite:action==='favorite'?!f:true,notify:action==='favorite-notify'?!f?.notify:false});await load();return;}
  if(action==='leave-wait'){await raw(salon()+'/waitlist/'+id,'DELETE');await load();return;}
  if(action==='gap'){gapModal();return;}if(action==='return'||action==='reschedule'){proposalModal(id,action==='reschedule');return;}
  if(action==='estimate'){modal(`<h2>Atualizar a previsão</h2><p class="muted">Inclua o tempo de pausa ou o que ainda falta para concluir. Confira os dados antes de confirmar. A fila será recalculada após salvar.</p><form class="stack" data-form="estimate"><input name="id" type="hidden" value="${esc(id)}"><label class="field">Quanto tempo ainda falta (min)?<input name="minutes" type="number" min="1" max="720" value="30" required></label><button class="btn primary">Conferir previsão</button></form>`);return;}
  if(action==='close-gap'){await stage(salon()+'/gaps/'+id,'DELETE',undefined,'Encerrar disponibilidade');return;}
  if(action==='price'){priceModal(id);return;}
  if(action==='service'){if(!id&&window.ElumePlan&&!ElumePlan.allow('services',services().length))return;serviceModal(id);return;}if(action==='professional'){if(!id&&window.ElumePlan&&!ElumePlan.allow('professionals',professionals().length))return;professionalModal(id);return;}if(action==='windows'){selectedWorkdays=null;await loadCalendar();windowsModal(id);return;}
  if(['open-workday','remove-workday'].includes(action)){
   const dates=pickedDays(id),tools=window.ElumeSalonCalendarTools;
   if(await editSchedule(next=>{
    if(action==='open-workday')next.windows=tools.merge([...next.windows,...dates.flatMap(day=>day.opening)]);
    else for(const day of dates)next.windows=tools.dropDay(next.windows,day.start,day.end);
   },dates,action==='open-workday'?'Disponibilizar períodos de abertura':'Retirar atendimento')){selectedWorkdays=null;windowsModal(professionalId,id);}
   return;
  }
  if(action==='remove-window'){if(selectedWorkdays)throw Error('Use a edição individual para retirar um período específico.');const [p,kind,index]=id.split(':');if(await editSchedule(c=>c[kind].splice(Number(index),1)))windowsModal(p);return;}
  if(action==='remove-opening'){editConfig(c=>c.opening_hours.splice(Number(id),1));return;}
  if(action==='invite'){
   const email=prompt('E-mail confirmado da conta Beelieve do profissional');if(!email)return;
   const cpf=prompt('CPF cadastrado na conta de trabalho');if(!cpf)return;
   await stage(salon()+'/work-invitations','POST',{professional_id:id,cpf,email},'Confirme que você conferiu a identidade e autoriza o vínculo com esta ficha profissional');
   return;
  }
  if(action==='revoke'){const p=professionals().find(p=>p.id===id),count=items.filter(a=>a.professional_id===id&&['confirmed','arrived'].includes(a.status)&&Date.parse(a.end)>Date.now()).length;modal(`<h2>Revogar acesso de ${esc(p?.name)}?</h2><p>O profissional ficará offline. ${count} atendimento(s) futuro(s) precisarão de uma alternativa. O histórico será preservado e os ${term('clientes', 'pacientes')} afetados serão avisados quando você enviar as alterações.</p>${button('Preparar revogação','confirm-revoke',id,true)}`);return;}
  if(action==='confirm-revoke'){await stage(salon()+'/professional-access/'+id,'DELETE',undefined,'Revogar acesso e sinalizar atendimentos afetados');$('salon-dialog').close();return;}
  if(action==='copy-invitation'){await navigator.clipboard.writeText(link('professional')+'\nCódigo: '+node.dataset.code);message('Convite copiado.');return;}
  if(action==='logout'&&window.BeelieveIdentity){await BeelieveIdentity.logout();return;}
  if(action==='logout'){await raw(root()+'/logout','POST',{});window.BeelieveOffline?.revoke(store,offlineRole,token);localStorage.removeItem('salon-professional:'+DoceStores.key(store));location.reload();}
 }
 async function submit(form){const f=new FormData(form),v=name=>String(f.get(name)||''),kind=form.dataset.form;
  if(kind==='absence'){if(await stage(salon()+'/absences','POST',{start:iso(v('start')),end:iso(v('end'))},term('Informar ausência e avisar o salão e clientes afetados', 'Informar ausência e avisar o consultório e pacientes afetados')))$('salon-dialog').close();return;}
  if(kind==='price'){const s=services().find(s=>s.id===v('id'));if(await stage(salon()+'/prices/'+encodeURIComponent(s.id),'PUT',{revision:s.price_revision||0,price_cents:Math.round(Number(v('price'))*100)},term('Definir preço do serviço', 'Definir preço da consulta')))$('salon-dialog').close();return;}
  if(kind==='activation'){const result=await raw('/professional/shops/'+store.id+'/activate','POST',{code:v('code').trim()},false);localStorage.setItem('salon-professional:'+DoceStores.key(store),JSON.stringify(result));location.reload();return;}
  if(kind==='profile'){if(!await requireAccount())return;await raw('/public/shops/'+store.id+'/me','PUT',{...profile,name:v('name').trim(),phone:v('phone').trim()});await load();message(term('Dados salvos neste salão.', 'Dados salvos neste consultório.'));return;}
  if(kind==='estimate'){const a=items.find(a=>a.id===v('id'));if(await stage(salon()+'/appointments/'+a.id+'/estimate','POST',{revision:a.revision,remaining_minutes:Number(v('minutes'))},'Atualizar previsão'))$('salon-dialog').close();return;}
  if(kind==='find-slots'){if(!v('date'))throw Error('Escolha um dia disponível no calendário.');const result=await bookingQuery('slots',{service_id:v('service_id'),professional_id:v('professional_id'),date:v('date')}),s=catalog.services.find(s=>s.id===v('service_id')),p=catalog.professionals.find(p=>p.id===v('professional_id'));if(form.isConnected===false||form.elements&&['service_id','professional_id','date'].some(k=>form.elements[k].value!==v(k)))return;if($('booking-progress'))$('booking-progress').innerHTML=bookingSteps(3);$('available-slots').innerHTML=slotMarkup(result,s,p,v('date'));$('available-slots').dataset.liveSlots=JSON.stringify(result);if(!result.slots.length)$('available-slots').innerHTML='<h3>Horários de '+esc(dayLabel(v('date')))+'</h3><p class="muted" id="next-day-search">Sem horários neste dia. Procurando o próximo dia com vaga…</p>';
   // An empty day used to leave the customer guessing dates: look up to 14 days ahead and offer the first one.
   const day=$('available-slots').querySelector('h3');if(day)day.textContent='Horários de '+dayLabel(v('date'));
   if(!result.slots.length){const query={service_id:v('service_id'),professional_id:v('professional_id')},asked=v('date');let found='';
    for(let n=1;n<=14&&!found;n++){const next=shiftDay(asked,n);try{const later=await bookingQuery('slots',{...query,date:next});if(later.slots.length)found=next;}catch{break;}}
    const note=$('next-day-search'),form=document.querySelector('#salon-dialog form[data-form="find-slots"]');
    if(note&&form&&form.elements.date.value===asked&&form.elements.professional_id.value===query.professional_id)note.outerHTML=found?'<p class="muted">Sem horários neste dia.</p>'+button('Ver horários de '+dayLabel(found),'next-day',found,true):'<p class="muted">Sem horários nos próximos 14 dias com este profissional.</p>'+button('Entrar na espera','wait',query.service_id);
    window.ElumeSalonIcons?.decorate($('salon-dialog'));}
   return;}
  if(kind==='wait'){if(!await requireAccount())return;await raw(salon()+'/waitlist','POST',{request_id:crypto.randomUUID(),service_id:v('service_id'),professional_ids:v('professional_id')?[v('professional_id')]:[],availability:[{start:iso(v('start')),end:iso(v('end'))}]});$('salon-dialog').close();page='appointments';await load();message('Você entrou na espera. Uma oferta só vira agendamento depois do seu aceite.');return;}
  if(kind==='gap'){const professional=professionals().find(p=>p.id===v('professional_id'));if(await stage(salon()+'/gaps','POST',{professional_id:professional.id,service_ids:professional.service_ids,start:iso(v('start')),end:iso(v('end')),response_minutes:Number(v('response_minutes'))},'Abrir disponibilidade'))$('salon-dialog').close();return;}
  if(kind==='proposal'){if(!v('replace')&&returnLocked(items.find(x=>x.id===v('appointment_id'))))throw Error('Este retorno já foi proposto.');if(!v('start'))throw Error('Selecione um horário livre.');const a=items.find(a=>a.id===v('appointment_id'));if(await stage(salon()+'/proposals','POST',{customer_id:a.customer_id,professional_id:v('professional_id'),service_id:v('service_id'),start:iso(v('start')),expires_minutes:Math.round(Number(v('hours'))*60),replace_id:v('replace')?a.id:null,...(!v('replace')&&a.status==='completed'?{source_id:a.id}:{})},'Propor atendimento'))$('salon-dialog').close();return;}
  if(kind==='opening-hours'){editConfig(c=>{c.opening_hours||=[];c.opening_hours.push({weekday:Number(v('weekday')),start:v('start'),end:v('end')});});return;}
  if(kind==='clinic-profile'&&store.business_type==='clinic'){
   const specialty=v('clinicSpecialty').trim();
   if(!specialty)throw Error('Informe a especialidade do consultório.');
   editConfig(c=>{c.specialty=specialty;c.nutrition=f.has('clinicNutrition');});return;
  }
  if(kind==='module'){editConfig(c=>{c.enabled=f.has('enabled');c.product_sales=f.has('product_sales');c.timezone=v('timezone');c.arrival_before_minutes=Number(v('arrival_before_minutes'));c.arrival_grace_minutes=Number(v('arrival_grace_minutes'));});return;}
  if(kind==='referral'){referral=await raw('/public/shops/'+store.id+'/me/referral','POST',{code:v('code').trim()});render();message('Código aplicado. Seu amigo ganha o prêmio quando seu primeiro atendimento for concluído.');return;}
  if(kind==='service'){editConfig(c=>{const id=v('id')||crypto.randomUUID(),s={id,name:v('name').trim(),category:v('category').trim(),minutes:Number(v('minutes')),price_cents:Math.round(Number(v('price'))*100),enabled:f.has('enabled'),return_days:Math.max(0,Math.min(365,Math.round(Number(v('returnDays'))||0)))},i=c.services.findIndex(x=>x.id===id);if(i<0)c.services.push(s);else c.services[i]=s;});$('salon-dialog').close();return;}
  if(kind==='professional'){
   const own=f.has('professional_prices'),mode=own?'percentage':v('salon_settlement_mode'),value=own?v('professional_settlement_value'):v('salon_settlement_value');let rule=null;
   if(own||mode!=='none'){if(!value.trim()||!Number.isFinite(Number(value)))throw Error('Informe o valor ou porcentagem do acordo.');rule={recipient:own?'salon':'professional',mode,value:Math.round(Number(value)*100)};if(mode==='percentage'&&rule.value>10000)throw Error('Porcentagem máxima: 100%.');}
   editConfig(c=>{const id=v('id')||crypto.randomUUID(),i=c.professionals.findIndex(x=>x.id===id),p={...(c.professionals[i]||{windows:[],blocks:[]}),id,name:v('name').trim(),service_ids:f.getAll('services'),enabled:f.has('enabled'),price_authority:own?'professional':'salon',settlement:rule};if(i<0)c.professionals.push(p);else c.professionals[i]=p;});$('salon-dialog').close();return;
  }
  if(kind==='day-window'&&selectedWorkdays){
   const dates=pickedDays(selectedDay),base=calendarData.days.find(d=>d.day===selectedDay),key=v('kind');
   if(!['windows','blocks'].includes(key))throw Error('Escolha atendimento ou pausa.');
   const tools=window.ElumeSalonCalendarTools,start=new Date(v('start')),end=new Date(v('end'));
   const ranges=tools.periodsFor(dates,base,start,end,calendarData.timezone);
   const title=(key==='windows'?'Abrir atendimento':'Bloquear horário')+' · '+[start,end].map(x=>x.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:calendarData.timezone})).join(' – ');
   if(await editSchedule(p=>{p[key]=tools.merge([...p[key],...ranges]);},dates,title)){selectedWorkdays=null;windowsModal(professionalId);}
   return;
  }
  if(kind==='window'||kind==='day-window'){if(!['windows','blocks'].includes(v('kind')))throw Error('Escolha se deseja disponibilizar atendimento ou bloquear o horário.');const start=new Date(v('start')),end=new Date(v('end'));if(end<=start)throw Error('O fim deve ser posterior ao início.');if(await editSchedule(p=>{for(let i=0;i<Number(v('weeks'));i++){const a=new Date(start),b=new Date(end);a.setDate(a.getDate()+7*i);b.setDate(b.getDate()+7*i);if(v('kind')==='windows'&&p.windows.some(w=>Date.parse(w.start)<=+a&&+b<=Date.parse(w.end)))throw Error('Este intervalo já está disponível para atendimento. Para almoço ou pausa, escolha Bloquear horário.');p[v('kind')].push({start:a.toISOString(),end:b.toISOString()});}}))windowsModal(v('id'));}
 }
 document.addEventListener('click',event=>{
  if(role!=='admin')return;
  const link=event.target.closest('a[data-owner-settings],.salon-readiness a');if(!link)return;
  if(working||$('salon-dialog')?.open||document.querySelector?.('#salon-main form[data-user-edit]')){event.preventDefault();message(working?'Aguarde o envio em andamento.':'Salve o formulário aberto antes de mudar de seção.',true);return;}
  event.preventDefault();try{saveDraft();}catch(error){message('Não foi possível guardar o rascunho. Continue nesta seção e tente novamente.',true);return;}
  const target=link.getAttribute('href');
  if(target?.startsWith('#salon-')){event.preventDefault();ownerSettingsSection=['#salon-module','#salon-opening'].includes(target)?'hours':'services';render();document.querySelector?.(target)?.scrollIntoView({block:'start'});return;}
  if(['services','hours','profile','packages','priorities'].includes(link.dataset.ownerSettings)){event.preventDefault();ownerSettingsSection=link.dataset.ownerSettings;page='setup';history.replaceState(null,'',link.href);render();window.scrollTo(0,0);const heading=document.querySelector?.('.salon-settings-heading h1');heading?.setAttribute('tabindex','-1');heading?.focus();}
  else if(link.dataset.ownerSettings==='business')location.href=link.href;
 });
 document.addEventListener('click',event=>{const node=event.target.closest('[data-action]');if(!node||node.disabled)return;node.disabled=true;(['confirm-booking','accept','decline','confirmed-customer-command','confirm-presence','favorite','favorite-notify','leave-wait','redeem','refresh','suggestions'].includes(node.dataset.action)?DoceLoading.run(()=>runAction(node.dataset.action,node.dataset.id,node)):Promise.resolve(runAction(node.dataset.action,node.dataset.id,node))).catch(e=>message(e.message,true)).finally(()=>node.disabled=node.dataset.unavailable==='1');});
 document.addEventListener('submit',event=>{if(!event.target.matches('[data-form]'))return;event.preventDefault();const form=event.target,button=form.querySelector('button[type="submit"],button:not([type])');if(button)button.disabled=true;(role==='professional'&&['window','day-window','estimate','gap','proposal','price','absence'].includes(form.dataset.form)?Promise.resolve().then(()=>submit(form)):DoceLoading.run(()=>submit(form))).catch(e=>message(e.message,true)).finally(()=>{if(button)button.disabled=false;});});
 document.addEventListener('change',event=>{if(event.target.id==='work-many'){
   selectedWorkdays=event.target.checked?new Set([selectedDay]):null;
   repaintDays('#work-many');return;
  }
  if(event.target.id==='customer-calendar-month'&&event.target.value){calendarMonth=event.target.value;customerAgendaDay='';clinicAgenda.date=calendarMonth+'-01';render();return;}if(event.target.id==='booking-calendar-month'&&event.target.value){const form=event.target.closest('form');form.elements.date.value='';form.dataset.preferredDate='';void refreshBookingDates(form,{initial:true,fromDate:event.target.value+'-01'}).catch(e=>message(e.message,true));return;}if(event.target.id==='professional-schedule-month'&&event.target.value){selectedWorkdays=null;calendarMonth=event.target.value;void loadCalendar().then(()=>windowsModal(professionalId)).catch(e=>message(e.message,true));return;}if(event.target.matches?.('[data-schedule-day]')){windowsModal(professionalId,event.target.value);return;}const fields={'agenda-professional':v=>agendaProfessional=v,'agenda-status':v=>agendaStatus=v,'service-category':v=>serviceCategory=v};if(fields[event.target.id]){fields[event.target.id](event.target.value);render();return;}const finder=event.target.closest?.('form[data-form="find-slots"]');if(finder){const list=$('available-slots');if(list)list.innerHTML='<p role="status">Consultando os horários deste profissional…</p>';const submit=finder.querySelector('[data-find-slots-submit]');if(submit)submit.disabled=!finder.elements.date.value;if(event.target.name==='professional_id'&&finder.dataset.bookingDates==='1'){finder.elements.date.disabled=false;finder.elements.date.value='';finder.bookingCalendarData=null;const calendar=finder.querySelector('[data-booking-calendar]');if(calendar)calendar.innerHTML='<p role="status">Carregando calendário deste profissional…</p>';if(submit)submit.disabled=true;finder.dataset.datesFingerprint='';finder.dataset.preferredDate='';void refreshBookingDates(finder,{initial:true}).then(()=>{if(finder.isConnected&&finder.elements.date.value)finder.requestSubmit();}).catch(e=>message(e.message,true));}else if(finder.reportValidity())finder.requestSubmit();return;}if(event.target.id==='salon-calendar-month'&&event.target.value){calendarMonth=event.target.value;DoceLoading.run(async()=>{await loadCalendar();render();}).catch(e=>message(e.message,true));return;}if(event.target.name==='professional_prices'){const form=event.target.closest('form');form.querySelector('[data-pricing-salon]').hidden=event.target.checked;form.querySelector('[data-pricing-professional]').hidden=!event.target.checked;}if(event.target.id==='agenda-day'){selectedDay=event.target.value;if(role==='professional')clinicAgenda.date=selectedDay;render();}});
 document.addEventListener('input',event=>{const edited=event.target.closest?.('#salon-main form');if(edited)edited.dataset.userEdit='1';const id=event.target.id;if(!['agenda-search','service-search'].includes(id))return;const value=event.target.value,at=event.target.selectionStart;if(id==='agenda-search')agendaQuery=value;else serviceQuery=value;render();const field=$(id);field?.focus();if(at!==null)field?.setSelectionRange(at,at);});
 function loginPage(){page='account';$('salon-main').innerHTML=`<section class="hero"><span class="eyebrow">Seu espaço profissional</span><h1>Uma agenda que acompanha você.</h1><p>Ative seu acesso com o convite fornecido pelo ${term('salão', 'consultório')}.</p></section><form class="panel stack" data-form="activation"><label class="field">Código de convite<input name="code" autocomplete="off" required></label><button class="btn primary">Ativar meu acesso</button></form><a class="btn full" href="${esc(link('customer'))}">Voltar ao ${term('salão', 'consultório')}</a>`;$('salon-nav').replaceChildren();window.ElumeSalonIcons?.decorate($('salon-main'));window.BeelieveMerchantUI?.decorate($('salon-main'));}
 async function start(){
  await window.BeelieveIdentity?.ready;
  try{
   store=DoceStores.parse(params.get('shop')||params.get('loja')||'',params.get('api')||location.origin);store=await DoceStores.identify(store,role);window.BeelieveConnection?.mount(store.api);draftKey='salon-draft:'+role+':'+DoceStores.key(store)+(window.BeelieveIdentity?.accountId()?':identity:'+BeelieveIdentity.accountId():'');
   if(role==='admin'){try{draft={commands:[],config:null,...JSON.parse(localStorage.getItem(draftKey)||'{}')};}catch{}}
   publicData=await raw('/public/shops/'+store.id,'GET',undefined,false);store.business_type=publicData.shop.business_type||store.business_type||'salon';if(store.business_type!=='clinic'&&['profile','packages','priorities'].includes(ownerSettingsSection))ownerSettingsSection='services';document.documentElement.dataset.businessType=store.business_type;store.name=publicData.shop.name;$('salon-name').textContent=store.name;$('salon-role').textContent=term('Agenda e serviços', 'Agenda e consultas');
   document.title=store.name+' · Agenda';window.BeelieveStoreHeader?.applyTheme(publicData.shop.branding,publicData.settings?.color);const image=publicData.shop.branding?.icon||publicData.shop.branding?.logo;if(image){const img=document.createElement('img');img.src=image;img.alt='';$('salon-logo').replaceChildren(img);}window.BeelieveStoreHeader?.render({branding:publicData.shop.branding,name:store.name});
   if(role==='professional'&&window.BeelieveIdentity){const granted=await BeelieveIdentity.professional(store);localStorage.setItem('salon-professional:'+DoceStores.key(store),JSON.stringify({...granted,identityAccountId:BeelieveIdentity.accountId()}));}if(role==='professional'){let saved;try{saved=JSON.parse(localStorage.getItem('salon-professional:'+DoceStores.key(store)));}catch{}if(!saved?.access_token){loginPage();return;}token=saved.access_token;}
   if(role==='customer'){const key='doce-customer-v2:'+DoceStores.key(store);try{customerState=JSON.parse(localStorage.getItem(key)||'{}');}catch{customerState={};}if(window.BeelieveIdentity){const linked=await BeelieveIdentity.customer(store,customerState);customerState=DoceStores.switchCustomerState(localStorage,key,customerState,linked.data.customer_id,linked.accountId);customerState.token=linked.data.access_token;customerState.customerId=linked.data.customer_id;customerState.identityAccountId=linked.accountId;}token=await window.BeelieveAuth?.access(store,'customer',true)||customerState.token||'';if(token){try{await raw('/public/shops/'+store.id+'/me');}catch(e){throw e;}}if(!token){const result=await raw('/public/shops/'+store.id+'/customers','POST',{},false);token=result.access_token;customerState.token=token;customerState.customerId=result.customer.id;localStorage.setItem(key,JSON.stringify(customerState));}DoceStores.registry.save({...store,branding:publicData.shop.branding,color:publicData.settings?.color});}
   if(role==='admin'&&['dashboard','agenda','setup','marketing'].includes(params.get('page')))page=params.get('page');
   await load();if(role==='admin')window.BeelieveMerchantStores?.remember({...store,business_type:store.business_type||'salon'});if(role==='professional'){draftKey+=':'+professionalId;try{draft={commands:[],config:null,...JSON.parse(localStorage.getItem(draftKey)||'{}')};}catch{}render();}if(role==='admin'&&!config.data.enabled){page='setup';render();}
   ctx=window.DoceNotify?.connect({store,role,request:(suffix,method,body)=>raw(root()+(role==='customer'?'/me':'')+'/notifications'+suffix,method,body)});
   if(ctx){ctx.navigate=async target=>{if(target.screen==='privacy'){if(role==='admin'){saveDraft();location.href=back()+'#salon-privacy';return;}page=role==='customer'?'account':'setup';await load();return;}if(target.screen==='loyalty'&&role==='customer'){page='benefits';await load();return;}if(target.screen!=='salon'&&role!=='professional'){location.href=DoceNotificationCore.route(store,role,target,document.baseURI);return;}await load();page=role==='customer'?'appointments':target.offer_id?'proposals':'agenda';render();focusTarget(target);};void window.DoceNotify.consume(ctx);}
   if(params.get('notification_page')){page=role==='customer'?(params.get('notification_page')==='profile'?'account':params.get('notification_page')==='loyalty'?'benefits':'appointments'):params.get('notification_page')==='settings'?'setup':'agenda';render();focusTarget({appointment_id:params.get('notification_item')});}
   document.addEventListener('visibilitychange',updateArrivalWindows);
   setInterval(()=>{updateArrivalWindows();void refreshCustomerAvailability();},5000);
   setInterval(()=>{if(canBackgroundRefresh())void load({background:true}).catch(e=>offerOffline(e));},10000);
  }catch(e){if(e.offline||e.status>=500||navigator.onLine===false){if(await offerOffline(e))return;}if(role==='professional'&&e.status===401){localStorage.removeItem('salon-professional:'+DoceStores.key(store));loginPage();return;}$('salon-main').innerHTML=`<section class="panel"><h1>Não foi possível abrir este espaço</h1><p>${esc(e.message)}</p><a class="btn" href="${store?esc(back()):'minhas-lojas.html'}">Voltar à loja</a></section>`;if(store&&role!=='professional'){const login=document.createElement('button');login.className='btn primary';login.textContent='Entrar ou recuperar meu acesso';login.onclick=()=>{if(role==='admin'){location.href='gestao-conectada.html?shop='+encodeURIComponent(store.id)+'&api='+encodeURIComponent(store.api);}else BeelieveAuth.open(authContext());};$('salon-main').append(login);if(role==='customer'){const host=document.createElement('div');$('salon-main').append(host);window.ElumeCustomerAccount?.recover(host,{store,request:(path,method='GET',body,auth=true)=>raw('/public/shops/'+store.id+path,method,body,auth),setToken:async(next,replace,customerId)=>{BeelieveAuth.clear(store,'customer');await authContext().setToken(next,replace,customerId);},refresh:()=>location.reload()});}}}
 }
 function focusTarget(target){
  if(role!=='admin'&&(target.appointment_id||target.offer_id)&&['agenda','appointments'].includes(page)){
   const visit=items.find(a=>a.id===target.appointment_id);
   clinicAgenda.mode=visit?(['completed','cancelled','no_show'].includes(visit.status)?'history':'day'):'month';
   clinicAgenda.visit=visit?.id||'';
   if(visit)clinicAgenda.date=calendarDate(visit.start);
   render();
   if(visit){document.querySelector('.ca-entry[aria-expanded=true]')?.scrollIntoView({block:'start'});return;}
  }
if(role==='customer'&&target.appointment_id){const appointment=items.find(a=>a.id===target.appointment_id);if(appointment){const day=calendarDate(appointment.start);if(customerAgendaDay!==day||calendarMonth!==day.slice(0,7)){customerAgendaDay=day;calendarMonth=day.slice(0,7);if(page==='appointments')render();}}}const id=target.appointment_id||target.offer_id;if(!id)return;const node=[...document.querySelectorAll('[data-appointment-id],[data-offer-id]')].find(n=>n.dataset.appointmentId===id||n.dataset.offerId===id);if(node){node.classList.add('notice-target');node.scrollIntoView({block:'center'});}}
 void DoceLoading.run(start).finally(()=>$('salon-main').removeAttribute('aria-busy'));
})();
