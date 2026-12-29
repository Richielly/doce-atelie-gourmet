const crypto=require('node:crypto');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
function origin(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||u.origin!==value)throw Error('O build exige uma origem HTTPS pública válida.');return value;}
function validate(envelope,pin,nonce){
 const p=envelope?.payload;
 if(!p||envelope.public_key!==pin.public_key||p.server_id!==pin.server_id||p.nonce!==nonce||!Number.isSafeInteger(p.revision)||p.revision<1||!['primary','alternative'].includes(p.active)||!p[p.active]||!Array.isArray(p.aliases)||p.aliases.length>64)throw Error('Configuração de build não corresponde à identidade pública fixada.');
 if(!/^[a-f0-9]{64}$/.test(pin.public_key))throw Error('Chave pública inválida.');
 for(const url of [p.primary,p.alternative,...p.aliases].filter(Boolean))origin(url);
 const key=crypto.createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),Buffer.from(pin.public_key,'hex')]),format:'der',type:'spki'});
 if(!crypto.verify(null,Buffer.from(canonical(p)),key,Buffer.from(envelope.signature,'base64url')))throw Error('Assinatura inválida na configuração de build.');
 return p;
}
async function capture(pin,fetcher=fetch){
 if(!Array.isArray(pin.urls)||!pin.urls.length)throw Error('Configure server-bootstrap-source.json antes de gerar Android.');
 let failure;
 for(const source of pin.urls){try{
  origin(source);const nonce=crypto.randomBytes(24).toString('hex');
  const response=await fetcher(source+'/public/server-endpoints?nonce='+nonce,{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Servidor indisponível ao preparar os endereços do app.');
  const text=await response.text();if(text.length>65536)throw Error('Configuração excede o limite.');
  const envelope=JSON.parse(text),p=validate(envelope,pin,nonce);
  if(![p.primary,p.alternative,...p.aliases].includes(source))throw Error('A origem de consulta não pertence ao servidor.');
  // Prove the active endpoint is reachable now, with the same identity and revision.
  const freshNonce=crypto.randomBytes(24).toString('hex');
  const live=await fetcher(p[p.active]+'/public/server-endpoints?nonce='+freshNonce,{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!live.ok)throw Error('O endereço ativo não responde.');
  const body=await live.text();if(body.length>65536)throw Error('Configuração excede o limite.');
  const current=JSON.parse(body),next=validate(current,pin,freshNonce);
  if(next.revision<p.revision||next[next.active]!==p[p.active])throw Error('O Master mudou durante o build; gere novamente.');
  return current;
 }catch(error){failure=error;}}
 throw Error('Não foi possível capturar endereços atuais e verificados. Atualize as URLs públicas em server-bootstrap-source.json se necessário.',{cause:failure});
}
module.exports={capture,validate,canonical};
