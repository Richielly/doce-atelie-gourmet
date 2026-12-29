/* Merchant destinations are local metadata; authorization remains scoped to each store. */
(()=>{
 const storageKey=()=>{const id=window.BeelieveIdentity?.accountId();return 'beelieve-merchant-stores-v1'+(id?':identity:'+id:'');};
 function list(){try{const rows=JSON.parse(localStorage.getItem(storageKey())||'[]');return Array.isArray(rows)?rows.filter(s=>s&&typeof s.api==='string'&&typeof s.id==='string'):[];}catch{return [];}}
 const same=(a,b)=>a.api===b.api&&a.id===b.id;
 function remember(store){const value={api:store.api,id:store.id,name:store.name||'Minha loja',business_type:store.business_type||'confectionery'};localStorage.setItem(storageKey(),JSON.stringify([value,...list().filter(s=>!same(s,value))]));}
 function destination(store){const url=new URL('index.html',document.baseURI);url.search=new URLSearchParams({admin:'1',shop:store.id,api:store.api,entrar:'1'});return url.href;}
 function mount({store,beforeSwitch}){
  if(!store)return;const bar=document.querySelector('.elume-area-context[data-role="owner"]');if(!bar||bar.querySelector('[data-merchant-stores]'))return;
  const button=document.createElement('button');button.type='button';button.className='btn merchant-stores-button';button.dataset.merchantStores='';button.textContent='▦ Minhas lojas';
  button.onclick=()=>open({store,beforeSwitch});bar.append(button);
 }
 async function open({store,beforeSwitch}){
  if(document.querySelector('dialog[open]')){alert('Conclua ou feche a edição aberta antes de alternar de loja.');return;}
  const dialog=document.createElement('dialog');dialog.className='merchant-stores-dialog';dialog.setAttribute('aria-label','Minhas lojas');
  const title=document.createElement('h2');title.textContent='Minhas lojas';const text=document.createElement('p');text.textContent='Acessos e rascunhos ficam separados por loja neste navegador. A troca não envia alterações.';
  const rows=document.createElement('div');rows.className='merchant-stores-list';const status=document.createElement('p');status.setAttribute('role','status');
  let busy=false;
  async function go(target,adding=false){if(busy)return;busy=true;try{if(await beforeSwitch()===false)return;let url;if(adding){const parsed=await DoceStores.identify(DoceStores.parse(target,store.api),'admin');url=new URL('gestao-conectada.html',document.baseURI);url.search=new URLSearchParams({shop:parsed.id,api:parsed.api});}else url=destination(target);location.assign(String(url));}catch(e){status.textContent=e.message;}finally{busy=false;}}
  const entries=list();if(!entries.some(s=>same(s,store)))entries.unshift(store);
  for(const entry of entries){const b=document.createElement('button');b.type='button';b.className='btn';const current=same(entry,store);b.textContent=(entry.name||'Minha loja')+' · '+(entry.business_type==='clinic'?'Consultório':entry.business_type==='salon'?'Salão':'Doçaria')+(current?' · Atual':'');b.disabled=current;b.onclick=()=>go(entry);rows.append(b);}
  const form=document.createElement('form');const label=document.createElement('label');label.textContent='Adicionar outra loja: código ou link';const input=document.createElement('input');input.required=true;input.autocomplete='off';input.placeholder='Código ou link da outra loja';label.append(input);const add=document.createElement('button');add.type='submit';add.className='btn';add.textContent='＋ Acessar outra loja';form.append(label,add);form.onsubmit=e=>{e.preventDefault();void go(input.value,true);};
  const note=document.createElement('p');note.textContent='Use sua conta Beelieve. O primeiro vínculo exige convite do Master ou comprovação do acesso anterior. O código público apenas identifica o empreendimento.';
  const close=document.createElement('button');close.type='button';close.className='btn';close.textContent='Fechar';close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());dialog.append(title,text,rows,form,note,status,close);window.BeelieveForms?.prepare(dialog,()=>dialog.close(),"Beelieve");document.body.append(dialog);dialog.showModal();close.focus();
 }
 window.BeelieveMerchantStores={list,remember,destination,mount,open};
})();
