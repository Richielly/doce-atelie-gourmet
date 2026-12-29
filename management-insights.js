/* Management is read-only. Inputs must already be scoped by the authenticated API. */
(function(root){
 'use strict';
 const F=root.BeelieveConfectioneryFinance||(typeof module==='object'&&module.exports?require('./confectionery-finance.js'):null);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
 function day(value,zone='America/Sao_Paulo'){
  if(value===null||value===undefined||value==='')return null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return Number.isFinite(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value?String(value):null;
  const d=new Date(value);return Number.isNaN(+d)?null:d.toLocaleDateString('sv-SE',{timeZone:zone});
 }
 const ordinal=date=>Date.parse(date+'T00:00:00Z')/86400000;
 function comparison(current,previous){return previous===0?null:Math.round((current-previous)/previous*1000)/10;}
 const terminal=o=>['Cancelado','Entregue','Concluído','cancelado','entregue','cancelled','completed'].includes(o.status);
 function confectionery({orders=[],products=[],pantry=[],lots=[],quotes=[],days=30,now=Date.now(),zone='America/Sao_Paulo'}={}){
  const today=day(now,zone),end=ordinal(today),span=days==='all'?null:Math.max(1,Number(days)||30);
  const stamp=o=>day(o.created||(Number.isFinite(Number(o.id))?Number(o.id):null),zone);
  const dated=orders.map(o=>({o,date:stamp(o)}));
  const within=(entry,previous=false)=>entry.date&&ordinal(entry.date)<=end-(previous?span:0)&&(!span||ordinal(entry.date)>end-span*(previous?2:1));
  function summarize(rows){
   const valid=rows.filter(o=>!['Cancelado','cancelado'].includes(o.status));
   const missing=valid.filter(o=>!(o.items||[]).length||(o.items||[]).some(i=>F?!F.lineCostKnown(i):i.costRecorded===false||!Number.isFinite(i.cost)||i.cost<0));
   const revenue=valid.reduce((n,o)=>n+(Number(o.subtotal)||0),0),cost=valid.reduce((n,o)=>n+(o.items||[]).reduce((s,i)=>s+(Number(i.cost)||0)*(Number(i.qty)||0),0),0);
   const financial=F?.summary(rows);return {count:valid.length,revenue,ticket:valid.length?revenue/valid.length:0,gross:financial?financial.result:missing.length?null:revenue-cost,missing:financial?financial.missingCost:missing.length};
  }
  const currentOrders=dated.filter(x=>within(x)).map(x=>x.o),previousOrders=span?dated.filter(x=>within(x,true)).map(x=>x.o):[];
  const current=summarize(currentOrders),previous=span?summarize(previousOrders):null;
  const tasks=[],add=(label,count,target,severity='attention')=>{if(count)tasks.push({label,count,target,severity});};
  const workload={overdue:0,due:0,upcoming:0,unscheduled:0};
  for(const order of orders){
   if(terminal(order))continue;
   const date=day(order.scheduledDate,zone);
   if(!date)workload.unscheduled++;
   else if(date<today)workload.overdue++;
   else if(date===today)workload.due++;
   else workload.upcoming++;
  }
  add('Entregas com data ultrapassada',workload.overdue,'deliveries','urgent');
  add('Lotes vencidos — revisar antes de produzir',lots.filter(l=>l.qty>0&&day(l.expiry,zone)&&day(l.expiry,zone)<today).length,'pantry','urgent');
  add('Orçamentos aguardando sua proposta',quotes.filter(q=>q.status==='Solicitado').length,'booking');
  add('Produtos ativos com até 5 unidades',products.filter(p=>p.active!==false&&Number(p.stock)<=5).length,'stock');
  add('Ingredientes ativos no mínimo',pantry.filter(p=>p.active!==false&&Number(p.qty)<=Number(p.min)).length,'pantry');
  add('Lotes vencendo nos próximos 7 dias',lots.filter(l=>l.qty>0&&day(l.expiry,zone)&&day(l.expiry,zone)>=today&&ordinal(day(l.expiry,zone))<=end+7).length,'pantry');
  add('Pedidos do período sem custo histórico',current.missing,'products');
  return {current,previous,tasks,workload,days:span,today,undated:dated.filter(x=>!x.date).length,currentOrders};
 }
 // Appointment rows must already be scoped to the signed-in role.
 function workday({items=[],offers=[],role='professional',now=Date.now(),zone='America/Sao_Paulo'}={}){
  const today=day(now,zone);
  const current=items.filter(v=>day(v.start,zone)===today);
  const active=items.filter(v=>['confirmed','arrived','in_service'].includes(v.status)&&Number.isFinite(Date.parse(v.start)));
  const priority=v=>v.status==='in_service'?0:v.needs_reassignment?1:v.status==='arrived'?2:3;
  const queue=active.filter(v=>day(v.start,zone)===today||v.status==='in_service'||v.needs_reassignment||v.status==='arrived')
    .sort((a,b)=>priority(a)-priority(b)||Date.parse(a.start)-Date.parse(b.start));
  const remaining=active.filter(v=>day(v.start,zone)===today);
  const done=current.filter(v=>v.status==='completed').length;
  const missed=current.filter(v=>v.status==='no_show').length;
  const scheduled=remaining.length+done+missed;
  const open=offers.filter(o=>o.status==='pending'&&Date.parse(o.expires)>now)
    .sort((a,b)=>Date.parse(a.expires)-Date.parse(b.expires));
  const next=active.filter(v=>day(v.start,zone)>today&&!queue.includes(v)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))[0];
  const byStaff=new Map();
  if(role==='admin')for(const v of [...remaining,...current.filter(x=>x.status==='completed')]){
   const key=v.professional_id;
   if(!key)continue;
   if(!byStaff.has(key))byStaff.set(key,{id:key,name:v.professional||'Profissional',done:0,left:0});
   byStaff.get(key)[v.status==='completed'?'done':'left']++;
  }
  const base={today,queue,done,missed,scheduled,remaining:remaining.length,next,open,byStaff:[...byStaff.values()]};
  if(role!=='professional')return {...base,returns:[]};
  const recent=new Map();
  for(const v of items){
   if(v.status!=='completed'||!v.customer_id||!v.professional_id||!v.id||!Number.isFinite(Date.parse(v.start)))continue;
   const key=JSON.stringify([v.professional_id,v.customer_id]);
   if(!recent.has(key)||Date.parse(v.start)>Date.parse(recent.get(key).start))recent.set(key,v);
  }
  const cancelled=new Set(items.filter(v=>v.status==='cancelled').map(v=>v.id));
  const linked=new Set(offers.filter(o=>o.kind==='return'&&o.source_id&&(
   (o.status==='pending'&&Date.parse(o.expires)>now)||
   (o.status==='accepted'&&!cancelled.has(o.appointment_id))
  )).map(o=>o.source_id));
  const future=new Set(active.map(v=>JSON.stringify([v.professional_id,v.customer_id])));
  const returns=[...recent.entries()].filter(([key,v])=>!linked.has(v.id)&&!future.has(key)).map(([,v])=>v)
    .sort((a,b)=>Date.parse(b.start)-Date.parse(a.start));
  return {...base,returns};
 }
 function salon({items=[],offers=[],management={},role='professional',now=Date.now(),zone='America/Sao_Paulo'}={}){
  const today=day(now,zone),active=items.filter(a=>['confirmed','arrived','in_service'].includes(a.status)),tasks=[];
  const add=(label,count,target,severity='attention')=>{if(count)tasks.push({label,count,target,severity});};
  add(role==='admin'?'Atendimentos precisam de remanejamento':'Atendimentos com remanejamento sinalizado',active.filter(a=>a.needs_reassignment).length,'agenda','urgent');
  add('Horário passou sem início registrado',active.filter(a=>['confirmed','arrived'].includes(a.status)&&!a.needs_reassignment&&Date.parse(a.start)<now-15*60000&&day(a.start,zone)===today).length,'agenda');
  add(clinicLabel('Propostas aguardando resposta do cliente','Propostas aguardando resposta do paciente'),offers.filter(o=>o.status==='pending'&&(!o.expires||Date.parse(o.expires)>now)).length,role==='admin'?'agenda':'proposals');
  add('Concluídos sem regra de repasse registrada',Number(management.unconfigured_count)||0,role==='admin'?'setup':'account');
  const records=management.records||[],known=records.filter(r=>Number.isInteger(r.own_amount_cents));
  return {tasks,today,todayCount:items.filter(a=>day(a.start,zone)===today&&!['cancelled','no_show'].includes(a.status)).length,inService:active.filter(a=>a.status==='in_service').length,average:known.length?known.reduce((n,r)=>n+r.own_amount_cents,0)/known.length/100:null,known:known.length,missing:Number(management.unconfigured_count)||0};
 }
 function taskList(tasks,kind){
  const labels={deliveries:'Ver pedidos',orders:'Ver pedidos',quotes:'Ver orçamentos',inventory:'Conferir estoque',pantry:'Abrir despensa',booking:'Ver orçamentos',stock:'Ver estoque',products:'Revisar produtos',agenda:'Abrir agenda',proposals:'Ver propostas',account:'Minha área',setup:'Configurações'};
  const title=target=>esc(labels[target]||'Ver detalhes');
return '<ul class="manager-tasks">'+(tasks.length?tasks.slice().sort((a,b)=>Number(b.severity==='urgent')-Number(a.severity==='urgent')||b.count-a.count).map(t=>'<li class="manager-task '+esc(t.severity)+'"><span><strong>'+t.count+'</strong> '+esc(t.label)+'</span>'+(kind==='salon'?'<button type="button" class="btn" data-action="page" data-id="'+t.target+'">'+title(t.target)+'</button>':'<button type="button" class="btn" onclick="dashboardJump(\''+t.target+'\')">'+title(t.target)+'</button>')+'</li>').join(''):'<li class="manager-clear">✓ Nenhuma pendência identificada nos dados consultados.</li>')+'</ul>';}
 function productionDesk({workload:w,today}){
  if(!w)return '';
  const metrics=[['Atrasados',w.overdue],['Para hoje',w.due],['Próximos dias',w.upcoming],['Sem data válida',w.unscheduled]];
  return '<section class="production-desk" aria-label="Pedidos em aberto">'+
   '<div><h3>Pedidos em aberto</h3><p>Por data de entrega ou retirada · '+esc(today.split('-').reverse().join('/'))+' · todos os períodos</p></div>'+
   '<div class="production-totals">'+metrics.map(([label,count])=>'<div><strong>'+count+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
   '<button type="button" class="btn" onclick="dashboardJump(\'deliveries\')">Gerenciar pedidos</button></section>';
 }
 function confectioneryView(model){
  const rows=[['Vendas registradas','revenue',money],['Pedidos não cancelados','count',String],['Ticket médio','ticket',money]];
  const table=model.previous?'<div class="manager-table-scroll"><table class="manager-table"><caption>Comparação com os '+model.days+' dias anteriores</caption><thead><tr><th scope="col">Indicador</th><th scope="col">Atual</th><th scope="col">Anterior</th><th scope="col">Variação</th></tr></thead><tbody>'+rows.map(([label,key,format])=>{const d=comparison(model.current[key],model.previous[key]);return '<tr><th scope="row">'+label+'</th><td>'+format(model.current[key])+'</td><td>'+format(model.previous[key])+'</td><td>'+(d===null?'Sem base':(d>0?'+':'')+d.toLocaleString('pt-BR')+'%')+'</td></tr>';}).join('')+'</tbody></table></div>':'<p>Escolha 7, 30 ou 90 dias para comparar períodos de igual duração.</p>';
  return productionDesk(model)+'<section class="manager-insights" aria-label="Resumo gerencial"><div class="manager-section-head"><div><h3>Operação da doçaria</h3><p>Acompanhe o trabalho de hoje e compare as vendas do período. Valores sem entrega, sujeitos à confirmação de pagamento.</p></div><button type="button" class="btn" onclick="exportManagementReport()">↓ Exportar relatório CSV</button></div><div class="manager-columns"><section><h4>O que merece atenção agora</h4>'+taskList(model.tasks,'confectionery')+'</section><section><h4>Evolução do período</h4>'+table+(model.undated?'<p class="manager-note">'+model.undated+' registro(s) sem data válida, fora da comparação.</p>':'')+'<p class="manager-note">Inclui o dia atual e registros locais desta loja. A comparação não prevê o fechamento do período.</p></section></div></section>';
 }
 const clinicLabel=(storeLabel,clinicLabel)=>globalThis.document?.documentElement?.dataset?.businessType==='clinic'?clinicLabel:storeLabel;
 function salonView(model,role){return '<section class="manager-insights" aria-label="Prioridades gerenciais"><div class="manager-section-head"><div><h2>Pendências e repasses</h2><p>Prioridades atuais · valores calculados somente com regras registradas.</p></div><button type="button" class="btn" data-action="management-csv">↓ Exportar relatório CSV</button></div><div class="manager-mini-stats"><div><strong>'+model.todayCount+'</strong><span>Atendimentos de hoje, sem cancelados e faltas</span></div><div><strong>'+model.inService+'</strong><span>Em atendimento</span></div><div><strong>'+(model.average===null?'Sem base':money(model.average))+'</strong><span>'+esc(role==='admin'?clinicLabel('Parcela média do salão por atendimento concluído','Parcela média do consultório por consulta concluída'):'Meu repasse médio por atendimento concluído')+'</span></div></div>'+taskList(model.tasks,'salon')+'<p class="manager-note">Média do período: '+model.known+' atendimento(s) com regra. '+model.missing+' sem regra, fora da média. Não representa valor pago.</p></section>';}
 function csv(rows){
  return '\ufeff'+rows.map(row=>row.map(value=>{let s=String(value??'');if(typeof value==='number'&&Number.isFinite(value))s=value.toLocaleString('pt-BR',{useGrouping:false,maximumFractionDigits:8});if(typeof value==='string'&&/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(';')).join('\r\n');
 }
 function confectioneryReport(model,{shop,dirty=false}={}){
  return csv([['Estabelecimento',shop],['Período',model.days?model.days+' dias':'Todo o histórico'],['Base','Pedidos por data de criação; resultado bruto só de entregas concluídas; não comprova recebimento'],['Configuração local pendente',dirty?'Sim':'Não'],['Pedido','Data de criação','Situação','Produtos (R$)','Custo histórico (R$)','Resultado bruto das entregas (R$)'],...model.currentOrders.map(o=>{const missing=!(o.items||[]).length||o.items.some(i=>F?!F.lineCostKnown(i):i.costRecorded===false||!Number.isFinite(i.cost)||i.cost<0),cost=(o.items||[]).reduce((n,i)=>n+(Number(i.cost)||0)*(Number(i.qty)||0),0);return [o.id,day(o.created),o.status,Number(o.subtotal)||0,missing?'Sem custo histórico':cost,missing||!F?.completed(o)?'Não calculado':(Number(o.subtotal)||0)-cost];})]);
 }
 function salonReport(management,{shop,role}={}){
  const owner=role==='admin';return csv([['Estabelecimento',shop],['Papel',owner?clinicLabel('Dono do salão','Responsável pelo consultório'):'Profissional'],['Período',management.period_days+' dias'],['Base','Somente atendimentos concluídos; estimativa, não comprova pagamento'],['Data de conclusão',clinicLabel('Serviço','Consulta'),...(owner?['Profissional']:[]),owner?clinicLabel('Parcela do salão (R$)','Parcela do consultório (R$)'):'Meu repasse (R$)','Regra registrada'],...(management.records||[]).map(r=>[r.date,r.service,...(owner?[r.professional]:[]),Number.isInteger(r.own_amount_cents)?r.own_amount_cents/100:'Sem regra',r.configured?'Sim':'Não'])]);
 }
 function download(content,filename){if(root.Capacitor?.isNativePlatform?.()){const plugin=root.Capacitor.Plugins?.BeelieveReports;if(!plugin?.save)throw Error('Atualize o aplicativo para salvar relatórios neste aparelho.');return plugin.save({content,filename});}const blob=new Blob([content],{type:'text/csv;charset=utf-8'}),url=root.URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=filename;root.document.body.append(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),1000);}
 const api={workday,day,comparison,confectionery,salon,confectioneryView,salonView,csv,confectioneryReport,salonReport,download};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BeelieveManagement=api;
})(typeof window==='object'?window:globalThis);
