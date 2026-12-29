const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup({saved=null,dark=false,blocked=false}={}){
 const writes=[],listeners={},root={dataset:{},style:{}},events={},meta={},media={matches:dark,addEventListener(k,fn){listeners.system=fn;}};
 const document={documentElement:root,readyState:'loading',querySelector:s=>s.startsWith('meta')?meta:null,addEventListener(k,fn){events[k]=fn;},querySelectorAll:()=>[]};
 const window={matchMedia:()=>media,addEventListener(k,fn){listeners[k]=fn;},dispatchEvent(){}};
 const storage={getItem(){if(blocked)throw Error('blocked');return saved;},setItem(k,v){if(blocked)throw Error('blocked');writes.push([k,v]);saved=v;}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../appearance.js'),'utf8'),{window,document,localStorage:storage,CustomEvent:class{},MutationObserver:class{observe(){}},fetch(){throw Error('Appearance must never use the network');}});
 return {api:window.BeelieveAppearance,root,writes,media,listeners,meta,setSaved(v){saved=v;}};
}
test('primeiro desenho acompanha o aparelho sem gravar preferência nem dados da loja',()=>{
 const h=setup({dark:true});assert.equal(h.root.dataset.beeTheme,'dark');assert.equal(h.root.style.colorScheme,'dark');assert.equal(h.api.getPreference(),'system');assert.equal(h.meta.content,'#171c18');assert.equal(h.writes.length,0);
});
test('escolha explícita é local e prevalece sobre alteração do sistema',()=>{
 const h=setup({dark:true});h.api.setPreference('light');assert.equal(h.root.dataset.beeTheme,'light');assert.deepEqual(h.writes,[['beelieve-appearance-v1','light']]);h.media.matches=false;h.listeners.system();h.media.matches=true;h.listeners.system();assert.equal(h.root.dataset.beeTheme,'light');
});
test('automático acompanha mudanças e uma nova abertura restaura a escolha salva',()=>{
 const h=setup({saved:'dark'});assert.equal(h.api.getTheme(),'dark');h.api.setPreference('system');assert.equal(h.api.getTheme(),'light');h.media.matches=true;h.listeners.system();assert.equal(h.api.getTheme(),'dark');assert.equal(setup({saved:'light',dark:true}).api.getTheme(),'light');
});
test('preferência inválida e armazenamento indisponível não impedem uso do aplicativo',()=>{
 const h=setup({saved:'unknown',blocked:true,dark:true});assert.equal(h.api.getPreference(),'system');assert.equal(h.api.setPreference('invalid'),false);assert.equal(h.api.setPreference('light'),true);assert.equal(h.api.getTheme(),'light');
});
test('outra aba atualiza apenas a aparência sem gravar ou reenviar informações',()=>{
 const h=setup();h.setSaved('dark');h.listeners.storage({key:'beelieve-appearance-v1'});assert.equal(h.api.getTheme(),'dark');assert.equal(h.writes.length,0);h.setSaved('light');h.listeners.storage({key:'unrelated-store-draft'});assert.equal(h.api.getTheme(),'dark');
});
test('tema de loja troca a paleta inteira e mantém contraste de texto nas cores escolhidas',()=>{
 const values=new Map(),root={dataset:{},style:{setProperty:(key,value)=>values.set(key,value)}};
 const window={};
 vm.runInNewContext(fs.readFileSync(require.resolve('../store-header.js'),'utf8'),{window,document:{documentElement:root}});
 const theme=window.BeelieveStoreHeader;
 theme.applyTheme({bannerColor:'#A4C',backgroundColor:'#FDF2FF',bannerTextColor:'#FFFFFF'},'#CDDCEF');
 assert.equal(root.dataset.storeTheme,'true');
 assert.equal(values.get('--store-accent'),'#CDDCEF');
 assert.equal(values.get('--store-paper'),'#FDF2FF');
 assert.equal(values.get('--store-banner'),'#AA44CC');
 assert.equal(values.get('--store-action-edge'),'color-mix(in srgb,#CDDCEF 76%,#FFFFFF)');
 assert.equal(theme.gradientEdge('#601A48','#FFFFFF'),'color-mix(in srgb,#601A48 76%,#000000)');
 assert.ok(theme.contrast(values.get('--store-accent'),values.get('--store-accent-ink'))>=4.5);
 theme.applyTheme({bannerColor:'#FFF',bannerTextColor:'#FFF',backgroundColor:'#000'},'invalid');
 assert.equal(values.get('--store-accent'),'#FFFFFF');
 assert.equal(values.get('--store-banner-ink'),'#000000');
 assert.equal(values.get('--store-light-paper'),'color-mix(in srgb,#000000 28%,white)');
});
