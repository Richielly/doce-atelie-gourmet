(()=>{
 const make=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  return node;
 };
 function button(label,fn){
  const btn=make('button',label,'btn');
  btn.type='button';btn.onclick=fn;return btn;
 }
 function sheet(title){
  const d=make('dialog',null,'nearby-dialog'),content=make('div',null,'stack');
  content.append(make('h2',title),button('Fechar',()=>d.close()));
  d.append(content);document.body.append(d);
  d.onclose=()=>d.remove();d.showModal();
  return content;
 }
 function summary(m){
  const [sent,held]=m.pilot;
  return 'Piloto · clientes com resultado: '+sent.converted+'/'+sent.people+' com aviso e '+held.converted+'/'+held.people+' sem aviso. Últimos 30 dias · '+m.alerts+' avisos gerados · '+m.opened+' aberturas · '+m.orders+' pedidos entregues · '+m.bookings+' atendimentos concluídos. Adesões cadastradas: '+m.subscribers+'.';
 }
 function manager(call){
  return button('Beelieve por Perto · Abelha rainha',async()=>{
   const panel=sheet('Beelieve por Perto'),status=make('p','Consultando…');
   status.setAttribute('role','status');panel.append(status);
   try{
    const data=await call('GET');
    status.textContent=summary(data.metrics);
    const current=data.offer;
    if(current&&Date.parse(current.ends)>Date.now()){
     const info=make('p','Aviso ativo até '+new Date(current.ends).toLocaleTimeString('pt-BR')+' · '+(data.items[current.item]||'Indisponível'));
     const cancel=button('Encerrar aviso',async()=>{
      if(!confirm('Encerrar o aviso agora?'))return;
      cancel.disabled=true;
      try{await call('DELETE');info.textContent='Aviso encerrado.';cancel.remove()}catch(e){status.textContent=e.message;cancel.disabled=false}
     });
     panel.append(info,cancel);
    }
    if(!data.plus){panel.append(make('p','Disponível com contrato Abelha rainha ativo.'));return}
    if(!Object.keys(data.items).length){panel.append(make('p','Nenhum produto em estoque ou horário disponível hoje.'));return}
    const form=make('form',null,'stack');
    function input(label,control){
     const l=make('label',label,'field');l.append(control);form.append(l);control.required=true;return control;
    }
    const choice=input('Oportunidade',make('select'));
    for(const [value,label] of Object.entries(data.items))choice.add(new Option(label,value));
    const minutes=input('Duração do aviso',make('select'));
    for(const n of [15,30,60,120,240])minutes.add(new Option(n+' minutos',n));
    form.append(make('small','Use as coordenadas da entrada do estabelecimento. Confira a posição antes de ativar. Raio de 200 m, das 9h às 20h de Brasília. Ative apenas durante o funcionamento.'));
    function coordinate(label,v,max){
     const el=input(label,make('input'));el.type='number';el.step='any';el.min=-max;el.max=max;el.value=v||'';return el;
    }
    const lat=coordinate('Latitude',current?.lat,90),lng=coordinate('Longitude',current?.lng,180);
    const position=button('Usar minha posição na entrada',async()=>{
     try{
      const pos=await locate(true);
      if(pos.accuracy>100)throw Error('Localização imprecisa. Confira as coordenadas.');
      lat.value=pos.latitude.toFixed(6);lng.value=pos.longitude.toFixed(6);
     }catch(error){status.textContent=error.message}
    });
    const pilot=make('input');pilot.type='checkbox';pilot.checked=!!current?.pilot;
    const trial=make('label',' Piloto de 30 dias · reservar cerca de 20% dos participantes para comparação sem aviso.');
    trial.prepend(pilot);form.append(position,trial);
    const preview=make('p');
    function update(){preview.textContent='Prévia · '+choice.selectedOptions[0].text}
    choice.onchange=update;update();
    const submit=make('button','Ativar aviso','btn primary');submit.type='submit';
    form.append(preview,submit);panel.append(form);
    form.onsubmit=async event=>{
     event.preventDefault();
     if(submit.disabled||!confirm(preview.textContent+' · '+minutes.value+' min. Ativar agora e substituir qualquer aviso atual?'))return;
     submit.disabled=true;
     try{
      const result=await call('POST',{lat:+lat.value,lng:+lng.value,item:choice.value,minutes:+minutes.value,confirmed:true,pilot:pilot.checked});
      form.remove();panel.append(make('p','Aviso ativado até '+new Date(result.ends).toLocaleTimeString('pt-BR')));
     }catch(e){status.textContent=e.message;submit.disabled=false}
    };
   }catch(e){status.textContent=e.message}
  });
 }
 const identity=()=>window.BeelieveIdentity;
 let timer,account='',enabled=[],available=null,points=[],inside=new Set(),generation=0;
 const path=id=>'/nearby/'+encodeURIComponent(id);
 function stop(){
  generation++;clearTimeout(timer);points=[];inside.clear();
  document.querySelectorAll('.nearby-alert').forEach(el=>el.remove());
 }
 async function sync(){
  stop();
  const version=generation;
  await identity()?.ready;
  if(version!==generation)return;
  account=identity()?.accountId();
  if(!account||document.hidden)return;

  try{
   const result=await identity().nearby(null,'GET');
   if(version!==generation||account!==identity().accountId())return;
   available=result.available||null;
   const device=document.getElementById('nearby-device');
   if(device){
    device.hidden=!result.items.length;
    device.textContent=localStorage.getItem('nearby-device:'+account)==='yes'?'Pausar avisos neste aparelho':'Ativar avisos neste aparelho';
   }
   enabled=result.items.map(x=>x.shop);
   points=result.items.filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng));
   document.querySelectorAll('[data-near-shop]').forEach(el=>paint(el));
   points=points.filter(point=>window.nearbyStores?.().some(s=>s.id===point.shop));
   if(!points.length&&enabled.length&&localStorage.getItem('nearby-device:'+account)==='yes')timer=setTimeout(sync,180000);
   if(points.length&&localStorage.getItem('nearby-device:'+account)==='yes')check(version);
  }catch{}
 }
 function distance(a,b){
  const rad=Math.PI/180;
  const h=Math.sin((a.latitude-b.lat)*rad/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.lat*rad)*Math.sin((a.longitude-b.lng)*rad/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
 }
 let positionPlugin;
 function locate(ask=false){
  if(window.Capacitor?.isNativePlatform?.()){
   positionPlugin=positionPlugin||window.Capacitor.registerPlugin?.('NearbyPosition')||window.Capacitor.Plugins?.NearbyPosition;
   if(!positionPlugin)throw Error('Atualize o aplicativo para ativar a localização.');
   return positionPlugin.position({ask});
  }
  return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>resolve(p.coords),reject,{enableHighAccuracy:true,timeout:12000,maximumAge:15000}));
 }
 async function check(version){
  const valid=()=>version===generation&&!document.hidden&&account===identity().accountId();
  if(!valid())return;
  if(!points.length||!enabled.length||localStorage.getItem('nearby-device:'+account)!=='yes')return;
  try{
   const pos=await locate();
   if(!valid()||pos.accuracy>100)return;
   for(const point of points){
    const d=distance(pos,point);
    if(d>250)inside.delete(point.shop);
    if(d>200||inside.has(point.shop)||document.querySelector('.nearby-alert'))continue;
    const store=window.nearbyStores?.().find(s=>s.id===point.shop);
    if(!store||!valid())continue;
    inside.add(point.shop);
    const alert=await identity().nearby(store,'POST','/check');
    if(!alert.id||!valid()||Date.parse(alert.expires)<=Date.now())continue;
    if(document.querySelector('.nearby-alert'))break;
    const card=make('aside',null,'nearby-alert');
    card.setAttribute('role','status');
    card.append(make('b',alert.name+' · Por perto'),make('p',alert.label),button('Abrir estabelecimento',async()=>{
     if(!valid())return;
     try{await identity().nearby(store,'POST','/open/'+alert.id)}catch(error){
      if(!valid())return;
      if(error.status===409){card.querySelector('p').textContent='A disponibilidade mudou. Consulte a vitrine.';return}
      if(error.status===401||error.status===403||error.status===404){card.remove();return}
    }
     if(valid())window.nearbyOpen(store);
    }),button('Dispensar',()=>card.remove()));
    document.body.append(card);
    setTimeout(()=>card.remove(),Math.min(60000,Date.parse(alert.expires)-Date.now()));
    break;
   }
  }catch{if(valid())document.querySelectorAll('[data-near-shop]').forEach(el=>{if(enabled.includes(el.dataset.nearShop))el.textContent='Proximidade indisponível · Desativar'})}
  finally{
   if(valid())timer=setTimeout(()=>{
    if(!valid())return;
    if(points.every(point=>inside.has(point.shop)))sync();
    else check(version);
   },60000);
  }
 }
 function paint(el){
  const on=enabled.includes(el.dataset.nearShop);
  el.hidden=!!available&&!available.includes(el.dataset.nearShop)&&!on;
  el.setAttribute('aria-pressed',String(on));
  el.textContent=on?'Desativar avisos por perto':'Avisar quando eu estiver por perto';
 }
 function preference(store){
  const el=button('',async()=>{
   const api=identity();
   if(!api?.active())return alert('Entre na sua conta Beelieve para escolher avisos.');
   const owner=api.accountId();
   const on=enabled.includes(store.id);
   if(!confirm(on?'Desativar os avisos de '+store.name+'?':'Receber ofertas de '+store.name+' a até 200 m? Com Minha vitrine aberta, a localização é comparada neste aparelho. O servidor registra o aviso e sua abertura, sem receber suas coordenadas. É preciso autorizar Marketing na loja. No piloto, algumas pessoas ficam sem aviso para comparar compras e agendamentos por 30 dias. Você pode desativar aqui.'))return;
   el.disabled=true;
   try{
    if(!on){
     const pos=await locate(true);
     if(pos.accuracy>100)throw Error('Ative a localização precisa e tente novamente.');
    }
    if(owner!==api.accountId())return;
    await api.nearby(store,on?'DELETE':'PUT');
    if(owner!==api.accountId())return;
    if(!on)localStorage.setItem('nearby-device:'+api.accountId(),'yes');
    if(on)enabled=enabled.filter(id=>id!==store.id);else enabled.push(store.id);
    paint(el);await sync();
   }catch(e){alert(e.message||'Confira a permissão de localização.')}
   finally{el.disabled=false}
  });
  if(!identity()?.localStore(store))return document.createDocumentFragment();
  el.dataset.nearShop=store.id;paint(el);return el;
 }
 window.BeeNearby={manager,preference,sync,summary};
 document.addEventListener('DOMContentLoaded',()=>{
  const saved=document.getElementById('saved');
  if(!saved)return;
  const device=button('Ativar avisos neste aparelho',async()=>{
   const who=identity().accountId();
   if(!who)return;
   const key='nearby-device:'+who;
   const disable=localStorage.getItem(key)==='yes';
   if(!confirm(disable?'Pausar a localização e os avisos neste aparelho?':'Ativar neste aparelho a comparação local da sua posição com as lojas autorizadas a até 200 m enquanto a vitrine estiver aberta?'))return;
   try{
    if(!disable)await locate(true);
    if(who!==identity().accountId())return;
    localStorage.setItem(key,disable?'no':'yes');await sync();
   }catch(e){alert(e.message)}
  });
  device.id='nearby-device';device.hidden=true;saved.before(device);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():sync());
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',sync);
 });
})();
