const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {capture,canonical}=require('./server-bootstrap.cjs');
function setup(){
 const pair=crypto.generateKeyPairSync('ed25519'),url='https://current.example.test',next='https://active.example.test';
 const pin={server_id:'11111111-1111-4111-8111-111111111111',public_key:pair.publicKey.export({type:'spki',format:'der'}).subarray(-32).toString('hex'),urls:[url]},calls=[];
 const state={server_id:pin.server_id,primary:next,alternative:url,active:'primary',revision:7,aliases:[url,next,'https://retired.example.test']};
 let wrongKey=false,wrongNonce=false;
 const fetcher=async(value,options)=>{calls.push({value,options});const payload={...state,nonce:wrongNonce?'wrong':new URL(value).searchParams.get('nonce')};return new Response(JSON.stringify({payload,public_key:pin.public_key,signature:crypto.sign(null,Buffer.from(canonical(payload)),wrongKey?crypto.generateKeyPairSync('ed25519').privateKey:pair.privateKey).toString('base64url')}));};
 return {pin,state,calls,fetcher,forge:()=>wrongKey=true,badNonce:()=>wrongNonce=true};
}
test('build captures current primary, alternative, historical aliases and fixed identity without credentials',async()=>{
 const h=setup(),result=await capture(h.pin,h.fetcher);assert.equal(result.payload.primary,h.state.primary);assert.deepEqual(result.payload.aliases,h.state.aliases);assert.equal(h.calls.length,2);
 assert.ok(h.calls.every(c=>c.options.redirect==='error'&&c.options.credentials==='omit'&&!c.options.headers));
});
test('build refuses unavailable server, wrong key, nonce or non-HTTPS source',async()=>{
 const h=setup();await assert.rejects(capture(h.pin,async()=>{throw Error('offline');}));
 h.forge();await assert.rejects(capture(h.pin,h.fetcher));const other=setup();other.badNonce();await assert.rejects(capture(other.pin,other.fetcher));
 await assert.rejects(capture({...other.pin,urls:['http://localhost:6001']},other.fetcher));
});
test('build refuses active destination changing during capture',async()=>{
 const h=setup();let calls=0;await assert.rejects(capture(h.pin,(url,options)=>{if(++calls===2){h.state.active='alternative';h.state.revision++;}return h.fetcher(url,options);}));
});
