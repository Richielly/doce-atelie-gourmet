(function(){
 'use strict';
 const url=new URL(location.href),p=url.searchParams;
 window.DOCE_MODE=window.DOCE_MODE==='admin'||url.pathname==='/admin'||p.has('admin')||p.has('painel')?'admin':p.has('loja')?'customer':'showcase';
 document.documentElement.dataset.loading='true';document.documentElement.dataset.businessRole=window.DOCE_MODE==='admin'?'admin':'customer';
 if(DOCE_MODE==='showcase')void Promise.resolve(window.BeelieveIdentity?.ready).then(()=>location.replace(new URL('minhas-lojas.html',document.baseURI)));
})();
