/* Pure calendar editing and background refresh policy. No HTTP or queued actions. */
(function(root){
 const merge=rows=>{const sorted=rows.map(w=>({start:Date.parse(w.start),end:Date.parse(w.end)})).filter(w=>w.start<w.end).sort((a,b)=>a.start-b.start),out=[];for(const w of sorted){const last=out[out.length-1];if(last&&w.start<=last.end)last.end=Math.max(last.end,w.end);else out.push({...w});}return out.map(w=>({start:new Date(w.start).toISOString(),end:new Date(w.end).toISOString()}));};
 function dropDay(rows,start,end){const a=Date.parse(start),b=Date.parse(end),out=[];for(const w of rows){const s=Date.parse(w.start),e=Date.parse(w.end);if(e<=a||s>=b)out.push(w);else{if(s<a)out.push({start:w.start,end:new Date(a).toISOString()});if(e>b)out.push({start:new Date(b).toISOString(),end:w.end});}}return out;}
 const canRefresh=s=>!s.hidden&&!s.modal&&!s.working&&!s.focused&&!s.dirty&&!s.expanded&&['dashboard','agenda','appointments','home'].includes(s.page);
 // Match local wall times inside each date's actual opening hours, even on offset changes.
 function periodsFor(days,base,start,end,zone){
  const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const label=t=>clock.format(new Date(t));
  const duration=+end-+start;
  if(!(duration>0)||!days.length)throw Error('Confira o início, o fim e os dias escolhidos.');
  return days.map(day=>{
   const offset=Date.parse(day.start)-Date.parse(base.start);
   const a=+start+offset,b=+end+offset;
   if(!day.editable||!day.opening.some(w=>Date.parse(w.start)<=a&&b<=Date.parse(w.end))||
      label(a)!==label(start)||label(b)!==label(end))
     throw Error('O período não cabe na abertura de '+day.day.split('-').reverse().join('/')+'. Ajuste o horário ou retire o dia da seleção.');
   return {start:new Date(a).toISOString(),end:new Date(b).toISOString()};
  });
 }
 const api={merge,dropDay,canRefresh,periodsFor};if(typeof module==='object'&&module.exports)module.exports=api;else root.ElumeSalonCalendarTools=api;
})(typeof window==='object'?window:globalThis);
