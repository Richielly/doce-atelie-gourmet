'use strict';
window.BeelieveClinic=(()=>{
 const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
 const when=value=>new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
 const states={confirmed:'Agendada',arrived:'Chegou',in_service:'Em consulta',completed:'Concluída',cancelled:'Cancelada',no_show:'Falta'};
 function action(text,fn){
  const b=node('button',text);b.type='button';
  b.className='clinic-action';
  b.onclick=async()=>{
   if(b.disabled)return;
   b.disabled=true;
   try{await fn();}catch(e){alert(e.message);}finally{b.disabled=false;}
  };
  return b;
 }
 function panel(title){
  const d=node('dialog'),header=node('header'),body=node('div');
  d.className='clinic-sheet';body.className='clinic-body';
  d.setAttribute('aria-label',title);
  header.append(node('h2',title),control('close','Fechar',()=>d.close()));
  d.addEventListener('input',()=>d.dataset.dirty='yes');
  d.oncancel=event=>{if(d.dataset.dirty&&!confirm('Sair e descartar as alterações não enviadas?'))event.preventDefault();};
  header.querySelector('button').onclick=()=>{if(!d.dataset.dirty||confirm('Sair e descartar as alterações não enviadas?'))d.close();};
  d.append(header,body);document.body.append(d);
  d.onclose=()=>d.remove();d.showModal();
  return body;
 }
 function field(host,label,value='',type='textarea'){
  const wrapper=node('label',label),input=node(type==='textarea'?'textarea':'input');
  if(type!=='textarea')input.type=type;
  input.value=value??'';wrapper.append(input);host.append(wrapper);return input;
 }
 function block(host,title){
  const section=node('section');section.append(node('h3',title));host.append(section);return section;
 }
 async function jpeg(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000)throw Error('Escolha uma foto de até 10 MB.');
  const image=new Image(),url=URL.createObjectURL(file);
  try{
   image.src=url;await image.decode();
   const scale=Math.min(1,720/Math.max(image.width,image.height)),canvas=node('canvas');
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.8,.55,.35]){
    const photo=canvas.toDataURL('image/jpeg',quality).split(',')[1];
    if(photo.length<=160000)return photo;
   }
   throw Error('Escolha uma foto menor.');
  }finally{URL.revokeObjectURL(url);}
 }
 function choose(host,label,rows,prompt){
  const wrapper=node('label',label),select=node('select');
  select.required=true;select.append(new Option(prompt,''));
  for(const item of rows)select.append(new Option(item.name,item.id));
  wrapper.append(select);host.append(wrapper);return select;
 }
 function catalog(config,edit){
  const host=panel('Catálogo de pacotes'),list=config.packages||[];
  const services=(config.services||[]).filter(s=>s.enabled);
  const names=new Map((config.services||[]).map(s=>[s.id,s.name]));
  host.append(node('p','Crie o modelo uma vez. Depois de Enviar alterações, você poderá vinculá-lo a vários pacientes.'));
  function editor(existing){
   const body=panel(existing?'Editar pacote':'Novo pacote');
   const title=field(body,'Nome do pacote',existing?.name||'','text');
   title.placeholder='Ex.: Acompanhamento trimestral';title.maxLength=84;
   const days=field(body,'Validade em dias, contando o primeiro dia',existing?.days||90,'number');
   days.min=1;days.max=3650;
   const types=block(body,'Consultas incluídas'),inputs=new Map(),summary=node('strong');
   types.append(node('p','Informe a quantidade de cada serviço. Use zero para deixar de fora.'));
   const update=()=>{
    const count=Array.from(inputs.values()).reduce((sum,i)=>sum+Number(i.value),0);
    summary.textContent=count+(count===1?' atendimento':' atendimentos')+' · '+days.value+' dias';
   };
   for(const s of services){
    const amount=field(types,s.name,existing?.units[s.id]||0,'number');
    amount.min=0;amount.max=100;amount.oninput=update;inputs.set(s.id,amount);
   }
   days.oninput=update;update();types.append(summary);
   body.append(node('p','Editar este modelo não altera os saldos ou os contratos já vinculados.'),action('Salvar como rascunho',()=>{
    if(!title.value.trim()||!days.value||!days.reportValidity())throw Error('Informe o nome e a validade.');
    if(list.some(p=>p.id!==existing?.id&&p.name.toLocaleLowerCase('pt-BR')===title.value.trim().toLocaleLowerCase('pt-BR')))throw Error('Já existe um pacote com esse nome.');
    const units={};let total=0;
    for(const [key,input] of inputs){
     if(!input.reportValidity())return;
     if(input.valueAsNumber>0){units[key]=input.valueAsNumber;total+=units[key];}
    }
    if(!total||total>100)throw Error('Inclua entre 1 e 100 atendimentos.');
    if(!existing&&list.length>=100)throw Error('O catálogo já possui 100 modelos. Edite um existente.');
    const pack={id:existing?.id||crypto.randomUUID(),name:title.value.trim(),units,days:days.valueAsNumber,active:true};
    edit(c=>{c.packages=[...(c.packages||[]).filter(p=>p.id!==pack.id),pack];});
    alert('Modelo salvo no rascunho. Toque em Enviar alterações para disponibilizá-lo à equipe.');
    body.closest('dialog').close();host.closest('dialog').close();
   }));
  }
  if(services.length)host.append(action('Criar pacote',()=>editor()));
  else host.append(node('p','Cadastre primeiro os tipos de consulta em Consultas e equipe.'));
  for(const pack of list){
   const card=block(host,pack.name+(pack.active?'':' · Arquivado'));
   card.append(node('p',pack.days+' dias · '+Object.entries(pack.units).map(([key,n])=>n+' × '+(names.get(key)||'Consulta removida')).join(' · ')));
   if(services.length)card.append(action(pack.active?'Editar modelo':'Editar e reativar',()=>editor(pack)));
   if(pack.active)card.append(action('Arquivar modelo',()=>{
    if(!confirm('Arquivar '+pack.name+' no rascunho? Após publicar, os vínculos anteriores continuarão válidos.'))return;
    edit(c=>{c.packages.find(p=>p.id===pack.id).active=false;});
    host.closest('dialog').close();
   }));
  }
 }
 function documentFields(host){
  const group=node('details');group.className='clinic-contract';group.append(node('summary','Contrato existente · opcional'));
  const text=field(group,'Texto ou referência do contrato');text.maxLength=40000;
  const input=field(group,'Anexar PDF de até 2 MB','','file');input.accept='application/pdf,.pdf';
  group.append(node('p','Somente a administração pode abrir o contrato. A assinatura e a cobrança continuam no sistema da nutricionista.'));
  host.append(group);
  return async()=>{
   const doc={text:text.value.trim(),pdf:''};
   const file=input.files?.[0];
   if(file){
    if(file.size>2097152||!file.name.toLowerCase().endsWith('.pdf'))throw Error('Selecione um PDF de até 2 MB.');
    doc.pdf=await new Promise((resolve,reject)=>{
     const reader=new FileReader();
     reader.onload=()=>resolve(reader.result.split(',')[1]);
     reader.onerror=()=>reject(Error('Não foi possível ler o arquivo.'));
     reader.readAsDataURL(file);
    });
   }
   return doc.text||doc.pdf?doc:null;
  };
 }
 async function contract(pack,call,caption){
  const path='packages/'+encodeURIComponent(pack.id)+'/contract';
  const host=panel('Contrato · '+pack.name);
  host.append(node('p',caption));
  const loading=node('p','Abrindo contrato…');host.append(loading);
  const data=await call(path);
  loading.remove();
  if(!host.isConnected)return;
  if(data.text)host.append(node('p',data.text));
  if(data.pdf)host.append(action('Baixar contrato em PDF',async()=>{
   const bytes=Uint8Array.from(atob(data.pdf),c=>c.charCodeAt(0));
   const file=new File([bytes],'contrato.pdf',{type:'application/pdf'});
   if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}
   const link=node('a','Salvar PDF');link.href=URL.createObjectURL(file);link.download=file.name;
   host.append(link);link.click();host.closest('dialog').addEventListener('close',()=>URL.revokeObjectURL(link.href));
  }));
  if(data.text||data.pdf)return;
  const read=documentFields(host);host.querySelector('details').open=true;
  host.append(action('Anexar contrato',async()=>{
   const body=await read();
   if(!body)throw Error('Cole o texto ou selecione um PDF.');
   if(!confirm('Anexar o contrato a '+pack.name+' · '+caption+'?'))return;
   await call(path,'POST',body);host.closest('dialog').close();alert('Contrato anexado.');
  }));
 }
 const dayLabel=iso=>iso.split('-').reverse().join('/');
 function expiry(start,days){
  const date=new Date(start+'T00:00:00Z');
  date.setUTCDate(date.getUTCDate()+days-1);return date.toISOString().slice(0,10);
 }
 function linkForm(path,call,data,caption,refresh){
  const host=panel('Vincular pacote');
  host.append(node('p',caption));
  const choice=choose(host,'Pacote contratado',data.templates,'Escolha o pacote');
  const start=field(host,'Data de início',data.today,'date');start.max=data.today;
  const info=node('div'),units=node('div');
  const already=field(host,'O paciente já usou parte do pacote','','checkbox');
  host.append(info,units);
  const doc=data.owner?documentFields(host):null;
  const counts=new Map();
  function preview(){
   const pack=data.templates.find(t=>t.id===choice.value);info.replaceChildren();
   if(!pack||!start.value||!start.validity.valid)return;
   const end=expiry(start.value,pack.days);
   info.append(node('strong','Válido até '+dayLabel(end)),node('p',pack.days+' dias · '+(end<data.today?'Pacote vencido':'Vigência do contrato')));
  }
  function draw(event){
   const pack=data.templates.find(t=>t.id===choice.value);
   if(event?.target===already&&pack&&counts.size){
    for(const [id,input] of counts){
     input.readOnly=!already.checked;
     if(!already.checked)input.value=pack.units[id];
    }
    units.querySelector('h3').textContent=already.checked?'Saldo restante':'Consultas incluídas';
    return;
   }
   units.replaceChildren();counts.clear();preview();
   if(!pack)return;
   units.append(node('h3',already.checked?'Saldo restante':'Consultas incluídas'));
   for(const [id,quantity] of Object.entries(pack.units)){
    const input=field(units,pack.names[id]+' · total '+quantity,quantity,'number');
    input.min=0;input.max=quantity;input.required=true;input.readOnly=!already.checked;counts.set(id,input);
   }
  }
  choice.onchange=draw;start.onchange=preview;already.onchange=draw;
  host.append(action('Vincular ao paciente',async()=>{
   const pack=data.templates.find(t=>t.id===choice.value);
   if(!pack||!start.value||!start.reportValidity())throw Error('Escolha o pacote e informe quando começou.');
   const expires=expiry(start.value,pack.days);
   if(expires<data.today)throw Error('O prazo deste pacote já terminou.');
   const remaining={};
   for(const [id,input] of counts){if(!input.reportValidity())return;remaining[id]=input.valueAsNumber;}
   if(!Object.values(remaining).some(Boolean))throw Error('Informe pelo menos um atendimento disponível.');
   const attachment=doc?await doc():null;
   const summary=Object.entries(remaining).map(([key,n])=>pack.names[key]+': '+n+' de '+pack.units[key]).join('\n');
   if(!confirm('Vincular '+pack.name+'?\n'+caption+'\n'+summary+'\nVálido até '+dayLabel(expires)+(attachment?'\nCom contrato anexo.':'')))return;
   await call(path+'/link','POST',{template:pack.id,revision:data.revision,start:start.value,remaining,contract:attachment});
   if(!host.isConnected)return;
   host.closest('dialog').close();await refresh();
  }));
 }
 async function directory(call,topicsOnly=false){
  const host=panel(topicsOnly?'Assuntos por paciente':'Pacotes por paciente');
  host.append(node('p','Carregando pacientes…'));
  const data=await call('packages');
  if(!host.isConnected)return;
  host.replaceChildren();
  if(topicsOnly&&!data.brief_enabled){host.append(node('p','Disponível com o plano Abelha rainha ativo.'));return;}
  if(!data.patients.length||(!topicsOnly&&!data.professionals.length)){host.append(node('p','É preciso ter paciente cadastrado e profissional ativo neste consultório.'));return;}
  const query=field(host,'Buscar pelo nome do paciente','','search');query.autocomplete='off';
  query.placeholder='Digite para filtrar';
  const patient=choose(host,'Paciente',data.patients.map(p=>({...p,name:p.name+(p.phone?' · telefone final '+p.phone:'')+' · '+p.id.slice(0,6)})),'Selecione o paciente');
  const pro=topicsOnly?null:choose(host,'Profissional',data.professionals,'Selecione quem atende');
  const options=Array.from(patient.options).slice(1);
  const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  query.oninput=()=>{
   patient.length=1;
   for(const option of options)if(normalize(option.text).includes(normalize(query.value)))patient.append(option);
   patient.selectedIndex=0;
   patient.options[0].text=patient.length===1?'Nenhum paciente encontrado':'Selecione o paciente';
  };
  if(topicsOnly){
   host.append(action('Editar assuntos',async()=>{
    if(!patient.value)throw Error('Escolha um paciente.');
    const path='packages/priorities/'+encodeURIComponent(patient.value);
    const form=panel(patient.selectedOptions[0].text);
    const prefs=await call(path);
    if(!form.isConnected)return;
    form.append(node('p','Use até 12 assuntos separados por vírgula. Exemplo: almoço, hidratação, sono. A busca ignora acentos e maiúsculas e procura palavras inteiras.'));
    const input=field(form,'Assuntos prioritários',prefs.tags.join(', '));
    input.autocomplete='off';input.spellcheck=false;
    const preview=node('div');preview.className='clinic-tags';
    const tags=()=>input.value.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
    input.oninput=()=>preview.replaceChildren(...tags().map(t=>node('span',t)));
    input.oninput();
    form.append(preview,action('Enviar alterações',async()=>{
     if(!confirm('Salvar prioridades para '+patient.selectedOptions[0].text+'? A anotação anterior será removida.'))return;
     await call(path,'POST',{revision:prefs.revision,tags:tags()});
     form.closest('dialog')?.close();
     host.append(node('p','Prioridades salvas.'));
    }));
   }));
   return;
  }
  if(data.professionals.length===1)pro.selectedIndex=1;
  host.append(action('Ver pacotes do paciente',async()=>{
   if(!patient.reportValidity()||!pro.reportValidity())return;
   const caption=patient.selectedOptions[0].text+' · '+pro.selectedOptions[0].text;
   const path='packages/patients/'+encodeURIComponent(patient.value)+'/'+encodeURIComponent(pro.value);
   await balance(panel(caption),path,call,true,false,caption);
  }));
 }
 async function balance(host,path,call,manager,completed,caption){
  const data=await call(path);
  if(!host.isConnected)return;
  if(!manager&&!data.items.length){
   if(!caption)host.append(node('p','Nenhum pacote vinculado a você neste consultório.'));
   return;
  }
  const section=block(host,'Pacotes de atendimento');
  async function refresh(){section.remove();await balance(host,path,call,manager,completed,caption);}
  for(const pack of data.items){
   const card=block(section,pack.name||'Pacote de consultas');
   if(pack.professional)card.append(node('strong',pack.professional));
   if(!completed&&pack.start&&!pack.valid)card.append(node('small','Fora da vigência'));
   card.append(node('p',pack.remaining+' de '+pack.quantity+' no saldo · '+(pack.start?dayLabel(pack.start)+' até ':'Válido até ')+dayLabel(pack.expires)));
   if(pack.reserved)card.append(node('p',pack.reserved+' em consultas ou propostas pendentes · '+(pack.remaining-pack.reserved)+' livres para agendar.'));
   for(const s of pack.credits||[]){
    const line=node('div');line.className='clinic-credit';
    line.append(node('span',s.name),node('strong',s.remaining+' de '+s.quantity));
    card.append(line);
    if(s.initial<s.quantity)card.append(node('small',s.name+' · '+(s.quantity-s.initial)+' já utilizados antes do vínculo'));
   }
   if(pack.included)card.append(node('strong','Esta consulta já foi descontada.'));
   if(data.owner)card.append(action('Consultar ou anexar contrato',()=>contract(pack,call,caption+' · validade '+dayLabel(pack.expires))));
   if(manager&&completed&&!data.items.some(p=>p.included)){
    if(!pack.valid)card.append(node('p','Data da consulta fora da vigência.'));
    else if(!(pack.available??pack.remaining))card.append(node('p','Sem saldo para este tipo de consulta.'));
    else card.append(action('Usar uma consulta',async()=>{
     if(!confirm('Descontar este atendimento de '+pack.name+'?\n'+caption))return;
     await call(path+'/'+pack.id,'POST',{});await refresh();
    }));
   }
  }
  if(manager){
   if(data.templates?.length)section.append(action('Vincular pacote',()=>linkForm(path,call,data,caption,refresh)));
   else section.append(node('p','Nenhum modelo publicado para este profissional. Crie o modelo em Configurações → Pacotes e envie as alterações.'));
  }
 }

 async function record(host,path,call,patient){
  const data=await call(path);
  if(!host.isConnected)return;
  async function save(payload){
   if(!confirm('Confirmar esta alteração no acompanhamento?'))return;
   await call(path,'POST',{revision:data.revision,...payload});
   delete host.closest('dialog').dataset.dirty;
   const success=node('p','Alteração salva.');success.setAttribute('role','status');
   host.replaceChildren(success);
   await record(host,path,call,patient);
  }
  if(!patient&&data.brief_enabled){
   const prep=block(host,'Antes da consulta');
   prep.append(action('Ver anotação de preparo',()=>brief(path,call)));
  }
  if(!data.accepted){
   host.append(node('p',patient?'Você decide se quer compartilhar metas, diário e indicadores desta consulta com o profissional responsável. É opcional e você pode retirar o acesso.':'Aguardando autorização do paciente para o acompanhamento.'));
   if(patient)host.append(action('Autorizar acompanhamento',()=>save({action:'accept'})));
   return;
  }
  if(patient){
   if(data.brief_enabled||data.ai_allowed){
    const consent=block(host,'Resumo para o retorno');
    consent.append(node('p','É opcional. O profissional responsável poderá usar IA local para selecionar trechos das suas respostas e textos do diário desta consulta para os próximos atendimentos. A administração define assuntos por paciente. Fotos e medidas ficam fora da seleção. Retirar a autorização apaga o resumo salvo e mantém o acompanhamento.'));
    consent.append(action(data.ai_allowed?'Retirar autorização de IA':'Autorizar resumo com IA',()=>save({action:data.ai_allowed?'deny_ai':'allow_ai'})));
   }
   const plan=block(host,'Plano combinado');
   for(const [key,label] of [['preparation','Antes da consulta'],['guidance','Orientações'],['goal','Minha meta']]){
    if(data[key])plan.append(node('strong',label),node('p',data[key]));
   }
   if(!data.goal&&!data.guidance&&!data.preparation)plan.append(node('p','As orientações vão aparecer aqui quando o profissional compartilhar.'));
  }else{
   const plan=block(host,'Consulta e orientações');
   const notes=field(plan,'Anotações privadas · só você',data.notes);
   plan.append(node('p','O paciente verá os três campos a seguir.'));
   const preparation=field(plan,'Preparo para a consulta',data.preparation),guidance=field(plan,'Orientações',data.guidance),goal=field(plan,'Meta combinada',data.goal);
   plan.append(action('Salvar e compartilhar orientações',()=>save({action:'plan',notes:notes.value,preparation:preparation.value,guidance:guidance.value,goal:goal.value})));
  }
  const groups=[];
  function area(title){
   const fold=node('details'),heading=node('summary',title);
   fold.append(heading);groups.push(fold);host.append(fold);
   const inner=node('section');fold.append(inner);return inner;
  }
  const review=area('Resumo antes do retorno');
  const answers={};
  for(const [key,label] of [['worked','O que funcionou?'],['difficult','O que foi difícil?'],['question','O que quer conversar na próxima consulta?']]){
   if(patient)answers[key]=field(review,label,data[key]);
   else review.append(node('strong',label),node('p',data[key]||'Sem resposta'));
  }
  if(patient)review.append(action('Enviar resumo',()=>save({action:'summary',...Object.fromEntries(Object.entries(answers).map(([key,input])=>[key,input.value]))})));
  const metrics=area('Evolução');
  if(data.goal)metrics.append(node('p',data.goal+(data.done?' · Meta alcançada':' · Em andamento')));
  if(patient){
   const done=field(metrics,'Meta alcançada','','checkbox');done.checked=!!data.done;done.parentElement.hidden=!data.goal;
   const fields={};
   for(const [key,label,min,max,step] of [['sleep','Sono em horas',0,24,.1],['energy','Energia de 1 a 5',1,5,1],['weight','Peso em kg',.1,1000,.1],['waist','Cintura em cm',.1,500,.1]]){
    if(!data.nutrition&&['weight','waist'].includes(key))continue;
    const parent=key==='weight'||key==='waist'?blockOptional(metrics):metrics;
    const input=field(parent,label,'','number');Object.assign(input,{min,max,step});fields[key]=input;
   }
   metrics.append(action('Registrar evolução',()=>{
    const values={};
    for(const [key,input] of Object.entries(fields)){if(!input.reportValidity())return;if(input.value)values[key]=Number(input.value);}
    return save({action:'progress',done:done.checked,...values});
   }));
  }
  for(const row of [...(data.history||[])].reverse()){
   metrics.append(node('p',[when(row.date),row.sleep!=null&&row.sleep+' h de sono',row.energy&&'Energia '+row.energy+'/5',row.weight&&row.weight+' kg',row.waist&&row.waist+' cm',row.done&&'Meta alcançada'].filter(Boolean).join(' · ')));
  }
  if(data.nutrition){
  const diary=area('Diário alimentar');
  if(patient){
   const photo=field(diary,'Foto da refeição','','file');photo.accept='image/jpeg,image/png,image/webp';
   const obs=field(diary,'Observação opcional');
   diary.append(action('Enviar foto ao profissional',async()=>save({action:'diary',photo:await jpeg(photo.files[0]),comment:obs.value})));
  }
  for(const [entry,item] of (data.diary||[]).entries()){
   const image=node('img');image.src='data:image/jpeg;base64,'+item.photo;image.alt='Refeição de '+when(item.date);image.loading='lazy';
   diary.append(image,node('p',when(item.date)+' · '+item.observation));
   if(patient)diary.append(node('p',(item.discuss?'Para conversar na consulta · ':'')+(item.comment||'Aguardando comentário')));
   else{
    const comment=field(diary,'Comentário para o paciente',item.comment),discuss=field(diary,'Conversar na consulta','','checkbox');discuss.checked=!!item.discuss;
    diary.append(action('Enviar comentário',()=>save({action:'review',entry,comment:comment.value,discuss:discuss.checked})));
   }
  }
  }
  for(const group of groups){
   group.ontoggle=()=>{if(group.open)for(const other of groups)if(other!==group)other.open=false;};
  }
  if(patient)host.append(action('Retirar autorização e apagar acompanhamento',()=>{if(confirm('Apagar fotos, evolução, orientações e anotações desta consulta?'))return save({action:'withdraw'});}));
 }
 function blockOptional(parent){
  let group=parent.querySelector('details');
  if(!group){group=node('details');group.append(node('summary','Medidas opcionais'));parent.append(group);}
  return group;
 }
 const agendaIcons={
  week:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M9 10v11m6-11v11',
  day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
  history:'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
  month:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
  prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6 6 18',
  today:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  refresh:'M3 10a9 9 0 0 1 15-4l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 4l-3-3m0 6v-6h6',
  notes:'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h4',pack:'M3 7l9-4 9 4v10l-9 4-9-4ZM3 7l9 5 9-5m-9 5v9'
 };
 function glyph(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',agendaIcons[key]);svg.append(path);return svg;
 }
 function control(key,label,fn,show=false){
  const b=action('',fn);b.className='ca-control';b.dataset.clinicControl=key;
  b.title=label;b.setAttribute('aria-label',label);b.append(glyph(key));
  if(show)b.append(node('span',label));
  return b;
 }
 const activeVisit=v=>['confirmed','arrived','in_service'].includes(v.status);
 const byStart=(a,b)=>Date.parse(a.start)-Date.parse(b.start);
 function nextVisit(active){
  return active.find(v=>v.status==='in_service')||active.find(v=>v.status==='arrived')||active.find(v=>Date.parse(v.end)>Date.now());
 }
 function timeline(host,role,items,ui,open){
  const {state,calendarDate,shiftDay,timezone}=ui,patient=role==='customer';
  const today=calendarDate(Date.now());
  const plural=ui.salon?'atendimentos':'consultas';
  const modes={week:'Semana',day:'Dia',list:'Lista',month:'Mês',history:'Histórico'};
  const dateFormat=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
  const clock=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:timezone});
  const utc=d=>new Date(d+'T12:00:00Z');
  const pretty=d=>dateFormat.format(utc(d));
  const daysByVisit=new Map();
  function dayOf(visit){
   if(!daysByVisit.has(visit.id))daysByVisit.set(visit.id,calendarDate(visit.start));
   return daysByVisit.get(visit.id);
  }
  const name=v=>(patient?v.professional:v.customer_name)||(patient?'Profissional':ui.salon?'Cliente':'Paciente');
  const visits=items.filter(v=>Number.isFinite(Date.parse(v.start))).sort(byStart);
  const active=visits.filter(activeVisit);
  const historyRows=visits.filter(v=>!activeVisit(v)).reverse();
  const next=nextVisit(active);
  const title=node('div');title.className='ca-title';
  title.append(node('h1','Minha agenda'),control('refresh','Atualizar agenda',ui.refresh));
  const tabs=node('div');tabs.className='ca-modes';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Visualização da agenda');
  const content=node('div');content.className='ca-content';
  host.append(title,tabs,content);
  function change(mode,day,id=''){
   const rebuild=state.mode==='month'||mode==='month';
   Object.assign(state,{mode,date:day,visit:id,limit:40});
   if(rebuild){ui.navigate();return;}
   paint();
   if(id)content.querySelector('.ca-detail')?.focus();
   else tabs.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  for(const [key,label] of Object.entries(modes)){
   const b=control(key,label,()=>change(key,state.date),true);
   b.setAttribute('aria-pressed',String(state.mode===key));tabs.append(b);
  }
  function paint(){
   const mode=state.mode,day=state.date||today;
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.clinicControl===mode));
   content.replaceChildren();
   if(mode==='month')return;
   const first=mode==='week'?shiftDay(day,-utc(day).getUTCDay()):day;
   const last=mode==='week'?shiftDay(first,6):day;
   const history=mode==='history',period=mode==='week'||mode==='day';
   const groups=new Map();
   const source=history?historyRows:active;
   const target=state.visit?source.findIndex(v=>v.id===state.visit):-1;
   const limit=period?source.length:Math.max(40,state.limit||0,target+1);
   for(const v of source.slice(0,limit)){
    const key=dayOf(v);
    if(period&&(key<first||key>last))continue;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(v);
   }
   if(period){
    const nav=node('div');nav.className='ca-period';
    const size=mode==='week'?7:1;
    const caption=mode==='week'?[first,last].map(d=>d.slice(5).split('-').reverse().join('/')).join(' – '):pretty(day);
    const label=node('strong',caption);label.setAttribute('role','status');
    nav.append(control('prev',mode==='week'?'Semana anterior':'Dia anterior',()=>change(mode,shiftDay(day,-size))),label,
      control('today','Hoje',()=>change(mode,today)),control('next',mode==='week'?'Próxima semana':'Próximo dia',()=>change(mode,shiftDay(day,size))));
    content.append(nav);
    if(mode==='week'){
     const strip=node('div');strip.className='ca-strip';
     for(let i=0;i<7;i++){
      const d=shiftDay(first,i),rows=groups.get(d)||[];
      const b=action('',()=>change('day',d));b.className='ca-date';b.dataset.clinicControl='date';
      b.setAttribute('aria-label',pretty(d)+' · '+rows.length+' '+plural+' em aberto');
      if(d===today)b.setAttribute('aria-current','date');
      b.append(node('span',['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][i]),node('strong',d.slice(-2)));
      const dots=node('span');dots.className='ca-dots';
      for(const status of new Set(rows.map(v=>v.status)))dots.append(mark(status));
      b.append(dots);strip.append(b);
     }
     content.append(strip);
    }
   }
   if(!groups.size){
    content.append(node('p',history?'Histórico vazio.':'Sem '+plural+' em aberto'+(period?' neste período.':'.')));
    if(period&&next)content.append(action('Ir para '+pretty(dayOf(next))+' · '+clock.format(new Date(next.start)),()=>change('day',dayOf(next),next.id)));
   }
   let expanded,opened;
   function select(entry,visit){
    const closing=expanded===entry;
    expanded?.setAttribute('aria-expanded','false');
    opened?.remove();
    state.visit=closing?'':visit.id;
    if(closing){expanded=opened=null;entry.focus({preventScroll:true});return;}
    expanded=entry;entry.setAttribute('aria-expanded','true');
    opened=node('div');opened.className='ca-detail';opened.tabIndex=-1;
    opened.innerHTML=ui.card(visit);
    if(!ui.salon&&!['cancelled','no_show'].includes(visit.status)){
     opened.prepend(control('notes',patient?'Meu acompanhamento':'Abrir acompanhamento',()=>open(visit),true));
    }
    window.ElumeSalonIcons?.decorate(opened);
    entry.after(opened);
   }
   for(const [key,rows] of groups){
    const group=node('section');group.className='ca-group';
    const heading=node('h3',(key===today?'Hoje · ':'')+pretty(key));
    heading.append(node('small',String(rows.length)));group.append(heading);
    for(const visit of rows){
     const entry=action('',()=>{
      select(entry,visit);
      if(opened){opened.focus({preventScroll:true});entry.scrollIntoView({block:'start'});}
     });
     entry.className='ca-entry';entry.dataset.clinicControl='visit';entry.dataset.status=visit.status;
     entry.setAttribute('aria-expanded','false');
     const info=node('span');info.className='ca-info';
     const start=node('time',clock.format(new Date(visit.start)));start.dateTime=visit.start;
     const label=node('small',visit.needs_reassignment?'Remanejar':(ui.salon?{confirmed:'Agendado',arrived:'Chegou',in_service:'Em atendimento',completed:'Concluído',cancelled:'Cancelado',no_show:'Falta'}:states)[visit.status]||visit.status);
     if(visit.needs_reassignment)entry.dataset.status='recovery';
     label.prepend(mark(visit.status));
     info.append(node('strong',name(visit)),node('span',visit.service),label);
     const badge=ui.returnBadge?.(visit);
     if(badge)info.insertAdjacentHTML('beforeend',badge);
     entry.append(start,info,glyph('next'));group.append(entry);
     if(state.visit===visit.id)select(entry,visit);
    }
    content.append(group);
   }
   if(source.length>limit)content.append(action('Ver mais '+plural,()=>{
    state.limit=limit+40;paint();content.querySelectorAll('.ca-entry')[limit]?.focus();
   }));
  }
  function mark(status){
   const dot=node('i');dot.dataset.status=status;dot.setAttribute('aria-hidden','true');return dot;
  }
  paint();
 }
 function mount(main,role,page,items,call,ui){
  if(!['agenda','appointments','dashboard','home'].includes(page))return;
  const patient=role==='customer',owner=role==='admin',section=node('section');
  section.className='clinic-hub';
  if(ui?.salon){
   if(owner||!['appointments','agenda'].includes(page))return;
   section.classList.add('clinic-agenda');
   timeline(section,role,items,ui,null);
   main.prepend(section);
   return;
  }
  section.append(node('h2',patient?'Meu acompanhamento':owner?'Pacotes de consultas':'Acompanhamento dos pacientes'));
  if(patient&&page==='home')section.append(action('Meus pacotes',()=>balance(panel('Meus pacotes'),'packages/balance',call,false,false,'')));
  if(owner)section.append(action('Vincular pacote ao paciente',()=>directory(call)));
  async function open(v){
   const label=[patient?v.professional:v.customer_name,v.service,when(v.start)].filter(Boolean).join(' · ');
   const body=panel(v.service);body.append(node('p',label));const path=encodeURIComponent(v.id);
   if(role!=='professional')await balance(body,path+'/packages',call,owner,v.status==='completed',label);
   if(!owner&&body.isConnected){const content=node('div');body.append(content);await record(content,path,call,patient);}
  }
  if(owner){
   const visits=items.filter(v=>activeVisit(v)||v.status==='completed').sort(byStart);
   if(visits.length)section.append(action('Gerenciar pacotes',()=>{
    const host=panel('Pacotes de consultas');
    for(const visit of visits)host.append(action([visit.customer_name,visit.service,visit.professional,when(visit.start)].filter(Boolean).join(' · '),()=>open(visit)));
   }));
  }else if(['appointments','agenda'].includes(page)&&ui){
   section.classList.add('clinic-agenda');
   section.replaceChildren();
   timeline(section,role,items,ui,open);
   if(patient)section.querySelector('.ca-title').insertBefore(control('pack','Meus pacotes',()=>balance(panel('Meus pacotes'),'packages/balance',call,false,false,'')),section.querySelector('.ca-title').lastChild);
  }else{
   const active=items.filter(activeVisit).sort(byStart);
   const next=nextVisit(active);
   if(next)section.append(node('p',[new Date(next.start).toLocaleString('pt-BR',{timeZone:ui?.timezone,dateStyle:'short',timeStyle:'short'}),patient?next.professional:next.customer_name,next.service].filter(Boolean).join(' · ')));
   else section.append(node('p',active.length?'Há consultas pendentes de atualização.':'Nenhuma consulta ativa.'));
   if(ui){
    const nav=node('div');nav.className='ca-links';
    nav.append(control('week',patient?'Minha agenda':'Abrir consultas',()=>{Object.assign(ui.state,{mode:'week',date:ui.calendarDate(next?.start||Date.now()),visit:''});ui.navigate();},true),
     control('history','Histórico',()=>{Object.assign(ui.state,{mode:'history',visit:''});ui.navigate();}));
    section.append(nav);
   }
  }
  main.prepend(section);
 }
 async function desk(store,call){
  const host=panel(store.name+' · Recepção');
  async function refresh(){
   const {items,options}=await call('');host.replaceChildren();
   host.append(action('Atualizar agenda',refresh));
   if(!items.length)host.append(node('p','Nenhuma consulta na agenda.'));
   for(const v of items){
    const section=block(host,v.name+' · '+when(v.start));
    section.append(node('p',v.professional+' · '+v.service+' · '+states[v.status]+' · '+((v.price_cents||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})));
    const path='/'+encodeURIComponent(v.id);
    if(v.confirmed)section.append(node('strong','Presença confirmada'));
    for(const [key,label] of Object.entries({confirmed:{confirm:'Confirmar presença',arrive:'Registrar chegada',cancel:'Cancelar consulta',no_show:'Registrar falta'},arrived:{start:'Iniciar atendimento'},in_service:{complete:'Concluir consulta'}}[v.status]||{})){
     if(key==='confirm'&&v.confirmed)continue;
     section.append(action(label,async()=>{if(confirm(label+' · '+v.name+' · '+when(v.start)+'?')){await call(path+'/command','POST',{action:key,revision:v.revision});await refresh();}}));
    }
    if(v.paid)section.append(node('strong','Pagamento registrado'));
    if(v.package_used)section.append(node('strong','Consulta descontada do pacote.'));
    if(v.status==='completed'&&!v.paid&&!v.package_used)section.append(action('Registrar pagamento recebido',async()=>{
     if(confirm('Confirmar recebimento de '+v.name+'? Esta ação apenas registra o pagamento.')){
      await call(path+'/command','POST',{action:'paid',revision:v.revision});await refresh();
     }
    }));
    const professional=options.find(p=>p.id===v.professional_id);
    if(!['cancelled','no_show'].includes(v.status)&&professional?.services.length)section.append(action('Agendar retorno',()=>{
     const form=panel('Retorno · '+v.name),select=node('select');
     const label=node('label','Consulta com '+v.professional);label.append(select);form.append(label);
     const days=node('select'),dateLabel=node('label','Dias com vagas'),slots=node('div'),status=node('p');
     dateLabel.append(days);status.setAttribute('role','status');slots.className='clinic-slots';
     let result,sequence=0;
     const next=action('Próximos 31 dias',()=>load(result?.next));
     const reset=action('A partir de hoje',()=>load());
     form.append(status,dateLabel,slots,reset,next);
     async function load(first){
      const seq=++sequence;
      const service=select.value||v.service_id||'';
      days.replaceChildren();slots.replaceChildren();days.disabled=select.disabled=next.disabled=reset.disabled=true;
      status.textContent='Consultando a agenda…';
      const query=new URLSearchParams({professional_id:v.professional_id,service_id:service});
      if(first)query.set('first',first);
      try{
       const data=await call(path+'/availability?'+query);
       if(sequence!==seq||!form.isConnected)return;
       result=data;select.replaceChildren();
       for(const item of data.services)select.add(new Option(item.name,item.id,false,item.id===service));
       if(select.value&&select.value!==service)return load(first);
       for(const d of data.days)days.add(new Option(dayLabel(d.date),d.date));
       days.disabled=!days.length;select.disabled=!select.length;
       show();
      }catch(error){status.textContent=error.message;}
      finally{if(seq===sequence){next.disabled=!result;reset.disabled=false;}}
     }
     select.onchange=()=>load();days.onchange=show;
     function show(){
      slots.replaceChildren();
      const service=select.value,date=days.value;
      status.textContent=result.days.length?result.minutes+' min · '+(result.price_cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'Sem vagas disponíveis no período. Confira o saldo ou consulte os próximos dias.';
      for(const start of result.days.find(d=>d.date===date)?.slots||[]){
       const slot={start};
       const request_id=crypto.randomUUID();
       slots.append(action(new Date(slot.start).toLocaleTimeString('pt-BR',{timeZone:result.timezone,hour:'2-digit',minute:'2-digit'}),async()=>{
        if(!confirm('Reservar '+select.selectedOptions[0].text+' para '+v.name+' com '+v.professional+' · '+when(slot.start)+'?'))return;
        await call(path+'/return','POST',{request_id,service_id:service,professional_id:v.professional_id,start:slot.start,expected_price_cents:result.price_cents,expected_minutes:result.minutes});
        form.closest('dialog').close();await refresh();
       }));
      }
     }
     void load();

    }));
    section.append(action('Pacotes de consultas',()=>balance(panel(v.name),path+'/packages',call,true,v.status==='completed',v.name+' · '+v.professional+' · '+v.service)));
   }
  }
  await refresh();
 }
 function settings(host,config,edit,call){
  const area=node('section');area.className='panel clinic-hub';
  area.append(node('h2','Pacotes de atendimento'),node('p','Defina as consultas incluídas e a validade de cada pacote. Vincule o contrato existente somente na ficha do paciente.'));
  area.append(action('Gerenciar modelos',()=>catalog(config,edit)),action('Pacotes por paciente',()=>directory(call)));
  host.append(area);
 }
 function priorities(host,call){
  const area=node('section');area.className='panel clinic-hub';
  area.append(node('h2','Assuntos por paciente'),node('p','Plano Abelha rainha · Cada paciente tem sua própria lista. Quando um assunto aparece no relato autorizado, o trecho completo fica em destaque para o profissional.'));
  area.append(action('Escolher paciente',()=>directory(call,true)));
  host.append(area);
 }
 async function brief(path,call){
  const host=panel('Preparo da consulta');
  const status=node('p','Consultando relatos autorizados…');status.setAttribute('role','status');host.append(status);
  let data;
  try{data=await call(path+'/brief');}catch(error){status.textContent=error.message;return;}
  if(!host.isConnected)return;
  const preview=node('div');host.append(preview);
  function show(note){
   preview.replaceChildren();
   if(!note)return;
   preview.append(node('p','Anotação privada · '+when(note.date)));
   for(const [title,items] of [['Assuntos prioritários',note.highlights],['Seleção da IA',note.selected]]){
    if(!items.length)continue;
    const group=block(preview,title);
    for(const item of items){
     const tags=node('div');tags.className='clinic-tags';
     tags.append(...item.tags.map(tag=>node('span',tag)));
     group.append(tags,node('small',item.label+' · Consulta de '+when(item.date)),node('blockquote',item.text));
    }
   }
   if(note.limited)preview.append(node('p','A seleção da IA considerou os textos mais recentes. Os destaques incluem todo o período autorizado até esta consulta.'));
   preview.append(node('p','Confira os trechos com o paciente. As anotações manuais continuam separadas.'));
  }
  show(data.note);
  if(!data.count){status.textContent='Ainda não há textos autorizados para este profissional. O paciente pode permitir o resumo no acompanhamento de cada consulta.';return;}
  if(!data.available){status.textContent='A IA local ainda precisa ser configurada no servidor.';return;}
  status.textContent='Os trechos com assuntos prioritários entram sempre. A IA seleciona até quatro outros trechos autorizados. Se todos forem prioritários, ela ordena os destaques.';
  const button=action(data.note?'Atualizar anotação':'Gerar e salvar anotação',async()=>{
   if(!confirm('Usar os textos autorizados até esta consulta e salvar a anotação privada mais recente?'))return;
   status.textContent='Preparando sua anotação…';
   try{
    const result=await call(path+'/brief','POST',{});
    if(!host.isConnected)return;
    show(result.note);status.textContent='Anotação salva para você.';button.textContent='Atualizar anotação';
   }catch(err){status.textContent=err.message;preview.replaceChildren();}
  });
  host.append(button);
 }
 return {mount,desk,settings,priorities};
})();
