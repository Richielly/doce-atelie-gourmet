const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function button(label,action){const attrs=new Map(),classes=new Set();return {dataset:{action},textContent:label,innerHTML:label,title:'',attrs,classList:{contains:v=>classes.has(v),add:v=>classes.add(v)},hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),closest:()=>null,querySelector:()=>null};}
function icons(){const window={};vm.runInNewContext(fs.readFileSync(require.resolve('../salon-icons.js'),'utf8'),{window});return window.ElumeSalonIcons;}
test('ação vira ícone com nome acessível e dica, sem perder sua identificação',()=>{
 const b=button('Definir preço da manicure','price');icons().decorate({querySelectorAll:()=>[b]});assert.match(b.innerHTML,/<svg/);assert.equal(b.attrs.get('aria-label'),'Definir preço da manicure');assert.equal(b.title,'Definir preço da manicure');assert.equal(b.dataset.action,'price');
});
test('horários de escolha preservam o valor visível e decorar novamente é idempotente',()=>{
 const slot=button('09:00','slot'),save=button('Salvar período','send'),ui=icons();ui.decorate({querySelectorAll:()=>[slot,save]});const original=save.innerHTML;ui.decorate({querySelectorAll:()=>[slot,save]});assert.equal(slot.innerHTML,'09:00');assert.equal(save.innerHTML,original);
});

test('cards e confirmações mantêm ação legível e benefícios diferem de favoritos',()=>{
 const b=button('Resgatar benefício','redeem'),ui=icons();ui.decorate({querySelectorAll:()=>[b]});assert.match(b.innerHTML,/<span>Resgatar benefício<\/span>/);assert.notEqual(ui.svg('gift'),ui.svg('heart'));
});

test('atalho entre telas mantém o nome visível mesmo sem SVG anterior',()=>{
const b=button('Configurar meu salão','page');b.dataset.id='setup';icons().decorate({querySelectorAll:()=>[b]});assert.match(b.innerHTML,/<span>Configurar meu salão<\/span>/);
});

test('cards e ações da conta preservam filhos e handlers sem decoração genérica',()=>{
 const tile=button('Mensagens',''),account=button('Minhas lojas e acessos','');
 tile.classList.add('bee-action-tile');account.classList.add('beelieve-identity-action');
 tile.innerHTML='<span>Mensagens</span><span class="bee-tile-icon">mail</span>';
 const handler=()=>{};tile.onclick=handler;account.onclick=handler;
 const before=[tile.innerHTML,account.innerHTML];icons().decorate({querySelectorAll:()=>[tile,account]});
 assert.deepEqual([tile.innerHTML,account.innerHTML],before);assert.equal(tile.onclick,handler);assert.equal(account.onclick,handler);
});
test('ícones dos cards de mensagens e aparência são vetoriais também para cliente e profissional',()=>{
 for(const role of ['customer','professional','admin']){
  const document={documentElement:{dataset:{businessRole:role}},createElementNS:()=>({setAttribute(){},append(){}})},window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../merchant-ui.js'),'utf8'),{window,document});
  let count=0;const tiles=['Mensagens','Aparência'].map(textContent=>({textContent,querySelector:()=>({querySelector:()=>null,replaceChildren:()=>count++})}));
  window.BeelieveMerchantUI.decorate({querySelectorAll:selector=>selector==='.bee-action-tile'?tiles:[]});assert.equal(count,2,role);
 }
});
