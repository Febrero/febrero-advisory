// A ficha é guardada pela API. Não conservar campos de contacto no navegador.
const $=id=>document.getElementById(id);
const campos={
  empresa:'business',contacto:'person',telefone:'phone',email:'recipient',
  atividade:'sector',site:'website',localidade:'town',ilha:'island',nota:'notes'
};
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
export function lerContacto(){
  const c={};
  for(const [chave,id] of Object.entries(campos)){
    const campo=$(id),texto=campo.value.trim();
    const limite=Number(campo.getAttribute('maxlength'));
    if(texto.length>limite)invalido(id,'Usa até '+limite+' caracteres.');
    if(/[\u202a-\u202e\u2066-\u2069]/.test(texto))invalido(id,'Remove os caracteres de formatação ou escreve o valor à mão.');
    c[chave]=texto;
  }
  if(!c.empresa&&!c.contacto)invalido('business','Preenche a empresa ou o nome da pessoa.');
  if(!c.email&&!c.telefone)invalido('phone','Preenche o telefone ou o email.');
  if(c.telefone){
    const tel=c.telefone.replace(/[\s().-]/g,'').replace(/^(?:\+|00)351/,'');
    if(!/^[29]\d{8}$/.test(tel))invalido('phone','Usa um número português com 9 algarismos, com ou sem +351.');
    c.telefone=tel;
  }
  c.email=c.email.toLowerCase();
  if(c.email&&(!/^[a-z0-9_'-][a-z0-9._+'-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(c.email)||
     /(?:\.\.|\.@|[@.]-|-\.|@(?:gigacorp\.pt|febreroai\.com)$)/.test(c.email)))invalido('recipient','Confirma o endereço de email do cliente.');
  c.site=sitePublico(c.site);
  return c;
}
