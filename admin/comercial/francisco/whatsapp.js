// Só o utilizador atual pede a frase. Nada é enviado ao WhatsApp pelo portal.
const $=id=>document.getElementById(id);
export function ligarGrupo({api,admin,avisar,atualizar,autorizado}){
  let geracao=0,temporizador,expira=0,disponivel=false;
  const aviso=(t='',erro=false)=>avisar('wa-aviso',t,erro);
  function apagar(){
    geracao++;clearTimeout(temporizador);expira=0;
    $('wa-frase').value='';
    $('wa-chave').hidden=true;$('wa-ligar').hidden=false;
    $('wa-ligar').disabled=$('wa-verificar').disabled=false;
    aviso();
  }
  function limpar(){
    apagar();disponivel=false;
    $('whatsapp').open=false;$('whatsapp').hidden=true;
    $('wa-pedido').hidden=true;
    $('wa-ajuda').textContent=$('wa-estado').textContent='';
  }
  function valida(){
    if(!disponivel||!expira||!$('whatsapp').open)return false;
    if(expira>Date.now())return true;
    apagar();aviso('A frase expirou. Pede uma nova se ainda não fizeste a ligação.',true);
    return false;
  }
  function mostrar(w){
    if(!w){limpar();return}
    const existe=w.grupo===true,ligado=existe&&w.ligado===true;
    disponivel=existe&&!ligado;
    if(!disponivel)apagar();
    $('whatsapp').hidden=false;
    $('wa-pedido').hidden=!disponivel;
    const estado=$('wa-estado');
    estado.textContent=!existe?'Grupo indisponível':!ligado?'Ligar o meu telefone':
      w.ativo===true?'Telefone ligado':'Telefone associado · serviço em pausa';
    estado.classList.toggle('ligado',ligado&&w.ativo===true);
    $('wa-ajuda').textContent=!existe?'Confirma que estão apenas o Francisco, o Pedro e a Daniela. Se o grupo estiver vazio, escreve «Olá» no grupo e atualiza esta página passados uns minutos. Não partilhes contactos enquanto a ligação não estiver confirmada.':
      ligado&&w.ativo?'Começa por «Daniela contacto Ana Costa | Empresa | email» ou «Daniela faz um email à Ana Costa com a demo». Para rever os pedidos em aberto, escreve «Daniela rascunhos».':
      ligado?'O teu telefone já está associado. A Daniela só responde quando os dois telefones estiverem ligados. '+(admin?'O Francisco deve entrar na carteira dele e abrir WhatsApp.':'O Pedro deve abrir WhatsApp na vista de administrador.'):
      'Esta ligação é pessoal e corresponde à sessão '+(admin?'do Pedro.':'do Francisco.');
    if(w.erro)aviso('Ainda não consegui confirmar o grupo. Podes usar os contactos e os emails do portal.',true);
    else if(expira){
      if(valida())aviso('Ainda não consegui confirmar a ligação. Depois de enviares a frase, volta a verificar.');
    }else if(!$('wa-ligar').disabled)aviso();
  }
  $('whatsapp').ontoggle=()=>{if(!$('whatsapp').open)apagar()};
  addEventListener('pagehide',apagar);
  document.addEventListener('visibilitychange',()=>{if(expira)valida()});
  $('wa-ligar').onclick=async()=>{
    if(!autorizado()||!disponivel||!$('whatsapp').open||$('wa-ligar').disabled||expira)return;
    const id=++geracao;
    $('wa-ligar').disabled=true;aviso('A pedir uma frase pessoal…');
    try{
      const r=await api('/ligar',{});
      if(id!==geracao||!$('whatsapp').open||!disponivel)return;
      if(typeof r.frase!=='string'||!/^Daniela ligar [^\r\n]{1,140}$/i.test(r.frase)||
        !Number.isFinite(r.expira)||r.expira<=Date.now())throw Error();
      expira=Math.min(r.expira,Date.now()+300000);
      $('wa-frase').value=r.frase;
      $('wa-chave').hidden=false;$('wa-ligar').hidden=true;
      const verificarPrazo=()=>{if(valida())temporizador=setTimeout(verificarPrazo,expira-Date.now())};
      verificarPrazo();
      aviso();$('wa-copiar').focus();
    }catch{
      if(id===geracao)aviso('Não consegui obter a frase. Atualiza o painel antes de tentar novamente.',true);
    }finally{if(id===geracao)$('wa-ligar').disabled=false}
  };
  $('wa-copiar').onclick=async()=>{
    if(!autorizado()||!valida())return;
    const id=geracao;
    try{
      await navigator.clipboard.writeText($('wa-frase').value);
      if(id===geracao)aviso('Frase copiada. Envia-a apenas no grupo indicado, a partir do teu telefone.');
    }catch{
      if(id===geracao){$('wa-frase').select();aviso('Copia o texto selecionado e envia-o apenas no grupo indicado.')}
    }
  };
  $('wa-verificar').onclick=async()=>{
    if(!autorizado()||!disponivel||$('wa-verificar').disabled)return;
    const id=geracao;
    $('wa-verificar').disabled=true;aviso('A verificar…');
    try{
      if(!await atualizar()&&id===geracao)aviso('Não consegui verificar a ligação. Atualiza a carteira.',true);
    }finally{if(id===geracao)$('wa-verificar').disabled=false}
  };
  return {limpar,mostrar};
}
