/* Endpoint transport changes never change the local identity of a shop or resend a write. */
(()=>{
 'use strict';
 if(window.ElumeServerRouting||!window.fetch)return;
 const rawFetch=window.fetch.bind(window),KEY='elume-server-endpoints-v1',records=new Map(),inflight=new Map(),pending=new Map();
 const interval=30000,maximumAge=60000,stamp=()=>typeof performance!=='undefined'?performance.now():Date.now();
 const normalize=value=>{const u=new URL(String(value));if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||u.protocol==='http:'&&u.hostname==='localhost'))throw Error('Endereço de servidor inválido.');return u.origin;};
 const canonical=value=>Array.isArray(value)?'['+value.map(canonical).join(',')+']':value&&typeof value==='object'?'{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}':JSON.stringify(value);
 const bytes=hex=>{if(!/^[a-f0-9]{64}$/i.test(hex))throw Error('Identidade criptográfica inválida.');return Uint8Array.from(hex.match(/../g),x=>parseInt(x,16));};
 const decode=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
 const active=p=>p[p.active];
 function shape(envelope){const p=envelope?.payload;if(!p||!['primary','alternative'].includes(p.active)||!Number.isSafeInteger(p.revision)||p.revision<1||!String(p.server_id).match(/^[a-f0-9-]{36}$/)||!Array.isArray(p.aliases)||p.aliases.length>64)throw Error('Configuração de servidor inválida.');
  for(const url of [p.primary,...(p.alternative?[p.alternative]:[]),...p.aliases])if(normalize(url)!==url)throw Error('Endereço publicado inválido.');if(!active(p))throw Error('O servidor não publicou um destino ativo.');return p;
 }
 async function verify(envelope,nonce,pin){const p=shape(envelope);if(pin&&(pin.public_key!==envelope.public_key||pin.server_id!==p.server_id))throw Error('A identidade do servidor mudou. Nenhuma credencial foi transferida.');if(nonce!==undefined&&p.nonce!==nonce)throw Error('A prova do servidor expirou.');
  const key=await crypto.subtle.importKey('raw',bytes(envelope.public_key),{name:'Ed25519'},false,['verify']);if(!await crypto.subtle.verify('Ed25519',key,decode(envelope.signature),new TextEncoder().encode(canonical(p))))throw Error('A assinatura do endereço não pôde ser confirmada.');if(pin&&p.revision<pin.envelope.payload.revision)throw Error('O servidor respondeu com uma configuração anterior.');return p;
 }
 function save(){try{localStorage.setItem(KEY,JSON.stringify([...records.values()].map(({verifiedAt,route,...record})=>record)));}catch{/* The current verified connection remains usable; no credentials are copied. */}}
 const ready=(async()=>{let saved=[];try{saved=JSON.parse(localStorage.getItem(KEY)||'[]');}catch{}if(!Array.isArray(saved))saved=[];for(const record of saved.slice(0,50)){try{await verify(record.envelope);const p=record.envelope.payload;if(normalize(record.canonical)!==record.canonical||!p.aliases.includes(record.canonical)||!Array.isArray(record.sources)||!record.sources.includes(record.canonical))continue;record.sources=record.sources.filter(x=>p.aliases.includes(x)||x===p.primary||x===p.alternative);records.set(p.server_id,{...record,server_id:p.server_id,verifiedAt:0,route:''});}catch{/* Invalid cache never authorizes a destination. */}}
  // This public snapshot is trusted through the signed application update. It
  // authorizes historical aliases without requiring the retired host to respond.
  // Live nonce-bound proof is still required before credentials leave the device.
  for(const envelope of (Array.isArray(window.ELUME_SERVER_BOOTSTRAP)?window.ELUME_SERVER_BOOTSTRAP:[]).slice(0,10)){try{
   const p=await verify(envelope),existing=records.get(p.server_id);if(existing&&existing.public_key!==envelope.public_key)continue;
   const aliases=[...new Set([p.primary,p.alternative,...p.aliases].filter(Boolean))];
   if([...records.values()].some(r=>r.server_id!==p.server_id&&r.sources.some(x=>aliases.includes(x))))continue;
   const newer=existing&&existing.envelope.payload.revision>p.revision;
   records.set(p.server_id,{...(existing||{}),server_id:p.server_id,public_key:envelope.public_key,canonical:existing?.canonical||p.primary,envelope:newer?existing.envelope:envelope,sources:[...new Set([...(existing?.sources||[]),...aliases])],route:'',verifiedAt:0});
  }catch{/* An invalid bundled snapshot never authorizes a connection. */}}
 })();
 const find=origin=>[...records.values()].find(record=>record.sources.includes(origin));
 async function read(origin,pin){const nonce=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join(''),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
  try{const response=await rawFetch(origin+'/public/server-endpoints?nonce='+nonce,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,headers:{Accept:'application/json'}});if(!response.ok){const error=Error('Não foi possível verificar o endereço do servidor.');error.status=response.status;throw error;}const text=await response.text();if(text.length>65536)throw Error('Prova de servidor excede o limite.');const envelope=JSON.parse(text);const p=await verify(envelope,nonce,pin);if(!p.aliases.includes(origin)&&p.primary!==origin&&p.alternative!==origin)throw Error('Este endereço não foi publicado pelo Master deste servidor.');return envelope;}catch(error){if(error.name==='AbortError'||error.name==='TypeError'||error.status>=500)error.offline=true;throw error;}finally{clearTimeout(timer);}
 }
 function pinOf(record){return {public_key:record.public_key,server_id:record.server_id,envelope:record.envelope};}
 async function accept(envelope,source,previous){let p=envelope.payload;const same=records.get(p.server_id);if(same&&same.public_key!==envelope.public_key)throw Error('Identidade conflitante. Os dados locais foram preservados.');const record=previous||same||{server_id:p.server_id,public_key:envelope.public_key,canonical:source,sources:[source]};const pin=pinOf({...record,envelope});let route=source;
  if(active(p)!==source){try{const target=await read(active(p),pin);if(active(target.payload)!==active(p))throw Error('O destino foi alterado durante a verificação.');envelope=target;p=target.payload;route=active(p);}catch{if(source!==p.primary&&source!==p.alternative)throw Error('O novo destino não pôde ser confirmado. Nenhum dado foi enviado para ele.');}}
  for(const existing of records.values())if(existing.server_id!==p.server_id&&existing.sources.some(x=>[source,route].includes(x)))throw Error('Endereço já vinculado a outro servidor.');
  const next={...record,envelope,route,verifiedAt:stamp(),sources:[...new Set([...record.sources,source,route])].filter(x=>p.aliases.includes(x)||x===p.primary||x===p.alternative)};records.set(next.server_id,next);save();return next;
 }
 async function refresh(record,force=false){if(!force&&record.verifiedAt&&stamp()-record.verifiedAt<interval)return record;const id=record.server_id;if(inflight.has(id))return inflight.get(id);const task=(async()=>{let error;const p=record.envelope.payload;for(const source of [...new Set([record.route,active(p),p.primary,p.alternative,...record.sources].filter(Boolean))]){try{return await accept(await read(source,pinOf(record)),source,record);}catch(e){error=e;}}throw error||Error('Nenhum endereço verificado está disponível.');})();inflight.set(id,task);try{return await task;}finally{inflight.delete(id);}}
 function savedStores(){const values=[];for(const key of ['doce-saved-shops-v1','doce-notice-admin-stores','doce-admin-last-store']){try{const value=JSON.parse(localStorage.getItem(key)||'null');values.push(...(Array.isArray(value)?value:value?[value]:[]).map(store=>({...store,role:key==='doce-saved-shops-v1'?'customer':'admin'})));}catch{}}return values;}
 function hasLocal(api,id,role){try{const key=JSON.stringify([api,id]);if(role==='professional')return !!localStorage.getItem('salon-professional:'+key);if(role==='admin'){if(localStorage.getItem('doce-admin-draft-v2:'+key)||localStorage.getItem('doce-pending-workspace:'+api+':'+id))return true;for(const name of ['doce-notice-admin-stores','doce-admin-last-store']){const value=JSON.parse(localStorage.getItem(name)||'null');if((Array.isArray(value)?value:value?[value]:[]).some(s=>s.id===id&&s.api===api))return true;}return false;}return !!localStorage.getItem('doce-customer-v2:'+key)||!!localStorage.getItem('doce-cart:'+key);}catch{return false;}}
 async function adminKeyExists(api,id){if(typeof indexedDB==='undefined')return false;return new Promise(resolve=>{const request=indexedDB.open('doce-atelie-admin-keys',1);request.onupgradeneeded=()=>request.transaction.abort();request.onerror=()=>resolve(false);request.onsuccess=()=>{const database=request.result;if(!database.objectStoreNames.contains('keys')){database.close();resolve(false);return;}const tx=database.transaction('keys','readonly'),bucket=tx.objectStore('keys'),name='doce-admin-key-'+id+'@'+api,privateKey=bucket.get(name),publicKey=bucket.get(name+'-public');tx.oncomplete=()=>{database.close();resolve(!!privateKey.result&&!!publicKey.result);};tx.onerror=()=>{database.close();resolve(false);};};});}
 async function localNamespace(store,record,role){const input=normalize(store.api),p=record.envelope.payload,exists=async api=>hasLocal(api,store.id,role)||(role==='admin'&&await adminKeyExists(api,store.id));if(await exists(input))return input;for(const candidate of [...new Set([record.canonical,...record.sources,...p.aliases])]){if(!await exists(candidate))continue;if(!record.sources.includes(candidate)){const proof=await read(candidate,pinOf(record));record=await accept(proof,candidate,record);}return candidate;}return record.canonical;}
 async function resolve(store,role='customer'){await ready;const origin=normalize(store.api),known=find(origin);if(known){pending.delete(origin);const current=await refresh(known);return {...store,api:await localNamespace(store,current,role)};}
  let envelope;try{envelope=await read(origin);}catch(error){if(error.status===404||error.status===503){pending.set(origin,store);return store;}if(error.name==='NotSupportedError'&&!savedStores().some(previous=>previous.id===store.id&&previous.api!==origin))return store;throw error;}
  pending.delete(origin);const same=records.get(envelope.payload.server_id);if(same){await verify(envelope,undefined,pinOf(same));const current=await accept(envelope,origin,same);return {...store,api:await localNamespace(store,current,role)};}
  // A new URL cannot claim an old store's storage merely by repeating its shop ID.
  for(const previous of savedStores().filter(x=>x.id===store.id&&x.api!==origin&&envelope.payload.aliases.includes(x.api))){const proof=await read(normalize(previous.api));if(proof.public_key!==envelope.public_key||proof.payload.server_id!==envelope.payload.server_id)throw Error('Não foi possível confirmar que os endereços pertencem ao mesmo servidor.');const old=await accept(proof,normalize(previous.api));const current=await accept(envelope,origin,old);return {...store,api:await localNamespace(store,current,role)};}
  const current=await accept(envelope,origin);return {...store,api:await localNamespace(store,current,role)};
 }
 function canonicalApi(value){try{return find(normalize(value))?.canonical||value;}catch{return value;}}
 function currentApi(value){try{return find(normalize(value))?.route||value;}catch{return value;}}
 function publicApi(value){try{return find(normalize(value))?.envelope.payload.primary||value;}catch{return value;}}
 function transport(input,init,url){const options={...init,redirect:'error'};if(typeof Request!=='undefined'&&input instanceof Request)return rawFetch(new Request(url,input),options);return rawFetch(url,options);}
 const apiPath=/^\/(?:identity\/accounts(?:\/|$)|public\/shops\/|public\/shop-codes\/|admin\/shops\/|auth\/shops\/|professional\/shops\/|health\/ready$|version$)/;
 async function routedFetch(input,init,url){await ready;let record=find(url.origin);if(!record)return rawFetch(input,init);if(init?.signal?.aborted)throw new DOMException('Operação cancelada.','AbortError');
  try{record=await refresh(record);}catch(error){if(!record.verifiedAt||stamp()-record.verifiedAt>maximumAge)throw error;}
  const target=record.route+url.pathname+url.search;try{return await transport(input,init,target);}catch(error){const method=String(init?.method||input?.method||'GET').toUpperCase();if(!['GET','HEAD'].includes(method)||init?.signal?.aborted)throw error;
   const updated=await refresh({...record,route:'',verifiedAt:0},true);if(updated.route===record.route)throw error;return transport(input,init,updated.route+url.pathname+url.search);
  }
 }
 window.fetch=async function(input,init){
  let target;
  try{target=new URL(typeof input==='string'||input instanceof URL?input:input.url,document.baseURI);}catch{return rawFetch(input,init);}
  if(!apiPath.test(target.pathname))return rawFetch(input,init);
  const report=!!window.BeelieveConnection&&!['/health/ready','/version'].includes(target.pathname);
  const signal=init?.signal||input?.signal;
  try{
   const response=await routedFetch(input,init,target);
   if(report&&!signal?.aborted)window.BeelieveConnection?.observe(target.origin,response.status);
   return response;
  }catch(error){
   if(report&&!signal?.aborted&&error.name!=='AbortError')window.BeelieveConnection?.observe(target.origin,0);
   throw error;
  }
 };
 async function poll(){await ready;await Promise.allSettled([...records.values()].map(record=>refresh(record)));await Promise.allSettled([...pending.values()].map(resolve));}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void poll();});setInterval(()=>{if(!document.hidden)void poll();},interval);
 const bootstrap=async()=>{await ready;const stores=savedStores();try{const p=new URL(location.href).searchParams,id=p.get('shop')||p.get('loja'),api=p.get('api')||(id?location.origin:'');if(id&&api)stores.push({id,api,role:p.get('role')||(p.has('admin')||location.pathname==='/admin'?'admin':'customer')});const lastApi=localStorage.getItem('doce-api-url'),lastId=localStorage.getItem('doce-shop-id');if(lastApi&&lastId)stores.push({id:lastId,api:lastApi,role:'admin'});for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith('salon-professional:')){const [api,id]=JSON.parse(key.slice('salon-professional:'.length));stores.push({api,id,role:'professional'});}}}catch{}const unique=new Map(stores.filter(x=>x?.id&&x?.api).map(x=>[x.api+'|'+x.id+'|'+x.role,x]));await Promise.allSettled([...unique.values()].slice(0,50).map(store=>resolve(store,store.role||'customer')));};
 void ready.then(bootstrap);
 window.ElumeServerRouting={resolve,canonicalApi,currentApi,publicApi,ready,poll,verify,canonical};
})();
