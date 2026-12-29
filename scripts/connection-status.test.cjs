const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('indicador aproveita respostas, pausa no fundo e só consulta a saúde quando precisa',async()=>{
 const handlers={},timers=new Map(),calls=[];
 const origin='https://beelieve.example';
 let now=1_000_000,sequence=0;
 const createElement=()=>({
  dataset:{},children:[],classList:{add(){}},setAttribute(){},
  append(...children){this.children.push(...children);},
  get lastChild(){return this.children.at(-1);}
 });
 const header=createElement(),navigator={onLine:true};
 const listen=(name,callback)=>{handlers[name]=callback;};
 const document={hidden:false,querySelector:()=>header,createElement,addEventListener:listen};
 const window={addEventListener:listen,fetch:async (url,options)=>{
  calls.push({url,options});
  return {ok:true,json:async()=>({ok:true,database:true})};
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../connection-status.js'),'utf8'),{
  window,document,navigator,URL,AbortController,Date:{now:()=>now},
  setTimeout(callback,delay){const id=++sequence;timers.set(id,{callback,delay});return id;},
  clearTimeout:id=>timers.delete(id)
 });
 async function tick(){
  const [id,timer]=timers.entries().next().value;
  timers.delete(id);now+=timer.delay;timer.callback();
  await new Promise(resolve=>setImmediate(resolve));
 }
 const ui=window.BeelieveConnection;
 ui.mount(origin);
 const badge=header.lastChild;
 assert.equal(badge.dataset.state,'checking');
 ui.observe(origin,200);
 assert.equal(badge.dataset.state,'online');
 await tick();
 assert.equal(calls.length,0);
 document.hidden=true;handlers.visibilitychange();
 assert.equal(timers.size,0);
 now+=150_000;document.hidden=false;handlers.visibilitychange();
 await tick();
 assert.equal(calls.length,1);
 assert.equal(calls[0].url,origin+'/health/ready');
 assert.equal(calls[0].options.credentials,'omit');
 assert.equal(calls[0].options.method,undefined);
 ui.observe('https://outra.example',503);
 assert.equal(badge.dataset.state,'online');
 ui.observe(origin,503);
 assert.equal(badge.lastChild.textContent,'Servidor sem resposta');
 navigator.onLine=false;handlers.offline();
 assert.equal(badge.lastChild.textContent,'Sem internet');
 assert.equal(timers.size,0);
 navigator.onLine=true;handlers.online();
 await tick();
 assert.equal(badge.lastChild.textContent,'Online');
});
