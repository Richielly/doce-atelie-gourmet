const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../brand-intro.js'),'utf8');
function setup({reduced=false,storage=new Map(),denied=false}={}){
 const nodes=[],styles=[],events={},timers=[];
 const node=tag=>({tag,handlers:{},setAttribute(){},addEventListener(k,f){this.handlers[k]=f;},remove(){this.removed=true;}});
 const document={createElement:node,readyState:'complete',body:{append(n){nodes.push(n);}},head:{append(n){styles.push(n);}},getElementById(id){return nodes.find(n=>n.id===id&&!n.removed);}};
 const window={matchMedia:()=>({matches:reduced}),addEventListener(k,f){events[k]=f;},removeEventListener(k){delete events[k];}};
 const context={document,window,sessionStorage:{getItem(k){if(denied)throw Error('blocked');return storage.get(k);},setItem(k,v){storage.set(k,v);}},setTimeout(f){timers.push(f);return timers.length;},clearTimeout(){}};
 vm.runInNewContext(source,context);return {nodes,styles,events,timers,context,storage};
}
test('abertura aparece uma vez por sessão e não captura interação',()=>{
 const a=setup();assert.equal(a.nodes.length,1);assert.match(a.nodes[0].innerHTML,/<span>be<\/span>.*extra">e<\/span><span>lieve/);assert.match(a.styles[0].textContent,/pointer-events:none/);
 const b=setup({storage:a.storage});assert.equal(b.nodes.length,0);
 a.events.keydown();assert.equal(a.nodes[0].removed,true);assert.equal(a.styles[0].removed,true);
});
test('movimento reduzido pula a abertura; armazenamento bloqueado não impede o app',()=>{
 assert.equal(setup({reduced:true}).nodes.length,0);
 const a=setup({denied:true});assert.equal(a.nodes.length,1);a.timers[0]();assert.equal(a.nodes[0].removed,true);
});
test('retornar pelo histórico não deixa uma abertura antiga cobrindo a tela',()=>{
 const a=setup();a.events.pagehide();assert.equal(a.nodes[0].removed,true);assert.equal(a.styles[0].removed,true);
});
