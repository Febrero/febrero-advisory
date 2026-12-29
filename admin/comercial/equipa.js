import {ligarDaniela} from './daniela.js?v=pedido1';
import {ligarChamada} from './telefonar.js?v=origem2';
import {estados,bloqueada,idValido,numero,pesquisar,ordenar} from './acores/empresas.js?v=3';
import {ligarConversas} from './conversas.js?v=1';

const $=id=>document.getElementById(id);
const escolha='comercial.equipa.area',voltar='comercial.equipa.voltar';
const porPagina=12;
const data=new Intl.DateTimeFormat('pt-PT',{timeZone:'Atlantic/Azores',day:'2-digit',month:'short',year:'numeric'});
const hora=new Intl.DateTimeFormat('pt-PT',{timeZone:'Atlantic/Azores',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const quandoAcores=s=>Number.isFinite(Date.parse(s))?data.format(new Date(s))+' · '+hora.format(new Date(s)):'—';
const estado=c=>c.bloqueada&&c.estado!=='recusou'?'excluida':c.estado||'nova';
const porLigar=c=>['nova','sem_resposta'].includes(estado(c));
function tag(name,cls,text=''){
  const n=document.createElement(name); n.className=cls; n.textContent=text; return n;
}
function perfil(nome,sigla,area,descricao,selecionar){
  const card=tag('button','eq-perfil eq-'+area);
  card.type='button';
  card.setAttribute('aria-controls','area-'+area);
  card.onclick=()=>selecionar(area);
  const avatar=tag('span','eq-iniciais',sigla);
  avatar.setAttribute('aria-hidden','true');
  const who=tag('span','eq-quem'),box=tag('span','eq-nome'),status=tag('span','eq-est');
  box.append(tag('strong','',nome),tag('span','eq-area',descricao));
  const check=tag('span','eq-check');
  check.setAttribute('aria-hidden','true');
  who.append(avatar,box,status,check);
  const stats=tag('span','eq-numeros');
  card.append(who,stats);
  function atualizar(dados,pares,erro=false){
    status.textContent=erro?'Indisponível':!dados?'A consultar…':dados.ativo?'Telegram ativo':'Telegram inativo';
    status.classList.toggle('ligado',!!dados?.ativo);
    stats.replaceChildren();
    for(const [texto,qtd] of pares){
      const metric=tag('span','eq-dado');
      metric.append(tag('b','',String(qtd)),tag('span','',texto));
      stats.append(metric);
    }
  }
  return {card,atualizar};
}
export function ligarEquipa({api}){
  let pedido=0,modulo,joana,luis,conta,agora,botaoChamada,agenda=false;
  let area='joana',empresas=[],pagina=0,regresso='';
  const root=$('equipa');
  const apiJoana=(url,x)=>api('/acores'+url,x);
  const conversas=ligarConversas({api:apiJoana,raiz:$('eq-conversas')});
  let categoria='';
  function selecionar(nome){
    area=nome;
    try{sessionStorage.setItem(escolha,area)}catch{}
    const jp=area==='joana';
    $('area-luis').hidden=jp;
    $('area-joana').hidden=!jp;
    $('agenda').hidden=jp||!agenda;
    joana.card.setAttribute('aria-pressed',String(jp));
    luis.card.setAttribute('aria-pressed',String(!jp));
  }
  // Só para voltar à posição anterior depois de consultar uma ficha, na mesma sessão.
  function memorizar(id){
    try{
      sessionStorage.setItem(voltar,JSON.stringify({id,pagina,pesquisa:$('eq-pesquisa').value,
        filtro:$('eq-filtro').value,categoria:$('eq-categoria').value,ate:Date.now()+30*60000}));
    }catch{}
  }
  function restaurar(){
    try{
      const estado=sessionStorage.getItem(voltar);
      sessionStorage.removeItem(voltar);
      if(area!=='joana'||!estado)return;
      const s=JSON.parse(estado);
      if(!(s?.ate>Date.now()))return;
      if(typeof s.pesquisa==='string')$('eq-pesquisa').value=s.pesquisa.slice(0,160);
      if(typeof s.categoria==='string')categoria=s.categoria.slice(0,60);
      if([...$('eq-filtro').options].some(o=>o.value===s.filtro))$('eq-filtro').value=s.filtro;
      if(Number.isSafeInteger(s.pagina)&&s.pagina>=0)pagina=s.pagina;
      if(idValido(s.id))regresso=s.id;
    }catch{}
  }
  function montar(){
    const cab=tag('div','eq-cab'),title=tag('div','eq-title');
    conta=tag('p','eq-sub');
    agora=tag('span','eq-sub');
    title.append(tag('h1','','Equipa comercial'),conta);
    cab.append(title,agora);
    const linha=tag('div','eq-dupla');
    linha.setAttribute('role','group');
    linha.setAttribute('aria-label','Escolher a pessoa para ver os emails e a carteira');
    luis=perfil('Luís Pasadas','LP','luis','Seguimento · 15 min',selecionar);
    joana=perfil('Joana Pereira','JP','joana','Carteira comercial',selecionar);
    linha.append(joana.card,luis.card);
    const carteira=tag('a','eq-carteira');
    carteira.href='./francisco/#pedro';
    const nome=tag('span','eq-identidade');
    nome.append(tag('strong','','Francisco'),tag('span','','Business Adviser'));
    carteira.append(nome,tag('span','','Abrir carteira →'));
    root.replaceChildren(cab,linha,carteira);
    modulo=ligarDaniela({raiz:$('eq-emails'),api:apiJoana,quando:quandoAcores,admin:true,area:'joana',aoEnviar:sincronizarAcores});
    botaoChamada=ligarChamada({api:apiJoana,area:'joana',admin:true});
    $('eq-pesquisa').oninput=$('eq-filtro').onchange=()=>{pagina=0;lista()};
    $('eq-categoria').onchange=()=>{categoria=$('eq-categoria').value;pagina=0;lista()};
    $('eq-portal').onclick=()=>memorizar('');
    if($('eq-nova'))$('eq-nova').onclick=()=>memorizar('');
    for(const [id,p] of [['eq-anterior',-1],['eq-seguinte',1]]){
      $(id).onclick=()=>{pagina+=p;lista();$('eq-titulo').focus({preventScroll:true});$('eq-titulo').scrollIntoView({block:'center'})};
    }
    try{if(sessionStorage.getItem(escolha)==='luis')area='luis'}catch{}
    restaurar();
  }
  function linhaEmpresa(c){
    const row=tag('article','linha eq-linha');
    const nome=tag('div','eq-empresa');
    nome.append(tag('strong','',c.empresa),tag('span','sub',[c.categoria||'Açores',c.localidade,c.ilha].filter(Boolean).join(' · ')));
    const quem=tag('div','eq-contacto',[c.contacto,c.cargo].filter(Boolean).join(' · ')||'—');
    if(c.contactos?.length>1)quem.append(tag('span','sub',c.contactos.length+' contactos · principal'));
    if(c.email&&!bloqueada(c))quem.append(tag('span','sub',c.email));
    const s=estado(c),situacao=tag('div','eq-situacao');
    const badge=tag('span','eq-badge',s==='excluida'?'Excluída':estados[s]||'—');
    badge.dataset.estado=s;
    situacao.append(badge);
    const prazo=tag('div','eq-prazo');
    prazo.append(tag('span','rotulo','Retorno · Açores'));
    const retorno=s==='retorno'&&c.retorno;
    prazo.append(tag('span',retorno&&Date.parse(retorno)<=Date.now()?'pendente':'',retorno?quandoAcores(retorno):'—'));
    const tel=tag('div','eq-telefone');
    const digits=numero(c);
    const alternativa=c.contactos?.length>1&&!pesquisar($('eq-pesquisa').value)({...c,contactos:[],dominiosPesquisa:[]});
    if(alternativa)tel.append(tag('span','sub','Escolher contacto na ficha'));
    else if(digits){
      const a=tag('a','',digits.match(/.../g).join(' '));
      a.href='tel:+351'+digits;
      a.setAttribute('aria-label','Ligar para '+c.empresa+' · '+a.textContent);
      tel.append(a);
      const botao=botaoChamada(c);
      if(botao)tel.append(botao);
    }else tel.append(tag('span','sub',bloqueada(c)?'Não contactar':'Sem telefone'));
    const abrir=tag('a','btn peq','Abrir ficha');
    abrir.setAttribute('aria-label','Abrir ficha de '+c.empresa);
    if(idValido(c.id)){
      abrir.href='./acores/?empresa='+encodeURIComponent(c.id)+'#pedro';
      abrir.onclick=()=>memorizar(c.id);
    }else abrir.hidden=true;
    row.append(nome,quem,situacao,prazo,tel,abrir);
    return row;
  }
  function lista(){
    const q=pesquisar($('eq-pesquisa').value),f=$('eq-filtro').value||'todas';
    const filtradas=empresas.filter(c=>(!categoria||(c.categoria||'Açores')===categoria)&&q(c)&&(f==='todas'||(f==='ligar'?porLigar(c):estado(c)===f))).sort(ordenar(f==='retorno'));
    const n=filtradas.length;
    $('eq-total').textContent=String(n);
    const id=regresso;
    regresso='';
    const indice=id?filtradas.findIndex(c=>c.id===id):-1;
    if(indice>=0)pagina=Math.floor(indice/porPagina);
    pagina=Math.max(0,Math.min(pagina,Math.floor((n-1)/porPagina)));
    const inicio=pagina*porPagina;
    $('eq-paginas').hidden=n<=porPagina;
    $('eq-anterior').disabled=!pagina;
    $('eq-seguinte').disabled=inicio+porPagina>=n;
    $('eq-contagem').textContent=n?(inicio+1)+' a '+Math.min(inicio+porPagina,n)+' de '+n:'';
    const lista=$('eq-lista');
    if(!n){lista.replaceChildren(tag('p','vazio',empresas.length?'Sem empresas para esta pesquisa ou estado.':'Sem empresas nesta carteira.'));return}
    const cab=tag('div','linha eq-linha cabecalho');
    for(const s of ['Empresa','Contacto','Estado','Retorno · Açores','Telefone'])cab.append(tag('span','',s));
    const linhas=filtradas.slice(inicio,inicio+porPagina).map(linhaEmpresa);
    lista.replaceChildren(cab,...linhas);
    if(indice>=0&&area==='joana'){
      const row=linhas[indice-inicio];
      row.lastChild.focus({preventScroll:true});
      row.scrollIntoView({block:'center'});
    }
  }
  function limpar(){
    pedido++; modulo?.limpar();conversas.limpar();categoria='';
    if(!root)return;
    root.hidden=$('area-joana').hidden=$('eq-contexto-luis').hidden=true;
    $('area-luis').hidden=$('cab-individual').hidden=false;
    joana?.atualizar(null,[]); luis?.atualizar(null,[]);
    if(conta)conta.textContent='';
    empresas=[];pagina=0;regresso='';
    $('eq-pesquisa').value='';
    $('eq-filtro').value='todas';
    for(const id of ['eq-lista','eq-contagem','eq-total','eq-aviso'])$(id).replaceChildren();
    try{sessionStorage.removeItem(voltar)}catch{}
  }
  async function sincronizarAcores(){
    const id=++pedido;
    const aviso=$('eq-aviso'),sec=$('eq-empresas');
    if(sec.hidden){
      aviso.textContent='A consultar as empresas da Joana…';
      aviso.classList.remove('erro');
      joana.atualizar(null,[['Por ligar','…'],['Retornos','…'],['Com interesse','…'],['Passadas','…']]);
    }
    try{
      const j=await apiJoana('/painel');
      if(id!==pedido)return;
      if(j?.admin!==true||j.email!=='joana@gigacorp.pt'||!Array.isArray(j.empresas))throw Error();
      empresas=j.empresas;
      conversas.ativar();
      const cats=[...new Set(['Açores','Lisboa',...empresas.map(c=>c.categoria).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'pt'));
      if(!cats.includes(categoria))categoria='';
      const filtroCat=$('eq-categoria');
      filtroCat.replaceChildren(new Option('Todas as categorias',''),...cats.map(v=>new Option(v,v)));
      filtroCat.value=categoria;
      const n=s=>empresas.filter(c=>estado(c)===s).length;
      joana.atualizar(j,[['Por ligar',empresas.filter(porLigar).length],['Retornos',n('retorno')],['Com interesse',n('interesse')],['Passadas',n('passada')]]);
      sec.hidden=false;
      aviso.classList.remove('erro');
      aviso.textContent=j.ativo?'':'A Joana ainda não está ativa no Telegram.';
      lista();
      await modulo.sincronizar(j);
    }catch{
      if(id!==pedido)return;
      empresas=[];
      sec.hidden=true;
      $('eq-lista').replaceChildren();
      joana.atualizar(null,[],true);
      aviso.textContent='Não consegui atualizar as fichas da Joana. Usa Atualizar para tentar de novo.';
      aviso.classList.add('erro');
    }
  }
  async function sincronizar(p){
    if(!p?.admin||!root){limpar();return}
    if(!modulo)montar();
    root.hidden=$('eq-contexto-luis').hidden=false;
    $('cab-individual').hidden=true;
    agenda=!!p.agendaUrl;
    selecionar(area);
    const saldo=Number.isFinite(p.saldo)?p.saldo.toLocaleString('pt-PT',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
    conta.textContent='Daniela · Saldo partilhado hoje de '+saldo+' USD em 5,00 USD';
    agora.textContent=$('sinc').textContent;
    const chamadas=p.chamadas.filter(c=>c.estado!=='cancelada');
    luis.atualizar(p,[['Atribuídas',chamadas.length],['Realizadas',chamadas.filter(c=>c.estado==='realizada').length],
      ['Passadas',chamadas.filter(c=>c.passada).length],['Fechos',p.fechos||0]]);
    await sincronizarAcores();
  }
  return {limpar,sincronizar};
}
