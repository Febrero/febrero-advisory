// Mesmas regras na carteira da Joana e na consulta do Pedro.
export const estados={nova:'Por ligar',sem_resposta:'Sem resposta',retorno:'Voltar a ligar',pediu_email:'Pediu email',enviado:'Email enviado',interesse:'Com interesse',passada:'Passada ao Pedro',recusou:'Sem interesse'};
export const bloqueada=c=>!!c.bloqueada||c.estado==='recusou';
export const normalizar=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const categoria=c=>String(c.categoria||'').trim()||'Açores';
export const pessoas=c=>Array.isArray(c.contactos)&&c.contactos.length?c.contactos:[c];
export const idValido=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);
export function numero(c) {
  const tel=String(c.telefone||'').replace(/\D/g,'').replace(/^(?:00)?351(?=\d{9}$)/,'');
  return !bloqueada(c)&&/^[29]\d{8}$/.test(tel)?tel:'';
}
export function pesquisar(texto) {
  const q=normalizar(texto);
  const tel=q.replace(/[+\s().-]/g,'').replace(/^00351/,'351');
  return c=>{
    if(!q)return true;
    const lista=bloqueada(c)?[]:pessoas(c);
    if(/^\d+$/.test(tel)&&lista.some(p=>numero(p)&&('351'+numero(p)).includes(tel)))return true;
    return normalizar([c.empresa,c.atividade,c.localidade,c.ilha,categoria(c),c.nota,c.site,
      ...(c.dominios||[]),...(c.dominiosPesquisa||[]),...lista.flatMap(p=>[p.contacto,p.email,p.cargo])].join(' ')).includes(q);
  };
}
export function ordenar(retornos=false) {
  const agora=Date.now();
  const data=c=>c.estado==='retorno'&&!bloqueada(c)?Date.parse(c.retorno)||Infinity:Infinity;
  const prioridade=c=>bloqueada(c)?99:(Number(c.prioridade)||3);
  return (a,b)=>{
    const da=data(a),db=data(b);
    if((da<=agora)!==(db<=agora))return da<=agora?-1:1;
    if((retornos||da<=agora)&&da!==db)return da-db;
    return prioridade(a)-prioridade(b)||(a.empresa||a.contacto||'').localeCompare(b.empresa||b.contacto||'','pt');
  };
}
