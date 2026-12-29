/* Monthly totals are explicit operations, independent from configuration drafts. */
(()=>{
 'use strict';
 if(window.DOCE_MODE!=='admin')return;
 const fields=[['sales_cents','Vendas e fretes cobrados (R$)'],['cost_cents','Custo dos produtos vendidos (R$)'],['fixed_cents','Despesas fixas (R$)'],['fees_cents','Taxas e comissões (R$)'],['taxes_cents','Impostos (R$)'],['other_cents','Outros gastos (R$)']];
 let active=null;
 const pendingKey=state=>'beelieve-month-pending:'+JSON.stringify([state.key,state.month]);
 function pending(state){try{const p=JSON.parse(localStorage.getItem(pendingKey(state))||'null');return p&&fields.every(([k])=>Number.isSafeInteger(p[k])&&p[k]>=0&&p[k]<=100000000000)?p:null;}catch{return null;}}
 const monthNow=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).slice(0,7);
 function amounts(form){
  const data=new FormData(form),out={};
  for(const [key] of fields){const raw=String(data.get(key)??'').trim(),number=Number(raw),value=Math.round(number*100);if(!/^\d+(?:\.\d{1,2})?$/.test(raw)||!Number.isFinite(number)||number<0||!Number.isSafeInteger(value)||value>100000000000)throw Error('Preencha todos os valores em reais, com até duas casas decimais. Informe 0 quando não houver.');out[key]=value;}
  return out;
 }
 function calculation(data){const expense=fields.slice(2).reduce((s,[key])=>s+data[key],0),net=data.sales_cents-data.cost_cents-expense;return {net,expense,margin:data.sales_cents?net/data.sales_cents:null};}
 window.openMonthClosing=async(month=monthNow())=>{
  const api=window.adminApi;if(!api)return notify('Entre na administração conectada da loja.','error');
  const state={key:api.key(),month,loading:true};active=state;
  showModal('<h2>Fechamento do mês</h2><p role="status">Carregando os dados desta loja…</p>');
  try{const data=await api.request('/finance/months/'+encodeURIComponent(month));if(active!==state||api.key()!==state.key)return;state.data=data;state.loading=false;draw();}
  catch(e){if(active!==state||api.key()!==state.key)return;showModal('<h2>Fechamento do mês</h2><p role="alert">'+esc(e.status===404?'Atualize o servidor para usar o fechamento mensal.':e.message)+'</p><button class="btn" onclick="openMonthClosing(\''+esc(month)+'\')">↻ Tentar carregar novamente</button>');}
 };
 function draw(){
  const {data,month}=active,stored=data.closing,source=data.source;
  const value=key=>stored?stored[key]:(['sales_cents','cost_cents'].includes(key)?source[key]:null);
  const alerts=(data.needs_review?'<p class="note" role="status">As entregas mudaram depois da última conferência. O valor salvo foi preservado: revise os totais e confirme novamente.</p>':'')+(source.undated_count?'<p class="note">'+source.undated_count+' entregas antigas sem data comprovada. Confira os totais do mês nos seus registros; a data de criação não foi usada como entrega.</p>':'')+(source.missing_cost_count?'<p class="note">'+source.missing_cost_count+' entregas deste mês sem custo histórico. Informe o custo consolidado dos produtos vendidos.</p>':'');
  const saved=(stored?'<div class="note"><strong>Última conferência: '+money(stored.net_cents/100)+'</strong> de resultado líquido gerencial · revisão '+data.revision+(data.needs_review?' · precisa de revisão':'')+'</div>':'')+(pending(active)?'<p class="note">Há valores não enviados salvos neste aparelho. <button type="button" class="btn" onclick="recoverMonthClosing()">↶ Recuperar valores para conferir</button></p>':'');
  showModal('<h2>Fechamento do mês</h2><p><strong>'+esc(window.adminApi.name())+'</strong> · confira o que sobrou depois dos gastos.</p><div class="two"><label class="field">Mês<input id="closing-month" type="month" min="2000-01" max="2100-12" value="'+esc(month)+'"></label><button class="btn" onclick="changeClosingMonth()">↻ Abrir mês</button></div>'+saved+alerts+'<p class="muted tiny">Sugestão do sistema: '+source.delivered_count+' entregas no mês, pelo horário de São Paulo'+(source.estimated_count?' · '+source.estimated_count+' com custo estimado na venda':'')+'. Inclui frete cobrado. Confira também vendas de balcão, ajustes e gastos fora do aplicativo. Compras que ficaram no estoque não são custo dos produtos vendidos.</p><form id="month-closing-form" class="stack" oninput="previewMonthClosing()" onsubmit="saveMonthClosing(event)"><fieldset id="closing-fields" style="border:0;padding:0;margin:0;min-width:0"><div class="two">'+fields.map(([key,label])=>'<label class="field">'+label+'<input name="'+key+'" type="number" min="0" max="1000000000" step="0.01" required value="'+(value(key)===null?'':(value(key)/100).toFixed(2))+'" placeholder="Informe 0 se não houver"></label>').join('')+'</div><p class="muted tiny">Fixas: aluguel, salários e administração. Taxas: cartão, plataformas e comissões. Impostos: tributos aplicáveis ao mês. Outros: entregas pagas, perdas, juros e demais gastos. Não repita gastos já incluídos no custo da ficha; retirada de lucro não é despesa.</p><label style="display:flex;gap:8px;align-items:flex-start"><input name="confirmed" type="checkbox" required>Conferi as vendas, o custo e todos os gastos do mês, sem contar o mesmo gasto duas vezes.</label><div id="closing-preview" class="note" role="status">Preencha os gastos para calcular.</div><p id="closing-save-status" role="status"></p><button class="btn primary" type="submit">✓ Conferir e salvar fechamento</button></fieldset></form><p class="muted tiny">Resultado gerencial sobre as vendas informadas. Não representa saldo bancário. Salvar envia agora somente o fechamento deste mês e desta loja.</p>');
  previewMonthClosing();
 }
 window.recoverMonthClosing=()=>{const p=active&&pending(active),form=document.getElementById('month-closing-form');if(!p||!form||active.saving)return;for(const [key] of fields)form.elements[key].value=(p[key]/100).toFixed(2);form.elements.confirmed.checked=false;previewMonthClosing();document.getElementById('closing-save-status').textContent='Valores recuperados somente nesta tela. Confira os totais antes de confirmar um novo envio.';};
 window.previewMonthClosing=()=>{
  const form=document.getElementById('month-closing-form'),host=document.getElementById('closing-preview');if(!form||!host)return;
  try{const d=amounts(form),c=calculation(d);host.textContent=(c.net<0?'Prejuízo líquido gerencial: ':'Lucro líquido gerencial: ')+money(c.net/100)+' · Gastos além dos produtos: '+money(c.expense/100)+' · Resultado ÷ vendas: '+(c.margin===null?'não calculado (sem vendas)':(c.margin*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%')+'.';}
  catch(e){host.textContent=e.message;}
 };
 window.changeClosingMonth=()=>{
  if(active?.saving)return;
  const month=document.getElementById('closing-month')?.value;if(!/^\d{4}-\d{2}$/.test(month||''))return notify('Escolha um mês válido.','error');
  const form=document.getElementById('month-closing-form');
  if(form&&Array.from(form.elements).some(el=>el.type==='checkbox'?el.checked:el.value!==el.defaultValue)){
   return showConfirm('Reabrir fechamento?', 'Os valores ainda não salvos desta tela serão descartados.',()=>openMonthClosing(month),'Reabrir mês');
  }
  void openMonthClosing(month);
 };
 window.saveMonthClosing=event=>{
  event.preventDefault();const state=active,api=window.adminApi,form=event.target;if(!state||state.saving||api.key()!==state.key)return;
  let body;try{body={...amounts(form),revision:state.data.revision,source_hash:state.data.source.source_hash,confirmed:new FormData(form).has('confirmed')};if(!body.confirmed)throw Error('Confirme a conferência dos valores.');}catch(e){return notify(e.message,'error');}
  const computed=calculation(body);
  // Keep the form mounted during the confirmation: failure must preserve every input.
  const approval=document.createElement('div');approval.setAttribute('role','group');approval.setAttribute('aria-label','Confirmar fechamento');approval.className='note';
  approval.innerHTML='<p><strong>Salvar '+esc(state.month)+' em '+esc(api.name())+'?</strong></p><p>Vendas: '+money(body.sales_cents/100)+' · Custo: '+money(body.cost_cents/100)+' · Demais gastos: '+money(computed.expense/100)+' · Resultado: '+money(computed.net/100)+'.</p><button type="button" class="btn primary" data-closing-confirm>Confirmar envio agora</button> <button type="button" class="btn" data-closing-cancel>Continuar conferindo</button>';
  document.getElementById('closing-approval')?.remove();approval.id='closing-approval';form.append(approval);
  document.getElementById('closing-fields').disabled=true;
  approval.querySelector('[data-closing-cancel]').onclick=()=>{document.getElementById('closing-fields').disabled=false;approval.remove();};
  approval.querySelector('[data-closing-confirm]').onclick=async()=>{
   if(state.saving||active!==state||api.key()!==state.key)return;
   state.saving=true;approval.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{localStorage.setItem(pendingKey(state),JSON.stringify(body));}catch{}
   try{const data=await api.request('/finance/months/'+encodeURIComponent(state.month),'PUT',body);if(active!==state||api.key()!==state.key)return;try{localStorage.removeItem(pendingKey(state));}catch{}state.data=data;draw();document.getElementById('closing-save-status').textContent='Fechamento salvo no servidor. Disponível nos outros aparelhos desta loja ao abrir o mês.';}
   catch(e){if(active!==state||api.key()!==state.key)return;let saved=false;try{localStorage.setItem(pendingKey(state),JSON.stringify(body));saved=true;}catch{}document.getElementById('closing-fields').disabled=false;approval.remove();document.getElementById('closing-save-status').textContent=e.message+(saved?' Os valores foram guardados neste aparelho para recuperação manual.':' Os valores continuam nesta tela; não foi possível guardá-los no aparelho.')+' Nada será reenviado automaticamente; confira antes de tentar novamente.';}
   finally{state.saving=false;}
  };
  approval.querySelector('[data-closing-confirm]').focus();
 };
})();
