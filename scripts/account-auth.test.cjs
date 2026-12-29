const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../account-auth.js'),'utf8');
const store={api:'https://example.test',id:'loja-descartavel'};
function setup(fetcher){const entries=new Map(),calls=[],localStorage={getItem:k=>entries.get(k)||null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
 const window={};const context=vm.createContext({window,localStorage,Map,Date,JSON,Error,fetch:async(url,options)=>{calls.push({url,options});return fetcher(url,options);}});vm.runInContext(source,context);return {auth:window.BeelieveAuth,entries,calls};}
const ok=data=>({ok:true,json:async()=>data});
const initial={access_token:'opaque-access',refresh_token:'opaque-refresh',expires_in_seconds:1800,username:'cliente',role:'customer',recovery_codes:['one-time-secret'],customer:{id:'private-profile'}};

test('continua conectado ao reabrir sem guardar senha, perfil ou códigos',async()=>{
 const env=setup(()=>{throw Error('Não deveria consultar a rede');});env.auth.save(store,'customer',initial);
 assert.equal(await env.auth.access(store,'customer'),'opaque-access');assert.equal(env.calls.length,0);
 const disk=[...env.entries.values()].join('');assert.ok(!disk.includes('one-time-secret'));assert.ok(!disk.includes('private-profile'));assert.ok(!disk.includes('password'));
 const window={};vm.runInNewContext(source,{window,localStorage:{getItem:k=>env.entries.get(k)},Map,Date,JSON,Error});
 assert.equal(await window.BeelieveAuth.access(store,'customer'),'opaque-access');
});
test('renovação simultânea é única e não envia operação ou rascunho',async()=>{
 let finish;const env=setup(()=>new Promise(resolve=>finish=()=>resolve(ok({access_token:'renewed',expires_in_seconds:1800}))));env.auth.save(store,'customer',{...initial,expires_in_seconds:0});
 const a=env.auth.access(store,'customer'),b=env.auth.access(store,'customer');assert.equal(env.calls.length,1);finish();
 assert.equal(await a,'renewed');assert.equal(await b,'renewed');assert.ok(env.calls[0].url.endsWith('/accounts/customer/refresh'));
 assert.deepEqual(Object.keys(JSON.parse(env.calls[0].options.body)).sort(),['access_token','refresh_token']);assert.equal(env.auth.saved(store,'customer').refresh_token,'opaque-refresh');
});
test('falha de rede preserva acesso e não faz reenvio automático',async()=>{
 const env=setup(()=>{throw Error('offline');});env.auth.save(store,'customer',{...initial,expires_in_seconds:0});
 await assert.rejects(env.auth.access(store,'customer'),/continuam guardados/);assert.equal(env.calls.length,1);assert.equal(env.auth.saved(store,'customer').refresh_token,'opaque-refresh');
});
test('acesso revogado pede login sem criar cliente novo ou apagar dados',async()=>{
 const env=setup(()=>({ok:false,status:401,json:async()=>({detail:'Entre novamente'})}));env.auth.save(store,'customer',{...initial,expires_in_seconds:0});
 await assert.rejects(env.auth.access(store,'customer'),err=>err.status===401);assert.equal(env.calls.length,1);assert.ok(env.auth.saved(store,'customer'));assert.ok(!env.calls.some(c=>c.url.endsWith('/customers')));
});
test('lojas, servidores e papéis possuem sessões independentes',async()=>{
 const env=setup(()=>{throw Error('rede inesperada');});env.auth.save(store,'customer',initial);
 assert.equal(await env.auth.access({...store,id:'outra-loja'},'customer'),null);assert.equal(await env.auth.access({...store,api:'https://other.test'},'customer'),null);assert.equal(await env.auth.access(store,'merchant'),null);
 env.auth.save(store,'merchant',{...initial,access_token:'merchant'});env.auth.clear(store,'customer');assert.equal(await env.auth.access(store,'merchant'),'merchant');
});
test('sair do lojista impede retorno automático pela autorização antiga',async()=>{
 const env=setup(()=>{throw Error('Não deveria consultar a rede');});env.auth.save(store,'merchant',{...initial,role:'merchant'});
 env.auth.clear(store,'merchant',true);await assert.rejects(env.auth.access(store,'merchant'),err=>err.status===401);
 env.auth.save(store,'merchant',{...initial,role:'merchant'});assert.equal(await env.auth.access(store,'merchant'),'opaque-access');
});
