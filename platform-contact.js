/* Public platform support, separate from each shop's own WhatsApp and contact. */
(()=>{
 'use strict';
 const email='beelieveatendimento@gmail.com';
 const link=()=>'<a href="mailto:'+email+'" style="overflow-wrap:anywhere">'+email+'</a>';
 const panel=()=>'<section class="panel stack"><h3>Atendimento Beelieve</h3>'+link()+'</section>';
 window.BeelieveContact={email,link,panel};
})();
