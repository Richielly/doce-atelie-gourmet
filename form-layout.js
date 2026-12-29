/* Keep the original form, submitter and listeners together, including field-level validation. */
(()=>{
 'use strict';
 const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 const symbols={
  product:'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 5 9-5M12 12v9M8 5l9 5',
  price:'M4 5h16v14H4zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M7 8h1m8 8h1',
  stock:'M4 4h16v5H4zM6 9v11h12V9M10 13h4',
  photo:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 9h.1',
  form:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  close:'M6 6l12 12M18 6 6 18'
 };
 function block(className){
  const node=document.createElement('div');node.className=className;return node;
 }
 function prepare(host,close,brand=''){
  if(!host||host.querySelector(':scope > .bf-head'))return;
  const form=host.querySelector(':scope > form:not([method=dialog])');
  const title=host.querySelector(':scope > h2,:scope > h1')||form?.querySelector(':scope > h2');
  if(!title||!host.querySelector('input:not([type=hidden]),textarea,select,form'))return;
  const simple=form&&host.querySelectorAll('form').length===1;
  // Editors with their own exit guard keep both header actions and their own close flow.
  if(form?.matches('#recipe-form,#kit-form'))return;
  const dialog=host.closest('dialog,[role=dialog]');
  const header=block('bf-head'),caption=block('bf-caption');
  const mark=block('bf-mark');
  mark.innerHTML=svg(symbols[form?.id==='productPriceForm'?'product':'form']);
  if(brand){
   const subtitle=document.createElement('small');subtitle.textContent=brand;caption.append(subtitle);
  }
  caption.append(title);
  const exit=document.createElement('button');exit.type='button';exit.className='bf-close';
  exit.title='Fechar';exit.setAttribute('aria-label','Fechar '+title.textContent.trim());exit.innerHTML=svg(symbols.close);
  exit.onclick=close;
  header.append(mark,caption,exit);
  if(dialog&&!dialog.hasAttribute('aria-labelledby')&&!dialog.hasAttribute('aria-label')){
   title.id=title.id||'bf-'+(form?.id||form?.dataset.form||'edit')+'-title';
   dialog.setAttribute('aria-labelledby',title.id);
  }
  const body=block('bf-scroll');
  body.tabIndex=0;body.setAttribute('role','region');body.setAttribute('aria-label','Campos do formulário');
  const tail=[];
  for(let child=form?.lastElementChild;child?.matches('button,input[type=submit],.business-actions,#add-form>.actions');child=child.previousElementSibling)tail.unshift(child);
  const pinned=simple&&form===host.lastElementChild&&tail.some(node=>node.matches('button:not([type]),button[type=submit],input[type=submit],.business-actions,#add-form>.actions'));
  if(pinned){
   const actions=block('bf-actions');
   const submit=tail.find(node=>node.matches('button:not([type]),button[type=submit],input[type=submit]'));
   if(submit?.matches('button:not([type])'))submit.type='submit';
   actions.append(...tail);
   if(submit&&tail.length===2&&tail[1].matches('button[type=button]')&&/^(Cancelar|Voltar)$/.test(tail[1].textContent.trim())){
    actions.prepend(tail[1]);
   }
   if(submit&&tail.length===1&&submit.matches('.btn.primary')&&form.dataset.form){
    const back=document.createElement('button');back.type='button';back.className='btn';back.textContent='Voltar';back.onclick=close;
    actions.prepend(back);
   }
   for(const node of [...host.childNodes]){
    if(node!==form)body.append(node);
   }
   body.append(...form.childNodes);
   form.append(body,actions);
   form.classList.add('bf-form');
   host.prepend(header);
  }else{
   // Calendar results and other changing content must remain reachable below the search form.
   body.append(...host.childNodes);
   host.append(header,body);
  }
  host.classList.add('bf-sheet');
  for(const h of body.querySelectorAll('[data-form-section]')){
   h.insertAdjacentHTML('afterbegin',svg(symbols[h.dataset.formSection]||symbols.form));
  }
 }
 window.BeelieveForms={prepare};
})();
