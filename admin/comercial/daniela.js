// O mesmo cartão é aberto pela área comercial e pelo painel do Pedro.
// O servidor decide conta, destinatário, acesso e versão. Nunca os inferir do texto.
const estados = new Map([
  ['pendente','Por aprovar'], ['enviando','A enviar'], ['enviado','Enviado'],
  ['ignorado','Ignorado'], ['incerto','Envio por confirmar'], ['falhou','Falhou']
]);
const mail = '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg>';
const estrela = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 3c0 6 3 9 9 9-6 0-9 3-9 9 0-6-3-9-9-9 6 0 9-3 9-9Zm9-2v6m-3-3h6"/></svg>';
const norm=s=>String(s||'').trim().toLowerCase();
const elem=(tag,text,cls='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
};
const botao=(texto,fn,classe='')=>{
  const b=elem('button',texto,'dm-btn '+classe);b.type='button';b.onclick=fn;return b
};
function campo(rotulo,valor,max,linhas=0) {
  const label=elem('label',rotulo), input=document.createElement(linhas?'textarea':'input');
  if(linhas)input.rows=linhas;
  input.autocomplete='off';input.spellcheck=true;if(max)input.maxLength=max;input.value=valor;
  label.append(input);
  return {label,input};
}
const entregas=new Map([['aceite','Aceite pelo servidor'],['submetido','Submetido'],['devolvido','Devolvido'],['atrasado','Entrega atrasada'],['falha','Falha na entrega'],['suprimido','Suprimido'],['queixa','Queixa']]);
const badge=e=>{
  const erro=['devolvido','falha','suprimido','queixa'].includes(e.entrega);
  return elem('span',e.estado==='enviado'?(entregas.get(e.entrega)||'Submetido'):estados.get(e.estado),
    'dm-badge dm-'+(erro?'falhou':e.entrega==='submetido'||e.entrega==='atrasado'?'enviando':e.estado));
};
const validar=(e,caixa)=>e && norm(e.de)===norm(caixa) && typeof e.id==='string' && e.id &&
  Number.isSafeInteger(e.versao) && estados.has(e.estado) && [e.para,e.assunto,e.texto].every(x=>typeof x==='string');

// A edição direta nunca passa pelo redator. Aceita também o formato do Telegram.
const temRotulo=s=>/^(?:assunto|texto|substituir)[ \t]*:/i.test(s.trimStart());
export function edicaoDireta(e,assunto,texto) {
  assunto=assunto.trim();
  texto=texto.replace(/\r\n?/g,'\n').trim();
  const cabecalho=texto.match(/^assunto[ \t]*:([^\n]*)(?:\n([\s\S]*))?$/i);
  if(cabecalho){
    assunto=cabecalho[1].trim();
    texto=cabecalho[2]?.trim()||e.texto;
  }
  texto=texto.replace(/^(?:texto|substituir)[ \t]*:\s*/i,'').trim();
  if(!assunto||/[\r\n]/.test(assunto)||assunto.length>180)throw Error('Indica um assunto com até 180 caracteres numa só linha.');
  if(e.resposta&&assunto!==e.assunto)throw Error('Mantém o assunto da conversa original. Cola apenas a mensagem.');
  if(!texto)throw Error('Escreve ou cola a mensagem antes de guardar.');
  if(texto.length>2450)throw Error('Encurta a mensagem. O limite é de 2450 caracteres com a assinatura.');
  return {acao:'editar',assunto,texto};
}

export function ligarDaniela({raiz,api,quando,admin,area,aoEnviar,perfil}) {
  const joana=area==='joana';
  const francisco=area==='francisco';
  if(francisco&&(norm(perfil?.email)!=='francisco@gigacorp.pt'||!perfil?.nome?.trim()||perfil.admin!==admin))
    throw Error('Não consegui confirmar a conta comercial.');
  const caixa=francisco?norm(perfil.email):joana?'joana@gigacorp.pt':'pasadas@gigacorp.pt';
  const nome=francisco?perfil.nome.trim():joana?'Joana Pereira':'Luís Pasadas';
  const avisoAcesso=admin?'A tua aprovação envia o email pela conta indicada.':'O Pedro acompanha os rascunhos e os envios.';
  const pedidoBase='Prepara um email com a demo da GigaCorp AI e o link para marcar 30 minutos com o Pedro.';
  const exemplo=francisco?'Indica o contacto da carteira e o que queres incluir no email':'Indica o nome da empresa e o que queres incluir no email';
  const bloco=elem('section','','dm-bloco');
  bloco.setAttribute('aria-label','Email com a Daniela · '+nome);
  // Apenas o esqueleto é HTML estático. O conteúdo de pedidos e emails é sempre texto.
  bloco.innerHTML='<div class="dm-topo"><div class="dm-titulo"><strong>'+estrela+'Daniela</strong><span class="dm-caixa"></span></div>'+
    '<button type="button" class="dm-historico">'+mail+'Emails <b hidden></b></button></div>'+
    '<form class="dm-linha"><textarea rows="1" autocomplete="off" maxlength="1200" required></textarea>'+
    '<button class="dm-btn dm-principal" type="submit">Criar rascunho</button></form>'+
    '<div class="dm-rodape"><span></span><button type="button" class="dm-ligacao">Atualizar</button></div>';
  const historico=bloco.querySelector('.dm-historico'),quantos=historico.querySelector('b');
  const entrada=bloco.querySelector('textarea'), pedidoForm=bloco.querySelector('form');
  const sub=bloco.querySelector('.dm-rodape span'),atualizar=bloco.querySelector('.dm-ligacao');
  entrada.placeholder=exemplo;
  entrada.setAttribute('aria-label','Pede um email à Daniela · '+nome);
  entrada.setAttribute('aria-description','Indica a empresa, o objetivo e os links a incluir.');
  sub.setAttribute('role','status');
  bloco.querySelector('.dm-caixa').textContent=caixa;
  const dialogo=elem('dialog','','dm-dialogo');
  dialogo.setAttribute('aria-label','Email da Daniela · '+nome);
  dialogo.innerHTML='<div class="dm-barra"><div><strong>Daniela · Email</strong><span></span></div>'+
    '<button type="button" class="dm-btn dm-fechar" aria-label="Fechar emails">Fechar</button></div>'+
    '<div class="dm-conteudo"><div class="dm-aviso" role="status"></div><div class="dm-pagina"></div></div>';
  dialogo.querySelector('.dm-barra span').textContent=caixa;
  const pagina=dialogo.querySelector('.dm-pagina'),aviso=dialogo.querySelector('.dm-aviso');
  const fechar=dialogo.querySelector('.dm-fechar');
  raiz.replaceChildren(bloco);bloco.hidden=true;
  document.body.append(dialogo);

  // Cada instância pertence a uma só caixa, mesmo quando o Pedro vê as duas lado a lado.
  let emails=[],sessao=0,consulta=0,ativo=false,ocupado=false,alterado=false;
  const visivel=()=>ativo&&!bloco.hidden;
  function mensagem(texto='',erro=false) {
    aviso.textContent=texto;aviso.classList.toggle('dm-erro',erro);
    dialogo.scrollTop=0;
  }
  function resumo(erro='') {
    const n=emails.filter(e=>e.estado==='pendente').length;
    quantos.textContent=n+' por aprovar';quantos.hidden=n===0;
    sub.textContent=erro||'Só sai depois de aprovares. '+avisoAcesso;
    sub.classList.toggle('dm-erro',!!erro);
  }
  function travar(sim) {
    ocupado=sim;
    bloco.setAttribute('aria-busy',String(sim));
    dialogo.setAttribute('aria-busy',String(sim));
    pagina.inert=sim;
    fechar.disabled=sim;
    for(const c of bloco.querySelectorAll('button,textarea'))c.disabled=sim;
  }
  function limpar() {
    sessao++;consulta++;emails=[];ativo=alterado=false;
    if(dialogo.open)dialogo.close();
    pagina.replaceChildren();entrada.value='';entrada.placeholder=exemplo;bloco.hidden=true;
    mensagem();resumo();travar(false);
  }
  function abrir() {
    if(!dialogo.open)dialogo.showModal();
    mensagem();alterado=false;
  }
  function podeSair() {
    return !ocupado && (!alterado||confirm('Descartar as alterações que ainda não guardaste?'));
  }
  fechar.onclick=()=>{if(podeSair())dialogo.close()};
  dialogo.oncancel=ev=>{if(!podeSair())ev.preventDefault()};
  dialogo.onclose=()=>{if(!dialogo.open){pagina.replaceChildren();alterado=false}};
  async function ler() {
    const id=++consulta;
    const d=await api('/emails');
    if(id!==consulta||!ativo)return false;
    if(norm(d.email)!==caixa||!Array.isArray(d.emails)||!d.emails.every(e=>validar(e,caixa))){
      throw Error('A caixa de email não foi confirmada. Atualiza o painel.');
    }
    emails=d.emails.slice().sort((a,b)=>Date.parse(b.atualizado||b.criado)-Date.parse(a.atualizado||a.criado));
    resumo();return true;
  }
  async function sincronizar(d) {
    if(!d||norm(d.email)!==caixa){limpar();return}
    if(!ativo){ativo=true;bloco.hidden=false;resumo()}
    const empresas=d.empresas||d.chamadas;
    if(Array.isArray(empresas)){
      const elegivel=empresas.find(c=>c.empresa&&c.empresa.length<=36&&c.email&&!c.bloqueada&&!['recusou','cancelada'].includes(c.estado));
      entrada.placeholder=elegivel?'Envia um email a '+elegivel.empresa+' com a demo da GigaCorp AI e o link de reunião de 30 min':exemplo;
    }
    if(ocupado)return;
    const geracao=sessao;
    try{await ler()}
    catch{if(sessao===geracao&&!ocupado)resumo('Não consegui atualizar os emails. Verifica o histórico antes de repetir um pedido.')}
  }
  atualizar.onclick=()=>sincronizar({email:caixa});
  function voltar() {if(podeSair())listar()}
  function lista(filtro='todos',empresaId='') {
    alterado=false;mensagem();
    const titulo=elem('h2','Emails de '+nome);
    const menu=elem('div','','dm-opcoes');
    const linhas=elem('div','','dm-lista');
    const itens=emails.filter(e=>(!empresaId||e.empresaId===empresaId)&&(filtro==='todos'||e.estado===filtro));
    for(const [chave,rotulo] of [['todos','Todos'],['pendente','Por aprovar'],['enviado','Enviados']]) {
      const b=botao(rotulo,()=>lista(chave,empresaId),'dm-pequeno');
      b.setAttribute('aria-pressed',String(chave===filtro));menu.append(b)
    }
    if(empresaId)menu.append(botao('Todas as empresas',()=>lista(filtro),'dm-pequeno'));
    menu.append(botao('Atualizar',()=>listar(filtro,empresaId),'dm-reler dm-pequeno'));
    pagina.replaceChildren(titulo,menu,linhas);
    if(!itens.length)linhas.append(elem('p','Sem emails nesta seleção.','dm-ajuda'));
    for(const e of itens) {
      const b=botao('',()=>ver(e),'dm-item');
      const detalhes=elem('span','','dm-resumo');
      detalhes.append(elem('strong',e.empresa||e.para),elem('span',e.assunto),elem('small',quando(e.atualizado||e.criado)+' · '+e.para));
      b.append(detalhes,badge(e));linhas.append(b)
    }
    pagina.append(botao('Pedir email à Daniela',()=>compor(),'dm-principal'));
  }
  async function listar(filtro='todos',empresaId='') {
    if(!visivel()||ocupado)return;
    const geracao=sessao;
    abrir();travar(true);pagina.replaceChildren();mensagem('A atualizar os emails…');
    try{if(await ler())lista(filtro,empresaId)}
    catch(e){if(sessao===geracao){mensagem(e.message,true);pagina.replaceChildren(botao('Atualizar',()=>listar(filtro,empresaId)))}}
    finally{if(sessao===geracao)travar(false)}
  }
  historico.onclick=()=>listar();
  function compor(c=null,original='',teste=false) {
    if(!visivel()||ocupado)return;
    abrir();
    const intro=elem('div','','dm-intro');
    intro.append(elem('h2',c?.empresa||c?.contacto||'Pedir email à Daniela'));
    if(c)intro.append(elem('p',c.email,'dm-ajuda'));
    const pedido=campo('O que queres dizer?',original||(!c?'':teste?'Prepara um email com a demo da GigaCorp AI, o teste individual e o link de reunião de 30 minutos.':pedidoBase),1200,3);
    pedido.input.placeholder=entrada.placeholder;
    pedido.input.oninput=()=>{alterado=true};
    const atalhos=elem('div','','dm-opcoes');
    if(c) {
      for(const [rotulo,texto] of [['Demo e reunião',pedidoBase],['Só a demo','Envia um email com a demonstração da GigaCorp AI.'],['Só reunião','Envia um email com o link para marcar uma reunião de 30 minutos com o Pedro.']]){
        atalhos.append(botao(rotulo,()=>{pedido.input.value=texto;alterado=true;pedido.input.focus()},'dm-pequeno'));
      }
      if(joana)atalhos.append(botao('Com teste individual',()=>{
        if(!/teste individual/i.test(pedido.input.value))pedido.input.value+=' Inclui o teste individual já criado.';
        alterado=true;pedido.input.focus()
      },'dm-pequeno'));
    }
    const pedir=()=>{
      const texto=pedido.input.value.trim();
      if(!texto||texto.length>1200){mensagem('Escreve um pedido com até 1200 caracteres.',true);pedido.input.focus();return}
      if(c&&(!c.id||!c.email)){mensagem('Confirma o endereço na ficha antes de continuar.',true);return}
      executar({acao:'preparar',pedido:texto,...(c?{empresaId:c.id}:{})},c);
    };
    const actions=elem('div','','dm-opcoes');
    actions.append(botao('Criar rascunho',pedir,'dm-principal'),botao(c?'Ver emails desta empresa':'Ver histórico',()=>{if(podeSair())listar('todos',c?.id)},''));
    pagina.replaceChildren(intro,pedido.label,atalhos,elem('p','Usa apenas um endereço confirmado para o qual te pediram o email. '+avisoAcesso,'dm-ajuda'),actions);
    pedido.input.focus();
    if(original)pedir();
  }
  pedidoForm.onsubmit=ev=>{
    ev.preventDefault();
    if(!entrada.value.trim()){entrada.focus();return}
    compor(null,entrada.value.trim())
  };
  function ficha(c,{teste=false}={}) {
    if(!c||!c.id||!c.email||c.bloqueada||['recusou','cancelada'].includes(c.estado))return;
    compor(c,'',teste)
  }
  function ver(e) {
    alterado=false;mensagem();
    const topo=elem('div','','dm-opcoes');
    topo.append(botao('← Emails',voltar,'dm-pequeno'),badge(e));
    const caixaEmail=elem('article','','dm-carta');
    const enderecos=elem('dl');
    enderecos.append(elem('dt','De'),elem('dd',e.de),elem('dt','Para'),elem('dd',e.para));
    caixaEmail.append(enderecos,elem('h3',e.assunto),elem('p',e.texto,'dm-texto'));
    const linha=elem('p',[e.resposta?'Resposta':e.origemPedido,e.por,e.canal,e.mx,quando(e.atualizado||e.criado),'v'+e.versao].filter(Boolean).join(' · '),'dm-ajuda');
    const botoes=elem('div','','dm-opcoes dm-acoes');
    pagina.replaceChildren(topo,elem('h2',e.empresa||e.para),linha,caixaEmail);
    if(e.estado==='pendente'){
      const diretas=elem('div','','dm-opcoes dm-editar');
      diretas.append(botao('✏️ Editar texto',()=>{if(podeSair())edicao(e)},'dm-principal'),
        botao('Colar novo texto',()=>{if(podeSair())edicao(e,'')}));
      enderecos.after(diretas);
      const instrucao=campo('O que queres que a Daniela mude?','',null,2);
      instrucao.input.placeholder='Encurta a mensagem e trata o cliente por Engenheiro.';
      const rever=botao('Reescrever',()=>{
        const texto=instrucao.input.value.trim();
        if(!texto){instrucao.input.focus();return}
        if(temRotulo(texto)){edicao(e,texto);return}
        if(texto.length>1200){mensagem('Usa até 1200 caracteres para pedir uma alteração à Daniela.',true);return}
        executar({acao:'rever',instrucao:texto},null,e)
      });
      instrucao.input.oninput=()=>{
        alterado=!!instrucao.input.value.trim();
        rever.textContent=temRotulo(instrucao.input.value)?'Abrir no editor':'Reescrever';
      };
      const mudanca=elem('div','','dm-rever');
      mudanca.append(instrucao.label,rever);
      const alternativa=elem('details','','dm-alternativa');
      alternativa.append(elem('summary','Pedir à Daniela para reescrever'),mudanca);
      pagina.append(alternativa);
      let origem='';
      const enviar=botao('✅ Enviar',()=>{
        if(alterado){alternativa.open=true;mensagem('Aplica ou apaga o pedido de alteração antes de aprovar.',true);instrucao.input.focus();return}
        if(e.exigePedido&&!origem)return;
        const atestado=e.exigePedido?{origem,confirmado:true,para:e.para}:undefined;
        if(confirm('Enviar agora de '+e.de+' para '+e.para+'?\n\n'+e.assunto+'\n\nEsta aprovação envia diretamente o email.'))executar({acao:'enviar',atestado},null,e);
      },'dm-enviar');
      if(e.exigePedido){
        enviar.hidden=true;
        const grupo=elem('fieldset','','dm-pedido'),opcoes=elem('div','','dm-origens');
        const ajuda=elem('p','Escolhe uma opção para mostrar o botão Enviar. Se não pediram o email, escolhe Ignorar.','dm-ajuda');
        ajuda.setAttribute('role','status');
        for(const [id,rotulo] of [['telefone','Telefone'],['mensagem','Mensagem'],['presencial','Presencial']]){
          const opcao=botao(rotulo,()=>{
            origem=id;
            for(const b of opcoes.children)b.setAttribute('aria-pressed',String(b===opcao));
            ajuda.textContent='Confirmaste o pedido por '+(id==='presencial'?'contacto presencial':id)+'. Revê o email e toca em Enviar.';
            enviar.hidden=false;
          });
          opcao.setAttribute('aria-pressed','false');
          opcoes.append(opcao);
        }
        grupo.append(elem('legend','Como pediram este email para '+e.para+'?'),opcoes,ajuda);
        pagina.append(grupo);
      }
      const ignorar=botao('🚫 Ignorar',()=>{
        if(confirm('Ignorar o rascunho para '+e.para+'? O email fica no histórico e não será enviado.'))executar({acao:'ignorar'},null,e)
      },'dm-ignorar');
      botoes.append(enviar,ignorar);
      if(!e.exigePedido)pagina.append(elem('p','Confirma o endereço e o texto final antes de enviar.','dm-ajuda'));
    }else{
      const estado={
        enviado:e.entrega==='aceite'?'O servidor de destino aceitou o email. A pasta de destino é desconhecida.':
          e.entrega&&e.entrega!=='submetido'?'Não repitas o envio. Confirma o estado da entrega antes de voltar a contactar.':
          'O fornecedor recebeu o pedido de envio. Ainda não há confirmação do servidor de destino. Não repitas o envio.',
        enviando:'A enviar. Atualiza o histórico antes de avançar.',
        incerto:'A entrega ficou por confirmar. Verifica o envio com o Pedro antes de repetir o pedido.',
        falhou:'O serviço não confirmou o envio. Verifica o motivo com o Pedro.',
        ignorado:'Rascunho ignorado. O email não foi enviado.'
      };
      pagina.append(elem('p',[estado[e.estado],e.erro].filter(Boolean).join(' '),'dm-ajuda'));
      botoes.append(botao('Atualizar histórico',voltar));
    }
    pagina.append(botoes);
  }
  function edicao(e,substituir) {
    alterado=!!substituir;mensagem();
    const assinatura=['','', 'Cumprimentos,',nome,...(francisco?['Business Adviser']:[]),'GigaCorp AI',caixa].join('\n');
    const corpo=e.texto.endsWith(assinatura)?e.texto.slice(0,-assinatura.length):e.texto;
    // Validar ao guardar para nunca truncar um email colado.
    const assunto=campo(e.resposta?'Assunto da conversa (fixo)':'Assunto',e.assunto,null);
    const texto=campo('Mensagem',substituir??corpo,null,9);
    texto.input.placeholder='Cola aqui a mensagem ou o email completo com «Assunto: …» e «Texto: …».';
    assunto.input.readOnly=!!e.resposta;
    assunto.input.oninput=texto.input.oninput=()=>{alterado=true};
    const botoes=elem('div','','dm-opcoes dm-acoes');
    botoes.append(botao('Guardar alterações',()=>{
      try{executar(edicaoDireta(e,assunto.input.value,texto.input.value),null,e)}
      catch(err){mensagem(err.message,true)}
    },'dm-principal'),botao('Cancelar',()=>{if(podeSair())ver(e)}));
    const intro=elem('div','','dm-intro');
    intro.append(elem('h2',substituir===undefined?'Editar texto':'Colar novo texto'),elem('p',e.de+' → '+e.para,'dm-ajuda'));
    if(substituir!==undefined)intro.append(elem('p','O novo texto substitui a mensagem. Inclui os links que queres manter.','dm-ajuda'));
    pagina.replaceChildren(intro,assunto.label,texto.label,elem('p','A assinatura é automática. Depois de guardares, revê o email antes de enviar.','dm-ajuda'),botoes);
    texto.input.setSelectionRange(0,0);
    texto.input.focus({preventScroll:true});
  }
  // Uma única escrita por sessão. Um POST que perdeu a resposta nunca é repetido.
  async function executar(body,c=null,anterior=null) {
    if(ocupado||!visivel()||!dialogo.open)return;
    const geracao=sessao;
    consulta++;travar(true);
    if(anterior)Object.assign(body,{id:anterior.id,versao:anterior.versao});
    mensagem(({preparar:'A Daniela está a preparar o rascunho…',rever:'A Daniela está a rever o email…',editar:'A guardar…',enviar:'A enviar o email…',ignorar:'A ignorar o rascunho…'})[body.acao]);
    try{
      const r=await api('/emails',body);
      if(geracao!==sessao)return;
      const e=r.email;
      if(!r.ok||!validar(e,caixa)||(c&&(c.id!==e.empresaId||norm(c.email)!==norm(e.para)))||
        (body.acao==='editar'&&(e.estado!=='pendente'||e.versao!==anterior.versao+1||e.resposta!==anterior.resposta))||
        (anterior&&(e.id!==anterior.id||e.empresaId!==anterior.empresaId||norm(e.para)!==norm(anterior.para)||e.versao<anterior.versao))){
        throw Error('A resposta mudou. Confirma o registo no histórico.');
      }
      emails=[e,...emails.filter(x=>x.id!==e.id)];
      if(body.acao==='preparar'&&!c)entrada.value='';
      resumo();ver(e);
      if(body.acao==='editar')mensagem(['Alterações guardadas. Revê o email antes de enviar.',r.aviso].filter(Boolean).join(' '));
      else if(r.aviso)mensagem(r.aviso);
      if(body.acao==='enviar'&&e.estado==='enviado'&&aoEnviar){
        Promise.resolve().then(()=>aoEnviar(e)).catch(()=>{
          if(geracao===sessao&&dialogo.open)mensagem('Email submetido. Atualiza o painel para consultar o registo.',true);
        });
      }
    }catch(err){
      if(geracao!==sessao)return;
      const incerto=!err.status||err.status>=500||err.status===408;
      if(incerto||[403,404,409,410].includes(err.status)||body.acao==='enviar'){
        alterado=false;
        pagina.replaceChildren(botao('Verificar no histórico',()=>listar(),'dm-principal'));
        if(body.acao==='editar'&&(incerto||err.status===409)){
          const copia=campo('Copia as tuas alterações antes de abrir o histórico','Assunto: '+body.assunto+'\nTexto: '+body.texto,null,7);
          copia.input.readOnly=true;
          pagina.prepend(copia.label);
        }
        mensagem(incerto
          ?(body.acao==='enviar'?'Não consegui confirmar o envio.':'Não consegui confirmar o resultado.')+' Consulta o histórico antes de repetir.'
          :err.message,true);
      }else mensagem(err.message,true);
    }finally{
      if(geracao===sessao)travar(false)
    }
  }
  return {sincronizar,limpar,ficha,desmontar(){limpar();dialogo.remove();bloco.remove()}}
}
