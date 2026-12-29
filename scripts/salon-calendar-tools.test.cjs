const {test}=require('node:test'),assert=require('node:assert/strict'),T=require('../salon-calendar-tools.js');
test('atualização automática não interrompe formulário, seletor, painel aberto ou modal',()=>{const base={page:'agenda'};assert.equal(T.canRefresh(base),true);for(const key of ['modal','working','focused','dirty','expanded','hidden'])assert.equal(T.canRefresh({...base,[key]:true}),false);for(const page of ['setup','account','marketing','campaigns'])assert.equal(T.canRefresh({page}),false);});
test('retirar um dia preserva as jornadas anteriores e posteriores, inclusive cruzando meia-noite',()=>{const rows=[{start:'2030-01-06T22:00:00Z',end:'2030-01-09T02:00:00Z'}];const result=T.dropDay(rows,'2030-01-07T03:00:00Z','2030-01-08T03:00:00Z');assert.deepEqual(result,[{start:rows[0].start,end:'2030-01-07T03:00:00.000Z'},{start:'2030-01-08T03:00:00.000Z',end:rows[0].end}]);assert.equal(rows.length,1);});
test('liberar dia mescla períodos sem duplicar horários ou atravessar pausa de abertura',()=>{const rows=[{start:'2030-01-07T12:00Z',end:'2030-01-07T15:00Z'},{start:'2030-01-07T13:00Z',end:'2030-01-07T15:00Z'},{start:'2030-01-07T16:00Z',end:'2030-01-07T21:00Z'}];assert.equal(T.merge(rows).length,2);assert.equal(T.merge([...rows,...rows]).length,2);});

test('jornada em dias alternados valida todas as aberturas antes de publicar',()=>{
 const tools=require('../salon-calendar-tools.js');
 const day=n=>({day:'2030-03-'+n,editable:true,start:'2030-03-'+n+'T03:00:00Z',opening:[{start:'2030-03-'+n+'T12:00:00Z',end:'2030-03-'+n+'T20:00:00Z'}]});
 const a=day(11),b=day(13),period=()=>tools.periodsFor([a,b],a,new Date(a.opening[0].start),new Date(a.opening[0].end),'America/Sao_Paulo');
 assert.deepEqual(period().map(w=>w.start),[a.opening[0].start,b.opening[0].start].map(x=>new Date(x).toISOString()));
 b.opening[0].end='2030-03-13T18:00:00Z';
 assert.throws(period,/13.03.2030/);
});
