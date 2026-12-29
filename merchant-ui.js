/* Presentation only: preserve handlers, form ownership and visible action labels. */
(()=>{
 const paths={palette:'M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h3a5 5 0 0 0 5-5c0-3-4-5-9-5ZM7 8h.01M11 6h.01M16 7h.01M6 13h.01',save:'M5 3h12l4 4v14H3V3zM7 3v6h10V3M7 21v-8h10v8',send:'m3 11 18-8-8 18-2-8zM11 13 21 3',refresh:'M20 7v5h-5M4 17v-5h5M19 11a7 7 0 0 0-12-5M5 13a7 7 0 0 0 12 5',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',lock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4',key:'M14 3a6 6 0 1 1-4 10L3 20H1v-4l7-7a6 6 0 0 1 6-6z',devices:'M3 3h18v13H3zM8 21h8M12 16v5',mail:'M3 5h18v14H3zM3 5l9 8 9-8',logout:'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',check:'M5 12l4 4L19 6',trash:'M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15',user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-3a8 8 0 0 1 16 0v3'};
 function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',paths[name]);svg.append(path);return svg;}
 function decorate(root){
  if(!root)return;
  for(const tile of root.querySelectorAll('.bee-action-tile')){const mark=tile.querySelector('.bee-tile-icon');if(mark&&!mark.querySelector('svg'))mark.replaceChildren(icon(/mensagens/i.test(tile.textContent)?'mail':'palette'));}
  if(document.documentElement.dataset.businessRole!=='admin')return;
  for(const panel of root.querySelectorAll('.panel.stack,.merchant-account')){
   let group;
   for(const child of [...panel.children]){
    if(child.matches('button.btn,a.btn')){if(!group){group=document.createElement('div');group.className='merchant-actions';panel.insertBefore(group,child);}group.append(child);}else group=null;
   }
  }
  for(const button of root.querySelectorAll('.merchant-actions>.btn,form>.btn')){
   if(button.querySelector('svg')||button.closest('.recipe-editor,.recipe-header'))continue;
   const label=button.textContent.trim();let name=/enviar|publicar/i.test(label)?'send':/salvar/i.test(label)?'save':/atualizar/i.test(label)?'refresh':/exportar|backup/i.test(label)?'download':/senha/i.test(label)?'lock':/código/i.test(label)?'key':/aparelhos/i.test(label)?'devices':/mail|contato/i.test(label)?'mail':/sair|encerrar/i.test(label)?'logout':/descartar|excluir/i.test(label)?'trash':/acesso|conta|usuário/i.test(label)?'user':null;
   if(name){button.textContent=label.replace(/^[^\p{L}\p{N}]+/u,'');button.prepend(icon(name));button.classList.add('merchant-labeled-button');}
  }
 }
 function marketingButton(request,shopName){
  const entry=document.createElement('button');entry.type='button';entry.className='btn';
  entry.textContent='Solicitar adesão ao Marketing';
  entry.onclick=async()=>{
   if(entry.disabled)return;
   entry.disabled=true;
   const dialog=document.createElement('dialog');
   dialog.setAttribute('aria-label','Adesão ao pacote Marketing');
   const heading=document.createElement('h2');heading.textContent='Marketing · '+shopName;
   const description=document.createElement('p');description.textContent='Divulgue seu estabelecimento no Marketplace por 30 dias após a ativação pelo Master.';
   const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Consultando solicitação…';
   const send=document.createElement('button');send.type='button';send.className='btn primary';
   const close=document.createElement('button');close.type='button';close.className='btn';close.textContent='Fechar';close.onclick=()=>dialog.close();
   const paint=data=>{
    send.hidden=data.status==='pending';
    send.textContent=data.status==='approved'?'Solicitar nova vigência':'Enviar solicitação';
    status.textContent=data.status==='pending'?'Solicitação enviada. Aguardando aprovação do Master.':data.status==='approved'?'A última solicitação foi aprovada.':'O Master receberá seu interesse para tratar a adesão.';
   };
   send.hidden=true;
   send.onclick=async()=>{
    if(!confirm('Enviar a solicitação de Marketing ao Master?'))return;
    send.disabled=true;
    try{paint(await request('POST'));}catch(error){status.textContent=error.message;}
    finally{send.disabled=false;}
   };
   dialog.append(heading,description,status,send,close);document.body.append(dialog);
   dialog.addEventListener('close',()=>{dialog.remove();entry.disabled=false;if(entry.isConnected)entry.focus();},{once:true});
   dialog.showModal();
   try{paint(await request('GET'));}catch(error){status.textContent=error.message;}
  };
  return entry;
 }
 window.BeelieveMerchantUI={decorate,marketingButton};
})();
