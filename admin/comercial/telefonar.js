// O mesmo botão nas fichas dos Açores, nos seguimentos e na vista da equipa.
// As únicas referências que saem do browser são IDs das fichas e das chamadas.
const tag=(tipo,txt='',cls='')=>{
  const n=document.createElement(tipo);n.className=cls;n.textContent=txt;return n;
};
const botao=(txt,fn,cls='')=>{
  const b=tag('button',txt,cls);b.type='button';
  b.onclick=e=>{e.preventDefault();e.stopPropagation();fn()};return b;
};
const estados={
  a_verificar:'A verificar a linha',a_ligar:'A ligar ao teu telemóvel',confirmar:'Atende e prime 1',a_marcar:'A ligar à empresa',
  em_linha:'Em conversa',cancelada:'Cancelada',terminada:'Terminada',bloqueada:'Contacto indisponível',ocupado:'Ocupado',
  sem_resposta:'Sem resposta',indisponivel:'Linha indisponível',falhou:'Falhou',incerta:'Ligação por confirmar',sem_confirmacao:'Resultado por confirmar'
};
const registos={iniciando:'A iniciar a gravação',ativa:'A gravar',a_parar:'A parar',a_processar:'Áudio em processamento',
  disponivel:'Gravação guardada',falhou:'Gravação indisponível',incerta:'Gravação por confirmar',nenhum:'Sem gravação'};
const duracao=n=>n==null?'': ' · '+Math.floor(n/60)+' min '+String(n%60).padStart(2,'0')+' s';
const textoErro='Não consegui confirmar o estado. Atualiza antes de repetir.';
const resumos={disponivel:'Sem análise',pendente:'A aguardar análise',a_analisar:'A preparar as notas',
  guardado:'Notas guardadas na ficha',rever:'Revê os contactos e o histórico da ficha',sem_dados:'Sem dados claros para a ficha',
  falhou:'Não foi possível criar as notas',sem_saldo:'Aguarda saldo da equipa. Nova tentativa amanhã.'};
export function ligarChamada({api,area,admin,aoGuardarNotas}){
  const joana=area==='joana',nome=joana?'Joana Pereira':'Luís Pasadas';
  const dt=new Intl.DateTimeFormat('pt-PT',{timeZone:joana?'Atlantic/Azores':'Europe/Lisbon',dateStyle:'short',timeStyle:'short'});
  return c=>{
    if(!c||!c.telefone||!c.id||c.bloqueada||['cancelada','recusou'].includes(c.estado))return null;
    const abrir=()=>{
      const dialog=tag('dialog','','tv-dialog');
      const fechar=botao('Fechar',()=>dialog.close(),'tv-fechar');
      const cab=tag('div','','tv-cab'),titulo=tag('h2',c.empresa);
      titulo.id='tv-'+crypto.randomUUID();dialog.setAttribute('aria-labelledby',titulo.id);
      cab.append(tag('span',nome+' · '+(joana?c.categoria||'Açores':'Seguimento')),fechar);
      const info=tag('p',c.telefone+' · '+(joana?'Hora dos Açores':'Hora de Lisboa'),'tv-contacto');
      const status=tag('div','A consultar a linha…','tv-estado');status.setAttribute('role','status');
      const aviso=tag('p','','tv-aviso');aviso.setAttribute('role','alert');
      const acoes=tag('section','','tv-acoes'),lista=tag('section','','tv-lista');
      const atualizar=botao('Atualizar',()=>consultar(false),'tv-atualizar');
      const hist=tag('div','','tv-cab');hist.append(tag('h3','Histórico de chamadas'),atualizar);
      dialog.append(cab,titulo,info,status,aviso,acoes,hist,lista);
      let timer,fechado=false,ocupado=false,ultimo='',chave=crypto.randomUUID(),atual=0,linhas=[];
      const urls=new Set();
      let erroConsulta='';
      const parar=()=>{
        fechado=true;clearTimeout(timer);for(const u of urls)URL.revokeObjectURL(u);urls.clear();
        dialog.remove();window.removeEventListener('pagehide',parar);document.removeEventListener('comercial:sair',parar);
      };
      let reverFicha=false;
      dialog.onclose=()=>{
        const atualizar=!fechado&&reverFicha;
        parar();
        if(atualizar)aoGuardarNotas?.(c.id);
      };
      window.addEventListener('pagehide',parar);document.addEventListener('comercial:sair',parar);
      document.body.append(dialog);dialog.showModal();
      function trancar(v){
        ocupado=v;
        for(const el of dialog.querySelectorAll('button:not(.tv-fechar),input'))el.disabled=v;
      }
      const pedir=x=>api('/voz',{empresaId:c.id,...x});
      function agendar(ms=3500){
        clearTimeout(timer);
        if(!fechado)timer=setTimeout(()=>consultar(true),ms);
      }
      async function ouvir(d,b){
        if(ocupado)return;
        b.disabled=true;b.textContent='A carregar…';
        try{
          const r=await pedir({acao:'audio',id:d.id});
          if(fechado||!b.isConnected)return;
          if(!r.ok||!r.audio)throw Error('Áudio indisponível.');
          const raw=atob(r.audio),bytes=new Uint8Array(raw.length);
          for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
          const url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));urls.add(url);
          const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=url;
          b.replaceWith(audio);
        }catch(e){b.disabled=false;b.textContent='Ouvir';aviso.textContent=e.message||textoErro}
      }
      function historico(rows){
        const anteriores=rows.filter(d=>!d.ativa);
        const chaveLista=anteriores.map(d=>[d.id,d.estado,d.audio,d.segundos,d.identificacao,d.notasVoz].join(':')).join(',');
        if(lista.dataset.valor===chaveLista)return;
        lista.dataset.valor=chaveLista;
        lista.replaceChildren();
        for(const u of urls)URL.revokeObjectURL(u);urls.clear();
        if(!anteriores.length)lista.append(tag('p','Ainda não há chamadas concluídas pela Daniela nesta ficha.'));
        for(const d of anteriores){
          const row=tag('div','','tv-registo');
          const texto=tag('div');
          texto.append(tag('strong',dt.format(d.inicio)+' · '+(estados[d.estado]||'Terminada')),tag('p',(registos[d.audio]||'Sem gravação')+duracao(d.segundos)));
          if(joana&&d.identificacao)texto.append(tag('p',d.identificacao==='operador'?'Origem · número da Joana':'Origem · número da Daniela'));
          if(joana&&d.gravada&&resumos[d.notasVoz]){
            texto.append(tag('p',resumos[d.notasVoz]));
            if(['guardado','rever'].includes(d.notasVoz))reverFicha=true;
            if(!admin&&['disponivel','falhou','sem_dados'].includes(d.notasVoz)){
              texto.append(botao(d.notasVoz==='disponivel'?'Criar notas':'Tentar de novo',()=>{
                if(confirm('Ambos autorizaram a análise desta gravação pela OpenAI para registar contactos, pessoas e necessidades na ficha e preparar emails? Confirma apenas se tens essa autorização. Nenhum email será enviado.'))
                  executar({acao:'analisar',id:d.id,confirmo:true});
              },'tv-ouvir'));
            }
          }
          row.append(texto);
          if(d.gravada){const b=botao('Ouvir',()=>ouvir(d,b),'tv-ouvir');row.append(b)}
          lista.append(row);
        }
      }
      async function executar(x){
        if(ocupado||fechado||admin)return;
        atual++;clearTimeout(timer);trancar(true);aviso.textContent='';
        status.textContent=({ligar:'A verificar a ligação…',gravar:'A confirmar o início da gravação…',parar:'A parar a gravação…',analisar:'A pedir as notas da chamada…'})[x.acao];
        let resposta;
        try{
          const r=await pedir(x);
          if(!r.ok||!r.chamada)throw Error(textoErro);
          resposta=r.chamada;
          if(x.acao==='ligar')chave=crypto.randomUUID();
        }catch(e){
          aviso.textContent=(e.message||textoErro)+(x.acao==='parar'?' Se for necessário, desliga a chamada para terminar a gravação.':'');
        }finally{
          trancar(false);ultimo='';
          if(!fechado){
            if(resposta)pintar({chamadas:[resposta,...linhas.filter(d=>d.id!==resposta.id)]});
            else{
              acoes.replaceChildren();
              status.textContent='A confirmar a operação…';
            }
            await consultar(true);
          }
        }
      }
      function pintar(r){
        linhas=r.chamadas;
        const ativa=r.chamadas.find(d=>d.ativa),k=[ativa?.id,ativa?.estado,ativa?.audio,r.motivo].join('/');
        historico(r.chamadas);
        if(ativa||r.chamadas.some(d=>d.audio==='a_processar'&&Date.now()-d.inicio<1200000||['pendente','a_analisar'].includes(d.notasVoz)))agendar(ativa?3000:6000);
        if(ultimo===k)return;
        ultimo=k;
        acoes.replaceChildren();
        status.classList.toggle('tv-rec',ativa?.audio==='ativa');
        if(!ativa){
          status.textContent=r.motivo||'Ligar com a Daniela';
          if(admin||r.motivo)return;
          acoes.append(tag('p',joana?'A Daniela liga primeiro para ti. Atende e prime 1 para ligar ao cliente com o teu número. Se a Twilio não o confirmar, a chamada usa o número da Daniela.':'A Daniela liga primeiro para o teu telemóvel. Atende e prime 1 para ligar à empresa pelo número da Daniela. Se desligares antes, a empresa não recebe a chamada.'),
            tag('p','Até 15 minutos. Quando a empresa atender, recebes o botão de gravação no Telegram privado da Daniela. Podes fechar esta janela. Se ligares diretamente pelo número, a Daniela não participa.'),
            botao('Ligar para mim',()=>executar({acao:'ligar',versao:c.versao,confirmo:true,chave}),'tv-primario'));
          return;
        }
        const estado=admin&&['a_ligar','confirmar'].includes(ativa.estado)?'A contactar o comercial':estados[ativa.estado];
        status.textContent=(estado||'Em curso')+' · '+(registos[ativa.audio]||'Sem gravação');
        if(admin)return;
        if(['a_ligar','confirmar'].includes(ativa.estado)){
          acoes.append(tag('p','Prime 1 para ligar à empresa ou desliga para cancelar. A gravação é opcional. O cartão chega pelo Telegram quando a empresa atender.'));return;
        }
        if(ativa.estado!=='em_linha')return;
        if(ativa.audio==='ativa'||ativa.audio==='incerta'){
          if(ativa.audio==='incerta')acoes.append(tag('p','Pode estar a gravar. Se não conseguires parar, desliga a chamada.'));
          acoes.append(botao('Parar gravação',()=>executar({acao:'parar',id:ativa.id}),'tv-parar'),
            tag('p','Parar mantém a chamada. Se alguém retirar a autorização, para a gravação de imediato. Fechar esta janela não a interrompe.'));
        }else if(ativa.audio==='nenhum'){
          acoes.append(tag('strong','Gravação opcional no Telegram ou aqui'),
            tag('p',joana?'«Posso gravar o resto da conversa e usar IA para registar os seus contactos e o pedido na ficha e preparar o email? O áudio fica na Twilio, acessível a mim e ao Pedro, e é processado pela OpenAI. Podemos continuar sem gravar ou parar quando quiser.»':'«Posso gravar o resto da conversa para documentar o seu pedido? O áudio fica guardado na Twilio, acessível a mim e ao Pedro. Podemos continuar sem gravar ou parar a qualquer momento.»'),
            tag('p','Se ambos aceitarem, toca uma vez no cartão do Telegram ou aqui. Só depois de um sim claro. Sem resposta, continua sem gravar.'),
            botao('Ambos autorizámos · Iniciar gravação',()=>executar({
              acao:'gravar',id:ativa.id,aceito:true,clienteAceitou:true,...(joana?{notasVoz:true}:{})
            }),'tv-primario'),
            tag('p','No Telegram, usa /gravacao para recuperar o cartão. A gravação só começa após confirmação. Sem treino de IA nem avaliação de desempenho.'));
        }else acoes.append(tag('p','Para terminar a chamada, desliga no telemóvel.'));
      }
      async function consultar(silencioso){
        if(fechado||ocupado)return;
        const id=++atual;
        if(!silencioso)aviso.textContent='';
        try{
          const r=await pedir({acao:'historico'});
          if(fechado||id!==atual)return;
          if(!r.ok||!Array.isArray(r.chamadas))throw Error(textoErro);
          if(erroConsulta&&aviso.textContent===erroConsulta)aviso.textContent='';
          erroConsulta='';
          pintar(r);
        }catch(e){
          if(fechado||id!==atual)return;
          erroConsulta=e.message||textoErro;
          aviso.textContent=erroConsulta;
          if(!ultimo)status.textContent='Estado indisponível';
          if(e.status!==401&&e.status!==403)agendar(6000);
        }
      }
      consultar(false);
    };
    const b=botao(admin?'Chamadas':'Ligar com Daniela',abrir,'tel-daniela');
    b.setAttribute('aria-label',(admin?'Histórico de chamadas de ':'Ligar com a Daniela a ')+c.empresa);
    return b;
  };
}
