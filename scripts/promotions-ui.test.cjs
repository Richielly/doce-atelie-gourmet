const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const P=require('../promotions-ui.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('moldura: três opções, cor validada e texto escapado',()=>{
 assert.deepEqual(Object.keys(P.FRAMES),['ribbon','neon','seal']);
 assert.deepEqual(Object.keys(P.EFFECTS),['static','pulse','shine']);
 const f=P.frame({frame:'neon',effect:'pulse',color:'#F5C518',label:'<b>Black</b>'});
 assert.equal(f.cls,' promo promo-neon promo-fx-pulse');
 assert.equal(f.style,'--promo:#f5c518;--promo-ink:#111111');
 assert.match(f.badge,/&lt;b&gt;Black/);
 assert.deepEqual(P.frame(null),{cls:'',style:'',badge:''});
 // Anything unexpected from the server falls back to a safe frame; nothing reaches the style attribute.
 const odd=P.frame({frame:'x',effect:'y',color:'red;background:url(x)',label:''},true);
 assert.equal(odd.cls,' promo promo-ribbon promo-fx-static promo-card');
 assert.equal(odd.style,'--promo:#111111;--promo-ink:#ffffff');
 assert.match(odd.badge,/>Promoção</);
});

test('formulário: aponta o que falta antes da confirmação',()=>{
 const at=Date.parse('2026-11-15T12:00:00'),ok={name:'Black Friday',product_ids:['a'],service_ids:[],start_now:true,starts_local:'',ends_local:'2026-11-20T23:59'};
 assert.equal(P.problem(ok,at),'');
 assert.match(P.problem({...ok,name:' '},at),/nome/);
 assert.match(P.problem({...ok,product_ids:[]},at),/ao menos um item/);
 assert.match(P.problem({...ok,ends_local:'2026-11-14T10:00'},at),/futuro/);
 assert.match(P.problem({...ok,start_now:false,starts_local:''},at),/início/);
 assert.match(P.problem({...ok,start_now:false,starts_local:'2026-11-21T08:00'},at),/depois do início/);
 assert.match(P.problem({...ok,start_now:false,starts_local:'2026-11-14T08:00'},at),/já passou/);
 assert.equal(P.problem({...ok,start_now:false,starts_local:'2026-11-16T08:00'},at),'');
 // A running promotion keeps its start; only the end is checked.
 assert.equal(P.problem({...ok,status:'active',start_now:false,starts_at:'2026-11-10T08:00:00Z'},at),'');
});

test('envio: iniciar agora não manda data de início; agendada manda instante absoluto',()=>{
 const base={id:'12345678',name:' Natal ',label:'',product_ids:['a'],service_ids:['s'],ends_local:'2026-12-25T23:59',frame:'seal',color:'#c62828',effect:'shine'};
 const now=P.payload({...base,start_now:true,starts_local:'2026-12-01T08:00'});
 assert.equal(now.starts_at,null);assert.equal(now.start_now,true);assert.equal(now.name,'Natal');assert.equal(now.label,'Promoção');
 const later=P.payload({...base,start_now:false,starts_local:'2026-12-01T08:00'});
 assert.equal(later.starts_at,new Date('2026-12-01T08:00').toISOString());
 assert.equal(P.toLocal(P.toIso('2026-12-01T08:00')),'2026-12-01T08:00');
});

test('telas: promoções entram no menu, na vitrine e no salão; só a confirmação envia',()=>{
 const index=read('index.html'),salon=read('salon-ui.js'),ui=read('promotions-ui.js'),customer=read('customer-runtime.js');
 assert.match(index,/promotions-ui\.js/);assert.match(read('salon.html'),/promotions-ui\.js/);
 assert.ok(JSON.parse(read('assets.json')).includes('promotions-ui.js'));
 assert.match(index,/\['promotions','Promoções','gift'\]/);
 assert.match(salon,/button\('Abrir promoções','page','promotions'\)/);
 assert.match(salon,/\['marketing','megaphone','Divulgação'\]/);
 assert.match(index,/ElumePromotions\?\.frame\(p\.promo\)/);
 assert.match(salon,/ElumePromotions\?\.frame\(s\.promotion,true\)/);
 // Every write happens after the confirmation dialog.
 const save=ui.slice(ui.indexOf('async function save()'),ui.indexOf('async function end('));
 assert.ok(save.indexOf('confirmDialog')<save.indexOf("'POST'"));
 const end=ui.slice(ui.indexOf('async function end('),ui.indexOf('el.onclick'));
 assert.ok(end.indexOf('confirmDialog')<end.indexOf("'POST'"));
 assert.equal((ui.match(/'POST'|'PUT'/g)||[]).length,3);
 // Sold-out products go to the end of the shelf and the cart follows the stock.
 assert.match(index,/rank=p=>soldOut\(p\)\?2:p\.promo\?0:1/);
 assert.match(customer,/fitCart\(products\)/);
 assert.match(customer,/e\.status===409&&kind==='order'/);
});
