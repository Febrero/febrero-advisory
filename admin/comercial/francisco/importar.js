// O servidor interpreta e valida os cartões. Só a seleção confirmada é gravada.
const $=id=>document.getElementById(id);
const campos=[
  ['empresa','Empresa',140],['contacto','Nome',140],['cargo','Cargo',140],
  ['email','Email',254,'email'],['telefone','Telefone',32,'tel']
];
const texto=v=>typeof v==='string'?v.trim():'';
function dados(c){
  return Object.fromEntries(campos.map(([k])=>[k,texto(c[k])]));
}
export function criarCampos(id){
  const inputs={};
  for(const [k,titulo,max,tipo] of campos){
    const l=document.createElement('label'),i=document.createElement('input');
    i.type=tipo||'text';i.maxLength=max;i.id=id+'-'+k;i.autocomplete='off';
    if(tipo==='email')i.autocapitalize='none';
    l.textContent=titulo;l.append(i);$(id).append(l);inputs[k]=i;
  }
  return {
    preencher(c={}){for(const k in inputs)inputs[k].value=texto(c[k])},
    ler(){
      const c=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value.trim()]));
      if(!c.empresa&&!c.contacto){inputs.empresa.focus();throw Error('Indica a empresa ou o nome do contacto.')}
      if(!c.email&&!c.telefone){inputs.email.focus();throw Error('Indica o email ou o telefone do contacto.')}
      return c;
    },
    focar:()=>inputs.empresa.focus()
  };
}
async function lerFicheiro(f){
  if(!f.size)throw Error('Um dos ficheiros está vazio.');
  if(f.size>1024*1024)throw Error('Os ficheiros podem ter até 1 MB cada.');
  const bytes=new Uint8Array(await f.arrayBuffer());
  let s;
  if(bytes[0]===255&&bytes[1]===254)s=new TextDecoder('utf-16le').decode(bytes);
  else if(bytes[0]===254&&bytes[1]===255)s=new TextDecoder('utf-16be').decode(bytes);
  else{
    try{s=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
    catch{s=new TextDecoder('windows-1252').decode(bytes)}
  }
  if(s.includes('\0'))throw Error('Não reconheci o formato. Exporta como CSV ou vCard.');
  return s.trim();
}
export function ligarImportacao({api,avisar,atualizar,autorizado}){
  const janela=$('importacao'),manual=criarCampos('dados-novos');
  const ficheiro=$('ficheiro'),colar=$('colar'),todos=$('todos'),escolhas=$('candidatos');
  let formato='manual',ocupado=false,candidatos=[],versao=0;
  const aviso=(t='',erro=false)=>avisar('aviso-importacao',t,erro);
  function travar(sim){
    ocupado=sim;
    janela.setAttribute('aria-busy',String(sim));
    for(const id of ['origem','previa'])$(id).inert=sim;
    $('fechar-importacao').disabled=sim;
  }
  function limparImportacao(){
    versao++;travar(false);manual.preencher();limparFicheiro();aviso();
    candidatos=[];escolhas.replaceChildren();$('balanco').textContent='';
    todos.checked=todos.indeterminate=false;
    $('previa').hidden=true;$('origem').hidden=false;
  }
  function limparFicheiro(){
    ficheiro.value='';colar.value='';colar.disabled=false;
    $('remover').hidden=true;
  }
  function modo(tipo){
    if(ocupado)return;
    if(tipo!==formato)limparFicheiro();
    formato=tipo;
    for(const id of ['manual','csv','vcf'])$(id).setAttribute('aria-pressed',String(tipo===id));
    const aMao=tipo==='manual',cartao=tipo==='vcf';
    $('dados-novos').hidden=!aMao;$('dados-ficheiro').hidden=aMao;
    for(const i of $('dados-novos').querySelectorAll('input'))i.disabled=!aMao;
    $('modelo').hidden=cartao;
    $('tit-importacao').textContent=aMao?'Novo contacto':'Importar contactos';
    $('instrucoes').textContent=cartao
      ?'No telemóvel, abre o contacto, escolhe partilhar como vCard e guarda o ficheiro .vcf. Seleciona aqui os cartões que queres rever.'
      :'Exporta em CSV ou TSV ou copia as linhas do Excel, incluindo os cabeçalhos da primeira linha. Usa as colunas empresa, contacto, email, telefone e cargo.';
    $('tit-ficheiro').textContent=cartao?'Selecionar cartões .vcf':'Selecionar ficheiro CSV ou TSV';
    $('tit-colar').textContent=cartao?'Ou cola o texto do cartão':'Ou cola uma tabela com cabeçalhos';
    colar.placeholder=cartao?'BEGIN:VCARD\n…\nEND:VCARD':'empresa;contacto;email;telefone;cargo';
    ficheiro.multiple=cartao;
    ficheiro.accept=cartao?'.vcf,.vcard,text/vcard,text/x-vcard':'.csv,.tsv,.txt,text/csv,text/tab-separated-values';
    $('ver').textContent=aMao?'Rever contacto':'Rever contactos';
    aviso();
  }
  function abrir(tipo){
    if(!autorizado()||ocupado)return;
    limparImportacao();modo(tipo);janela.showModal();
    if(tipo==='manual')manual.focar();else ficheiro.focus();
  }
  $('novo').onclick=()=>abrir('manual');
  $('importar').onclick=()=>abrir('vcf');
  for(const tipo of ['manual','vcf','csv'])$(tipo).onclick=()=>modo(tipo);
  $('fechar-importacao').onclick=()=>{if(!ocupado)janela.close()};
  janela.oncancel=e=>{if(ocupado)e.preventDefault()};
  janela.onclose=()=>{if(!janela.open)limparImportacao()};
  $('remover').onclick=()=>{limparFicheiro();ficheiro.focus();aviso()};
  ficheiro.onchange=()=>{
    colar.disabled=!!ficheiro.files?.length;$('remover').hidden=!colar.disabled;
    if(colar.disabled)colar.value='';
    aviso();
  };
  function marcar(){
    const n=candidatos.filter(c=>c.input.checked).length;
    todos.checked=n>0&&n===candidatos.length;todos.indeterminate=n>0&&n<candidatos.length;
    $('guardar-novos').disabled=n===0;
    $('guardar-novos').textContent='Adicionar à carteira ('+n+')';
  }
  todos.onchange=()=>{for(const c of candidatos)c.input.checked=todos.checked;marcar()};
  function mostrar(r){
    if(!r?.ok||!Array.isArray(r.novos)||r.novos.length>500)throw Error('Não foi possível validar a prévia.');
    const validos=r.novos.filter(c=>(texto(c?.empresa)||texto(c?.contacto))&&(texto(c?.telefone)||texto(c?.email)));
    candidatos=validos.map(item=>{
      const c=dados(item),l=document.createElement('label'),input=document.createElement('input');
      input.type='checkbox';input.checked=formato==='manual';input.onchange=marcar;
      const linha=document.createElement('span'),nome=document.createElement('strong');
      nome.textContent=[c.contacto,c.empresa].filter(Boolean).join(' · ');
      linha.append(nome);
      for(const v of [c.cargo,[c.email,c.telefone].filter(Boolean).join(' · ')]){
        if(!v)continue;
        const s=document.createElement('span');s.className='sub';s.textContent=v;linha.append(s);
      }
      l.className='candidato';l.append(input,linha);
      return {c,input,l};
    });
    escolhas.replaceChildren(...candidatos.map(o=>o.l));
    const ignorados=r.ignorados+r.novos.length-validos.length;
    $('balanco').textContent=candidatos.length+' novos · '+r.duplicados+' duplicados · '+ignorados+' ignorados';
    todos.disabled=!candidatos.length;marcar();
    $('origem').hidden=true;$('previa').hidden=false;janela.scrollTop=0;escolhas.scrollTop=0;
    aviso(candidatos.length?'':'Nenhum contacto novo. Confirma os dados e os cabeçalhos antes de tentar novamente.',!candidatos.length);
  }
  $('analisar').onclick=()=>{
    if(ocupado)return;
    candidatos=[];escolhas.replaceChildren();aviso();
    $('origem').hidden=false;$('previa').hidden=true;janela.scrollTop=0;
    if(formato==='manual')manual.focar();else ficheiro.focus();
  };
  async function conteudo(){
    if(formato==='manual')return manual.ler();
    const files=[...(ficheiro.files||[])];
    if(files.length>500)throw Error('Seleciona até 500 contactos de cada vez.');
    if(files.length>1&&formato!=='vcf')throw Error('Seleciona apenas um ficheiro CSV ou TSV.');
    let texto=colar.value.trim();
    if(files.length){
      const partes=[];
      let total=0;
      for(const f of files){
        const parte=await lerFicheiro(f);
        total+=new TextEncoder().encode(parte).byteLength;
        if(total>1024*1024)throw Error('Divide os ficheiros em grupos de até 1 MB.');
        partes.push(parte);
      }
      texto=partes.join('\r\n');
    }
    if(!texto)throw Error('Seleciona um ficheiro ou cola os dados.');
    if(new TextEncoder().encode(texto).byteLength>1024*1024)throw Error('Divide os contactos em grupos de até 1 MB.');
    if(formato==='vcf'&&(texto.match(/^BEGIN:VCARD\s*$/gim)||[]).length>500)
      throw Error('Divide os cartões em grupos de até 500 contactos.');
    return texto;
  }
  $('prever').onsubmit=async ev=>{
    ev.preventDefault();
    if(!autorizado()||ocupado||$('origem').hidden)return;
    const id=versao;
    travar(true);aviso('A verificar os dados e os duplicados…');
    try{
      const texto=await conteudo();
      if(id!==versao)return;
      const r=await api('/prever',{formato,texto});
      if(id===versao)mostrar(r);
    }catch(e){if(id===versao)aviso(e.message,true)}
    finally{
      if(id===versao){
        travar(false);
        if(!$('previa').hidden)$('tit-previa').focus();
      }
    }
  };
  $('guardar-novos').onclick=async()=>{
    if(!autorizado()||ocupado||$('previa').hidden)return;
    const contactos=candidatos.filter(x=>x.input.checked).map(x=>x.c);
    if(!contactos.length)return;
    const id=versao;
    travar(true);aviso('A adicionar à carteira…');
    try{
      const r=await api('/importar',{contactos});
      if(id!==versao)return;
      if(!r?.ok||!Number.isInteger(r.adicionados))throw Error('Não consegui confirmar a importação.');
      janela.close();
      await atualizar(r.adicionados+' adicionados · '+r.duplicados+' duplicados · '+r.ignorados+' ignorados',true);
    }catch(e){
      if(id!==versao)return;
      if(!e.status||e.status>=500||e.status===408){
        janela.close();await atualizar('Não consegui confirmar a importação. Verifica a carteira antes de repetir.');
      }else aviso(e.message,true);
    }finally{if(id===versao)travar(false)}
  };
  return limparImportacao;
}
