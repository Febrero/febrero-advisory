import {ligarDaniela} from '../daniela.js?v=carteira1';
import {criarCampos,ligarImportacao} from './importar.js?v=1';
import {ligarGrupo} from './whatsapp.js?v=1';

const API='https://lisboa-concierge-production.up.railway.app/api/comercial/francisco';
const SESSAO='febrero.comercial.francisco';
const admin=location.hash==='#pedro';
const $=id=>document.getElementById(id);
const demo='https://www.gigacorp.pt/demo/empresa/';
const marcar='https://www.gigacorp.pt/marcar/francisco/';
const conta='francisco@gigacorp.pt';
const estados={novo:'Novo',contactado:'Contactado',recusou:'Não contactar'};
const data=new Intl.DateTimeFormat('pt-PT',{timeZone:'Europe/Lisbon',dateStyle:'short',timeStyle:'short'});
const quando=s=>Number.isFinite(Date.parse(s))?data.format(new Date(s)):'';
const normal=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const temEmail=c=>!!c&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email||'');
const nome=c=>c.empresa||c.contacto||'Contacto';
const excluido=c=>c.bloqueada||c.estado==='recusou';
const porPagina=12;
let token='',geracao=0,temporizador,email='',painel=null,daniela=null;
let ocupado=false,aValidar=false,filtro='todos',pagina=0,atual=null,alterado=false,guardar=false,desatualizado=false;
const campos=criarCampos('dados-atuais');
const autorizado=()=>!!token&&!!painel&&!ocupado;
const limparImportacao=ligarImportacao({api,avisar,atualizar,autorizado});
const grupo=ligarGrupo({api,admin,avisar,atualizar,autorizado});

function elem(tag,txt='',cls=''){
  const n=document.createElement(tag);n.textContent=txt;n.className=cls;return n;
}
function avisar(id,txt='',erro=false){
  $(id).textContent=txt;$(id).classList.toggle('erro',erro);
}
function guardarSessao(s){
  if(admin)return;
  token=s.token;
  try{sessionStorage.setItem(SESSAO,JSON.stringify({token,expira:s.expira}))}catch{}
  clearTimeout(temporizador);
  temporizador=setTimeout(()=>terminar('A sessão terminou. Pede outro código.'),Math.max(0,s.expira-Date.now()));
}
function login(aviso=''){
  $('a-ler').hidden=$('acoes').hidden=$('painel').hidden=$('validar').hidden=true;
  $('acesso').hidden=$('identificar').hidden=false;
  $('codigo').value='';email='';avisar('aviso-login',aviso,!!aviso);
}
function terminar(aviso=''){
  geracao++;clearTimeout(temporizador);
  if(admin){
    try{if(localStorage.getItem('fin_token')===token)localStorage.removeItem('fin_token')}catch{}
  }else{
    try{sessionStorage.removeItem(SESSAO)}catch{}
  }
  token=email='';atual=painel=null;pagina=0;filtro='todos';
  aValidar=ocupado=alterado=guardar=desatualizado=false;
  $('painel').hidden=$('acoes').hidden=true;
  daniela?.desmontar();daniela=null;
  for(const id of ['ficha','importacao'])if($(id).open)$(id).close();
  limparImportacao();limparFicha();grupo.limpar();
  for(const id of ['lista','perfil','aviso','copia','contagem','quantos','aviso-login'])$(id).replaceChildren();
  $('email').value=$('codigo').value=$('pesquisa').value='';
  for(const b of $('resumo').children)b.lastChild.textContent='';
  if(admin)location.replace('/admin/');else login(aviso);
}
async function api(path,body){
  const sessao=geracao,privado=!['/codigo','/entrar'].includes(path);
  if(privado&&!token)throw Error('É preciso entrar novamente.');
  let r,d;
  try{
    r=await fetch(API+path,{
      method:body?'POST':'GET',credentials:'omit',cache:'no-store',redirect:'error',
      headers:{...(privado?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(path==='/emails'&&body?90000:30000)
    });
    d=await r.json().catch(()=>null);
  }catch{throw Error('Não consegui contactar o servidor. Verifica a ligação.')}
  if(sessao!==geracao)throw Error('Sessão encerrada.');
  if(privado&&r.status===401){
    terminar('A sessão terminou. Pede outro código.');
    throw Error('Sessão encerrada.');
  }
  if(!r.ok||!d)throw Object.assign(Error(d?.error||'Pedido indisponível. Tenta novamente mais tarde.'),{status:r.status});
  return d;
}
$('identificar').onsubmit=async ev=>{
  ev.preventDefault();if(admin||aValidar)return;
  const b=$('identificar').querySelector('button');
  aValidar=b.disabled=true;avisar('aviso-login','A pedir o código…');
  const conta=$('email').value.trim().toLowerCase();
  try{
    await api('/codigo',{email:conta});
    email=conta;
    $('identificar').hidden=true;$('validar').hidden=false;
    $('codigo').value='';$('codigo').focus();
    avisar('aviso-login','Se o endereço estiver autorizado, o código chega por email. Não o partilhes.');
  }catch(e){
    avisar('aviso-login',e.status===429?'Aguarda um pouco antes de pedires outro código.':'Não foi possível pedir o código. Tenta novamente mais tarde.',true);
  }finally{aValidar=b.disabled=false}
};
$('voltar').onclick=()=>{if(!aValidar){login();$('email').focus()}};
$('validar').onsubmit=async ev=>{
  ev.preventDefault();if(admin||aValidar||!email)return;
  const codigo=$('codigo').value.trim();
  if(!/^\d{6}$/.test(codigo)){avisar('aviso-login','Introduz os seis algarismos do código.',true);return}
  const b=$('validar').querySelector('button');
  aValidar=b.disabled=$('voltar').disabled=true;avisar('aviso-login','A verificar o código…');
  try{
    const s=await api('/entrar',{email,codigo});
    if(!s.ok||typeof s.token!=='string'||!s.token||!Number.isFinite(s.expira)||s.expira<=Date.now())throw Error();
    guardarSessao(s);email='';$('email').value='';$('acesso').hidden=true;
    $('a-ler').hidden=false;await atualizar();
  }catch{
    avisar('aviso-login','Código inválido ou expirado. Confirma os dados ou pede um novo código.',true);$('codigo').focus();
  }finally{$('codigo').value='';aValidar=b.disabled=$('voltar').disabled=false}
};
$('sair').onclick=()=>{
  if(!admin&&token)api('/sair',{}).catch(()=>{});
  terminar();
};
addEventListener('storage',e=>{if(admin&&(!e.key||e.key==='fin_token')&&e.newValue!==token)terminar()});
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
$('atualizar').onclick=()=>atualizar();
async function atualizar(info='',reiniciar=false){
  if(!token||ocupado)return false;
  const id=geracao;
  ocupado=$('atualizar').disabled=true;
  $('acoes').hidden=false;$('equipa').hidden=!admin;
  avisar('aviso',info);
  try{
    const p=await api('/painel');
    if(p.admin!==admin||p.email!==conta||typeof p.nome!=='string'||!p.nome.trim()||
       p.cargo!=='Business Adviser'||!Array.isArray(p.empresas)){
      terminar('Não foi possível confirmar a área comercial. Volta a entrar.');return false;
    }
    painel=p;
    grupo.mostrar(p.whatsapp);
    $('perfil').textContent=(admin?'Pedro · ':'')+p.nome+' · '+p.cargo;
    $('demo').href=demo;
    $('copiar').hidden=p.marcarUrl!==marcar;
    $('a-ler').hidden=$('acesso').hidden=true;$('painel').hidden=false;
    if(reiniciar){pagina=0;filtro='todos';$('pesquisa').value=''}
    listar();
    if(!daniela)daniela=ligarDaniela({raiz:$('emails'),api,quando,admin,area:'francisco',perfil:p,aoEnviar:aposEnvio});
    daniela.sincronizar(p);
    return true;
  }catch(e){
    if(id===geracao){
      $('a-ler').hidden=true;
      avisar('aviso',[info,'Não consegui atualizar a carteira.',e.message].filter(Boolean).join(' '),true);
    }
    return false;
  }finally{
    if(id===geracao)ocupado=$('atualizar').disabled=false;
  }
}
$('copiar').onclick=async()=>{
  if(!autorizado()||painel.marcarUrl!==marcar)return;
  const id=geracao;
  try{
    await navigator.clipboard.writeText(marcar);
    if(id===geracao)avisar('copia','Link do Francisco copiado.');
  }catch{if(id===geracao)avisar('copia','Copia o link do Francisco · '+marcar)}
};
for(const [k,t] of [['todos','Todos'],['novo','Novos'],['contactado','Contactados'],['recusou','Não contactar']]){
  const b=elem('button','','resumo');
  b.dataset.filtro=k;b.append(elem('span',t),elem('b'));
  b.onclick=()=>{filtro=k;pagina=0;listar()};
  $('resumo').append(b);
}
function linha(c){
  const b=elem('button','','pessoa');
  const quem=elem('span'),canal=elem('span','','canal');
  quem.append(elem('strong',nome(c)),elem('span',[c.empresa&&c.contacto,c.cargo].filter(Boolean).join(' · '),'sub'));
  canal.append(elem('span',c.email||'Sem email'),elem('span',c.telefone||'','sub'));
  const s=excluido(c)?'recusou':c.estado;
  b.append(quem,canal,elem('span',estados[s]||'—','estado '+s),elem('span','›','seta'));
  b.onclick=()=>{if(autorizado())abrirFicha(c)};
  return b;
}
function listar(){
  if(!painel)return;
  const q=normal($('pesquisa').value),tel=q.replace(/[+().\s-]/g,'');
  const resultado=painel.empresas.filter(c=>!q||
    normal([c.empresa,c.contacto,c.cargo,c.email,c.telefone].join(' ')).includes(q)||
    (/^\d+$/.test(tel)&&String(c.telefone||'').replace(/\D/g,'').includes(tel)));
  const inclui=(c,k)=>k==='todos'||k===(excluido(c)?'recusou':c.estado);
  for(const b of $('resumo').children){
    const v=b.dataset.filtro;
    b.setAttribute('aria-pressed',String(filtro===v));b.lastChild.textContent=resultado.filter(c=>inclui(c,v)).length;
  }
  const linhas=resultado.filter(c=>inclui(c,filtro)).sort((a,b)=>nome(a).localeCompare(nome(b),'pt'));
  const total=linhas.length;
  $('quantos').textContent='· '+total;
  pagina=Math.max(0,Math.min(pagina,Math.floor((total-1)/porPagina)));
  const de=pagina*porPagina;
  $('paginas').hidden=total<=porPagina;
  $('contagem').textContent=(de+1)+' a '+Math.min(de+porPagina,total)+' de '+total;
  $('anterior').disabled=!pagina;$('seguinte').disabled=de+porPagina>=total;
  $('lista').replaceChildren(...linhas.slice(de,de+porPagina).map(linha));
  if(!total){
    const vazia=!painel.empresas.length;
    const div=elem('div','','vazio'),b=elem('button',vazia?'+ Novo contacto':'Limpar filtros','btn');
    b.onclick=()=>{if(vazia)$('novo').click();else{filtro='todos';$('pesquisa').value='';pagina=0;listar()}};
    div.append(elem('h3',vazia?'Adiciona o primeiro contacto':'Sem resultados'),elem('p',vazia?
      'Preenche uma ficha ou importa cartões vCard e tabelas do Excel. A Daniela prepara os emails para reveres.':
      'Experimenta outra pesquisa ou escolhe outro estado.'),b);
    $('lista').append(div);
  }
}
$('pesquisa').oninput=()=>{pagina=0;listar()};
for(const [id,p] of [['anterior',-1],['seguinte',1]])$(id).onclick=()=>{pagina+=p;listar();$('tit-lista').focus();$('tit-lista').scrollIntoView({block:'center'})};

function limparFicha(){
  atual=null;alterado=desatualizado=false;
  campos.preencher();$('nota').value='';$('estado').value='novo';$('tit-ficha').textContent='Ficha do contacto';
  avisar('aviso-ficha');avisar('motivo');
}
function opcoes(){
  if(!atual)return;
  const bloqueio=excluido(atual),recusar=$('estado').value==='recusou';
  $('editar').disabled=bloqueio||guardar||desatualizado;
  $('salvar').hidden=bloqueio||desatualizado;
  $('salvar').disabled=guardar||!alterado;
  $('salvar').classList.toggle('danger',recusar);
  $('reler').hidden=!desatualizado;
  $('pedir-email').hidden=!temEmail(atual)||bloqueio||recusar||desatualizado;
  $('pedir-email').disabled=guardar||alterado;
  avisar('motivo',desatualizado?'A ficha mudou. Recarrega os dados antes de continuar.':
    bloqueio?'Contacto excluído. Não envies mensagens.':recusar?'Ao guardar, esta ficha deixa de permitir emails.':
    alterado?'Guarda as alterações antes de pedir um email.':!temEmail(atual)?'Acrescenta um email válido para pedir um rascunho à Daniela.':
    'Pede um rascunho só se a pessoa solicitou o email. Revê o destinatário antes de aprovar.');
}
function abrirFicha(c){
  atual=c;alterado=desatualizado=false;
  campos.preencher(c);$('estado').value=c.estado;$('nota').value=c.nota||'';
  $('tit-ficha').textContent=nome(c);avisar('aviso-ficha');opcoes();
  if(!$('ficha').open)$('ficha').showModal();
  $('ficha').scrollTop=0;
}
const fechar=()=>!guardar&&(!alterado||confirm('Fechar sem guardar as alterações?'));
$('fechar-ficha').onclick=()=>{if(fechar())$('ficha').close()};
$('ficha').oncancel=e=>{if(!fechar())e.preventDefault()};
$('ficha').onclose=()=>{if(!$('ficha').open)limparFicha()};
$('form-ficha').oninput=$('form-ficha').onchange=()=>{alterado=true;opcoes()};
$('pedir-email').onclick=()=>{
  if(autorizado()&&daniela&&atual&&temEmail(atual)&&!excluido(atual)&&!guardar&&!alterado&&!desatualizado&&$('estado').value!=='recusou')
    daniela.ficha(atual);
};
async function reler(id){
  const ok=await atualizar();
  if(!atual||atual.id!==id||!$('ficha').open)return;
  const c=ok&&painel.empresas.find(v=>v.id===id);
  if(!ok||alterado){desatualizado=true;opcoes()}
  else if(c)abrirFicha(c);
  else $('ficha').close();
}
$('reler').onclick=async()=>{
  if(!atual||!fechar())return;
  alterado=false;$('reler').disabled=true;
  try{await reler(atual.id)}finally{$('reler').disabled=false}
};
async function aposEnvio(e){
  if(atual&&e.empresaId===atual.id)return reler(atual.id);
  if(!await atualizar())throw Error('Não consegui atualizar a carteira.');
}
$('form-ficha').onsubmit=async ev=>{
  ev.preventDefault();
  if(!autorizado()||guardar||!atual||!alterado||excluido(atual)||desatualizado)return;
  const c=atual,id=geracao;
  try{
    const d=campos.ler(),estado=$('estado').value,nota=$('nota').value.trim();
    if(estado==='recusou'&&!confirm('Marcar este contacto como «Não contactar»? A Daniela deixará de poder enviar emails para esta ficha.'))return;
    guardar=true;opcoes();avisar('aviso-ficha','A guardar…');
    const r=await api('/ficha',{id:c.id,versao:c.versao,...d,nota,estado});
    if(!r?.ok)throw Error('Não consegui confirmar a atualização.');
    alterado=false;
    painel.empresas=painel.empresas.filter(o=>o.id!==c.id);
    listar();$('ficha').close();
    await atualizar('Ficha atualizada.');
  }catch(e){
    if(id!==geracao)return;
    if(guardar&&(!e.status||[403,404,409].includes(e.status)||e.status>=500))desatualizado=true;
    avisar('aviso-ficha',e.message,true);
  }finally{if(id===geracao){guardar=false;opcoes()}}
};
try{
  if(admin)token=localStorage.getItem('fin_token')||'';
  else{
    const s=JSON.parse(sessionStorage.getItem(SESSAO));
    if(typeof s?.token==='string'&&s.token&&Number.isFinite(s.expira)&&s.expira>Date.now())guardarSessao(s);
    else sessionStorage.removeItem(SESSAO);
  }
}catch{}
if(token)atualizar();
else if(admin)location.replace('/admin/');
else login();
