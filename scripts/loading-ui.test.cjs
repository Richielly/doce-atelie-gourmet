const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(identity){
 const nodes=[],events={},timers=new Map();let id=0;
 const document={getElementById:name=>name==='beelieve-identity-root'?identity:null,head:{append(){}},body:{append(node){nodes.push(node);}},documentElement:{dataset:{}},addEventListener(name,fn){events[name]=fn;},createElement(tag){return {tag,open:false,append(){},setAttribute(){},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}};}};
 const window={addEventListener(name,fn){events[name]=fn;}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../loading-ui.js'),'utf8'),{document,window,MutationObserver:class{observe(){}},setTimeout(fn){timers.set(++id,fn);return id;},clearTimeout(key){timers.delete(key);},Date});
 return {loading:window.DoceLoading,nodes,events,flush(){for(const fn of [...timers.values()])fn();timers.clear();}};
}

test('animação de carregamento não encobre cadastro ou vínculo de identidade',()=>{
 const identity={hidden:false},ui=setup(identity),done=ui.loading.begin();assert.equal(ui.nodes.length,0);
 identity.hidden=true;ui.events.beelieveidentityvisibility();assert.equal(ui.nodes[0].open,true);
 identity.hidden=false;ui.events.beelieveidentityvisibility();assert.equal(ui.nodes[0].open,false);done();ui.flush();assert.equal(ui.nodes[0].open,false);
});
test('operações sobrepostas mantêm bloqueio até a última terminar e encerramento é idempotente',()=>{
 const ui=setup(),a=ui.loading.begin(),b=ui.loading.begin();assert.equal(ui.nodes[0].open,true);a();a();ui.flush();assert.equal(ui.nodes[0].open,true);b();ui.flush();assert.equal(ui.nodes[0].open,false);
});
test('erro encerra a animação sem ocultar a falha da operação',async()=>{
 const ui=setup();await assert.rejects(ui.loading.run(async()=>{throw Error('Sem conexão');}),/Sem conexão/);ui.flush();assert.equal(ui.nodes[0].open,false);assert.equal(await ui.loading.run(()=>42),42);ui.flush();assert.equal(ui.nodes[0].open,false);
});
test('pedido sem resposta recebe prazo; quem já traz o próprio sinal fica como está',async()=>{
 const calls=[],window={addEventListener(){},fetch:(input,init)=>{calls.push(init);return Promise.resolve('ok');}};
 const document={head:{append(){}},body:{append(){}},documentElement:{dataset:{}},addEventListener(){},createElement(){return {append(){},setAttribute(){},addEventListener(){}};}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../loading-ui.js'),'utf8'),{document,window,AbortSignal,MutationObserver:class{observe(){}},setTimeout,clearTimeout,Date});
 assert.equal(await window.fetch('/a'),'ok');assert.ok(calls[0].signal instanceof AbortSignal);
 await window.fetch('/b',{method:'POST',body:'{}',headers:{A:'1'}});assert.equal(calls[1].method,'POST');assert.equal(calls[1].headers.A,'1');assert.ok(calls[1].signal);
 const own=new AbortController().signal;await window.fetch('/c',{signal:own});assert.equal(calls[2].signal,own);
 const {deadline}=window.DoceLoading;assert.equal(deadline(),30000);assert.equal(deadline({body:'x'.repeat(1000000)}),80000);assert.equal(deadline({body:'x'.repeat(40000000)}),600000);
});
test('prazo vencido rejeita o pedido para a tela poder avisar e liberar',async()=>{
 const window={addEventListener(){},fetch:(input,init)=>new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason)))};
 const document={head:{append(){}},body:{append(){}},documentElement:{dataset:{}},addEventListener(){},createElement(){return {append(){},setAttribute(){},addEventListener(){}};}};
 const Quick=class{static timeout(){return AbortSignal.timeout(5);}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../loading-ui.js'),'utf8'),{document,window,AbortSignal:Quick,MutationObserver:class{observe(){}},setTimeout,clearTimeout,Date});
 await assert.rejects(window.fetch('/lento'),/Timeout|timed out|aborted/i);
});
