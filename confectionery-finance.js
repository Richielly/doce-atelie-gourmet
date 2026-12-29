/* Financial definitions shared by pricing, dashboard and CSV. Never writes historical records. */
(function(root){
 'use strict';
 const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const completed=o=>['Entregue','Concluído','entregue','completed'].includes(o.status);
 const cancelled=o=>['Cancelado','cancelado','cancelled'].includes(o.status);
 function known(product,field='cost'){
  const flag=field==='inventoryCost'?'inventoryCostConfigured':'costConfigured',n=product?.[field];
  return product?.[flag]!==false&&valid(n)&&(n>0||product?.[flag]===true);
 }
 function pricing(price,cost,{configured=valid(cost)&&cost>0,variableRate=null,variableUnit=null}={}){
  if(!valid(price)||price===0||!valid(cost)||!configured)return {known:false,gross:null,margin:null,markup:null,contribution:null,contributionMargin:null};
  const gross=price-cost,hasVariable=valid(variableRate)&&variableRate<1&&valid(variableUnit),contribution=hasVariable?gross-price*variableRate-variableUnit:null;
  return {known:true,gross,margin:gross/price,markup:cost>0?gross/cost:null,contribution,contributionMargin:contribution===null?null:contribution/price};
 }
 function targetPrice(cost,margin,variableRate=0,variableUnit=0,precision=100){
  if(!valid(cost)||!valid(margin)||!valid(variableRate)||!valid(variableUnit)||margin+variableRate>=1)throw Error('Revise os custos e percentuais: a soma da margem com as taxas precisa ficar abaixo de 100%.');
  const value=Math.ceil(((cost+variableUnit)/(1-margin-variableRate))*precision-1e-8)/precision;if(!Number.isFinite(value))throw Error('O preço calculado excede o limite numérico.');return value;
 }
 function lineCostKnown(i){return i.costRecorded!==false&&valid(i.cost)&&valid(i.qty)&&i.qty>0&&(i.cost>0||i.costRecorded===true);}
 function allocations(o){
  const items=o.items||[],cents=Math.round(o.subtotal*100),unknown=()=>items.map(()=>null);
  if(!valid(o.subtotal)||!Number.isSafeInteger(cents))return unknown();
  if(items.length===1)return [cents];
  if(!items.length||items.some(i=>!valid(i.price)||!valid(i.qty)||i.qty===0))return unknown();
  const weights=items.map(i=>i.price*i.qty),sum=weights.reduce((a,b)=>a+b,0);if(!(sum>0)||!Number.isFinite(sum))return unknown();
  const rows=weights.map((weight,index)=>{const raw=cents*(weight/sum);return {index,value:Math.floor(raw),remainder:raw-Math.floor(raw)};});
  const left=cents-rows.reduce((s,r)=>s+r.value,0);if(left<0||left>rows.length)return unknown();
  const ranked=rows.slice().sort((a,b)=>b.remainder-a.remainder||a.index-b.index);for(let i=0;i<left;i++)ranked[i].value++;
  return rows.map(r=>r.value);
 }
 function orderCost(o){
  const items=o.items||[];if(!items.length||items.some(i=>!lineCostKnown(i)||!valid(i.qty)||i.qty===0))return null;
  return items.reduce((s,i)=>s+i.cost*i.qty,0);
 }
 function summary(orders=[]){
  const validOrders=orders.filter(o=>!cancelled(o)),done=validOrders.filter(completed),open=validOrders.filter(o=>!completed(o));
  const amount=o=>valid(o.subtotal)&&Number.isSafeInteger(Math.round(o.subtotal*100))?o.subtotal:null;
  const missingRevenue=done.filter(o=>amount(o)===null).length,missingCost=done.filter(o=>orderCost(o)===null).length;
  const revenue=done.reduce((s,o)=>s+(amount(o)||0),0),recordedCost=done.reduce((s,o)=>s+(orderCost(o)||0),0);
  const result=missingCost||missingRevenue?null:revenue-recordedCost,groups=new Map();
  for(const o of done){const items=o.items||[],allocated=allocations(o);
   items.forEach((i,index)=>{const key=String(i.id??i.name),g=groups.get(key)||{id:i.id,name:i.name||'Produto',qty:0,revenue:0,cost:0,missing:false,costMissing:false,revenueMissing:false};
    const cents=allocated[index];
    g.qty+=Number(i.qty)||0;g.revenue+=(cents||0)/100;g.cost+=lineCostKnown(i)?i.cost*i.qty:0;g.costMissing=g.costMissing||!lineCostKnown(i);g.revenueMissing=g.revenueMissing||cents===null;g.missing=g.costMissing||g.revenueMissing;groups.set(key,g);
   });
  }
  return {orders:validOrders,done,open,cancelled:orders.filter(cancelled),registered:validOrders.reduce((s,o)=>s+(amount(o)||0),0),revenue,recordedCost,result,margin:result===null||revenue===0?null:result/revenue,ticket:done.length?revenue/done.length:null,openValue:open.reduce((s,o)=>s+(amount(o)||0),0),missingCost,missingRevenue,estimated:done.filter(o=>(o.items||[]).some(i=>i.costSource==='published_estimate')).length,products:[...groups.values()].map(g=>({...g,result:g.missing?null:g.revenue-g.cost,margin:g.missing||!g.revenue?null:(g.revenue-g.cost)/g.revenue})),net:null};
 }
 function unitCostText(n){return Number.isFinite(n)?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:6}):'Não informado';}
 const api={valid,round,known,pricing,targetPrice,lineCostKnown,allocations,orderCost,summary,completed,cancelled,unitCostText};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BeelieveConfectioneryFinance=api;
})(typeof window==='object'?window:globalThis);
