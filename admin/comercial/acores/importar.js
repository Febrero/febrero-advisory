// Os ficheiros servem apenas para a prévia. O segundo pedido leva só as fichas escolhidas.
const $=id=>document.getElementById(id);
const MAX=1024*1024;
const tamanho=s=>new TextEncoder().encode(s).length;
function criar(tag,texto,classe=''){
  const e=document.createElement(tag);e.className=classe;e.textContent=texto;return e;
}
async function ler(f){
  if(!f.size||f.size>MAX)throw Error('Seleciona ficheiros preenchidos com até 1 MB.');
  const bytes=new Uint8Array(await f.arrayBuffer());
  let t;
  if(bytes[0]===255&&bytes[1]===254)t=new TextDecoder('utf-16le').decode(bytes);
  else if(bytes[0]===254&&bytes[1]===255)t=new TextDecoder('utf-16be').decode(bytes);
  else{
    try{t=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
    catch{t=new TextDecoder('windows-1252').decode(bytes)}
  }
  if(t.includes('\0'))throw Error('Não reconheci o formato. Exporta como CSV ou vCard.');
  return t.trim();
}
async function textoPedido(formato){
  const files=Array.from($('file').files||[]);
  if(formato==='csv'&&files.length>1)throw Error('Escolhe só uma tabela de cada vez.');
  if(files.length>500||files.reduce((n,f)=>n+f.size,0)>MAX)throw Error('Divide os ficheiros em lotes até 500 contactos e 1 MB.');
  const t=files.length?(await Promise.all(files.map(ler))).join('\r\n'):$('paste').value.trim();
  if(!t)throw Error('Escolhe um ficheiro ou cola os contactos.');
  if(tamanho(t)>MAX)throw Error('O lote não pode exceder 1 MB.');
  if(formato==='vcf'&&(t.match(/^BEGIN:VCARD\s*$/gim)||[]).length>500)throw Error('Usa no máximo 500 contactos por lote.');
  return t;
}
function linha(c,selecionar,categoria){
  const pessoas=c.contactos?.length?c.contactos:[c];
  if(!pessoas.length||pessoas.length>50||pessoas.some(p=>!p?.telefone&&!p?.email)||
     (!c.empresa&&!pessoas[0].contacto)||(c.anexarId&&!Number.isInteger(c.versao)))throw Error('Não consegui validar a lista. Confirma os dados.');
  const item=criar('section','','prospect');
  item.append(criar('strong',c.empresa||pessoas[0].contacto),
    criar('span',c.anexarId?['Adicionar à ficha existente',c.categoria].filter(Boolean).join(' · '):'Nova ficha · '+(c.categoria||categoria),'mode'));
  const escolhas=pessoas.map(p=>{
    const linha=criar('label','','check'),input=document.createElement('input');
    input.type='checkbox';input.checked=false;input.onchange=selecionar;
    const nome=[p.contacto,p.cargo].filter(Boolean).join(' · ');
    const meios=[p.email,p.telefone].filter(Boolean).join(' · ');
    const bloco=criar('span',nome,'person');
    bloco.append(criar('span',meios,'hint'));linha.append(input,bloco);item.append(linha);
    return {p,input};
  });
  return {item,c,escolhas,n:pessoas.length};
}
export function ligarImportacao({api,avisar,autorizado,atualizar}){
  const dlg=$('importDialog'),todos=$('selectAll');
  let lista=[],formato='csv',categoria='',ocupado=false,ciclo=0;
  const aviso=(t='',err=false)=>avisar('importMsg',t,err);
  function travar(v){
    ocupado=v;
    dlg.setAttribute('aria-busy',String(v));
    $('preview').inert=$('review').inert=$('closeImport').disabled=v;
    $('previewSubmit').disabled=v;
  }
  function apagar(){
    $('file').value=$('paste').value='';$('paste').disabled=false;
    $('clearFile').hidden=true;aviso();
  }
  function voltar(){
    lista=[];$('prospects').replaceChildren();$('importTotals').textContent='';
    $('review').hidden=true;$('preview').hidden=false;dlg.scrollTop=0;
    todos.checked=todos.indeterminate=false;aviso();
  }
  function limpar(){
    ciclo++;travar(false);apagar();voltar();
    $('importCategory').value=categoria='';
    if(dlg.open)dlg.close();
  }
  function modo(tipo){
    if(ocupado)return;
    if(tipo!==formato)apagar();
    formato=tipo;
    const csv=tipo==='csv';
    for(const k of ['csv','vcf'])$(k).setAttribute('aria-pressed',String(k===tipo));
    $('importAdvice').textContent=csv?
      'Copia do Excel com os cabeçalhos ou usa CSV ou TSV. Repete o nome da empresa para juntar as pessoas na mesma ficha. A coluna categoria é opcional.':
      'Guarda os cartões de contacto como ficheiros .vcf. Seleciona apenas os cartões que queres rever.';
    $('example').hidden=!csv;
    $('fileTitle').textContent=csv?'Escolher CSV ou TSV':'Escolher cartões vCard';
    $('pasteTitle').textContent=csv?'Ou cola a tabela com os cabeçalhos':'Ou cola o texto do cartão';
    $('paste').placeholder=csv?'empresa;contacto;cargo;email;telefone;categoria':'BEGIN:VCARD\n…\nEND:VCARD';
    $('file').accept=csv?'.csv,.tsv,.txt,text/csv,text/tab-separated-values':'.vcf,.vcard,text/vcard,text/x-vcard';
    $('file').multiple=!csv;
  }
  $('import').onclick=()=>{
    if(!autorizado()||ocupado||dlg.open)return;
    limpar();modo('csv');$('importCategory').value=$('category').value||'Açores';dlg.showModal();
  };
  for(const k of ['csv','vcf'])$(k).onclick=()=>modo(k);
  dlg.onclose=()=>{if(!dlg.open)limpar()};
  dlg.oncancel=e=>{if(ocupado)e.preventDefault()};
  $('closeImport').onclick=()=>{if(!ocupado)dlg.close()};
  $('goBack').onclick=()=>{if(!ocupado){voltar();$('file').focus()}};
  $('clearFile').onclick=()=>{apagar();$('file').focus()};
  $('file').onchange=()=>{
    const tem=!!$('file').files?.length;
    $('paste').disabled=tem;$('clearFile').hidden=!tem;
    if(tem)$('paste').value='';
    aviso();
  };
  function selecionadas(){
    const itens=lista.flatMap(x=>x.escolhas);
    const n=itens.filter(x=>x.input.checked).length;
    todos.checked=!!n&&itens.length===n;todos.indeterminate=!!n&&!todos.checked;
    $('confirmImport').disabled=!n;
    $('confirmImport').textContent=n?'Importar '+n+(n===1?' pessoa':' pessoas'):'Importar seleção';
  }
  todos.onchange=()=>{for(const x of lista)for(const y of x.escolhas)y.input.checked=todos.checked;selecionadas()};
  $('preview').onsubmit=async ev=>{
    ev.preventDefault();if(ocupado||!autorizado()||$('preview').hidden)return;
    const id=ciclo;travar(true);aviso('A verificar os contactos…');
    try{
      categoria=$('importCategory').value.trim()||'Açores';
      if(categoria.length>60)throw Error('Usa até 60 caracteres na categoria.');
      const texto=await textoPedido(formato);
      if(id!==ciclo)return;
      const r=await api('/prever',{formato,texto,categoria});
      if(id!==ciclo)return;
      if(!r?.ok||!Array.isArray(r.novos)||r.novos.length>500)throw Error('Não consegui confirmar a lista.');
      lista=r.novos.map(c=>linha(c,selecionadas,categoria));
      const n=lista.reduce((s,x)=>s+x.n,0);
      if(n>500)throw Error('Usa no máximo 500 pessoas por lote.');
      $('prospects').replaceChildren(...lista.map(x=>x.item));
      $('importTotals').textContent=[n===1?'1 pessoa':n+' pessoas',lista.length===1?'1 ficha':lista.length+' fichas',
        (r.duplicados||0)+' duplicados',(r.ignorados||0)+' ignorados'].join(' · ');
      todos.disabled=!n;selecionadas();
      $('preview').hidden=true;$('review').hidden=false;
      dlg.scrollTop=$('prospects').scrollTop=0;
      aviso(n?'':'Não encontrei contactos novos. Confirma os dados e os cabeçalhos.',!n);
    }catch(e){if(id===ciclo)aviso(e.message,true)}
    finally{if(id===ciclo){travar(false);if(!$('review').hidden)$('reviewTitle').focus()}}
  };
  $('confirmImport').onclick=async()=>{
    if(ocupado||!autorizado()||$('review').hidden)return;
    const contactos=[];
    for(const {c,escolhas} of lista){
      const pessoas=escolhas.filter(x=>x.input.checked).map(x=>x.p);
      if(pessoas.length)contactos.push({...c,...pessoas[0],contactos:pessoas});
    }
    if(!contactos.length)return;
    const id=ciclo;travar(true);aviso('A guardar a seleção…');
    try{
      const r=await api('/importar',{contactos,categoria});
      if(id!==ciclo)return;
      if(!r?.ok||!Number.isInteger(r.adicionados))throw Error('Não consegui confirmar a importação.');
      limpar();
      await atualizar([r.adicionados===1?'1 pessoa adicionada':r.adicionados+' pessoas adicionadas',r.fichas===1?'1 ficha nova':(r.fichas||0)+' fichas novas',
        r.atualizadas===1?'1 ficha atualizada':(r.atualizadas||0)+' fichas atualizadas',(r.duplicados||0)+' duplicados',(r.ignorados||0)+' ignorados'].join(' · '));
    }catch(e){
      if(id!==ciclo)return;
      if(!e.status||e.status>=500||e.status===408){
        limpar();await atualizar('Não foi possível confirmar a importação. Confere a lista antes de repetir.',true);
      }else{
        if(e.status===409)voltar();
        aviso(e.message,true);
      }
    }finally{if(id===ciclo)travar(false)}
  };
  return limpar;
}
