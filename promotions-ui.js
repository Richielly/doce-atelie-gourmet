/* Shelf promotions, shared by the confectionery and the salon.
   Customer side: the frame drawn on the product photo or service card.
   Owner side: create, schedule, end and review promotions, with an optional promotional price
   (a percentage off the original or a direct value per item). A promotion is operation: it is sent only
   from the confirmation dialog and is valid at once. A failed save stays in the open form and goes
   again only by the owner's own action; opening, refreshing or reconnecting never sends anything. */
(function(root){
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const FRAMES={ribbon:['Faixa','Borda cheia com faixa no canto'],neon:['Neon','Brilho em volta, estilo Black Friday'],seal:['Selo','Borda tracejada com selo redondo']};
 const EFFECTS={static:['Fixo','Sem movimento'],pulse:['Pulsante','A moldura pulsa devagar'],shine:['Brilho','Um reflexo passa pela imagem']};
 const COLORS=[['#111111','Preto'],['#f5c518','Dourado'],['#c62828','Vermelho'],['#e65100','Laranja'],['#1565c0','Azul'],['#2e7d32','Verde'],['#8e24aa','Roxo'],['#d81b60','Rosa']];
 const validColor=c=>/^#[0-9a-f]{6}$/i.test(c||'');
 const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 // "12,50" or "12.50" typed by the owner -> 1250; anything else is not a price.
 function parseCents(text){const t=String(text??'').trim().replace(/\s|R\$/g,'');if(!/^\d{1,7}([.,]\d{1,2})?$/.test(t))return null;return Math.round(Number(t.replace(',','.'))*100);}
 const centsText=c=>Number.isInteger(c)?(c/100).toFixed(2).replace('.',','):'';
 // Same rounding as the server: half a cent goes up.
 const percentOff=(original,percent)=>Math.floor((original*(100-percent)+50)/100);
 function promoCents(f,kind,item){
  if(!Number.isInteger(item.price_cents)||item.price_cents<=0)return null;
  const value=f.discount_mode==='percent'?(Number.isInteger(f.discount_percent)?percentOff(item.price_cents,f.discount_percent):null):f.discount_mode==='fixed'?f.prices?.[kind]?.[item.id]:null;
  return Number.isInteger(value)&&value>0&&value<item.price_cents?value:null;
 }
 // Black or white text, whichever reads better over the chosen colour.
 function ink(color){
  const n=parseInt(color.slice(1),16),lin=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;};
  return .2126*lin(n>>16)+.7152*lin(n>>8&255)+.0722*lin(n&255)>.4?'#111111':'#ffffff';
 }
 function normal(p){
  if(!p||typeof p!=='object')return null;
  return {frame:FRAMES[p.frame]?p.frame:'ribbon',effect:EFFECTS[p.effect]?p.effect:'static',color:validColor(p.color)?p.color.toLowerCase():'#111111',label:String(p.label||'Promoção').slice(0,24),name:String(p.name||''),ends_at:p.ends_at||''};
 }
 /* Pieces to decorate an existing element: extra classes, inline variables and the badge to place inside it.
    `card` is for cards without a photo (salon services). */
 function frame(promotion,card=false){
  const p=normal(promotion);if(!p)return {cls:'',style:'',badge:''};
  return {cls:` promo promo-${p.frame} promo-fx-${p.effect}${card?' promo-card':''}`,style:`--promo:${p.color};--promo-ink:${ink(p.color)}`,badge:`<span class="promo-badge" aria-label="Em promoção: ${esc(p.label)}">${esc(p.label)}</span>`};
 }
 const CSS=`.promo{position:relative;overflow:hidden;isolation:isolate}
.promo::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:1;border:4px solid var(--promo)}
.promo-badge{position:absolute;z-index:2;pointer-events:none;background:var(--promo);color:var(--promo-ink);font:800 11px/1.15 system-ui,sans-serif;letter-spacing:.03em;text-transform:uppercase;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.promo-ribbon .promo-badge{top:14px;left:-34px;width:132px;padding:5px 30px;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.28)}
.promo-neon::before{border-width:3px;box-shadow:inset 0 0 0 2px #111,inset 0 0 18px var(--promo),0 0 14px var(--promo)}
.promo-neon{box-shadow:0 0 0 1px #111,0 0 16px var(--promo)}
.promo-neon .promo-badge{left:50%;bottom:10px;transform:translateX(-50%);max-width:86%;padding:5px 12px;border-radius:999px;background:#111;color:var(--promo);border:1.5px solid var(--promo);box-shadow:0 0 10px var(--promo);text-shadow:0 0 6px var(--promo)}
.promo-seal::before{border-style:dashed;border-width:3px}
.promo-seal .promo-badge{top:8px;right:8px;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;white-space:normal;font-size:9px;letter-spacing:0;padding:2px;transform:rotate(12deg);box-shadow:0 0 0 3px var(--promo-ink),0 0 0 5px var(--promo),0 3px 8px rgba(0,0,0,.3)}
.promo-card.promo-ribbon .promo-badge{left:auto;right:-34px;transform:rotate(45deg)}
.promo-card.promo-neon .promo-badge{left:auto;right:12px;bottom:auto;top:12px;transform:none;max-width:60%}
.promo-card.promo-seal h3{padding-right:68px}
.promo-fx-shine::after{content:'';position:absolute;z-index:1;top:-20%;bottom:-20%;left:-60%;width:38%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.75),transparent);transform:skewX(-18deg);animation:promo-shine 3.2s ease-in-out infinite}
.promo-fx-pulse::before{animation:promo-pulse 1.6s ease-in-out infinite}
.promo-fx-pulse .promo-badge{animation:promo-beat 1.6s ease-in-out infinite}
@keyframes promo-shine{0%,55%{left:-60%}100%{left:130%}}
@keyframes promo-pulse{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes promo-beat{0%,100%{filter:brightness(1)}50%{filter:brightness(1.25)}}
@media(prefers-reduced-motion:reduce){.promo-fx-shine::after{display:none}.promo-fx-pulse::before,.promo-fx-pulse .promo-badge{animation:none}}
.promo-ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-4px;margin-right:6px;flex:none}
.promo-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.promo-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.promo-tabs button{border:1px solid var(--line,#e9dfc8);background:#fff;color:inherit;border-radius:999px;padding:8px 14px;font-weight:600}
.promo-tabs button[aria-pressed=true]{background:var(--p,#805b10);border-color:var(--p,#805b10);color:#fff}
.promo-items{display:grid;gap:6px;max-height:260px;overflow:auto;border:1px solid var(--line,#e9dfc8);border-radius:12px;padding:8px}
.promo-check{display:flex;align-items:flex-start;gap:10px;cursor:pointer;padding:4px}
.promo-check input{width:20px;height:20px;flex:none;margin-top:1px}
.promo-check small{display:block;color:var(--muted,#666b60)}
.promo-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;border-bottom:1px solid var(--line,#e9dfc8);padding-bottom:4px}
.promo-row:last-child{border-bottom:0}
.promo-row .promo-check{flex:1 1 180px;min-width:0}
.promo-price{display:none;align-items:center;gap:6px;font-weight:700;white-space:nowrap}
.promo-row:has(input[type=checkbox]:checked) .promo-price{display:flex}
.promo-price input{width:96px;padding:8px;border:1px solid var(--line,#d9cfd6);border-radius:10px;font:inherit}
.promo-was{text-decoration:line-through;color:var(--muted,#666b60);font-weight:500;font-size:.82em;margin-right:6px;white-space:nowrap}
.promo-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.promo-option{display:grid;gap:6px;justify-items:center;text-align:center;border:2px solid var(--line,#e9dfc8);border-radius:14px;padding:8px;cursor:pointer;background:#fff}
.promo-option:has(input:checked){border-color:var(--p,#805b10);box-shadow:0 0 0 2px var(--p,#805b10) inset}
.promo-option input{position:absolute;opacity:0;pointer-events:none}
.promo-option small{color:var(--muted,#666b60);font-size:11px;line-height:1.3}
.promo-sample{width:100%;max-width:150px;aspect-ratio:1.12;border-radius:16px;background:linear-gradient(135deg,#f6e4ea,#fff7f0);display:grid;place-items:center;font-size:34px}
.promo-sample.promo-neon .promo-badge{font-size:9px;padding:3px 7px;max-width:94%;letter-spacing:0}
.promo-colors{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.promo-colors button{width:34px;height:34px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #bbb;padding:0}
.promo-colors button[aria-pressed=true]{box-shadow:0 0 0 3px var(--p,#805b10)}
.promo-colors input[type=color]{width:44px;height:38px;padding:0;border:1px solid #bbb;border-radius:8px;background:#fff}
.promo-history{margin:6px 0 0;padding-left:18px;display:grid;gap:4px;font-size:13px}
.promo-mini{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;text-transform:uppercase;background:var(--promo);color:var(--promo-ink)}
.promo-start{display:grid;gap:8px}
[data-promo-start][hidden]{display:none!important}`;
 function style(){if(typeof document==='undefined'||document.getElementById('elume-promo-style'))return;const s=document.createElement('style');s.id='elume-promo-style';s.textContent=CSS;document.head.append(s);}

 // ---- Owner screens ----
 const ICONS={plus:'M12 5v14M5 12h14',back:'M15 6l-6 6 6 6',edit:'M4 20h4L19 9l-4-4L4 16ZM13 7l4 4',stop:'M6 6h12v12H6Z',save:'M5 4h11l3 3v13H5ZM8 4v5h7V4M8 20v-6h8v6',refresh:'M20 7v5h-5M4 17v-5h5M6 8a7 7 0 0 1 12-1l2 2M4 15l2 2a7 7 0 0 0 12-1',copy:'M9 9h11v11H9ZM5 15H4V4h11v1'};
 const icon=name=>`<svg class="promo-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
 const action=(label,name,act,id='',primary=false)=>`<button type="button" class="btn${primary?' primary':''}" data-promo="${act}" data-id="${esc(id)}">${icon(name)}<span>${esc(label)}</span></button>`;
 const when=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});};
 // datetime-local works in the device's own time zone; the server receives an absolute instant.
 const pad=n=>String(n).padStart(2,'0');
 const toLocal=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;};
 const toIso=v=>{const d=new Date(v);return v&&!Number.isNaN(d.getTime())?d.toISOString():null;};
 const STATUS={active:'Ativa',upcoming:'Agendada',expired:'Encerrada',cancelled:'Cancelada'};
 const TABS=[['active','Ativas'],['upcoming','Próximas'],['expired','Encerradas']];
 function itemNames(data,p){
  const name=(list,id)=>list.find(x=>x.id===id)?.name||'Item removido';
  return [...p.product_ids.map(id=>name(data.products,id)),...p.service_ids.map(id=>name(data.services,id))];
 }
 function card(data,p){
  const f=frame(p),names=itemNames(data,p),auto=(p.activated_items?.products?.length||0)+(p.activated_items?.services?.length||0);
  const period=p.status==='upcoming'?`Começa em ${when(p.starts_at)} · termina em ${when(p.ends_at)}`:p.status==='active'?`Começou em ${when(p.starts_at)} · termina em ${when(p.ends_at)}`:`De ${when(p.starts_at)} até ${when(p.ends_at)}`;
  return `<article class="panel stack" data-promotion-id="${esc(p.id)}"><div class="row"><b>${esc(p.name)}</b><span class="pill">${STATUS[p.status]||p.status}</span></div>
   <p><span class="promo-mini" style="${f.style}">${esc(p.label)}</span> <span class="tiny muted">Moldura ${FRAMES[p.frame]?.[0]||p.frame} · destaque ${(EFFECTS[p.effect]?.[0]||p.effect).toLowerCase()}</span></p>
   <p class="tiny muted">${esc(period)}</p>
   <p><b>${p.discount_mode==='percent'?p.discount_percent+'% de desconto sobre o preço original':p.discount_mode==='fixed'?'Preço promocional definido por item':'Só destaque, sem desconto'}</b></p>
   <p>${names.length} ${names.length===1?'item':'itens'}: ${esc(names.slice(0,6).join(', '))}${names.length>6?' e mais '+(names.length-6):''}</p>
   ${auto?`<p class="tiny muted">${auto===1?'1 item que estava inativo foi ativado':auto+' itens que estavam inativos foram ativados'} pela promoção.</p>`:''}
   <details><summary>Histórico</summary><ol class="promo-history">${(p.history||[]).map(h=>`<li>${esc(when(h.at))} · ${esc(h.event)}</li>`).join('')||'<li>Sem registros.</li>'}</ol></details>
   <div class="promo-actions">${['active','upcoming'].includes(p.status)?action('Editar','edit','edit',p.id)+action(p.status==='active'?'Encerrar agora':'Cancelar agendamento','stop','end',p.id):action('Repetir promoção','copy','copy',p.id)}</div></article>`;
 }
 function home(s){
  const d=s.data,list=d[s.tab]||[];
  const empty={active:'Nenhuma promoção valendo agora.',upcoming:'Nenhuma promoção agendada.',expired:'Nenhuma promoção encerrada ainda. O histórico aparece aqui.'}[s.tab];
  return `<div class="section"><h2>Promoções</h2>${action('Atualizar','refresh','reload')}</div>
   <div class="panel stack"><p>Destaque produtos${['clinic','salon'].includes(d.business_type)?' e serviços':''} na vitrine com uma moldura de promoção por um período. Você pode ter várias promoções ao mesmo tempo e deixar outras agendadas.</p><p class="tiny muted">Você pode só destacar ou dar um preço promocional ("de/por"), que vale só no período. O estoque não muda. Ao confirmar, a promoção é enviada na hora.</p>${action('Nova promoção','plus','new','',true)}</div>
   <div class="promo-tabs" role="group" aria-label="Filtrar promoções">${TABS.map(([id,label])=>`<button type="button" data-promo="tab" data-id="${id}" aria-pressed="${s.tab===id}">${label} (${(d[id]||[]).length})</button>`).join('')}</div>
   ${list.map(p=>card(d,p)).join('')||`<div class="empty">${empty}</div>`}`;
 }
 const basisText=x=>x.price_basis==='cento'?' / cento':'';
 function checks(title,kind,list,chosen,f){
  if(!list.length)return '';
  const name=kind==='products'?'product_ids':'service_ids';
  return `<div class="field"><span>${title}</span><div class="promo-items">${list.map(x=>{
   const own=x.professional_price,priced=Number.isInteger(x.price_cents)&&x.price_cents>0,value=promoCents(f,kind,x);
   const price=f.discount_mode==='fixed'&&priced?`<label class="promo-price">por R$ <input name="price:${kind}:${esc(x.id)}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(centsText(f.prices?.[kind]?.[x.id]))}" aria-label="Preço promocional de ${esc(x.name)}"></label>`:f.discount_mode==='percent'&&value!==null?`<span class="promo-price">por ${brl(value)}${basisText(x)}</span>`:'';
   return `<div class="promo-row"><label class="promo-check"><input type="checkbox" name="${name}" value="${esc(x.id)}" ${chosen.includes(x.id)?'checked':''}><span>${esc(x.name)}${priced?`<small>Preço atual: ${brl(x.price_cents)}${basisText(x)}</small>`:''}${x.enabled?'':'<small>Inativo: será ativado automaticamente quando a promoção começar.</small>'}${own&&f.discount_mode!=='none'?'<small>Quando o profissional define o preço, vale o preço dele: aqui só a moldura aparece.</small>':''}</span></label>${price}</div>`;}).join('')}</div></div>`;
 }
 function sample(f,p){const x=frame({...p,...f});return `<span class="promo-sample${x.cls}" style="${x.style}">🎁${x.badge}</span>`;}
 function form(s){
  const f=s.form,d=s.data,running=f.status==='active',salon=['clinic','salon'].includes(d.business_type);
  const none=!d.products.length&&!d.services.length;
  if(none)return `<div class="panel stack"><h2>Nova promoção</h2><p>Cadastre e publique ao menos um ${salon?'serviço ou produto':'produto'} antes de criar uma promoção.</p>${action('Voltar','back','home')}</div>`;
  return `<form class="panel stack" data-promo-form><h2>${f.id&&!f.fresh?'Editar promoção':'Nova promoção'}</h2>
   <label class="field">Nome da promoção<input name="name" required minlength="2" maxlength="80" value="${esc(f.name)}" placeholder="Ex.: Black Friday"></label>
   <label class="field">Texto no selo<input name="label" required maxlength="24" value="${esc(f.label)}" placeholder="Ex.: Promoção"><small>Aparece sobre a moldura. Até 24 letras.</small></label>
   ${running?`<p class="note">Promoção em andamento desde ${esc(when(f.starts_at))}. O início não muda.</p>`:`<fieldset class="field promo-start"><legend>Início</legend>
    <label class="promo-check"><input type="radio" name="start" value="now" ${f.start_now?'checked':''}><span>Começar agora<small>Vale assim que você confirmar.</small></span></label>
    <label class="promo-check"><input type="radio" name="start" value="later" ${f.start_now?'':'checked'}><span>Agendar início</span></label>
    <label class="field" ${f.start_now?'hidden':''} data-promo-start>Data e hora de início<input name="starts_at" type="datetime-local" value="${esc(f.starts_local)}"></label></fieldset>`}
   <label class="field">Data e hora de término<input name="ends_at" type="datetime-local" required value="${esc(f.ends_local)}"><small>Depois desse momento a moldura some sozinha e a promoção vai para Encerradas.</small></label>
   <fieldset class="field promo-start"><legend>Preço na promoção</legend>
    <label class="promo-check"><input type="radio" name="discount" value="none" ${f.discount_mode==='none'?'checked':''}><span>Só destacar<small>Mantém o preço atual.</small></span></label>
    <label class="promo-check"><input type="radio" name="discount" value="percent" ${f.discount_mode==='percent'?'checked':''}><span>Desconto em porcentagem<small>Calculado sobre o preço original de cada item.</small></span></label>
    <label class="field" ${f.discount_mode==='percent'?'':'hidden'} data-promo-start>Desconto (%)<input name="discount_percent" type="number" inputmode="numeric" min="1" max="90" step="1" value="${esc(f.discount_percent??'')}"></label>
    <label class="promo-check"><input type="radio" name="discount" value="fixed" ${f.discount_mode==='fixed'?'checked':''}><span>Informar o valor promocional<small>Você digita o preço "por" de cada item escolhido.</small></span></label>
    <small>O cliente vê "de ... por ..." e paga o valor promocional só enquanto a promoção vale. Depois do término o preço original volta sozinho.</small></fieldset>
   ${checks('Produtos na promoção','products',d.products,f.product_ids,f)}${checks('Serviços na promoção','services',d.services,f.service_ids,f)}
   <p class="tiny muted">Só aparecem itens já publicados. Item novo: publique com Enviar alterações e toque em Atualizar.</p>
   <div class="field"><span>Moldura</span><div class="promo-options">${Object.entries(FRAMES).map(([id,[label,hint]])=>`<label class="promo-option"><input type="radio" name="frame" value="${id}" ${f.frame===id?'checked':''}>${sample({frame:id},f)}<b>${label}</b><small>${hint}</small></label>`).join('')}</div></div>
   <div class="field"><span>Cor da moldura</span><div class="promo-colors">${COLORS.map(([c,label])=>`<button type="button" data-promo="color" data-id="${c}" style="background:${c}" title="${label}" aria-label="${label}" aria-pressed="${f.color===c}"></button>`).join('')}<label class="tiny">Outra cor <input type="color" name="color" value="${esc(f.color)}" aria-label="Escolher outra cor"></label></div></div>
   <div class="field"><span>Modo de destaque</span><div class="promo-options">${Object.entries(EFFECTS).map(([id,[label,hint]])=>`<label class="promo-option"><input type="radio" name="effect" value="${id}" ${f.effect===id?'checked':''}>${sample({effect:id},f)}<b>${label}</b><small>${hint}</small></label>`).join('')}</div></div>
   <div class="promo-actions"><button type="submit" class="btn primary">${icon('save')}<span>${running?'Salvar alterações':'Salvar promoção'}</span></button>${action('Voltar','back','home')}</div></form>`;
 }
 function blank(){
  const end=new Date();end.setDate(end.getDate()+7);end.setHours(23,59,0,0);
  const start=new Date();start.setDate(start.getDate()+1);start.setHours(8,0,0,0);
  return {id:crypto.randomUUID(),fresh:true,name:'',label:'Promoção',start_now:true,starts_local:toLocal(start),ends_local:toLocal(end),product_ids:[],service_ids:[],frame:'ribbon',color:'#111111',effect:'static',discount_mode:'none',discount_percent:10,prices:{products:{},services:{}}};
 }
 function read(el,f){
  const v=new FormData(el),prices={products:{...(f.prices?.products||{})},services:{...(f.prices?.services||{})}};
  // Values typed for items that are unchecked now are kept, in case the owner checks them again.
  for(const [key,value] of v.entries()){const m=/^price:(products|services):(.+)$/.exec(key);if(!m)continue;const cents=parseCents(value);if(cents===null)delete prices[m[1]][m[2]];else prices[m[1]][m[2]]=cents;}
  const percent=Number(v.get('discount_percent')),mode=String(v.get('discount')||f.discount_mode||'none');
  return {...f,discount_mode:['none','percent','fixed'].includes(mode)?mode:'none',discount_percent:Number.isInteger(percent)&&percent>0?percent:(v.has('discount_percent')?null:f.discount_percent),prices,name:String(v.get('name')||''),label:String(v.get('label')||''),start_now:f.status==='active'?false:v.get('start')==='now',starts_local:String(v.get('starts_at')||f.starts_local||''),ends_local:String(v.get('ends_at')||''),
   product_ids:v.getAll('product_ids').map(String),service_ids:v.getAll('service_ids').map(String),frame:String(v.get('frame')||f.frame),color:validColor(v.get('color'))?String(v.get('color')).toLowerCase():f.color,effect:String(v.get('effect')||f.effect)};
 }
 function payload(f){
  const chosen=(kind,ids)=>Object.fromEntries(ids.filter(id=>Number.isInteger(f.prices?.[kind]?.[id])).map(id=>[id,f.prices[kind][id]]));
  const discount=f.discount_mode==='percent'?{discount_mode:'percent',discount_percent:f.discount_percent,prices:{}}:f.discount_mode==='fixed'?{discount_mode:'fixed',discount_percent:null,prices:{products:chosen('products',f.product_ids),services:chosen('services',f.service_ids)}}:{discount_mode:'none',discount_percent:null,prices:{}};
  return {...discount,id:f.id,name:f.name.trim(),label:f.label.trim()||'Promoção',product_ids:f.product_ids,service_ids:f.service_ids,start_now:!!f.start_now,starts_at:f.start_now?null:toIso(f.starts_local),ends_at:toIso(f.ends_local),frame:f.frame,color:f.color,effect:f.effect};
 }
 // What the owner must fix before the confirmation dialog; empty when the form can be sent.
 function problem(f,at=Date.now(),data=null){
  if(f.name.trim().length<2)return 'Informe o nome da promoção.';
  if(!f.product_ids.length&&!f.service_ids.length)return 'Escolha ao menos um item para a promoção.';
  if(f.discount_mode==='percent'&&!(Number.isInteger(f.discount_percent)&&f.discount_percent>=1&&f.discount_percent<=90))return 'Informe o desconto em porcentagem, de 1 a 90.';
  if(f.discount_mode==='fixed'&&data)for(const [kind,ids,list] of [['products',f.product_ids,data.products],['services',f.service_ids,data.services]])for(const id of ids){
   const item=list.find(x=>x.id===id),value=f.prices?.[kind]?.[id];if(!item)continue;
   if(!Number.isInteger(value)||value<1)return 'Informe o preço promocional de '+item.name+'.';
   if(value>=item.price_cents)return 'O preço promocional de '+item.name+' precisa ser menor que o preço atual ('+brl(item.price_cents)+').';
  }
  const end=Date.parse(f.ends_local),start=f.status==='active'?Date.parse(f.starts_at):f.start_now?at:Date.parse(f.starts_local);
  if(Number.isNaN(end))return 'Informe a data e hora de término.';
  if(Number.isNaN(start))return 'Informe a data e hora de início ou escolha Começar agora.';
  if(end<=at)return 'O término precisa estar no futuro.';
  if(end<=start)return 'O término precisa ser depois do início.';
  if(f.status!=='active'&&!f.start_now&&start<=at)return 'O início agendado já passou. Escolha Começar agora ou outra data.';
  return '';
 }
 function confirmDialog(title,lines,label){return new Promise(resolve=>{const d=document.createElement('dialog');d.className='plan-dialog action-confirm';d.setAttribute('aria-label',title);d.innerHTML=`<h2>${esc(title)}</h2>${lines.map(l=>`<p>${esc(l)}</p>`).join('')}<div class="promo-actions"><button type="button" class="btn primary" data-yes>${esc(label)}</button><button type="button" class="btn" data-no>Voltar</button></div>`;let done=false;const finish=answer=>{if(done)return;done=true;if(d.open)d.close();d.remove();resolve(answer);};d.querySelector('[data-yes]').onclick=()=>finish(true);d.querySelector('[data-no]').onclick=()=>finish(false);d.addEventListener('close',()=>finish(false));document.body.append(d);d.showModal();});}
 const states=new Map();
 async function mount(el,ctx){
  if(!el)return;style();
  let s=states.get(ctx.key);
  if(!s){s={view:'loading',tab:'active',data:null,form:null,error:''};states.set(ctx.key,s);}
  s.el=el; // The page may redraw during a request: results go to the container on screen now.
  const paint=()=>{if(!s.el.isConnected)return;
   s.el.innerHTML=s.view==='error'?`<div class="panel stack"><p>${esc(s.error)}</p>${action('Tentar novamente','refresh','reload')}</div>`:s.view==='loading'?'<div class="panel" aria-busy="true">Carregando promoções…</div>':s.view==='form'?form(s):home(s);};
  const fail=e=>ctx.notify(e.message||'Não foi possível concluir.',true);
  async function load(){
   try{s.data=await ctx.request('/promotions');if(s.view!=='form')s.view='home';}
   catch(e){s.error=e.status===404?'Este servidor ainda não oferece promoções. Atualize o servidor para usar.':e.message;s.view='error';}
   paint();
  }
  const find=id=>[...s.data.active,...s.data.upcoming,...s.data.expired].find(p=>p.id===id);
  const keep=()=>{const f=s.el.querySelector('form[data-promo-form]');if(f&&s.form)s.form=read(f,s.form);};
  async function save(){
   keep();const f=s.form,issue=problem(f,Date.now(),s.data);if(issue)return ctx.notify(issue,true);
   const body=payload(f),count=body.product_ids.length+body.service_ids.length,inactive=[...s.data.products.filter(p=>body.product_ids.includes(p.id)&&!p.enabled),...s.data.services.filter(x=>body.service_ids.includes(x.id)&&!x.enabled)].length;
   const lines=[`${body.name} · selo "${body.label}" · moldura ${FRAMES[f.frame][0]}, destaque ${EFFECTS[f.effect][0].toLowerCase()}.`,
    f.status==='active'?`Em andamento. Termina em ${when(body.ends_at)}.`:f.start_now?`Começa agora e termina em ${when(body.ends_at)}.`:`Começa em ${when(body.starts_at)} e termina em ${when(body.ends_at)}.`,
    `${count} ${count===1?'item':'itens'} em destaque na vitrine.`+(inactive?(inactive===1?' 1 está inativo e será ativado':` ${inactive} estão inativos e serão ativados`)+' no início.':''),
    f.discount_mode==='percent'?`${f.discount_percent}% de desconto sobre o preço original de cada item, só durante a promoção.`:f.discount_mode==='fixed'?'Preço promocional por item: '+[...s.data.products.filter(x=>body.product_ids.includes(x.id)).map(x=>[x,'products']),...s.data.services.filter(x=>body.service_ids.includes(x.id)).map(x=>[x,'services'])].map(([x,kind])=>`${x.name} de ${brl(x.price_cents)} por ${brl(body.prices[kind][x.id])}`).join('; ')+'.':'Sem desconto: o preço atual continua valendo.',
    'Os clientes veem a moldura assim que a promoção estiver valendo. Ao terminar, o preço original volta sozinho. O estoque não muda.'];
   if(!await confirmDialog(f.fresh?'Salvar esta promoção?':'Salvar alterações?',lines,f.start_now?'Confirmar e iniciar':'Confirmar e enviar'))return;
   try{
    const saved=f.fresh?await ctx.request('/promotions','POST',body):await ctx.request('/promotions/'+encodeURIComponent(f.id),'PUT',body);
    s.form=null;s.view='home';s.tab=saved.status==='upcoming'?'upcoming':'active';
    ctx.notify(saved.status==='active'?'Promoção valendo. Os clientes já veem a moldura.':'Promoção agendada para '+when(saved.starts_at)+'.');
    await load();
   }catch(e){ctx.notify((e.message||'Não foi possível salvar.')+' Nada foi enviado; a promoção continua aberta nesta tela para você tentar de novo.',true);}
  }
  async function end(id){
   const p=find(id);if(!p)return;const active=p.status==='active';
   if(!await confirmDialog(active?'Encerrar esta promoção agora?':'Cancelar este agendamento?',[p.name,active?'A moldura some da vitrine na hora e a promoção vai para Encerradas.':'A promoção não vai começar e fica no histórico como cancelada.','Itens ativados pela promoção continuam ativos. Não é possível desfazer.'],active?'Encerrar agora':'Cancelar agendamento'))return;
   try{await ctx.request('/promotions/'+encodeURIComponent(id)+'/end','POST',{});ctx.notify(active?'Promoção encerrada.':'Agendamento cancelado.');s.tab='expired';await load();}catch(e){fail(e);}
  }
  el.onclick=event=>{
   const b=event.target.closest('[data-promo]');if(!b)return;const act=b.dataset.promo,id=b.dataset.id;
   if(act==='reload'){s.view='loading';paint();void load();}
   else if(act==='tab'){s.tab=id;paint();}
   else if(act==='home'){s.form=null;s.view='home';paint();}
   else if(act==='new'){s.form=blank();s.view='form';paint();}
   else if(act==='edit'||act==='copy'){
    const p=find(id);if(!p)return;const copy=act==='copy',base=blank();
    s.form=copy?{...base,name:p.name,label:p.label,product_ids:p.product_ids.filter(x=>s.data.products.some(y=>y.id===x)),service_ids:p.service_ids.filter(x=>s.data.services.some(y=>y.id===x)),frame:p.frame,color:p.color,effect:p.effect,discount_mode:p.discount_mode||'none',discount_percent:p.discount_percent??10,prices:{products:{...(p.prices?.products||{})},services:{...(p.prices?.services||{})}}}
     :{id:p.id,fresh:false,status:p.status,name:p.name,label:p.label,start_now:false,starts_at:p.starts_at,starts_local:toLocal(p.starts_at),ends_local:toLocal(p.ends_at),product_ids:[...p.product_ids],service_ids:[...p.service_ids],frame:p.frame,color:p.color,effect:p.effect,discount_mode:p.discount_mode||'none',discount_percent:p.discount_percent??10,prices:{products:{...(p.prices?.products||{})},services:{...(p.prices?.services||{})}}};
    s.view='form';paint();
   }
   else if(act==='end')void end(id);
   else if(act==='color'){keep();s.form.color=id;paint();}
  };
  el.onchange=event=>{
   if(!event.target.closest('form[data-promo-form]'))return;
   if(['frame','effect','color','start','discount','discount_percent'].includes(event.target.name)){keep();paint();}
  };
  // The host page may redraw at any time (a new order arrives): what was typed stays in the state.
  el.oninput=event=>{if(event.target.closest('form[data-promo-form]'))keep();};
  el.onsubmit=event=>{if(!event.target.matches('form[data-promo-form]'))return;event.preventDefault();void save();};
  if(s.view==='loading'||!s.data)await load();else paint();
 }
 const api={frame,ink,normal,problem,payload,parseCents,percentOff,promoCents,toIso,toLocal,mount,style,FRAMES,EFFECTS};
 if(typeof module!=='undefined')module.exports=api;
 if(root){
  root.ElumePromotions=api;
  if(typeof document!=='undefined'){
   if(document.head)style();else document.addEventListener('DOMContentLoaded',style);
   // Confectionery administration: a page in the store's own menu.
   if(root.DOCE_MODE==='admin')root.adminPromotions=function(){
    queueMicrotask(()=>{const el=document.getElementById('elume-promotions');if(el&&root.adminApi)void mount(el,{key:root.adminApi.key(),request:root.adminApi.request,notify:(text,error)=>notify(text,error?'error':undefined)});});
    return '<div id="elume-promotions"></div>';
   };
  }
 }
})(typeof window!=='undefined'?window:null);
