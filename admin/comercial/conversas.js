// Leitura a pedido. A seleção, o histórico e a pesquisa vivem só neste diálogo.
const data=new Intl.DateTimeFormat('pt-PT',{timeZone:'Atlantic/Azores',dateStyle:'medium',timeStyle:'short'});
function elem(tag,classe='',texto=''){
  const n=document.createElement(tag);n.className=classe;n.textContent=texto;return n;
}
function botao(texto,classe,acao){
  const n=elem('button','cv-btn '+classe,texto);
  n.type='button';n.onclick=acao;return n;
}
function artigo(linha){
  const item=elem('article','cv-item'),topo=elem('div','cv-topo');
  if(linha.erro)item.classList.add('cv-erro');
  if(linha.autor==='Daniela')item.classList.add('cv-daniela');
  const quando=elem('time'),em=new Date(linha.em);
  if(Number.isFinite(em.getTime())){quando.dateTime=em.toISOString();quando.textContent=data.format(em)}
  topo.append(elem('strong','',linha.autor),elem('span','cv-canal',linha.canal),quando);
  const acao=elem('div','cv-acao',linha.acao||'');
  if(linha.erro)acao.prepend(elem('span','cv-alerta','A rever'));
  item.append(topo,acao,elem('p','cv-texto',linha.texto));
  if(linha.ref)item.append(elem('small','cv-ref','Referência · '+linha.ref));
  return item;
}
export function ligarConversas({api,raiz}){
  const dialogo=elem('dialog','cv-dialogo'),barra=elem('div','cv-barra');
  dialogo.setAttribute('aria-label','Histórico da Joana com a Daniela');
  const nome=elem('div');
  nome.append(elem('h2','','Histórico da Joana com a Daniela'),elem('p','cv-sub','Mais recentes primeiro · hora dos Açores'));
  const fechar=botao('Fechar','cv-fechar',()=>dialogo.close());
  barra.append(nome,fechar);
  const form=elem('form','cv-filtros');
  form.autocomplete='off';
  const pesquisa=elem('input','cv-pesquisa'),canal=elem('select','cv-seletor'),erros=elem('input');
  pesquisa.type='search';pesquisa.maxLength=120;pesquisa.placeholder='Pesquisar texto, autor ou referência';
  pesquisa.setAttribute('aria-label','Pesquisar no histórico');
  canal.setAttribute('aria-label','Canal');
  canal.append(new Option('Todos os canais',''),new Option('Telegram','Telegram'),new Option('Portal','Portal'));
  erros.type='checkbox';
  const marcado=elem('label','cv-check');
  marcado.append(erros,elem('span','','Só erros e avisos'));
  const procurar=elem('button','cv-btn cv-procurar','Pesquisar');
  procurar.type='submit';
  const atualizar=botao('Atualizar','cv-atualizar',()=>consultar());
  const limparFiltros=botao('Limpar filtros','cv-limpar',()=>{reset();consultar()});
  const opcoes=elem('div','cv-opcoes');opcoes.append(marcado,limparFiltros,atualizar);
  form.append(pesquisa,canal,procurar,opcoes);
  const aviso=elem('p','cv-aviso'),estado=elem('p','cv-estado');
  aviso.setAttribute('role','status');estado.setAttribute('role','status');
  const lista=elem('div','cv-lista');
  const mais=botao('Ver mais','cv-mais',()=>consultar(true));
  dialogo.append(barra,form,aviso,estado,lista,mais);
  const abrir=botao('Histórico da Joana com a Daniela','cv-abrir',()=>{
    if(!ativo||dialogo.open)return;
    document.body.append(dialogo);dialogo.showModal();consultar();
  });
  let ativo=false,versao=0,cursor='',n=0,carregando=false,temporizador;
  const vistos=new Set();
  function reset(){
    pesquisa.value=canal.value='';erros.checked=false;limparFiltros.hidden=true;
  }
  function esvaziar(){
    n=0;cursor='';vistos.clear();lista.replaceChildren();
    aviso.textContent=estado.textContent='';mais.hidden=true;
  }
  function ocupado(sim){
    carregando=sim;mais.disabled=procurar.disabled=atualizar.disabled=sim;
    lista.setAttribute('aria-busy',String(sim));
  }
  function fecharDados(){
    versao++;clearTimeout(temporizador);
    esvaziar();reset();ocupado(false);dialogo.remove();
  }
  dialogo.onclose=()=>{if(!dialogo.open)fecharDados()};
  function agendar(){
    if(!ativo||!dialogo.open)return;
    // Impede juntar resultados de filtros diferentes na mesma página.
    clearTimeout(temporizador);versao++;esvaziar();ocupado(false);
    filtros();temporizador=setTimeout(()=>consultar(),350);
  }
  function filtros(){
    const pesquisaAtual=pesquisa.value.trim().slice(0,120),origem=canal.value;
    limparFiltros.hidden=!pesquisaAtual&&!origem&&!erros.checked;
    return {pesquisa:pesquisaAtual,canal:origem,erros:!!erros.checked};
  }
  async function consultar(continuar=false){
    if(!ativo||!dialogo.open||continuar&&(carregando||!cursor))return;
    clearTimeout(temporizador);
    const v=++versao;
    if(!continuar){esvaziar();dialogo.scrollTop=0}
    const pedido=filtros();
    if(continuar)pedido.antes=cursor;
    ocupado(true);estado.classList.remove('cv-falha');estado.textContent='A consultar o histórico…';
    const valido=()=>ativo&&dialogo.open&&v===versao;
    try{
      const r=await api('/conversas',pedido);
      if(!valido())return;
      if(!r?.ok||!Array.isArray(r.linhas)||r.linhas.some(x=>!x||!x.id||typeof x.texto!=='string'))throw Error();
      const novos=[];
      for(const x of r.linhas){
        if(vistos.has(x.id))continue;
        vistos.add(x.id);novos.push(artigo(x));
      }
      lista.append(...novos);n+=novos.length;
      cursor=r.mais&&novos.length?r.linhas.at(-1).id:'';
      mais.hidden=!cursor;
      aviso.textContent=r.falhou?'O histórico pode estar incompleto. O aviso diz respeito ao registo das conversas. Confirma o estado dos envios na área de email.':'';
      estado.textContent=n?n+(n===1?' registo':' registos')+(cursor?' · há mais resultados':''):
        limparFiltros.hidden?'Ainda não há conversas registadas.':'Sem resultados para estes filtros.';
      if(continuar&&novos.length){
        novos[0].tabIndex=-1;novos[0].focus({preventScroll:true});novos[0].scrollIntoView({block:'start'});
      }
    }catch{
      if(!valido())return;
      estado.textContent='Não consegui consultar o histórico. Tenta novamente.';
      estado.classList.add('cv-falha');
      if(continuar){mais.hidden=false;mais.scrollIntoView({block:'nearest'})}
    }finally{if(valido())ocupado(false)}
  }
  form.onsubmit=e=>{e.preventDefault();consultar()};
  pesquisa.oninput=agendar;
  canal.onchange=erros.onchange=()=>consultar();
  function ativar(){
    const alvo=raiz||document.getElementById('historico-daniela');
    if(!alvo)return;
    ativo=true;
    if(abrir.parentElement!==alvo)alvo.append(abrir);
  }
  function limpar(){
    ativo=false;
    if(dialogo.open)dialogo.close();
    fecharDados();abrir.remove();
  }
  return {ativar,limpar};
}
