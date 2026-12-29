// O utilizador é validado no servidor. O fragmento só escolhe a sessão deste navegador.
import {ligarDaniela} from '../daniela.js?v=origem1';
import {ligarChamada} from '../telefonar.js?v=joana2';
import {ligarRegras} from './regras.js?v=joana2';
import {ligarConversas} from '../conversas.js?v=1';
import {estados as states,bloqueada as blocked,normalizar as semAcentos,numero,pesquisar,ordenar,idValido,categoria,pessoas} from './empresas.js?v=3';
import {lerContacto,preencherContacto,marcarErro,limparErro,ligarContactos,outroContacto} from './contacto.js?v=joana2';
import {ligarImportacao} from './importar.js?v=1';
const API='https://lisboa-concierge-production.up.railway.app/api/comercial/acores';
const SESSAO='febrero.comercial.acores';
const admin=location.hash==='#pedro';
const $=id=>document.getElementById(id);
const local='Atlantic/Azores';
const horario=new Intl.DateTimeFormat('pt-PT',{timeZone:local,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dia=new Intl.DateTimeFormat('pt-PT',{timeZone:local,day:'2-digit',month:'short',year:'numeric'});
const instante=s=>new Date(s).getTime();
function quando(s){
 if(!s||!Number.isFinite(instante(s)))return '';
 const t=new Date(s);
 return dia.format(t)+' · '+horario.format(t)
}
function localISO(t){
 if(!t||!Number.isFinite(instante(t)))return '';
 return new Date(t).toLocaleString('sv-SE',{timeZone:local,hourCycle:'h23'}).slice(0,16).replace(' ','T')
}
function utc(s){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s))throw Error('Indica a data e a hora do retorno.');
 const t=Date.parse(s+':00Z');
 // Açores = UTC no verão e UTC−1 no inverno. Na transição nunca adivinhar uma hora.
 const validos=[t,t+3600000].filter(v=>localISO(v)===s);
 if(validos.length!==1)throw Error('Escolhe outra hora. Esta coincide com a mudança de hora nos Açores.');
 if(validos[0]<=Date.now())throw Error('Escolhe uma hora futura nos Açores.');
 return new Date(validos[0]).toISOString()
}
const allowedTest=new Set(['pediu_email','interesse','enviado','passada']);
const state=c=>blocked(c)?'recusou':c.estado||'nova';
const nameOf=c=>c.empresa||c.contacto||'Contacto';
const filters={
 all:['Todas',()=>true],
 calls:['Por ligar',c=>['nova','sem_resposta'].includes(state(c))],
 due:['Retornos',c=>state(c)==='retorno'],
 next:['A acompanhar',c=>allowedTest.has(state(c))&&state(c)!=='passada']
};
let token='', user=null, active=null, telId=null, view='all', timer, revision=0;
let loading=false, saving=false, testing=false, stale=false, dirty=false, edited=false, trial=null;
let sig='Joana Pereira';
const demo='https://www.gigacorp.pt/demo/empresa/';
const booking='https://www.gigacorp.pt/marcar/joana/';
const teste='https://www.gigacorp.pt/analise/';
const marcarPedro='https://febreroai.com/marcar/pedro/';
// Só os dois endereços oficiais do mesmo teste podem levar o código para o modelo.
function linksTeste(result){
 const codigo=typeof result.url==='string'&&result.url.match(/\?c=([\w-]{3,48})$/)?.[1];
 if(!codigo)return null;
 const query='?c='+codigo;
 const aceite=(url,base)=>url===base+query||url===base.replace('www.gigacorp.pt','febreroai.com')+query;
 if(!aceite(result.url,teste)||!aceite(result.demoUrl,demo))return null;
 return {individual:teste+query,personalDemo:demo+query};
}
const daniela=ligarDaniela({raiz:$('emails-comerciais'),api:request,quando,admin,area:'joana',aoEnviar:aposEnvio});
const conversas=ligarConversas({api:request});
const regras=ligarRegras({api:request,admin});
const botaoChamada=ligarChamada({api:request,area:'joana',admin,aoGuardarNotas:async id=>{
 if(!user||saving||testing||!token)return;
 if(!await reload()||active?.id!==id||!$('sheet').open)return;
 const nova=user.empresas.find(v=>v.id===id);
 if(!nova||nova.versao===active.versao)return;
 if(dirty||edited||saving||testing||trial||outroContacto()){
  msg('detailMsg','A Daniela atualizou a ficha. Copia as alterações por guardar e volta a abrir a ficha para rever as notas da chamada.',true);
  return;
 }
 detail(nova);
}});
const limparImportacao=ligarImportacao({api:request,avisar:msg,autorizado:()=>!!token&&!!user&&!loading&&!saving&&!$('sheet').open,
 atualizar:async(resumo,incerto=false)=>{
  if(!incerto){view='all';$('query').value=$('where').value=$('status').value=$('category').value=''}
  const ok=await reload();
  if(token)msg('notice',resumo+(ok?'':' Atualiza a lista para confirmar o resultado.'),incerto||!ok);
 }});
let pedida=admin?new URLSearchParams(location.search).get('empresa'):null;
let criarAoEntrar=admin&&pedida===null&&new URLSearchParams(location.search).get('nova')==='1';
async function aposEnvio(e){
 if(!await reload())throw Error('Atualização indisponível.');
 if(!active?.id||!$('sheet').open||active.id!==e.empresaId)return;
 const c=user.empresas.find(v=>v.id===e.empresaId);
 if(!c||dirty||edited){
  lockRecord();
  msg('detailMsg','Email enviado. Recarrega a ficha para veres o registo antes de continuares.',true);
  return
 }
 detail(c);
 msg('detailMsg','Email enviado e registado no histórico.');
}
function node(tag,text='',style=''){
 const e=document.createElement(tag);e.textContent=text;if(style)e.className=style;return e
}
function icon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 use.setAttribute('href','#i-'+name);svg.setAttribute('aria-hidden','true');svg.append(use);return svg
}
function msg(id,text='',error=false){
 $(id).textContent=text;$(id).classList.toggle('error',error)
}
function link(url,hosts){
 try{
  const x=new URL(url);
  if(!['http:','https:'].includes(x.protocol)||x.username||x.password)return '';
  if(hosts&&(x.protocol!=='https:'||!hosts.includes(x.hostname)||x.port))return '';
  return x.href
 }catch{return ''}
}
function connectTo(label,url){
 const a=node('a',label,'text');a.target='_blank';a.rel='noopener noreferrer';a.href=url;a.append(icon('abrir'));return a
}
function statusOption(v,label){return new Option(label,v)}
for(const [v,label] of Object.entries(states)){
 $('status').append(statusOption(v,label));$('result').append(statusOption(v,label))
}
$('status').prepend(statusOption('','Todos os estados'));$('status').value='';
for(const [id,[label]] of Object.entries(filters)){
 const b=node('button','','metric');b.append(node('span',label),node('b'));
 b.onclick=()=>{view=id;$('status').value='';draw()};b.dataset.id=id;
 $('summary').append(b)
}
for(let n=1;n<12;n++){
 const u=document.createElementNS('http://www.w3.org/2000/svg','use');
 u.setAttribute('href','#costa');u.setAttribute('transform','translate(269 163) scale('+(1+n*.045)+' '+(1+n*.154)+') translate(-269 -163)');
 u.setAttribute('opacity',String(.43-n*.031));u.setAttribute('stroke-width','.62');
 $('isobatas').append(u)
}
function fixedSession(s){
 clearTimeout(timer);
 token=s?.token||'';
 try{if(s)sessionStorage.setItem(SESSAO,JSON.stringify(s));else sessionStorage.removeItem(SESSAO)}catch{}
 if(s)timer=setTimeout(()=>endSession('Sessão terminada. Pede outro código.'),Math.max(0,s.expira-Date.now()))
}
function showLogin(info=''){
 $('loading').hidden=true;$('sign').hidden=false;
 $('identify').hidden=false;$('verify').hidden=true;$('verify').reset();
 msg('loginMsg',info,!!info)
}
function endSession(info=''){
 revision++;
 document.dispatchEvent(new Event('comercial:sair'));
 daniela.limpar();conversas.limpar();limparImportacao();
 clearTimeout(timer);
 if(admin){
  try{if(localStorage.getItem('fin_token')===token)localStorage.removeItem('fin_token')}catch{}
  try{sessionStorage.removeItem('comercial.equipa.voltar')}catch{}
 }
 if($('sheet').open)$('sheet').close();
 user=active=telId=trial=null;view='all';token='';stale=saving=testing=edited=dirty=false;
 $('actions').hidden=$('dashboard').hidden=true;
 $('create').disabled=$('import').disabled=true;
 for(const id of ['record','identify','verify'])$(id).reset();
 preencherContacto();
 for(const id of ['list','identity','count','where','category','categories','company','companyLinks','activity','intro','hook','to','records','trialMsg','notice','detailMsg','copied','saved','switchHint'])$(id).replaceChildren();
 for(const id of ['draft','subject','query','status','return','recipient','notes','person'])$(id).value='';
 for(const b of $('summary').children)b.lastChild.textContent='';
 if(admin){location.replace('/admin/');return}
 fixedSession(null);showLogin(info)
}
async function request(path,data){
 const auth=path!=='/codigo'&&path!=='/entrar';
 const generation=revision;
 let response,body;
 try{
  response=await fetch(API+path,{
   method:data?'POST':'GET',cache:'no-store',credentials:'omit',redirect:'error',
   headers:{...(auth?{authorization:'Bearer '+token}:{}),...(data?{'content-type':'application/json'}:{})},
   body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(path==='/emails'&&data?90000:path==='/voz'?45000:20000)
  });
  body=path==='/guiao'&&response.ok&&response.headers.get('content-type')?.startsWith('application/pdf')
   ? await response.blob()
   : await response.json().catch(()=>null)
 }catch{throw Error('Sem resposta do servidor. Confirma a ligação e atualiza o painel.')}
 if(generation!==revision)throw Error('Sessão terminada.');
 if(auth&&response.status===401){endSession('Sessão terminada. Pede outro código.');throw Error('Sessão terminada.')}
 if(!response.ok||!body)throw Object.assign(Error(body?.error||'O serviço não está disponível.'),{status:response.status,code:body?.code});
 return body
}
$('identify').onsubmit=async e=>{
 e.preventDefault();const button=$('identify').querySelector('button');if(button.disabled)return;
 button.disabled=true;msg('loginMsg','A pedir o código…');
 const fields=new FormData($('identify'));
 const data={email:fields.get('email').trim().toLowerCase(),telefone:fields.get('telefone').trim()};
 try{
  await request('/codigo',data);telId=data;
  $('identify').hidden=true;$('verify').hidden=false;$('code').value='';$('code').focus();
  msg('loginMsg','Consulta a conversa privada com a Daniela no Telegram. O código é pessoal.')
 }catch(err){msg('loginMsg',err.message,true)}finally{button.disabled=false}
};
$('change').onclick=()=>{telId=null;showLogin()};
$('verify').onsubmit=async e=>{
 e.preventDefault();if(!telId)return;
 const b=$('verify').querySelector('button');if(b.disabled)return;
 b.disabled=$('change').disabled=true;msg('loginMsg','A verificar o código…');
 try{
  const s=await request('/entrar',{...telId,codigo:$('code').value});
  if(!s.token||!(s.expira>Date.now()))throw Error('Código expirado. Pede outro código.');
  fixedSession({token:s.token,expira:s.expira});telId=null;
  $('identify').reset();$('verify').reset();$('sign').hidden=true;$('loading').hidden=false;
  await reload()
 }catch(err){$('code').value='';msg('loginMsg',err.message,true)}
 finally{b.disabled=$('change').disabled=false}
};
$('logout').onclick=()=>{
 if(!admin&&token)request('/sair',{}).catch(()=>{});
 endSession()
};
addEventListener('storage',e=>{
 if(admin&&(!e.key||e.key==='fin_token')&&e.newValue!==token)endSession()
});
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
function timeNow(){$('clock').textContent=horario.format(new Date())}
timeNow();setInterval(timeNow,30000);
async function reload(){
 if(loading||!token)return false;
 loading=true;$('refresh').disabled=$('create').disabled=$('import').disabled=true;
 try{
  const d=await request('/painel');
  if(!Array.isArray(d.empresas)||!!d.admin!==admin)throw Error('Não foi possível validar a área comercial.');
  if(admin?d.marcarUrl!==marcarPedro:![booking,'https://febreroai.com/marcar/joana/'].includes(d.marcarUrl))throw Error('É preciso atualizar o painel para validar o link da reunião.');
  user=d;sig=admin?'Joana Pereira':d.nome||'Joana Pereira';
  $('demo').href=$('detailDemo').href=demo;
  $('book').href=admin?marcarPedro:booking;
  $('bookFrom').textContent=admin?'Pedro Febrero':'Joana Pereira';
  $('loading').hidden=$('sign').hidden=true;$('dashboard').hidden=$('actions').hidden=false;
  $('identity').textContent=admin?'Pedro · Equipa de '+sig:sig+' · Construção';
  $('back').hidden=!admin;msg('notice');
  daniela.sincronizar(d);conversas.ativar();regras.ativar();
  const cat=$('category').value;
  const tipos=new Map();
  for(const s of ['Açores','Lisboa',...d.empresas.map(categoria)])if(!tipos.has(semAcentos(s)))tipos.set(semAcentos(s),s);
  const nomes=[...tipos.values()].sort((a,b)=>a.localeCompare(b,'pt'));
  $('categories').replaceChildren(...nomes.map(v=>statusOption(v,v)));
  $('category').replaceChildren(statusOption('','Todas as categorias'),...nomes.map(v=>statusOption(v,v)));
  $('category').value=tipos.get(semAcentos(cat))||'';
  const previous=$('where').value;
  const places=[...new Set(d.empresas.map(c=>c.localidade).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt'));
  $('where').replaceChildren(statusOption('','Todas as localidades'),...places.map(t=>statusOption(t,t)));
  $('where').value=places.includes(previous)?previous:'';
  draw();
  // A ligação identifica apenas uma ficha já autorizada nesta sessão.
  if(criarAoEntrar){
   criarAoEntrar=false;
   try{history.replaceState(null,'',location.pathname+'#pedro')}catch{}
   detail();
  }else if(admin&&pedida!==null){
   const id=pedida;pedida=null;
   const c=idValido(id)&&d.empresas.find(v=>v.id===id);
   try{history.replaceState(null,'',location.pathname+'#pedro')}catch{}
   if(c)detail(c);
   else msg('notice','Essa ficha já não está disponível. Confirma a empresa na lista.',true)
  }
  return true
 }catch(err){
  if(token&&!user){$('loading').hidden=true;$('dashboard').hidden=$('actions').hidden=false;$('back').hidden=!admin}
  if(token)msg('notice',err.message,true);return false
 }finally{loading=false;$('refresh').disabled=false;$('create').disabled=$('import').disabled=!user}
}
$('refresh').onclick=()=>reload();
$('guide').onclick=async()=>{
 if(!token||!user||$('guide').disabled)return;
 $('guide').disabled=true;msg('notice','A preparar o guião…');
 try{
  const file=await request('/guiao');
  if(!(file instanceof Blob)||!file.size)throw Error('O guião não está disponível. Tenta novamente mais tarde.');
  const url=URL.createObjectURL(file),a=node('a');
  a.href=url;a.download='Guiao-Joana-Pereira-GigaCorp-AI.pdf';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  msg('notice','Guião em PDF disponível nas transferências.')
 }catch(err){if(token)msg('notice',err.message,true)}
 finally{$('guide').disabled=false}
};
if ($('copyBooking')) $('copyBooking').onclick=async()=>{
 if(!user||!booking)return;
 try{
  await navigator.clipboard.writeText(booking);
  msg('notice','Link da Joana copiado. A origem acompanha a marcação dos 30 minutos.')
 }catch{msg('notice','Copia o link da Joana · '+booking)}
};
function phone(c){
 const digits=numero(c);
 if(!digits)return node('span',blocked(c)?'Não contactar':'Sem telefone','unavailable');
 const display=digits.match(/.../g).join(' ');
 const call=node('a',display,'btn call');call.prepend(icon('ligar'));call.href='tel:+351'+digits;
 call.setAttribute('aria-label','Ligar para '+nameOf(c)+' · '+display);
 const grupo=node('div','','opcoesTelefone');
 grupo.append(call);
 const b=botaoChamada(c.empresa?c:{...c,empresa:nameOf(c)});
 if(b)grupo.append(b);
 return grupo
}
function entry(c,corresponde){
 const row=node('article','','entry'),open=node('button','','open');
 const title=node('span'),place=node('span',categoria(c),'place'),status=node('span','','state');
 const pessoa=c.contacto&&c.contacto!==nameOf(c)?c.contacto:'';
 const n=blocked(c)?0:pessoas(c).length;
 title.append(node('strong',nameOf(c)),node('small',[pessoa,c.cargo,c.atividade,n>1?n+' contactos':''].filter(Boolean).join(' · ')));
 title.firstChild.append(icon('chevron'));
 open.setAttribute('aria-label','Abrir ficha de '+nameOf(c)+' · '+(blocked(c)?'Não contactar':states[state(c)]));
 if(c.localidade||c.ilha)place.append(node('small',[c.localidade,c.ilha].filter(Boolean).join(' · ')));
 const badge=node('span',c.bloqueada&&c.estado!=='recusou'?'Excluída':states[state(c)]||'Por ligar','badge');
 badge.dataset.state=state(c);status.append(badge);
 if(state(c)==='retorno'&&c.retorno)status.append(node('small',quando(c.retorno),instante(c.retorno)<=Date.now()?'due':''));
 const soOutro=n>1&&corresponde&&!corresponde({...c,contactos:[c],dominiosPesquisa:[]});
 open.append(title,place,status);open.onclick=()=>detail(c);
 row.append(open);
 if(soOutro){
  const escolher=node('button','Escolher pessoa na ficha','btn outline');
  escolher.type='button';
  escolher.onclick=()=>{detail(c);$('switchPerson').focus()};
  row.append(escolher);
 }else row.append(phone(c));
 return row
}
function draw(){
 if(!user)return;
 const term=semAcentos($('query').value),place=$('where').value,st=$('status').value,cat=semAcentos($('category').value);
 const corresponde=pesquisar(term);
 const options=user.empresas.filter(c=>(!cat||semAcentos(categoria(c))===cat)&&(!place||c.localidade===place)&&corresponde(c));
 for(const b of $('summary').children){
  const key=b.dataset.id;
  b.setAttribute('aria-pressed',String(!st&&view===key));
  b.lastChild.textContent=options.filter(filters[key][1]).length
 }
 const list=options.filter(c=>st?state(c)===st:filters[view][1](c));
 list.sort(ordenar(view==='due'||st==='retorno'));
 $('count').textContent=list.length+(list.length===1?' ficha':' fichas')+((view==='due'||st==='retorno')?' · por data de retorno':' · por prioridade');
 $('clear').hidden=!term&&!place&&!st&&!cat&&view==='all';
 $('list').replaceChildren(...list.map(c=>entry(c,term&&corresponde)));
 if(!list.length)$('list').append(node('p','Nenhuma ficha nesta seleção.','empty'))
}
$('query').oninput=draw;$('category').onchange=$('where').onchange=draw;$('status').onchange=()=>{view='all';draw()};
$('clear').onclick=()=>{view='all';$('query').value=$('where').value=$('status').value=$('category').value='';draw()};
$('create').onclick=()=>{
 if(token&&user&&!loading&&!saving&&!$('sheet').open)detail();
};
$('edit').onclick=()=>{
 if(!active?.id||stale||saving||testing||blocked(active))return;
 $('business').focus({preventScroll:true});$('record').scrollIntoView({block:'start'})
};
function avisarPedro(){
 return !admin&&$('result').value==='passada'&&
  (active?.estado!=='passada'||$('notes').value.trim()!==(active?.nota||'').trim())
}
function resultChanged(){
 const v=$('result').value;
 $('returnRow').hidden=v!=='retorno';$('return').required=v==='retorno';
 $('notes').required=v==='passada';
 $('save').classList.toggle('danger',v==='recusou');
 $('save').textContent=avisarPedro()?'Guardar e avisar o Pedro':v==='recusou'?'Registar recusa':active?.id?'Guardar ficha':'Criar ficha';
 $('consequence').textContent=({
  passada:admin?'A nota fica visível para a Joana. Não é feita uma reserva.':avisarPedro()?'Resume o pedido e confirma quem decide. O Pedro recebe a nota. Não é feita uma reserva.':'O Pedro já recebeu esta oportunidade. Se mudares a nota, recebe a atualização.',
  recusou:'A recusa bloqueia o contacto nesta lista.',
  retorno:'O retorno fica registado nesta lista. Não é criado um convite.',
  enviado:'Escolhe este resultado só depois de enviares o email.',
  pediu_email:'Confirma o endereço combinado antes de preparares a mensagem.'
 })[v]||'';
 const mudou=outroContacto()||!!active&&(
  String(active.email||'').trim().toLowerCase()!==$('recipient').value.trim().toLowerCase()||
  numero(active)!==numero({telefone:$('phone').value}));
 $('prepare').hidden=!active?.id||v==='recusou'||stale||blocked(active)||mudou;
 $('companyLinks').hidden=$('prepare').hidden;
 const referencia=mudou&&!$('recipient').value.trim()&&!$('phone').value.trim();
 $('applyPerson').hidden=!mudou||stale||v==='recusou';
 $('applyPerson').textContent=referencia?'Guardar ficha':'Guardar ficha e usar';
 $('switchPerson').disabled=$('applyPerson').disabled=saving||testing||stale;
 $('switchHint').textContent=stale?'Atualiza a ficha antes de continuar.':referencia?'Sem dados diretos, a pessoa fica na ficha e mantém-se o contacto principal.':
  mudou?'Guarda a ficha para usar esta pessoa. Não será enviada nenhuma mensagem.':
  [active?.email,active?.telefone].filter(Boolean).join(' · ');
 if(v==='recusou'||mudou)$('editor').hidden=true
}
function detail(c={estado:'nova',categoria:$('category').value||'Açores'}){
 active=c;dirty=edited=stale=false;trial=null;
 const criar=!c.id;
 $('sheet').classList.toggle('creating',criar);
 $('edit').hidden=criar||blocked(c);
 $('backList').hidden=!admin;
 $('company').textContent=criar?'Nova ficha':nameOf(c);
 $('activity').textContent=criar?'Guarda o contacto para ligar ou pedir um email à Daniela.':
  [c.contacto!==nameOf(c)&&c.contacto,c.cargo,categoria(c),c.atividade,c.localidade,c.ilha].filter(Boolean).join(' · ');
 $('companyLinks').replaceChildren();$('record').hidden=blocked(c);
 $('help').hidden=$('prepare').hidden=criar||blocked(c);
 $('blocked').hidden=!blocked(c);
 if(!criar&&!blocked(c)){
  $('companyLinks').append(phone(c));
  const pedir=node('button','Pedir email à Daniela','dm-btn dm-empresa');
  pedir.type='button';pedir.prepend(icon('mail'));
  pedir.onclick=()=>{
   if(active?.id!==c.id||stale||saving||testing||blocked(c)||outroContacto())return;
   if(!c.email||$('recipient').value.trim().toLowerCase()!==c.email.toLowerCase()||$('result').value==='recusou'){
    msg('detailMsg','Confirma o email e guarda a ficha antes de pedir o rascunho.',true);
    $('recipient').focus();return
   }
   if(dirty){msg('detailMsg','Guarda as alterações antes de pedir o email.',true);$('save').focus();return}
   daniela.ficha(c,{teste:!!trial})
  };
  $('companyLinks').append(pedir);
  if(link(c.site))$('companyLinks').append(connectTo('Site',link(c.site)));
  if(link(c.fonte)&&link(c.fonte)!==link(c.site))$('companyLinks').append(connectTo('Fonte',link(c.fonte)))
 }
 const specific=semAcentos(c.atividade);
 const role=/arquitet|engenharia|projet/.test(specific)?'os projetos e as medições':
  /distribui|fornecimento|materiais|comercio/.test(specific)?'as cotações e as encomendas':'os orçamentos';
 $('intro').textContent='“Bom dia, fala a Joana Pereira, da GigaCorp AI. Podia falar com quem acompanha '+role+'? Ajudamos equipas a poupar tempo com os programas que já usam. Tem um minuto?”';
 $('hook').textContent=c.gancho||'No último orçamento, o que demorou mais tempo a preparar?';
 $('help').querySelector('details').open=false;
 $('editor').hidden=true;$('reload').hidden=true;$('fields').disabled=false;
 $('history').open=false;$('records').replaceChildren();
 const history=Array.isArray(c.historico)?[...c.historico].reverse():[];
 $('history').hidden=!history.length;
 for(const h of history){
  const card=node('div');
  const autor=({pedro:'Pedro',joana:'Joana',daniela:'Daniela'})[semAcentos(h.por)]||'Equipa';
  card.append(node('small',[quando(h.em),autor,states[h.estado]||'Atualização'].filter(Boolean).join(' · ')));
  if(h.nota)card.append(node('p',h.nota));
  $('records').append(card)
 }
 preencherContacto(blocked(c)?{}:{...c,categoria:categoria(c)});$('result').value=state(c);$('return').value=localISO(c.retorno);
 $('subject').value=$('draft').value='';
 msg('detailMsg');msg('copied');msg('trialMsg');msg('saved');
 resultChanged();
 if(blocked(c))$('prepare').hidden=true;
 if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=0;
 if(criar)$('business').focus({preventScroll:true});
}
function mayClose(){
 return !(saving||testing)&&(!(dirty||edited)||confirm('Fechar a ficha sem guardar as alterações ou o rascunho?'))
}
$('sheet').oncancel=e=>{if(!mayClose())e.preventDefault()};
$('backList').onclick=e=>{if(!admin||!mayClose())e.preventDefault()};
$('close').onclick=()=>{if(mayClose())$('sheet').close()};
$('sheet').onclose=()=>{if(!$('sheet').open){active=null;trial=null;dirty=edited=false;preencherContacto()}};
$('record').oninput=$('record').onchange=e=>{
 if(!active||stale||saving||testing)return;
 if(e?.target===$('personIndex'))return;
 msg('saved');
 dirty=true;limparErro();resultChanged();updateTrial();
 const address=$('recipient').value.trim().toLowerCase();
 $('to').textContent='Destinatário · '+(address||'por confirmar');
 // Um link gerado para a caixa anterior nunca deve acompanhar outra morada.
 if(trial&&(outroContacto()||address!==active.email.toLowerCase())){
  $('editor').hidden=true;
  msg('detailMsg','O teste foi criado para '+active.email+'. Guarda o novo email antes de preparar outro teste.',true)
 }else msg('detailMsg')
};
ligarContactos({alterado:()=>$('record').oninput(),disponivel:()=>!!active&&!saving&&!testing&&!stale&&!blocked(active)});
$('result').onchange=resultChanged;
function lockRecord(){
 stale=true;$('fields').disabled=true;$('reload').hidden=false;
 $('companyLinks').replaceChildren();$('editor').hidden=$('prepare').hidden=$('edit').hidden=true;
 resultChanged()
}
$('reload').onclick=async()=>{
 if(!active||!mayClose())return;
 const id=active.id;
 $('reload').disabled=true;
 try{
  if(!await reload()){msg('detailMsg','Não foi possível atualizar. Tenta novamente.',true);return}
  if(!active||active.id!==id)return;
  const c=id&&user.empresas.find(v=>v.id===id);
  if(c)detail(c);else $('sheet').close()
 }finally{$('reload').disabled=false}
};
$('record').onsubmit=async e=>{
 e.preventDefault();
 if(!user||!token||!active||blocked(active)||saving||testing||stale||loading)return;
 const c=active,criar=!c.id,estado=$('result').value,sessao=revision;
 limparErro();msg('saved');
 try{
  const dados=lerContacto();
  dados.estado=estado;dados.retorno='';
  if(!dados.email&&['pediu_email','enviado'].includes(estado)){marcarErro('recipient','Indica o email confirmado para este estado.');return}
  if(estado==='retorno'){
   const semAlteracao=c.estado==='retorno'&&c.retorno&&localISO(c.retorno)===$('return').value;
   try{dados.retorno=semAlteracao?c.retorno:utc($('return').value)}
   catch(err){marcarErro('return',err.message);return}
  }
  if(estado==='passada'&&!dados.nota){marcarErro('notes','Escreve uma nota para o Pedro antes de passar a oportunidade.');return}
  if(estado==='recusou'&&!confirm('Confirmas a recusa de '+nameOf(dados)+'? Esta ficha ficará bloqueada para novos contactos.'))return;
  if(avisarPedro()&&!confirm('Passar '+nameOf(dados)+' ao Pedro e avisá-lo com esta nota?'))return;
  if(edited&&!confirm('Guardar a ficha fecha o rascunho manual. Queres continuar?'))return;
  saving=true;$('fields').disabled=$('trial').disabled=true;resultChanged();
  $('companyLinks').hidden=true;msg('detailMsg','A guardar…');
  const r=criar?await request('/criar',dados):await request('/registar',{...dados,id:c.id,versao:c.versao});
  const id=criar?r.id:c.id;
  if(!r.ok||!idValido(id)||!Number.isInteger(r.versao))throw Error('Não consegui confirmar o registo. Atualiza a lista antes de tentar novamente.');
  dirty=edited=false;
  // Mantém a ficha aberta com a versão confirmada para poder ligar ou pedir email.
  user.empresas=user.empresas.filter(item=>item.id!==id);
  if(criar){
   view='all';$('query').value=$('where').value=$('status').value='';
   if(semAcentos($('category').value)!==semAcentos(dados.categoria))$('category').value=''
  }
  draw();
  const ok=await reload();
  if(sessao!==revision)return;
  const atual=ok&&user.empresas.find(v=>v.id===id&&v.versao>=r.versao);
  if(!atual){
   $('sheet').close();
   msg('notice','Ficha guardada. Atualiza a lista para consultar a versão mais recente.',true);return;
  }
  detail(atual);
  const resultado=(criar?'Ficha criada':'Ficha guardada')+' · '+states[state(atual)]+'.';
  msg('saved',resultado);
  msg('notice',nameOf(atual)+' · '+resultado);
 }catch(err){
  if(sessao!==revision)return;
  if(err.campo){marcarErro(err.campo,err.message);return}
  const incerto=saving&&(!err.status||err.status>=500);
  if(incerto||!criar&&(err.status===403||err.status===404||err.status===409&&err.code!=='duplicado'))lockRecord();
  msg('detailMsg',incerto?'Não foi possível confirmar se a ficha ficou guardada. Atualiza a lista antes de voltar a tentar.':err.message,true);
  $('detailMsg').focus();
 }finally{
  if(sessao===revision){
   saving=false;$('fields').disabled=stale;
   $('trial').disabled=stale;updateTrial();resultChanged()
  }
 }
};
function example(c){
 const a=semAcentos(c.atividade);
 if(/caixilh|aluminio|carpint|serralh/.test(a))return 'comparar as medidas e quantidades de uma planta com as linhas do orçamento';
 if(/eletric|avac|climat|instalac/.test(a))return 'comparar duas revisões de uma planta e assinalar as quantidades a rever no orçamento';
 if(/materiais|fornecimento|distribu/.test(a))return 'conferir as quantidades de uma fatura com a guia de entrega';
 return 'conferir uma planta com o mapa de quantidades e preparar um orçamento para revisão'
}
function updateTrial(){
 if(!active)return;
 const allowed=allowedTest.has(active.estado)&&!blocked(active)&&!dirty&&!stale&&!!active.email;
 $('trial').hidden=!!trial;
 $('trial').disabled=!allowed||testing||saving;
 if(!trial)msg('trialMsg',allowed?'Cria um link pessoal apenas se a empresa pediu para testar.':'Para gerar um teste a pedido da empresa, guarda o email e o resultado da chamada.')
}
$('prepare').onclick=()=>{
 if(!active?.id||blocked(active)||stale||saving||testing||$('result').value==='recusou'||outroContacto()||$('prepare').hidden)return;
 if(trial&&$('recipient').value.trim().toLowerCase()!==active.email.toLowerCase()){
  return msg('detailMsg','Este teste é exclusivo de '+active.email+'. Guarda a nova morada antes de preparar outro.',true)
 }
 if(!$('subject').value&&!$('draft').value){
  $('subject').value='Demonstração da GigaCorp AI · '+nameOf(active);
  $('draft').value=[
   'Olá,',
   'Como combinado por telefone, envio a demonstração da GigaCorp AI para a construção.',
   'Com uma obra fictícia, podem ver como a Daniela pode ajudar a '+example(active)+'. A equipa mantém a decisão final.',
   'Demonstração\n'+demo,
   'Que parte deste processo vos ocupa mais tempo? Podemos explorar esse exemplo em 30 minutos com o Pedro Febrero. Podem escolher uma hora aqui\n'+booking,
   'Cumprimentos,\n'+sig+'\nGigaCorp AI\njoana@gigacorp.pt'
  ].join('\n\n')
 }
 $('to').textContent='Destinatário · '+($('recipient').value.trim()||'por confirmar');
 $('editor').hidden=false;updateTrial();$('editor').scrollIntoView({block:'start'})
};
$('hideEditor').onclick=()=>{$('editor').hidden=true;$('prepare').focus()};
for(const id of ['subject','draft'])$(id).oninput=()=>{edited=true;msg('copied')};
async function copy(id){
 if(!active?.id||blocked(active)||stale||saving||testing||$('result').value==='recusou'||outroContacto()||$('prepare').hidden)return;
 if(trial&&$('recipient').value.trim().toLowerCase()!==active.email.toLowerCase())return;
 const field=$(id);
 if(!field.value.trim())return msg('copied','Não há texto para copiar.',true);
 try{
  await navigator.clipboard.writeText(field.value);msg('copied',id==='draft'?'Mensagem copiada. O email ainda não foi enviado.':'Assunto copiado.')
 }catch{field.focus();field.select();msg('copied','Selecionámos o texto. Usa a opção Copiar do dispositivo.',true)}
}
$('copy').onclick=()=>copy('draft');$('copySubject').onclick=()=>copy('subject');
$('trial').onclick=async()=>{
 if(!active?.id||testing||saving||dirty||blocked(active)||stale||trial||!active.email||!allowedTest.has(active.estado))return;
 const c=active;
 if(!confirm(nameOf(c)+' pediu um teste individual para '+c.email+'? Só deves criar o acesso se a empresa o pediu. Não será enviado nenhum email.'))return;
 testing=true;$('trial').disabled=$('fields').disabled=true;resultChanged();msg('trialMsg','A criar o acesso individual…');
 try{
  const result=await request('/teste',{id:c.id,versao:c.versao});
  const urls=linksTeste(result);
  if(!urls)throw Error('Não consegui confirmar o endereço do teste. Atualiza a ficha antes de voltar a tentar.');
  const {individual,personalDemo}=urls;
  trial=individual;
  const body=$('draft').value;
  const block=(body.includes(demo)?'':'Demonstração\n'+personalDemo+'\n\n')+'Teste individual para '+nameOf(c)+'\n'+individual;
  const upgraded=body.replace(demo,personalDemo);
  const close=upgraded.lastIndexOf('\n\nCumprimentos,');
  $('draft').value=close<0?upgraded+'\n\n'+block:upgraded.slice(0,close)+'\n\n'+block+upgraded.slice(close);
  edited=true;
  if(Number.isInteger(result.versao))c.versao=result.versao;
  $('trial').hidden=true;
  msg('trialMsg','Acesso incluído no modelo. Para enviar pela Daniela, pede um email com o teste individual. Partilha apenas com '+c.email+'.'+(quando(result.expira)?' Válido até '+quando(result.expira)+' nos Açores.':''));
  msg('copied','Revê a mensagem antes de a copiar.')
 }catch(err){
  if(err.status===409||err.status===403){lockRecord();msg('detailMsg',err.message,true)}
  else msg('trialMsg',err.message,true)
 }finally{testing=false;$('fields').disabled=stale;$('trial').disabled=stale;resultChanged()}
};
try{
 if(admin)token=localStorage.getItem('fin_token')||'';
 else{
  const s=JSON.parse(sessionStorage.getItem(SESSAO));
  if(s?.token&&s.expira>Date.now())fixedSession(s);else fixedSession(null)
 }
}catch{}
if(token)reload();
else if(admin)location.replace('/admin/');
else showLogin();
