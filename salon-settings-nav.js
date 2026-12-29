/* One owner-facing settings hierarchy across the two versioned administration documents. */
(function(root){
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function url({store,baseURI,section='services',page='setup'}){
  const general=section==='business',u=new URL(general?'index.html':'salon.html',baseURI);
  u.searchParams.set('shop',store.id);u.searchParams.set('api',store.api);
  if(general){u.searchParams.set('admin','1');u.searchParams.set('section','settings');}
  else{u.searchParams.set('role','admin');u.searchParams.set('page',['dashboard','agenda','setup','marketing'].includes(page)?page:'setup');if(page==='setup')u.searchParams.set('settings',['profile','packages','priorities'].includes(section)&&store.business_type==='clinic'?section:section==='hours'?'hours':'services');}
  return u.href;
 }
 function render({store,baseURI,current='services'}){
 const term=(standard,clinical)=>store?.business_type==='clinic'?clinical:standard;
  return '<nav class="salon-settings-nav" aria-label="Seções de configurações">'+[...(store?.business_type==='clinic'?[['profile','Perfil do consultório','Especialidade e acompanhamento'],['priorities','Resumo com IA','Assuntos por paciente · Abelha rainha'],['packages','Pacotes','Consultas, saldos e contratos']]:[]),['services',term('Serviços e equipe', 'Consultas e equipe'),term('Serviços, preços e profissionais', 'Primeira consulta, retornos e profissionais')],['hours',term('Funcionamento','Agenda e horários'),term('Abertura do salão e regras da agenda', 'Abertura do consultório e regras da agenda')],['business','Dados e acesso','Nome, WhatsApp, Pix, conta e segurança']].map(([id,label,detail])=>'<a data-owner-settings="'+id+'" href="'+esc(url({store,baseURI,section:id}))+'"'+(current===id?' aria-current="page"':'')+'><strong>'+label+'</strong><span>'+detail+'</span></a>').join('')+'</nav>';
 }
 const api={url,render};if(typeof module==='object'&&module.exports)module.exports=api;else root.BeelieveSalonSettings=api;
})(typeof window==='object'?window:globalThis);
