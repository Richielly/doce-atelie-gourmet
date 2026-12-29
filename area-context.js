/* Identifies the authenticated area without granting or switching permissions. */
(()=>{
 let bar,observer,label,place,badge,icon;
 const iconPaths={
  customer:'M5 8h14l1 13H4L5 8zM9 10V6a3 3 0 0 1 6 0v4',
  professional:'M8 4h8M12 2v4M5 6h14v15H5zM10 11a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM8 18a4 4 0 0 1 8 0',
  owner:'M12 2l8 4v5c0 5-3 8-8 11-5-3-8-6-8-11V6l8-4zM8 11a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM12 11h5m-2 0v2'
 };
 const labels={customer:"Cliente",professional:"Profissional",owner:"Lojista"};
 window.ElumeArea={show({role,name,professional='',kind=''}){
  const header=document.querySelector('body > header');if(!header)return;
  if(!bar){
   bar=document.createElement('aside');bar.className='elume-area-context';bar.setAttribute('aria-label','Área atual');header.after(bar);
   badge=document.createElement('strong');badge.className='elume-role-badge';
   const ns='http://www.w3.org/2000/svg';
   const svg=document.createElementNS(ns,'svg');
   svg.setAttribute('viewBox','0 0 24 24');
   svg.setAttribute('aria-hidden','true');
   svg.setAttribute('focusable','false');
   icon=document.createElementNS(ns,'path');
   svg.append(icon);
   label=document.createElement('span');
   badge.append(svg,label);
   place=document.createElement('span');place.className='elume-area-place';
   const context=document.createElement('div');context.className='elume-area-labels';
   context.setAttribute('aria-live','polite');context.append(badge,place);bar.append(context);
   const resize=()=>{bar.style.top=header.offsetHeight+'px';document.documentElement.style.setProperty('--bee-store-header-height',header.offsetHeight+'px');};resize();
   if(window.ResizeObserver){observer=new ResizeObserver(resize);observer.observe(header);}
  }
  if(bar.dataset.role!==role||bar.dataset.kind!==kind){
   bar.dataset.kind=kind;
   bar.dataset.role=role;
   icon.setAttribute('d',iconPaths[role]||iconPaths.customer);
  }
  const title=kind==='clinic'?({owner:'Responsável pelo consultório',customer:'Paciente',professional:'Profissional'}[role]||labels[role]):role==='owner'&&kind==='salon'?'Responsável pelo salão':(labels[role]||'Cliente');
  const location=[name,role==='professional'&&professional].filter(Boolean).join(' · ');
  if(label.textContent!==title)label.textContent=title;
  if(place.textContent!==location)place.textContent=location;
 }};
})();
