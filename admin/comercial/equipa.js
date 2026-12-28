import {ligarDaniela} from './daniela.js?v=1';

const $=id=>document.getElementById(id);
function tag(name,cls,text=''){
  const n=document.createElement(name); n.className=cls; n.textContent=text; return n;
}
function perfil(nome,sigla,area,href,titulo,caixa){
  const card=tag('article','eq-perfil eq-'+sigla.toLowerCase());
  const avatar=tag('span','eq-iniciais',sigla);avatar.setAttribute('aria-hidden','true');
  const who=tag('div','eq-quem');
  const box=tag('div','eq-nome');
  box.append(tag('h2','',nome),tag('span','eq-area',area));
  const status=tag('span','eq-est');
  who.append(avatar,box,status);
  const stats=tag('div','eq-numeros'), abrir=tag('a','eq-detalhe',titulo);
  abrir.href=href;
  card.append(who,stats,caixa,abrir);
  function atualizar(dados,pares,erro=''){
    status.textContent=erro?'Indisponível':!dados?'A consultar…':dados.ativo?'Telegram ativo':'Por ativar no Telegram';
    status.classList.toggle('ligado',!!dados?.ativo);
    stats.replaceChildren();
    if(erro){stats.append(tag('span','eq-falha',erro));return}
    for(const [texto,qtd] of pares){
      const metric=tag('div','eq-dado');
      metric.append(tag('b','',String(qtd)),tag('span','',texto));
      stats.append(metric);
    }
  }
  return {card,atualizar,abrir};
}
export function ligarEquipa({api,quando}){
  let pedido=0,modulo,joana,luis,conta,agora;
  const root=$('equipa');
  function montar(){
    const cab=tag('div','eq-cab'),title=tag('div','eq-title');
    conta=tag('p','eq-sub');
    agora=tag('span','eq-sub');
    title.append(tag('h1','','Desempenho comercial'),conta);
    cab.append(title,agora);
    const linha=tag('div','eq-dupla'),correio=tag('div','eq-emails');
    luis=perfil('Luís Pasadas','LP','Seguimento de 15 minutos','#pedro','Chamadas e resultados ↓',$('emails-comerciais'));
    joana=perfil('Joana Pereira','JP','Construção · Açores','./acores/#pedro','Empresas e fichas dos Açores →',correio);
    const alvo=tag('h2','eq-titulo','Luís Pasadas · Seguimento de 15 minutos');
    alvo.tabIndex=-1;
    luis.abrir.onclick=ev=>{ev.preventDefault();alvo.focus();alvo.scrollIntoView({block:'start'})};
    linha.append(joana.card,luis.card);
    root.replaceChildren(cab,linha,alvo);
    modulo=ligarDaniela({raiz:correio,api:(url,x)=>api('/acores'+url,x),quando,admin:true,area:'joana'});
  }
  function limpar(){
    pedido++; modulo?.limpar();
    if(root)root.hidden=true;
    joana?.atualizar(null,[]); luis?.atualizar(null,[]);
    if(conta)conta.textContent='';
  }
  async function sincronizar(p){
    if(!p?.admin||!root){limpar();return}
    if(!modulo)montar();
    const id=++pedido;
    root.hidden=false;
    const saldo=Number.isFinite(p.saldo)?p.saldo.toLocaleString('pt-PT',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
    conta.textContent='Daniela · Saldo partilhado hoje de '+saldo+' USD em 5,00 USD';
    agora.textContent=$('sinc').textContent;
    const chamadas=p.chamadas.filter(c=>c.estado!=='cancelada');
    luis.atualizar(p,[['Atribuídas',chamadas.length],['Realizadas',chamadas.filter(c=>c.estado==='realizada').length],
      ['Passadas',chamadas.filter(c=>c.passada).length],['Fechos',p.fechos||0]]);
    joana.atualizar(null,[['Por ligar','…'],['Retornos','…'],['Com interesse','…'],['Passadas','…']]);
    try{
      const j=await api('/acores/painel');
      if(id!==pedido)return;
      if(j?.admin!==true||j.email!=='joana@gigacorp.pt'||!Array.isArray(j.empresas))throw Error();
      const disponiveis=j.empresas.filter(c=>!c.bloqueada);
      const n=(...estados)=>disponiveis.filter(c=>estados.includes(c.estado)).length;
      joana.atualizar(j,[['Por ligar',n('nova','sem_resposta')],['Retornos',n('retorno')],['Com interesse',n('interesse')],['Passadas',n('passada')]]);
      await modulo.sincronizar(j);
    }catch{
      if(id!==pedido)return;
      modulo.limpar();joana.atualizar(null,[],'Não consegui ler as fichas da Joana. Atualiza o painel.');
    }
  }
  return {limpar,sincronizar};
}
