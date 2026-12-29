/* Full inbox: GET-only search/timeline; each read and business action stays explicit. */
(()=>{
 'use strict';
 let host,bridge,content,list,detail,status,queryForm,tab='action',groups=[],selected=null,events=[],eventCursor=0,eventMore=false,generation=0,loading=false,page=0,focusBack;
 let query={q:'',kind:'',start:'',end:'',access:'all'},cursors=new Map(),more=new Set();
 const dom=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const action=(text,fn,cls='mc-button')=>{const b=dom('button',text,cls);b.type='button';b.onclick=()=>Promise.resolve(fn()).catch(e=>announce(e.message,true));return b;};
 const accessKey=ctx=>bridge.core.key(ctx.store,ctx.role);
 const identity=ctx=>(ctx.shop?.name||ctx.store.name||'Loja')+' · '+({admin:'Lojista',customer:'Cliente',professional:'Profissional'}[ctx.role]||'');
 const date=v=>new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
 const key=n=>accessKey(n.ctx)+':'+n.thread;
 function announce(text,error=false){if(status){status.textContent=text;status.classList.toggle('mc-error',error);}}
 function relevant(){const active=bridge.active();return active?bridge.contexts().filter(ctx=>ctx===active&&(query.access==='all'||accessKey(ctx)===query.access)):[];}
 function validSelection(){return selected&&selected.ctx===bridge.active()&&selected.identity===selected.ctx.identity;}
 function mount(){
  if(host)return;
  const css=document.createElement('style');css.textContent=`
  #beelieve-messages{--mc-ink:#292d29;--mc-muted:#666b60;--mc-line:#e9dfc8;--mc-honey:#805b10;box-sizing:border-box;width:min(1160px,calc(100% - 32px));height:min(880px,calc(100dvh - 32px));max-width:none;max-height:none;padding:0;border:1px solid var(--mc-line);border-radius:24px;background:#fff9ed;color:var(--mc-ink);font:15px/1.5 system-ui,sans-serif}
  #beelieve-messages::backdrop{background:#20271f88;backdrop-filter:blur(4px)}#beelieve-messages[open]{display:flex;flex-direction:column}#beelieve-messages *{box-sizing:border-box}#beelieve-messages h2,#beelieve-messages h3,#beelieve-messages p{margin:0}#beelieve-messages button,#beelieve-messages input,#beelieve-messages select{font:inherit;min-height:44px}
  .mc-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:20px 24px;border-bottom:1px solid var(--mc-line)}.mc-heading h2{font-size:23px}.mc-heading small{color:var(--mc-muted)}.mc-heading-actions{display:flex;gap:8px;flex-wrap:wrap}.mc-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 14px;border:1px solid var(--mc-line);border-radius:12px;background:white;color:var(--mc-ink);cursor:pointer;text-decoration:none}.mc-button:disabled{opacity:.5;cursor:wait}.mc-button.primary{background:var(--mc-honey);border-color:var(--mc-honey);color:white}.mc-tabs{display:flex;gap:8px;padding:16px 24px 8px;flex-wrap:wrap}.mc-tabs [aria-selected=true]{background:#292d29;color:#fff;border-color:#292d29}.mc-filters{display:grid;grid-template-columns:minmax(160px,2fr) minmax(120px,1fr) minmax(140px,1.2fr) 140px 140px auto;gap:8px;padding:8px 24px 12px;align-items:end}.mc-filters label{display:grid;gap:4px;font-size:12px;color:var(--mc-muted);min-width:0}.mc-filters input,.mc-filters select{width:100%;min-width:0;margin:0;padding:8px 10px;border:1px solid var(--mc-line);background:white;color:var(--mc-ink);border-radius:10px}.mc-status{padding:0 24px 12px;color:var(--mc-muted);font-size:12px;min-height:25px}.mc-error{color:#9b2638}.mc-body{display:grid;grid-template-columns:minmax(270px,.9fr) minmax(0,1.25fr);min-height:0;flex:1;border-top:1px solid var(--mc-line)}.mc-list{overflow:auto;padding:16px;border-right:1px solid var(--mc-line);min-width:0}.mc-detail{overflow:auto;padding:24px;min-width:0;background:#fffcf5}.mc-row{width:100%;display:grid;gap:6px;text-align:left;border:1px solid var(--mc-line);border-left:4px solid var(--kind,#c9c3b4);border-radius:14px;padding:14px;margin:0 0 10px;background:#fff;color:var(--mc-ink);cursor:pointer}.mc-row[aria-pressed=true]{outline:2px solid var(--mc-honey);outline-offset:1px}.mc-row small,.mc-event small,.mc-hint{color:var(--mc-muted)}.mc-row strong{font-size:15px;overflow-wrap:anywhere}.mc-row p{color:var(--mc-muted);font-size:13px;overflow-wrap:anywhere}.mc-row-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.mc-kind{font-size:11px;font-weight:750;background:var(--soft,#f2ead9);color:var(--kind,#55431d);padding:3px 8px;border-radius:7px}.mc-unread{font-size:11px;font-weight:750;color:var(--mc-honey)}.mc-kind-order{--kind:#1f8a5b;--soft:#eef8f2}.mc-kind-preorder{--kind:#6a3fb5;--soft:#f3eefc}.mc-kind-quote{--kind:#b26a00;--soft:#fff5e3}.mc-kind-booking{--kind:#2f5fb3;--soft:#e8effb}.mc-actions{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}.mc-message{padding:18px;border:1px solid var(--mc-line);border-radius:16px;background:white;margin:16px 0}.mc-message h3{font-size:20px;margin-bottom:10px!important}.mc-message p{white-space:pre-wrap;overflow-wrap:anywhere}.mc-timeline{border-left:2px solid var(--mc-line);padding-left:14px;margin:16px 0}.mc-event{display:grid;gap:3px;width:100%;text-align:left;border:0;border-radius:10px;background:transparent;padding:10px;color:var(--mc-ink);cursor:pointer}.mc-event[aria-pressed=true]{background:#f2ead9}.mc-detail-empty{padding-top:40px;text-align:center;color:var(--mc-muted)}.mc-back{display:none}.mc-detail h3{margin-top:16px}.mc-event:focus-visible,.mc-row:focus-visible{outline:3px solid var(--mc-honey);outline-offset:2px}
  @media(max-width:1000px){.mc-filters{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:650px){#beelieve-messages{width:100%;height:100dvh;border:0;border-radius:0;margin:0}.mc-heading{padding:16px}.mc-heading h2{font-size:20px}.mc-heading small{display:none}.mc-heading-actions .mc-settings{display:none}.mc-tabs{padding:12px 16px 4px}.mc-filters{padding:8px 16px;grid-template-columns:repeat(2,minmax(0,1fr))}.mc-filters label:first-child{grid-column:1/-1}.mc-status{padding:0 16px 8px}.mc-body{display:block;overflow:auto}.mc-list{overflow:visible;border:0}.mc-detail{display:none;overflow:visible;padding:18px}.mc-back{display:inline-flex}#beelieve-messages.mc-selected .mc-list,#beelieve-messages.mc-selected .mc-tabs,#beelieve-messages.mc-selected .mc-filters{display:none}#beelieve-messages.mc-selected .mc-detail{display:block}}
  @media(prefers-reduced-motion:reduce){#beelieve-messages *{scroll-behavior:auto}}`;
  document.head.append(css);
  host=dom('dialog');host.id='beelieve-messages';host.setAttribute('aria-labelledby','mc-title');
  const heading=dom('header',undefined,'mc-heading'),title=dom('div'),h=dom('h2','Central de mensagens');h.id='mc-title';title.append(h,dom('small','Beelieve · cada assunto com seu histórico'));
  const buttons=dom('div',undefined,'mc-heading-actions');buttons.append(action('↻ Atualizar',()=>load()),action('Marcar todas como lidas',async()=>{const targets=relevant();if(targets.length!==1){announce('Selecione uma loja e um acesso para marcar suas mensagens como lidas.',true);return;}if(await bridge.readAll(targets[0]))await load();}),action('⚙ Avisos',()=>bridge.settings(),'mc-button mc-settings'),action('Fechar',close));heading.append(title,buttons);
  const tabs=dom('div',undefined,'mc-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Caixas de mensagens');
  for(const [id,text] of [['action','Para agir'],['unread','Não lidas'],['all','Histórico']]){const b=action(text,()=>{tab=id;selected=null;host.classList.remove('mc-selected');void load();});b.dataset.tab=id;b.setAttribute('role','tab');tabs.append(b);}
  queryForm=dom('form',undefined,'mc-filters');
  function field(label,name,input){const wrap=dom('label',label);input.name=name;wrap.append(input);queryForm.append(wrap);return input;}
  const search=field('Buscar assunto','q',dom('input'));search.type='search';search.maxLength=160;search.placeholder='Título, código ou informação';
  const type=field('Tipo','kind',dom('select'));
  for(const [value,text] of [['','Todos os tipos'],['order','Pedidos'],['preorder','Encomendas'],['quote','Orçamentos'],['booking','Agenda'],['inventory','Estoque'],['benefits','Benefícios'],['offers','Ofertas'],['privacy','Privacidade'],['drafts','Rascunhos']]){const o=dom('option',text);o.value=value;type.append(o);}
  field('Loja e acesso','access',dom('select'));for(const [name,label]of [['start','De'],['end','Até']]){const input=field(label,name,dom('input'));input.type='date';}
  const submit=dom('button','Buscar','mc-button primary');submit.type='submit';queryForm.append(submit);queryForm.onsubmit=event=>{event.preventDefault();const data=new FormData(queryForm);query=Object.fromEntries([...data].map(([k,v])=>[k,String(v)]));selected=null;host.classList.remove('mc-selected');void load();};
  status=dom('p','', 'mc-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');content=dom('div',undefined,'mc-body');list=dom('div',undefined,'mc-list');list.setAttribute('aria-label','Assuntos');detail=dom('section',undefined,'mc-detail');detail.setAttribute('aria-label','Detalhes da mensagem');content.append(list,detail);host.append(heading,tabs,queryForm,status,content);
  host.addEventListener('close',()=>{generation++;focusBack?.focus?.();});document.body.append(host);
 }
 function close(){host?.close();}
 function syncAccess(){const select=queryForm.elements.access;select.replaceChildren();const all=dom('option','Estabelecimento atual');all.value='all';select.append(all);for(const ctx of relevant()){const o=dom('option',identity(ctx));o.value=accessKey(ctx);select.append(o);}if(![...select.options].some(o=>o.value===query.access))query.access='all';select.value=query.access;}
 async function load(append=false){
  const turn=++generation;loading=true;announce('Atualizando mensagens…');
  if(!append){groups=[];cursors.clear();more.clear();page=0;selected=null;chosen=null;events=[];host.classList.remove('mc-selected');}
  paint();let failures=[];
  const requests=relevant().filter(ctx=>!append||more.has(accessKey(ctx)));
  const results=await Promise.allSettled(requests.map(async ctx=>{
   const params=new URLSearchParams({q:query.q,kind:query.kind,start:query.start,end:query.end,state:tab,limit:'20'});if(append)params.set('before',cursors.get(accessKey(ctx))||0);
   const data=await ctx.request('/messages?'+params);
   return {ctx,data};
  }));
  if(turn!==generation)return;
  for(let i=0;i<results.length;i++){
   const result=results[i];if(result.status==='rejected'){failures.push(identity(requests[i])+': '+result.reason.message);continue;}
   const {ctx,data}=result.value;
   if(ctx.identity&&data.identity&&ctx.identity!==data.identity){groups=groups.filter(x=>x.ctx!==ctx);ctx.items=[];ctx.previewItems=[];ctx.latest=0;if(selected?.ctx===ctx)selected=null;}
   ctx.identity=data.identity||ctx.identity;
   const existing=new Map(groups.map(n=>[key(n),n]));for(const row of data.items||[])existing.set(accessKey(ctx)+':'+row.thread,{...row,ctx,identity:ctx.identity});groups=[...existing.values()];
   cursors.set(accessKey(ctx),data.cursor||0);if(data.more)more.add(accessKey(ctx));else more.delete(accessKey(ctx));
  }
  // Draft reminders are local to this device and have no server-side thread.
  if(!append)for(const n of bridge.drafts()){if(query.access!=='all'&&accessKey(n.ctx)!==query.access)continue;if(tab==='unread'&&n.read)continue;if(query.kind&&query.kind!=='drafts')continue;if(query.q&&!((n.title+' '+n.body).toLocaleLowerCase('pt-BR').includes(query.q.toLocaleLowerCase('pt-BR'))))continue;const day=n.created_at.slice(0,10);if(query.start&&day<query.start||query.end&&day>query.end)continue;groups.push({...n,thread:'local-draft',identity:n.ctx.identity,kind:'drafts',event_count:1,unread_count:n.read?0:1,action_required:true});}
  groups.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id-a.id);loading=false;
  if(!validSelection()){selected=null;events=[];host.classList.remove('mc-selected');}
  paint();announce(failures.length?'Não foi possível atualizar '+failures.join(' · '):groups.length+' assunto(s) carregado(s)'+(more.size?' · há mensagens anteriores':''),failures.length>0);
 }
 function paint(){
  if(!host)return;groups=groups.filter(n=>n.ctx===bridge.active());for(const b of host.querySelectorAll('[data-tab]')){b.setAttribute('aria-selected',String(b.dataset.tab===tab));b.disabled=loading;}
  list.replaceChildren();const visible=groups.slice(page*20,(page+1)*20);
  if(!visible.length)list.append(dom('p',loading?'Carregando…':tab==='action'?'Nenhum assunto exige ação neste momento.':'Nenhuma mensagem encontrada.','mc-hint'));
  for(const n of visible){const info=bridge.core.appearance(n),b=action('',()=>select(n),'mc-row mc-kind-'+info.kind);b.setAttribute('aria-pressed',String(!!selected&&key(selected)===key(n)));const top=dom('div',undefined,'mc-row-top');top.append(dom('span',info.icon+' '+info.label,'mc-kind'));if(n.unread_count)top.append(dom('span',n.unread_count+' não lida(s)','mc-unread'));else top.append(dom('small','Lida'));b.append(top,dom('strong',n.title),dom('p',String(n.body||'').slice(0,110)),dom('small',identity(n.ctx)),dom('small',date(n.created_at)+' · '+n.event_count+' atualização(ões)'));if(n.action_required)b.append(dom('small','Ação pendente · consultar situação atual','mc-unread'));list.append(b);}
  const paging=dom('div',undefined,'mc-actions');if(page)paging.append(action('Anterior',()=>{page--;paint();}));if(groups.length>(page+1)*20)paging.append(action('Próxima',()=>{page++;paint();}));else if(more.size){const b=action('Carregar anteriores',()=>load(true));b.disabled=loading;paging.append(b);}if(groups.length>20)paging.append(dom('small','Página '+(page+1)));list.append(paging);paintDetail();
 }
 async function select(n){
  selected=n;events=[];eventCursor=0;eventMore=false;host.classList.add('mc-selected');paint();
  if(n.local){events=[n];await choose(n);return;}
  await timeline(false);if(validSelection()){const latest=events.find(x=>x.id===n.id)||events[0];if(latest)await choose(latest);}
 }
 async function timeline(append){
  if(!validSelection())return;const subject=selected,turn=generation;
  try{const params=new URLSearchParams({thread:subject.thread,limit:'40'});if(append)params.set('before',eventCursor);const data=await subject.ctx.request('/messages?'+params);
   if(turn!==generation||selected!==subject)return;if(data.identity&&data.identity!==subject.identity){selected=null;events=[];paint();announce('O acesso mudou. Atualize a central para continuar.',true);return;}
   const rows=(data.items||[]).map(n=>({...n,ctx:subject.ctx,identity:subject.identity}));events=append?bridge.core.merge(events,rows):rows;subject.ctx.items=bridge.core.merge(subject.ctx.items||[],rows);eventCursor=data.cursor;eventMore=data.more;paintDetail();
  }catch(e){announce('Não foi possível carregar o histórico: '+e.message,true);}
 }
 let chosen=null;
 async function choose(n){
  if(!validSelection()||n.identity!==n.ctx.identity)return;chosen=n;paintDetail();
  if(n.read)return;
  try{await bridge.read(n);n.read=true;const thread=groups.find(x=>selected&&key(x)===key(selected));if(thread){thread.unread_count=Math.max(0,thread.unread_count-1);if(thread.id===n.id)thread.read=true;}paint();void bridge.refresh();}
  catch(e){announce('Leitura não registrada. Tente novamente quando houver conexão: '+e.message,true);paintDetail();}
 }
 function paintDetail(){
  detail.replaceChildren();if(!validSelection()){detail.append(dom('p','Escolha um assunto para ver o histórico e a mensagem completa.','mc-detail-empty'));return;}
  detail.append(action('← Voltar aos assuntos',()=>{selected=null;chosen=null;host.classList.remove('mc-selected');paint();},'mc-button mc-back'),dom('small',identity(selected.ctx),'mc-hint'));
  const n=chosen&&chosen.ctx===selected.ctx&&events.some(x=>x.id===chosen.id)?chosen:events[0];
  if(!n){detail.append(dom('p','Carregando histórico…','mc-hint'));return;}
  const box=dom('article',undefined,'mc-message mc-kind-'+bridge.core.appearance(n).kind),info=bridge.core.appearance(n);box.append(dom('span',info.icon+' '+info.label,'mc-kind'),dom('h3',n.title),dom('p',n.body),dom('small',date(n.created_at)+' · '+(n.consolidated?'Aviso repetido consolidado':n.read?'Lida':'Não lida'),'mc-hint'));detail.append(box);
  if(n.status)detail.append(dom('p','Situação atual: '+statusLabel(n.status),'mc-hint'));
  const actions=dom('div',undefined,'mc-actions');if(!n.read)actions.append(action('Tentar registrar leitura',()=>choose(n)));
  if(bridge.core.hasAction(n.ctx.role,n.target))actions.append(action(actionLabel(n),async()=>{if(!validSelection())return;await bridge.action(n);close();},'mc-button primary'));detail.append(actions);
  detail.append(dom('p',selected.action_required?'Ler a mensagem não conclui a pendência. Revise a operação no destino.':'Consulte o destino para conferir a situação atual.','mc-hint'),dom('h3','Histórico deste assunto'));
  const track=dom('div',undefined,'mc-timeline');for(const event of events){const b=action('',()=>choose(event),'mc-event');b.setAttribute('aria-pressed',String(event.id===n.id));b.append(dom('strong',event.title),dom('small',date(event.created_at)+' · '+(event.consolidated?'Aviso repetido consolidado':event.read?'Lida':'Não lida')));track.append(b);}detail.append(track);if(eventMore)detail.append(action('Ver atualizações anteriores',()=>timeline(true)));
 }
 function actionLabel(n){const screen=n.target?.screen;return screen==='quotes'?'Revisar orçamento':screen==='orders'?(n.kind==='preorder'?'Abrir encomenda':'Abrir pedido'):screen==='salon'?'Ver atendimento':screen==='privacy'?'Abrir privacidade':screen==='stock'?'Conferir estoque':screen==='pantry'?'Conferir despensa':screen==='loyalty'?'Ver benefício':'Abrir destino';}
 function statusLabel(s){return ({recebido:'Recebido',preparo:'Em preparo',pronto:'Pronto',saiu_para_entrega:'Saiu para entrega',entregue:'Entregue',cancelado:'Cancelado',confirmed:'Confirmado',arrived:'Cliente chegou',in_service:'Em atendimento',completed:'Concluído',cancelled:'Cancelado',pending:'Aguardando resposta',accepted:'Aceito',declined:'Recusado',expired:'Encerrado'})[s]||s;}
 window.BeelieveMessages={sync(ctx){groups=groups.filter(n=>n.ctx!==ctx||n.identity===ctx.identity);if(selected?.ctx===ctx&&!validSelection()){selected=null;chosen=null;events=[];host?.classList.remove('mc-selected');if(host?.open)paint();}},open(api){bridge=api;mount();focusBack=document.activeElement;tab='action';selected=null;chosen=null;events=[];query={q:'',kind:'',start:'',end:'',access:bridge.active()?accessKey(bridge.active()):'all'};queryForm.reset();syncAccess();host.classList.remove('mc-selected');if(!host.open)host.showModal();void load();},close};
})();
