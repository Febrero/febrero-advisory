// A ficha é guardada pela API. Não conservar campos de contacto no navegador.
const $=id=>document.getElementById(id);
const campos={
  empresa:'business',categoria:'categoryName',
  atividade:'sector',site:'website',localidade:'town',ilha:'island',nota:'notes'
};
const pessoais={contacto:'person',cargo:'role',telefone:'phone',email:'recipient'};
const seletores=['switchPerson','personIndex'];
let pessoas=[],indice=0,inicial=null;
function opcoes(){
  const muitas=pessoas.length>1;
  $('personPicker').hidden=$('removePerson').hidden=!muitas;
  $('switchRow').hidden=!muitas||$('sheet').classList.contains('creating')||$('record').hidden;
  $('addPerson').disabled=pessoas.length>=50;
  $('peopleCount').textContent='· '+pessoas.length;
  for(const id of seletores){
    $(id).replaceChildren(...pessoas.map((p,i)=>{
      const nome=[p.contacto,p.cargo,p.email||p.telefone].filter(Boolean).join(' · ');
      return new Option((i+1)+'. '+(nome||'Novo contacto'),String(i));
    }));
    $(id).value=String(indice);
  }
}
function mudar(i){
  indice=i;
  for(const [chave,id] of Object.entries(pessoais))$(id).value=pessoas[i][chave]||'';
  opcoes();
}
function recolher(){
  const atual=pessoas[indice];
  if(!atual)return;
  for(const [chave,id] of Object.entries(pessoais))atual[chave]=$(id).value.trim();
}
export function outroContacto(){return inicial!==pessoas[indice]}
export function ligarContactos({alterado,disponivel}){
  for(const id of seletores){
    $(id).onchange=e=>{
      e?.stopPropagation();
      const i=Number($(id).value);
      if(!disponivel()||!pessoas[i])return;
      recolher();mudar(i);alterado();
    };
  }
  for(const id of Object.values(pessoais))$(id).oninput=()=>{recolher();opcoes()};
  $('addPerson').onclick=()=>{
    if(!disponivel()||pessoas.length>=50)return;
    recolher();
    const vazia=pessoas.findIndex(p=>!p.contacto&&!p.cargo&&!p.email&&!p.telefone);
    if(vazia>=0){mudar(vazia);marcarErro('person','Preenche este contacto antes de adicionar outro.');return}
    pessoas.push({});mudar(pessoas.length-1);alterado();$('person').focus();
  };
  $('removePerson').onclick=()=>{
    if(!disponivel()||pessoas.length<=1)return;
    recolher();const p=pessoas[indice];
    if(!confirm('Remover '+(p.contacto||p.email||p.telefone||'esta pessoa')+' da ficha? A alteração só fica registada ao guardar.'))return;
    pessoas.splice(indice,1);
    mudar(Math.max(0,pessoas.indexOf(inicial)));alterado();
    $($('personPicker').hidden?'person':'personIndex').focus();
  };
}
export function limparErro(){
  const field=$('record').querySelector('[aria-invalid]');
  if(field){
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-errormessage');
  }
  $('fieldError')?.remove();
}
export function preencherContacto(c={}){
  limparErro();
  for(const [chave,id] of Object.entries(campos))$(id).value=c[chave]||'';
  $('domains').value=Array.isArray(c.dominios)?c.dominios.join(', '):'';
  const lista=Array.isArray(c.contactos)&&c.contactos.length?c.contactos:[{...c,id:c.contactoId}];
  pessoas=lista.map(p=>({...(p.id?{id:p.id}:{}),contacto:p.contacto||'',cargo:p.cargo||'',email:p.email||'',telefone:p.telefone||''}));
  inicial=pessoas.find(p=>p.id&&p.id===c.contactoId)||pessoas[0];
  mudar(pessoas.indexOf(inicial));
  $('extras').open=false;
}
export function marcarErro(id,texto){
  limparErro();
  const field=$(id),extra=field.closest('details');
  if(extra)extra.open=true;
  const erro=document.createElement('span');
  erro.id='fieldError';erro.className='fieldError';erro.textContent=texto;erro.setAttribute('role','alert');
  field.parentElement.append(erro);
  field.setAttribute('aria-invalid','true');
  field.setAttribute('aria-errormessage',erro.id);
  field.focus();field.scrollIntoView({block:'center'});
}
function invalido(id,texto){
  throw Object.assign(Error(texto),{campo:id});
}
function sitePublico(s){
  if(!s)return '';
  try{
    const url=new URL(/^[a-z][a-z0-9+.-]*:/i.test(s)?s:'https://'+s);
    if(/^https?:$/.test(url.protocol)&&!url.port&&!url.username&&!url.password&&
       /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(url.hostname)&&
       !/\.(?:local|localhost|internal)$/i.test(url.hostname)&&url.href.length<=250)return url.href;
  }catch{}
  invalido('website','Indica um site público, como www.exemplo.pt, ou deixa o campo vazio.');
}
function lerCampo(id,valor){
  const texto=String(valor||'').trim();
  const limite=Number($(id).getAttribute('maxlength'));
  if(texto.length>limite)invalido(id,'Usa até '+limite+' caracteres.');
  if(/[\u202a-\u202e\u2066-\u2069]/.test(texto))invalido(id,'Remove os caracteres de formatação ou escreve o valor à mão.');
  return texto;
}
function validarPessoa(p){
  const c={};
  if(p.id)c.id=p.id;
  for(const [chave,id] of Object.entries(pessoais))c[chave]=lerCampo(id,p[chave]);
  if(!c.email&&!c.telefone){
    if(pessoas.length===1)invalido('phone','A ficha precisa de pelo menos um telefone ou email.');
    if(!/\p{L}/u.test(c.contacto))invalido('person','Indica o nome da pessoa sem telefone ou email próprio.');
  }
  if(c.telefone){
    const tel=c.telefone.replace(/[\s().-]/g,'').replace(/^(?:\+|00)351/,'');
    if(!/^[29]\d{8}$/.test(tel))invalido('phone','Usa um número português com 9 algarismos, com ou sem +351.');
    c.telefone=tel;
  }
  c.email=c.email.toLowerCase();
  if(c.email&&(!/^[a-z0-9_'-][a-z0-9._+'-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(c.email)||
     /(?:\.\.|\.@|[@.]-|-\.|@(?:gigacorp\.pt|febreroai\.com)$)/.test(c.email)))invalido('recipient','Confirma o endereço de email do cliente.');
  return c;
}
function dominios(texto){
  const lista=new Set();
  for(const v of texto.trim().split(/[\s,;]+/).filter(Boolean)){
    try{
      const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);
      if(u.port||u.username||u.password||u.hostname.length>253||
         !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(u.hostname)||
         /\.(?:local|lan|internal|localhost|home|localdomain)$/i.test(u.hostname))throw Error();
      lista.add(u.hostname.replace(/^www\./,''));
    }catch{invalido('domains','Confirma os domínios. Por exemplo, exemplo.pt, grupo.com.')}
  }
  if(lista.size>25)invalido('domains','Indica até 25 domínios adicionais.');
  return [...lista];
}
export function lerContacto(){
  recolher();
  const c={};
  for(const [chave,id] of Object.entries(campos))c[chave]=lerCampo(id,$(id).value);
  if(!c.empresa&&!pessoas[indice].contacto)invalido('business','Preenche a empresa ou o nome da pessoa selecionada.');
  c.categoria||='Açores';
  c.dominios=dominios(lerCampo('domains',$('domains').value));
  const emails=new Set();
  c.contactos=pessoas.map((p,i)=>{
    try{
      const pessoa=validarPessoa(p);
      if(pessoa.email&&emails.has(pessoa.email))invalido('recipient','Já existe outra pessoa com este email na ficha.');
      if(pessoa.email)emails.add(pessoa.email);
      return pessoa;
    }catch(e){if(i!==indice)mudar(i);throw e}
  });
  // Guardar a pessoa sem promover nem lhe atribuir os dados de outra.
  const escolhida=c.contactos[indice];
  c.indiceContacto=escolhida.email||escolhida.telefone?indice:pessoas.indexOf(inicial);
  const principal=c.contactos[c.indiceContacto];
  if(!principal?.email&&!principal?.telefone){
    if(c.contactos.some(p=>p.email||p.telefone))invalido('personIndex','Seleciona uma pessoa com telefone ou email como contacto principal.');
    invalido('phone','A ficha precisa de pelo menos um telefone ou email.');
  }
  c.contactoId=principal.id||'';
  for(const chave of Object.keys(pessoais))c[chave]=principal[chave];
  c.site=sitePublico(c.site);
  return c;
}
