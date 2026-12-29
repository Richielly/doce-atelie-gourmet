const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function memory(){const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};}
test('vitrine, carrinho e rastreamento são isolados por pessoa na mesma loja',()=>{
 let person='one';const storage=memory(),window={localStorage:storage,BeelieveIdentity:{accountId:()=>person}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../shop-registry.js'),'utf8'),{window,URL});
 const r=window.DoceStores.registry,store={api:'https://example.test',id:'store-123456789',name:'Teste'};
 r.save(store);r.cart(store,{a:2});r.tracking(store,{order:'private-one'});assert.equal(r.list().length,1);
 person='two';assert.equal(r.list().length,0);assert.equal(r.active(),null);assert.equal(Object.keys(r.cart(store)).length,0);assert.equal(r.tracking(store),null);
 r.save(store);r.cart(store,{a:4});person='one';assert.equal(r.cart(store).a,2);assert.equal(r.tracking(store).order,'private-one');
});
test('rascunhos de configuração não são abertos por outra conta nem importados silenciosamente',()=>{
 let person=null;const storage=memory(),window={BeelieveIdentity:{accountId:()=>person}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../tenant-state.js'),'utf8'),{window});
 const d=window.DoceTenants.create(storage),store={api:'https://example.test',id:'store-123456789'};
 d.save(store,{dirty:true,data:{secret:'legacy'}});person='one';assert.equal(d.load(store),null);d.save(store,{dirty:true,data:{secret:'one'}});
 person='two';assert.equal(d.load(store),null);person='one';assert.equal(d.load(store).data.secret,'one');person=null;assert.equal(d.load(store).data.secret,'legacy');
});
test('trocar de pessoa preserva e restaura apenas seu próprio carrinho e perfil da loja',()=>{
 const registry=require('../shop-registry.js'),storage=memory();
 const a={customerId:'customer-a',identityAccountId:'identity-a',cart:{product:2},profile:{name:'A'}};
 const b=registry.switchCustomerState(storage,'state',a,'customer-b','identity-b');assert.equal(Object.keys(b).length,0);
 const restored=registry.switchCustomerState(storage,'state',{customerId:'customer-b',identityAccountId:'identity-b',cart:{product:5}},'customer-a','identity-a');
 assert.equal(restored.cart.product,2);assert.equal(restored.profile.name,'A');
 assert.equal(Object.keys(registry.switchCustomerState(storage,'state',{},'customer-a','wrong-identity')).length,0);
});
test('a entrada define o papel antes de aguardar o cadastro, sem redirecionar antecipadamente',async()=>{
 let release;const calls=[],ready=new Promise(r=>release=r),window={BeelieveIdentity:{ready}},document={documentElement:{dataset:{}},baseURI:'https://example.test/index.html'};
 const context={window,document,location:{href:'https://example.test/index.html?loja=store-123456789',replace:u=>calls.push(String(u))},URL,Promise};
 Object.defineProperty(context,'DOCE_MODE',{get:()=>window.DOCE_MODE});
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../app-entry.js'),'utf8'),context);assert.equal(window.DOCE_MODE,'customer');assert.equal(calls.length,0);release();await ready;
});
test('abertura da vitrine aguarda cadastro sem criar perfil ou enviar operações',async()=>{
 let release;const calls=[],ready=new Promise(r=>release=r),window={BeelieveIdentity:{ready}},document={documentElement:{dataset:{}},baseURI:'https://example.test/index.html'};
 const context={window,document,location:{href:'https://example.test/index.html',replace:u=>calls.push(String(u))},URL,Promise};Object.defineProperty(context,'DOCE_MODE',{get:()=>window.DOCE_MODE});
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../app-entry.js'),'utf8'),context);assert.equal(calls.length,0);release();await ready;await Promise.resolve();assert.match(calls[0],/minhas-lojas.html$/);
});
test('configuração nativa com assinatura inválida é recusada antes de qualquer credencial',async()=>{
 let requests=0,resolutions=0;const window={Capacitor:{isNativePlatform:()=>true},ELUME_SERVER_BOOTSTRAP:[{payload:{primary:'https://untrusted.example'}}],ElumeServerRouting:{ready:Promise.resolve(),verify:async()=>{throw Error('Assinatura inválida');},resolve:async()=>{resolutions++;}},addEventListener(){}};
 const document={documentElement:{dataset:{}},head:{append(){}},readyState:'loading',createElement:()=>({}),addEventListener(){}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../identity-account.js'),'utf8'),{window,document,location:{origin:'https://localhost'},fetch:async()=>{requests++;},Promise,Map});
 await assert.rejects(window.BeelieveIdentity.checkServerIdentity(),/Assinatura inválida/);assert.equal(requests,0);assert.equal(resolutions,0);
});
