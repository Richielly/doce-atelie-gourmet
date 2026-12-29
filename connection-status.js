/* Connection state for the active establishment. It never submits an operation. */
(()=>{
 'use strict';
 const freshFor=120_000,retryAfter=60_000,initialDelay=2_500,timeout=5_000;
 const labels={
  checking:['Verificando conexão','Consultando o servidor Beelieve.'],
  online:['Online','O servidor Beelieve está respondendo.'],
  offline:['Sem internet','O aparelho informou que está sem conexão de rede.'],
  unavailable:['Servidor sem resposta','Não foi possível confirmar a comunicação com o servidor Beelieve.']
 };
 let origin,badge,state,lastResult=0,timer,probe,paused=false;
 const visible=()=>!paused&&!document.hidden;
 const cancelTimer=()=>{clearTimeout(timer);timer=null;};
 function render(next){
  if(next===state)return;
  state=next;
  const [label,title]=labels[next];
  badge.dataset.state=next;
  badge.title=title;
  badge.lastChild.textContent=label;
 }
 function schedule(delay){
  if(!origin||timer||probe||!visible()||navigator.onLine===false)return;
  timer=setTimeout(()=>{timer=null;void check();},delay);
 }
 function observe(api,status){
  if(!origin||api!==origin||!visible())return;
  if(navigator.onLine===false){render('offline');return;}
  lastResult=Date.now();
  render(status>0&&status<500?'online':'unavailable');
  if(state==='unavailable'&&timer){cancelTimer();}
  schedule(state==='online'?freshFor:retryAfter);
 }
 async function check(){
  if(!origin||!visible()||probe||navigator.onLine===false)return;
  const delay=(state==='unavailable'?retryAfter:freshFor)-(Date.now()-lastResult);
  if(lastResult&&delay>0){schedule(delay);return;}
  const request=new AbortController(),api=origin;
  probe=request;
  const deadline=setTimeout(()=>request.abort(),timeout);
  try{
   const response=await window.fetch(api+'/health/ready',{signal:request.signal,cache:'no-store',credentials:'omit',redirect:'error'});
   const data=response.ok?await response.json():null;
   if(probe===request)observe(api,data?.ok===true&&data?.database===true?200:0);
  }catch{
   if(probe===request)observe(api,0);
  }finally{
   clearTimeout(deadline);
   if(probe===request){probe=null;schedule(state==='online'?freshFor:retryAfter);}
  }
 }
 function suspend(){
  cancelTimer();const pending=probe;probe=null;pending?.abort();
 }
 function resume(){
  if(!origin||!visible())return;
  if(navigator.onLine===false){render('offline');return;}
  const delay=(state==='unavailable'?retryAfter:freshFor)-(Date.now()-lastResult);
  if(lastResult&&delay>0){schedule(delay);return;}
  if(state!=='unavailable')render('checking');
  schedule(initialDelay);
 }
 function mount(api){
  const next=new URL(api).origin;
  if(next===origin)return;
  const header=document.querySelector('body > header');
  if(!header)return;
  suspend();origin=next;lastResult=0;state=null;
  if(!badge){
   badge=document.createElement('div');badge.className='beelieve-connection';badge.setAttribute('role','status');
   const dot=document.createElement('span');dot.setAttribute('aria-hidden','true');
   badge.append(dot,document.createElement('span'));header.classList.add('beelieve-connection-header');header.append(badge);
  }
  render(navigator.onLine===false?'offline':'checking');resume();
 }
 window.addEventListener('offline',()=>{
  if(!origin)return;
  suspend();lastResult=0;render('offline');
 });
 window.addEventListener('online',()=>{
  if(!origin)return;
  lastResult=0;resume();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else resume();});
 window.addEventListener('pagehide',()=>{paused=true;suspend();});
 window.addEventListener('pageshow',()=>{paused=false;resume();});
 window.BeelieveConnection={mount,observe};
})();
