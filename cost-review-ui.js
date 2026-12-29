/* Explicit pricing simulation and current-stock valuation. Historical sales are never edited. */
(()=>{
 if(window.DOCE_MODE!=='admin')return;
 const F=window.BeelieveConfectioneryFinance;
 const pct=n=>n===null?'Não calculada':(n*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
 window.openCostReview=id=>{
  const p=db.products.find(p=>p.id===id);if(!p)return;
  const basis=p.priceBasis==='cento'?100:1;
  showModal('<h2>Revisar custo e preço · '+esc(p.name)+'</h2><p class="note">O preço cadastrado é '+displayPrice(p)+'. Custo e cálculos abaixo são sempre por unidade. Esta simulação não altera vendas passadas.</p><form id="cost-review-form" class="stack" data-product="'+id+'" oninput="reviewCostPreview()" onsubmit="applyReviewedPrice(event)"><label class="field">Custo variável por unidade (R$)<input name="unitCost" type="number" min="0" step="0.000001" required value=""><small>Informe ingredientes, embalagem e custos que variam com a venda. Retire qualquer custo fixo rateado da ficha. O valor serve à simulação e não altera a ficha.</small></label><div class="two"><label class="field">Taxas e impostos variáveis sobre a venda (%)<input name="variableRate" type="number" min="0" max="99.99" step="0.01" required placeholder="Informe 0 se não houver"></label><label class="field">Outros gastos variáveis por unidade (R$)<input name="variableUnit" type="number" min="0" step="0.000001" required placeholder="Informe 0 se não houver"></label></div><label class="field">Margem de contribuição desejada (%)<input name="target" type="number" min="0" max="99.99" step="0.01" required placeholder="Escolha sua meta"></label><div id="cost-review-preview" class="note" role="status">Preencha os dados para calcular. A margem de contribuição ainda precisa cobrir despesas fixas e lucro.</div><button class="btn primary">Conferir novo preço '+(basis===100?'do cento':'unitário')+'</button></form><hr><h3>Custo do estoque disponível</h3><p>'+p.stock+' unidades · custo médio atual: '+(F.known(p,'inventoryCost')?F.unitCostText(p.inventoryCost):'não determinado')+'. Atualizar este custo reavalia só o saldo atual, sem mudar o custo registrado nas vendas.</p><form class="stack" onsubmit="reviewInventoryCost(event,'+id+')"><label class="field">Custo unitário conferido do saldo atual (R$)<input name="inventoryCost" type="number" min="0" step="0.000001" required value="'+(F.known(p,'inventoryCost')?p.inventoryCost:'')+'"></label><button class="btn">Conferir custo do saldo atual</button></form>');
 };
 function simulate(form){
  const data=new FormData(form),get=k=>String(data.get(k)??'').trim(),fields=['unitCost','variableRate','variableUnit','target'];
  if(fields.some(k=>get(k)===''))throw Error('Preencha custos, taxas e meta; informe zero somente quando não houver esse gasto.');
  const cost=Number(get('unitCost')),rate=Number(get('variableRate'))/100,extra=Number(get('variableUnit')),target=Number(get('target'))/100;
  const p=db.products.find(p=>p.id===Number(form.dataset.product)),basis=p?.priceBasis==='cento'?100:1,raw=F.targetPrice(cost,target,rate,extra,100*basis);
  // Round in the displayed sale basis, keeping the per-unit value canonical.
  const displayed=Math.ceil(raw*basis*100-1e-8)/100,unit=displayed/basis;
  return {p,unit,displayed,basis,current:F.pricing(p.price,cost,{configured:true,variableRate:rate,variableUnit:extra}),next:F.pricing(unit,cost,{configured:true,variableRate:rate,variableUnit:extra})};
 }
 window.reviewCostPreview=()=>{
  const form=document.getElementById('cost-review-form'),host=document.getElementById('cost-review-preview');if(!form||!host)return;
  try{const s=simulate(form);host.textContent='Preço calculado: '+money(s.displayed)+(s.basis===100?' / cento':' / unidade')+' · Contribuição atual/un.: '+F.unitCostText(s.current.contribution)+' · Margem de contribuição atual: '+pct(s.current.contributionMargin)+' · Margem no preço calculado: '+pct(s.next.contributionMargin)+'. Despesas fixas não foram descontadas.';}
  catch(error){host.textContent=error.message;}
 };
 window.applyReviewedPrice=event=>{
  event.preventDefault();try{const s=simulate(event.target);if(!(s.unit>0))throw Error('Defina um preço positivo; custo zero não determina um preço de venda.');
   showConfirm('Alterar preço no rascunho?',s.p.name+' · atual: '+displayPrice(s.p)+' · calculado: '+money(s.displayed)+(s.basis===100?' / cento':' / unidade'),()=>{s.p.price=s.unit;save();closeModal();render();notify('Preço salvo no rascunho. Use Enviar alterações para publicar.');},'Salvar preço no rascunho','Somente o preço será alterado. A simulação não muda a ficha técnica nem comprova lucro líquido.');
  }catch(error){notify(error.message,'error');}
 };
 window.reviewInventoryCost=(event,id)=>{
  event.preventDefault();const p=db.products.find(p=>p.id===id),raw=String(new FormData(event.target).get('inventoryCost')??'').trim(),cost=Number(raw);
  if(!p||raw===''||!F.valid(cost))return notify('Informe o custo unitário do saldo disponível.','error');
  showConfirm('Atualizar custo do estoque atual?',p.name+' · '+p.stock+' unidades · custo/un.: '+F.unitCostText(cost)+' · valor do saldo: '+money(p.stock*cost),()=>{p.inventoryCost=cost;p.inventoryCostConfigured=true;save();closeModal();render();},'Confirmar custo do saldo','Esta operação será enviada agora. Vendas anteriores preservam seus custos.');
 };
})();
