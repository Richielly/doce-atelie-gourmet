const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../offline-view.js'),'utf8');
function setup(){
 const api='https://demo.test',store={api,id:'loja',name:'Loja exemplo'};
 const account={api,account_id:'a',access_token:'sessao',expires:Date.now()+300000,grants:{}};
 function grant(role,id=store.id){
  const g={account_id:'a',shop_id:id,role,expires:account.expires,access_token:role+id};
  if(role==='professional')g.professional_id='p';
  if(role==='customer')g.customer_id='c';
  account.grants[JSON.stringify([api,id,role])]=g;
  return g.access_token;
 }
 const storage={},events={},calls=[],navigator={onLine:false};
 const localStorage=Object.setPrototypeOf(storage,{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]});
 const node=()=>({children:[],append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args},setAttribute(){},add(){}});
 const card=node(),window={},document={createElement:node,addEventListener(){},removeEventListener(){}};
 let resumed=0,revoked=false;
 vm.runInNewContext(source,{window,localStorage,document,navigator,crypto:require('node:crypto').webcrypto,atob,btoa,TextEncoder,TextDecoder,AbortController,
  Option:class {},addEventListener:(key,fn)=>events[key]=fn,removeEventListener:key=>delete events[key],setTimeout:()=>1,clearTimeout(){},location:{reload:()=>calls.push('locked')},
  fetch:async(url,init)=>{calls.push([url,init.method,init.body]);return {ok:!revoked,status:403,json:async()=>({items:[{start:'2027-01-01T13:00:00Z',service:'Atualizada'}],professional:{id:'p'}})}}
 });
 const view=window.BeelieveOffline;
 view.init({api,sameServer:v=>v===api,read:()=>account,probe:async()=>calls.push('verified'),frame:()=>card,button:node,resume:()=>resumed++});
 return {store,account,view,grant,storage,events,navigator,calls,card,resumed:()=>resumed,deny:()=>revoked=true};
}
const data=[{start:'2027-01-01T12:00:00Z',service:'Consulta',customer_name:'Paciente teste',professional:'Profissional teste',status:'confirmed',contract:'privado',notes:'privado'}];
test('cópia mínima por loja, usuário, perfil e sessão',async()=>{
 const {store,view,grant,account,storage}=setup();
 for(const role of ['merchant','professional','customer'])await view.capture(store,role,grant(role),'agenda',data);
 await view.capture({...store,id:'outra'},'customer',grant('customer','outra'),'orders',[{id:'123',created_at:data[0].start,items:[{name:'Bolo'}]}]);
 assert.equal((await view.list()).length,4);
 assert.doesNotMatch(JSON.stringify(storage),/Paciente|Consulta|privado|sessao/);
 const scope=[store.api,store.id,'professional'];
 const rows=await view.list(scope);
 assert.equal(rows.length,1);
 assert.equal(rows[0].rows[0].name,'Paciente teste');
 assert.equal(rows[0].rows[0].status,'Agendado');
 assert.doesNotMatch(JSON.stringify(rows),/privado/);
 account.account_id='b';assert.equal((await view.list()).length,0);account.account_id='a';
 account.grants[JSON.stringify(scope)].professional_id='outro';assert.equal((await view.list(scope)).length,0);
 account.expires=1;assert.equal((await view.list()).length,0);
});
test('retorno da rede faz somente leitura e atualiza a agenda',async()=>{
 const {store,view,grant,events,navigator,calls,resumed,card}=setup();
 await view.capture(store,'professional',grant('professional'),'agenda',data);
 assert.equal(await view.show(),true);
 assert.match(JSON.stringify(card),/Última atualização/);
 assert.equal(calls.length,0);
 navigator.onLine=true;
 await Promise.all([events.online(),events.online()]);
 assert.equal(resumed(),1);
 assert.deepEqual(calls,['verified',[store.api+'/professional/shops/loja/salon','GET',undefined]]);
 assert.equal((await view.list())[0].rows[0].service,'Atualizada');
});
test('recusa de acesso bloqueia a consulta e apaga a cópia',async()=>{
 const {store,view,grant,events,navigator,calls,deny}=setup();
 await view.capture(store,'customer',grant('customer'),'agenda',data);
 await view.show();
 deny();navigator.onLine=true;await events.online();
 assert.equal(calls.at(-1),'locked');
 assert.equal((await view.list()).length,0);
});
test('revogação durante gravação e adulteração da data',async()=>{
 const {store,view,grant,storage}=setup();
 const token=grant('merchant');
 const writing=view.capture(store,'merchant',token,'agenda',data);
 view.revoke(store,'merchant',token);await writing;
 assert.equal((await view.list()).length,0);
 await view.capture(store,'customer',grant('customer'),'agenda',data);
 const key=Object.keys(storage)[0],saved=JSON.parse(storage[key]);
 storage[key]=JSON.stringify({...saved,at:saved.at-1});
 assert.equal((await view.list()).length,0);
});

test('abertura da tela do profissional sem servidor usa a sessão local e preserva o bloqueio',async()=>{
 const {store,account,grant,storage}=setup();
 const role='professional',token=grant(role);
 storage['beelieve-identity-v1']=JSON.stringify(account);
 const events={},requests=[];
 const node=()=>({children:[],style:{},dataset:{},append(...els){this.children.push(...els)},replaceChildren(...els){this.children=els},setAttribute(){},add(){}});
 const document={readyState:'loading',documentElement:node(),head:node(),body:node(),createElement:node,addEventListener:(key,fn)=>events[key]=fn};
 const window={BEELIEVE_IDENTITY_API:store.api,DoceStores:{parse:()=>store},addEventListener(){}};
 const context=vm.createContext({window,document,localStorage:storage,navigator:{onLine:false},crypto:require('node:crypto').webcrypto,atob,btoa,TextEncoder,TextDecoder,AbortController,URLSearchParams,
  location:{origin:store.api,pathname:'/salon.html',search:'?shop=loja&role=professional'},Option:class {},Event:class {},addEventListener(){},setTimeout:()=>1,clearTimeout(){},
  fetch:async(url,opts)=>{requests.push([url,opts.method]);throw TypeError('Failed to fetch')}});
 context.window.dispatchEvent=()=>{};
 vm.runInContext(source,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../identity-account.js'),'utf8'),context);
 await window.BeelieveOffline.capture(store,role,token,'agenda',data);
 events.DOMContentLoaded();
 for(let i=0;i<40&&!window.BeelieveOffline.isOpen();i++)await new Promise(r=>setTimeout(r,3));
 assert.deepEqual(requests,[[store.api+'/identity/accounts/me','GET']]);
 assert.equal(window.BeelieveOffline.isOpen(),true);
 assert.match(JSON.stringify(document.body),/Paciente teste/);
 assert.equal(document.documentElement.dataset.identityLocked,'true');
});

test('vencimento do perfil e troca de sessão impedem leitura mesmo na mesma conta',async()=>{
 const {store,view,grant,account}=setup();
 await view.capture(store,'customer',grant('customer'),'agenda',data);
 const scope=JSON.stringify([store.api,store.id,'customer']);
 const access=account.grants[scope];
 access.expires=1;
 assert.equal(await view.show(),false);
 access.expires=account.expires;
 access.access_token='outro';
 assert.equal((await view.list()).length,0);
});
test('pedido não leva endereço ou foto à consulta e remoção da loja revoga todos os perfis dela',async()=>{
 const {store,view,grant}=setup();
 for(const role of ['customer','merchant'])await view.capture(store,role,grant(role),'orders',[{id:'123',created_at:data[0].start,items:[{name:'Bolo',photo:'privado'}],details:{address:'privado'}}]);
 await view.capture({...store,id:'outra'},'customer',grant('customer','outra'),'agenda',data);
 const list=await view.list([store.api,store.id,'merchant']);
 assert.equal(list[0].rows[0].service,'Bolo');
 assert.doesNotMatch(JSON.stringify(list),/privado/);
 view.removeStore(store);
 const remaining=await view.list();
 assert.equal(remaining.length,1);
 assert.equal(remaining[0].scope[1],'outra');
});
