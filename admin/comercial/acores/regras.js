// O servidor identifica o autor pela sessão, nunca pelo fragmento do URL.
const estados={ativa:'Em uso',pendente:'Aguarda o Pedro',aprovada:'Aprovada para implementação',recusada:'Recusada',retirada:'Retirada'};
const el=(tag,txt,cls='')=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;
};
export function ligarRegras({api,admin}){
 const $=n=>document.getElementById('rg-'+n),painel=document.getElementById('regras'),texto=$('texto'),lista=$('lista');
 let ativo=false,ocupado=false,ciclo=0;
 function estado(txt,erro=false){$('estado').textContent=txt;$('estado').dataset.erro=erro?'sim':'nao'}
 function trancar(v){
  ocupado=v;
  for(const n of painel.querySelectorAll('button,textarea'))n.disabled=v;
 }
 function desenhar(d){
  lista.replaceChildren();
  const todos=[...d.regras].sort((a,b)=>Number(b.estado==='pendente')-Number(a.estado==='pendente'));
  for(const r of [...todos,...(d.decisoes||[]).slice().reverse()]){
   const card=el('article',''),acoes=el('div','','rg-acoes');
   card.dataset.estado=r.estado;
   card.append(el('small',[r.id,r.autor,estados[r.estado]].join(' · ')),el('p',r.texto),acoes);
   function acao(rotulo,tipo){
    const b=el('button',rotulo,'btn outline');b.type='button';
    b.onclick=()=>{if(confirm(rotulo+' · '+r.id+'?\n\n'+r.texto))executar({acao:tipo,id:r.id})};
    acoes.append(b);
   }
   if(r.estado==='pendente'&&admin){
    acao('Aprovar para implementação','aprovar');acao('Recusar','recusar');
   }else if(r.estado==='ativa'||r.estado==='pendente')acao(r.estado==='ativa'?'Retirar regra':'Retirar pedido','retirar');
   lista.append(card);
  }
  if(!lista.childElementCount)lista.append(el('p','Ainda não há regras ou pedidos.'));
 }
 async function executar(x){
  if(ocupado||!ativo)return;
  const seq=ciclo;trancar(true);estado(x?'A guardar…':'A consultar…');
  try{
   const d=await api('/regras',x);
   if(seq!==ciclo)return;
   desenhar(d);
   if(x?.texto)texto.value='';
   estado(d.mensagem||'');
  }catch(e){if(seq===ciclo)estado(e.message||'Atualiza a lista para confirmar o estado.',true)}
  finally{if(seq===ciclo)trancar(false)}
 }
 painel.ontoggle=()=>{if(painel.open)executar()};
 $('atualizar').onclick=()=>executar();
 for(const acao of ['guardar','propor'])$(acao).onclick=()=>{
  if(texto.value.trim().length<6){estado('Escreve a regra ou o pedido antes de continuar.',true);texto.focus();return}
  executar({acao,texto:texto.value.trim()});
 };
 document.addEventListener('comercial:sair',()=>{
  ciclo++;ativo=false;lista.replaceChildren();painel.open=false;texto.value='';trancar(false);estado('');
 });
 return {ativar(){
  if(ativo)return;
  ativo=true;
  if(new URLSearchParams(location.search).get('regras')==='1'){
   painel.open=true;painel.scrollIntoView({block:'start'});
  }else if(painel.open)executar();
 }};
}
