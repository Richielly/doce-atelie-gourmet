/* Passwords are never persisted. Renewing authentication never replays business writes. */
(()=>{
 'use strict';
 const flights=new Map(),key=(store,role)=>'beelieve-login-v1:'+JSON.stringify([store.api,store.id,role]);
 const base=(store,role)=>'/auth/shops/'+encodeURIComponent(store.id)+'/accounts/'+role;
 function saved(store,role){try{return JSON.parse(localStorage.getItem(key(store,role))||'null');}catch{return null;}}
 async function request(store,role,path,method='GET',body,token=''){
  let response;
  try{response=await fetch(store.api+base(store,role)+path,{method,cache:'no-store',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});}
  catch{throw Error('Não foi possível conectar. Seu acesso e seus dados continuam guardados; tente novamente.');}
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const err=Error(typeof data.detail==='string'?data.detail:'Confira os dados informados.');err.status=response.status;throw err;}
  return data;
 }
 function save(store,role,data){
  localStorage.removeItem(key(store,role)+':signed-out');
  const old=saved(store,role)||{};
  const next={...old,...data,expires:Date.now()+data.expires_in_seconds*1000-30000};
  delete next.recovery_codes;delete next.customer;
  localStorage.setItem(key(store,role),JSON.stringify(next));return data;
 }
 async function access(store,role,force=false){
  if(role==='merchant'&&localStorage.getItem(key(store,role)+':signed-out')){const error=Error('Entre novamente com seu usuário e senha.');error.status=401;throw error;}
  const entry=saved(store,role);if(!entry)return null;
  if(!force&&entry.expires>Date.now())return entry.access_token;
  const k=key(store,role);if(flights.has(k))return flights.get(k);
  const task=request(store,role,'/refresh','POST',{refresh_token:entry.refresh_token,access_token:entry.access_token}).then(data=>{save(store,role,data);return data.access_token;}).finally(()=>flights.delete(k));flights.set(k,task);return task;
 }
 function clear(store,role,signedOut=false){localStorage.removeItem(key(store,role));if(signedOut&&role==='merchant')localStorage.setItem(key(store,role)+':signed-out','1');else localStorage.removeItem(key(store,role)+':signed-out');window.DoceNotify?.disconnect?.(store,role==='merchant'?'admin':role);}
 const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 function field(label,name,type='text',autocomplete='off'){
  const l=e('label',undefined,'field'),i=e('input');i.name=name;i.type=type;i.autocomplete=autocomplete;i.required=true;i.maxLength=name==='username'?80:128;l.append(e('span',label),i);return {label:l,input:i};
 }
 function action(text,fn){const b=e('button',text,'btn');b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(err){const host=b.closest('dialog')||b.parentElement;let alert=host.querySelector('[data-auth-error]');if(!alert){alert=e('p',undefined,'notice-error');alert.dataset.authError='1';alert.setAttribute('role','alert');host.prepend(alert);}alert.textContent=err.message;}finally{b.disabled=false;}};return b;}
 function dialog(title){const d=e('dialog'),body=e('div',undefined,'stack');d.setAttribute('aria-label',title);d.style.maxWidth='540px';d.style.width='calc(100% - 32px)';d.style.boxSizing='border-box';d.style.borderRadius='18px';d.style.maxHeight='calc(100dvh - 32px)';d.style.overflowY='auto';body.append(e('h2',title));d.append(body);document.body.append(d);const close=()=>{d.close();d.remove();};body.append(action('Voltar',close));d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return {d,body,close};}
 async function apply(ctx,data,replace=false){save(ctx.store,ctx.role,data);if(ctx.setToken)await ctx.setToken(data.access_token,replace,data.customer?.id);}
 function codesSheet(ctx,data,done){
  const sheet=dialog('Guarde seus códigos de recuperação');sheet.d.addEventListener('cancel',event=>event.preventDefault());
  sheet.body.querySelector('button').remove();
  const text='BEELIEVE — ACESSO PRIVADO\nLoja: '+ctx.store.id+'\nUsuário: '+data.username+'\n\nCódigos de uso único:\n'+data.recovery_codes.join('\n');
  const box=e('textarea');box.readOnly=true;box.rows=12;box.value=text;box.setAttribute('aria-label','Usuário e códigos privados de recuperação');
  sheet.body.append(e('p','Cada código funciona uma vez e só aparece agora. Guarde fora deste aparelho para recuperar a senha. Não compartilhe.'),box,
   action('Baixar códigos',()=>{const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=e('a');a.href=url;a.download='recuperacao-beelieve.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}),
   action('Copiar códigos',()=>navigator.clipboard.writeText(text)),
   action('Guardei os códigos, concluir',async()=>{if(!confirm('Você guardou os códigos fora deste aparelho?'))return;sheet.close();await done?.();}));
 }
 function open(ctx,mode='login'){
  const register=mode==='register',reset=mode==='reset',change=mode==='password';
  const sheet=dialog(change?'Alterar minha senha':reset?'Recuperar minha senha':register?'Cadastrar usuário e senha':'Entrar na minha conta');
  const form=e('form',undefined,'stack'),u=field('Usuário nesta loja','username','text','username'),p=field(change||reset?'Nova senha (mínimo de 12 caracteres)':'Senha'+(register?' (mínimo de 12 caracteres)':''),'password','password',register||reset||change?'new-password':'current-password');
  u.input.minLength=3;if(register||reset||change)p.input.minLength=12;
  u.input.value=saved(ctx.store,ctx.role)?.username||ctx.username||'';
  sheet.body.append(e('p',ctx.role==='merchant'?'Acesso do responsável pela loja. Profissionais usam seu convite e área próprios.':'Sua conta e seu histórico pertencem somente a esta loja. Você ficará conectado neste celular.'),form);
  if(!change)form.append(u.label);form.append(p.label);
  let confirmPass,current,invite,code,challengeId='';
  if(register||reset||change){confirmPass=field('Repita a nova senha','confirmation','password','new-password');form.append(confirmPass.label);}
  if(change){current=field('Senha atual (ou recupere seu acesso primeiro)','current_password','password','current-password');current.input.required=false;form.prepend(current.label);}
  if(register&&ctx.role==='merchant'&&!ctx.getToken?.()){
   invite=field('Convite secreto fornecido pelo Master','invitation','password');form.append(invite.label);
  }
  if(reset){
   code=field('Código de recuperação guardado ou recebido por e-mail','code');form.append(code.label);
   form.append(action('Receber código no e-mail já verificado',async()=>{if(!u.input.reportValidity())return;const result=await request(ctx.store,ctx.role,'/email/reset','POST',{username:u.input.value.trim()});challengeId=result.challenge_id;const notice=e('p',result.notice,'note');form.append(notice);}));
  }
  const submit=e('button',change?'Salvar nova senha':reset?'Redefinir senha':register?'Criar meu acesso':'Entrar','btn primary');submit.type='submit';form.append(submit);
  form.onsubmit=async event=>{
   event.preventDefault();if(!form.reportValidity())return;submit.disabled=true;
   try{
    if(confirmPass&&p.input.value!==confirmPass.input.value)throw Error('As senhas não coincidem.');
    const body=change?{password:p.input.value,current_password:current.input.value}:{username:u.input.value.trim(),password:p.input.value,label:window.Capacitor?.isNativePlatform?.()?'Meu celular':'Meu navegador'};
    if(invite)body.invitation=invite.input.value.trim();if(reset){body.code=code.input.value.trim();body.challenge_id=challengeId;}
    const token=ctx.getToken?.()||'';
    const data=await request(ctx.store,ctx.role,change?'/password':reset?'/reset':register?'/register':'/login','POST',body,register||change?token:'');
    if(ctx.role==='customer'&&ctx.getCustomerId?.()&&data.customer?.id!==ctx.getCustomerId()&&!confirm('Esta é outra conta da mesma loja. Abrir este histórico e substituir o perfil e o carrinho locais, sem juntar contas?'))return;
    p.input.value='';if(confirmPass)confirmPass.input.value='';if(current)current.input.value='';if(invite)invite.input.value='';if(code)code.input.value='';
    await apply(ctx,data,!register||(!token&&ctx.role==='customer'));sheet.close();
    if(data.recovery_codes)codesSheet(ctx,data,ctx.refresh);else await ctx.refresh?.();
   }catch(err){let alert=sheet.body.querySelector('[role="alert"]');if(!alert){alert=e('p',undefined,'notice-error');alert.setAttribute('role','alert');sheet.body.prepend(alert);}alert.textContent=err.message;}finally{submit.disabled=false;}
  };
  if(!reset&&!change)sheet.body.append(action('Esqueci minha senha',()=>{sheet.close();open(ctx,'reset');}));
  if(mode==='login')sheet.body.append(action('Cadastrar meu acesso',()=>{sheet.close();open(ctx,'register');}));
  if(ctx.legacyRecovery)sheet.body.append(action('Recuperar acesso anterior por código, passkey ou e-mail',()=>{sheet.close();ctx.legacyRecovery();}));
  return sheet;
 }
 async function mount(host,ctx){
  if(!host||host.dataset.authMounted)return;host.dataset.authMounted='1';host.classList.add('panel','stack','merchant-account');host.append(e('h2','Usuário e senha'));
  try{
   const token=await access(ctx.store,ctx.role)||ctx.getToken?.()||'';
   const status=await request(ctx.store,ctx.role,'','GET',undefined,token);ctx.username=status.username;
   host.append(e('p',status.registered?'Usuário: '+status.username+'. Este aparelho permanece conectado.':'Cadastre uma senha para acessar a mesma conta em outro celular ou computador, preservando o histórico atual.'));
   host.append(action(status.registered?'Confirmar meu acesso':'Cadastrar usuário e senha',()=>open(ctx,status.registered?'login':'register')));
   if(status.registered){
    host.append(action('Alterar minha senha',()=>open(ctx,'password')),action('Gerar novos códigos de recuperação',async()=>{if(!confirm('Gerar códigos novos e invalidar os anteriores?'))return;const data=await request(ctx.store,ctx.role,'/recovery-codes','POST',{},await access(ctx.store,ctx.role)||ctx.getToken?.());codesSheet(ctx,data);}),
     action('Ver aparelhos conectados',()=>devices(ctx)),action('Sair desta conta neste aparelho',()=>logout(ctx)));
    if(status.email_available)host.append(action(status.email_verified?'Trocar e-mail de recuperação':'Verificar e-mail de recuperação',()=>emailDialog(ctx)));
    else host.append(e('p','E-mail de recuperação aguarda configuração do serviço de envio. Guarde seus códigos.','muted tiny'));
   }
   host.append(action('Entrar em uma conta existente',()=>open(ctx)),action('Esqueci minha senha',()=>open(ctx,'reset')));
  }catch(err){host.append(e('p',err.message,'notice-error'),action('Entrar ou recuperar minha conta',()=>open(ctx)));}finally{window.BeelieveMerchantUI?.decorate(host.parentElement||host);}
 }
 async function devices(ctx){
  const data=await request(ctx.store,ctx.role,'/sessions','GET',undefined,await access(ctx.store,ctx.role)||ctx.getToken?.()),sheet=dialog('Aparelhos conectados');
  for(const item of data.items){const row=e('article',undefined,'panel');row.append(e('strong',item.label+(item.current?' · Este aparelho':'')),e('p','Conectado em '+new Date(item.created_at).toLocaleString('pt-BR')),action('Encerrar este acesso',async()=>{if(!confirm('Encerrar este acesso? Será necessário entrar novamente.'))return;await request(ctx.store,ctx.role,'/sessions/'+encodeURIComponent(item.id),'DELETE',undefined,await access(ctx.store,ctx.role)||ctx.getToken?.());sheet.close();if(item.current){clear(ctx.store,ctx.role);await ctx.setToken?.('',true);await ctx.refresh?.();}else await devices(ctx);}));sheet.body.append(row);}
  sheet.body.append(e('p','Acessos da versão anterior permanecem durante a migração. Você pode encerrá-los junto com os outros aparelhos.'),action('Encerrar todos os outros acessos, inclusive antigos',async()=>{if(!confirm('Encerrar todos os outros acessos desta conta e as autorizações antigas da loja? Este aparelho continua conectado.'))return;await request(ctx.store,ctx.role,'/revoke-others','POST',{},await access(ctx.store,ctx.role));sheet.close();}));
 }
 async function emailDialog(ctx){const sheet=dialog('E-mail de recuperação'),email=field('Seu e-mail','email','email','email');sheet.body.append(email.label,action('Enviar código de verificação',async()=>{if(!email.input.reportValidity())return;const data=await request(ctx.store,ctx.role,'/email/start','POST',{email:email.input.value.trim()},await access(ctx.store,ctx.role)||ctx.getToken?.()),code=field('Código recebido','code');sheet.body.append(code.label,action('Confirmar e-mail',async()=>{await request(ctx.store,ctx.role,'/email/verify','POST',{challenge_id:data.challenge_id,code:code.input.value.trim()},await access(ctx.store,ctx.role)||ctx.getToken?.());sheet.close();await ctx.refresh?.();}));}));}
 async function logout(ctx){
  if(!confirm('Sair desta conta neste aparelho? O histórico no servidor será preservado.'))return;
  const entry=saved(ctx.store,ctx.role);
  if(entry)await request(ctx.store,ctx.role,'/logout','POST',{refresh_token:entry.refresh_token});
  clear(ctx.store,ctx.role,true);await ctx.setToken?.('',true);await ctx.refresh?.();
 }
 window.BeelieveAuth={access,saved,save,clear,request,open,mount,logout,codesSheet,base};
})();
