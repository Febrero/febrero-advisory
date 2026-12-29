// O servidor resolve o utilizador em cada pedido. O fragmento apenas escolhe a sessão local.
import {ligarDaniela} from './daniela.js?v=origem1';
import {ligarEquipa} from './equipa.js?v=joana2';
import {ligarChamada} from './telefonar.js?v=joana2';
const API = "https://lisboa-concierge-production.up.railway.app/api/comercial";
const LINK_LUIS = "https://www.gigacorp.pt/marcar/luis/";
const LINK_PEDRO = "https://febreroai.com/marcar/pedro/";
const $ = id => document.getElementById(id);
const HORARIO = "Europe/Lisbon";
const ESTADOS = { marcada:"Marcada", realizada:"Realizada", faltou:"Faltou", reagendar:"A reagendar", recusou:"Sem interesse", cancelada:"Cancelada" };
const RESULTADOS = { pendente:"Pendente", marcada:"Marcada", realizada:"Realizada", faltou:"Faltou", ganha:"Negócio fechado", perdida:"Negócio perdido" };
const POR_PAGINA = 12;
const modoPedro = location.hash === "#pedro";
let token = "", dados, atual, acesso, pagina = 0, validade, geracao = 0, aGuardar = false;
const instante = s => new Date(s).getTime();
const data = new Intl.DateTimeFormat("pt-PT", { timeZone:HORARIO, day:"2-digit", month:"short", year:"numeric" });
const hora = new Intl.DateTimeFormat("pt-PT", { timeZone:HORARIO, hour:"2-digit", minute:"2-digit", hourCycle:"h23" });
const equipa=ligarEquipa({api});
const botaoChamada=ligarChamada({api,area:'luis',admin:modoPedro});
const daniela=ligarDaniela({raiz:$('emails-comerciais'),api,quando,admin:modoPedro,area:'luis'});
function quando(s) {
  return s && Number.isFinite(instante(s)) ? data.format(new Date(s)) + " · " + hora.format(new Date(s)) : "Por definir";
}
function lisboa(s) {
  if (!s || !Number.isFinite(instante(s))) return "";
  return new Date(s).toLocaleString("sv-SE", { timeZone:HORARIO, hourCycle:"h23" }).slice(0,16).replace(" ", "T");
}
// O computador pode estar noutro fuso. Recusar horas inexistentes ou ambíguas na mudança de hora.
function utc(s) {
  if (!s) return "";
  const d = Date.parse(s + ":00Z");
  const opcoes = [d, d - 3600000].filter(t => lisboa(t) === s);
  if (opcoes.length !== 1) throw Error("Escolhe uma hora válida fora da mudança de hora em Lisboa.");
  return new Date(opcoes[0]).toISOString();
}
function el(tag, texto = "", classe = "") {
  const x = document.createElement(tag);
  x.textContent = texto;
  if (classe) x.className = classe;
  return x;
}
function mensagem(id, texto = "", erro = false) {
  $(id).textContent = texto;
  $(id).classList.toggle("erro", erro);
}
function guardarSessao(nova) {
  token = nova?.token || "";
  clearTimeout(validade);
  try {
    if (nova) sessionStorage.setItem("comercial", JSON.stringify(nova));
    else sessionStorage.removeItem("comercial");
  } catch {}
  if (nova) validade = setTimeout(() => sair("A sessão terminou. Pede outro código."), nova.expira - Date.now());
}
function iniciar() {
  if (modoPedro) {
    try { token = localStorage.getItem("fin_token"); } catch {}
    if (!token) return location.replace("/admin/");
  } else {
    try {
      const s = JSON.parse(sessionStorage.getItem("comercial"));
      if (s?.token && s.expira > Date.now()) guardarSessao(s);
    } catch {}
  }
  if (token) carregar();
  else login();
}
function login(aviso = "") {
  $("a-ler").hidden = true;
  $("login").hidden = false;
  $("identificar").hidden = false;
  $("validar").hidden = true;
  $("validar").reset();
  mensagem("aviso", aviso, !!aviso);
}
function sair(aviso = "") {
  geracao++;
  document.dispatchEvent(new Event('comercial:sair'));
  daniela.limpar();
  equipa.limpar();
  const anterior = token;
  mensagem("aviso-recursos");
  dados = atual = acesso = null;
  document.querySelectorAll("dialog[open]").forEach(d => d.close());
  for (const id of ["painel","atualizar","sair","financas","agenda"]) $(id).hidden = true;
  for (const id of ["registos","pessoa","orcamento","contactos","empresa","quando","resumo-reuniao","indicadores","aviso-painel"]) $(id).replaceChildren();
  $("pesquisa").value = $("endereco").value = "";
  $("filtro").value = "todas";
  document.forms.registar.reset();
  $("identificar").reset();
  pagina = 0;
  if (modoPedro) {
    try { if (localStorage.getItem("fin_token") === anterior) localStorage.removeItem("fin_token"); } catch {}
    token = "";
    return location.replace("/admin/");
  }
  guardarSessao(null);
  login(aviso);
}
async function api(caminho, body) {
  const pedido = geracao;
  const autenticado = !["/codigo","/entrar"].includes(caminho);
  let r;
  try {
    r = await fetch(API + caminho, {
      method:body ? "POST" : "GET", credentials:"omit", cache:"no-store", redirect:"error",
      headers:{ ...(autenticado ? { authorization:"Bearer " + token } : {}), ...(body ? {"content-type":"application/json"} : {}) },
      body:body ? JSON.stringify(body) : undefined, signal:AbortSignal.timeout(caminho.endsWith('/emails') && body ? 90000 : caminho.endsWith('/voz') ? 45000 : 20000)
    });
  } catch { throw Error("Não foi possível contactar o servidor. Verifica a ligação e tenta novamente."); }
  const j = caminho === "/guiao" && r.ok && r.headers.get("content-type")?.startsWith("application/pdf")
    ? await r.blob()
    : await r.json().catch(() => null);
  if (pedido !== geracao) throw Error("Sessão encerrada.");
  if (autenticado && r.status === 401) {
    sair("A sessão terminou. Pede outro código.");
    throw Error("Sessão encerrada.");
  }
  if (!r.ok || !j) throw Object.assign(Error(j?.error || "Pedido indisponível. Tenta novamente mais tarde."), { status:r.status });
  return j;
}
$("identificar").onsubmit = async ev => {
  ev.preventDefault();
  const b = ev.submitter;
  b.disabled = true;
  mensagem("aviso","A pedir o código…");
  try {
    const form = new FormData($("identificar"));
    acesso = { email:form.get("email").trim(), telefone:form.get("telefone").trim() };
    await api("/codigo", acesso);
    $("identificar").hidden = true;
    $("validar").hidden = false;
    $("codigo").focus();
    mensagem("aviso","Se os dados estiverem corretos, o código chega à conversa privada no Telegram e vale 5 minutos.");
  } catch (e) { mensagem("aviso",e.message,true); }
  finally { b.disabled = false; }
};
$("voltar").onclick = () => { acesso = null; login(); };
$("validar").onsubmit = async ev => {
  ev.preventDefault();
  const b = ev.submitter;
  b.disabled = $("voltar").disabled = true;
  mensagem("aviso","A validar…");
  try {
    const { token, expira } = await api("/entrar", { ...acesso, codigo:$("codigo").value });
    if (!token || !(expira > Date.now())) throw Error("Código expirado. Pede outro código.");
    acesso = null;
    guardarSessao({ token, expira });
    $("validar").reset();
    $("identificar").reset();
    await carregar();
  } catch (e) { mensagem("aviso",e.message,true); }
  finally { b.disabled = $("voltar").disabled = false; }
};
$("sair").onclick = () => {
  if (!modoPedro && token) api("/sair", {}).catch(() => {});
  sair();
};
addEventListener("storage", ev => {
  if (modoPedro && (!ev.key || ev.key === "fin_token") && ev.newValue !== token) sair();
});
addEventListener("pageshow", ev => { if (ev.persisted) location.reload(); });
$("atualizar").onclick = () => carregar();
$("guiao-luis").onclick = async () => {
  const b = $("guiao-luis"), sessao = geracao;
  if (!dados || !token || b.disabled || $("area-luis").hidden) return;
  b.disabled = true;
  mensagem("aviso-recursos","A preparar o guião…");
  try {
    const pdf = await api("/guiao");
    if (sessao !== geracao) return;
    if (!(pdf instanceof Blob) || !pdf.size) throw Error("O guião está indisponível. Tenta novamente mais tarde.");
    const url = URL.createObjectURL(pdf), a = el("a");
    a.href = url;
    a.download = "Guiao-Luis-Pasadas-GigaCorp-AI.pdf";
    document.body.append(a);
    try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url),60000); }
    mensagem("aviso-recursos","Guião em PDF disponível nas transferências.");
  } catch (e) {
    if (sessao === geracao) mensagem("aviso-recursos",e.message,true);
  } finally { b.disabled = false; }
};
$("link-luis").onclick = async () => {
  if (!dados || !token || $("area-luis").hidden) return;
  try {
    await navigator.clipboard.writeText(LINK_LUIS);
    mensagem("aviso-recursos","Link do Luís copiado. A origem acompanha a marcação dos 30 minutos.");
  } catch { mensagem("aviso-recursos","Copia o link do Luís · " + LINK_LUIS); }
};
function linkReuniao() {
  if (dados.admin) return dados.marcarUrl === LINK_PEDRO ? LINK_PEDRO : "";
  // Durante a transição, uma resposta anterior da API também usa a nova página do Luís.
  return [LINK_LUIS, "https://febreroai.com/marcar/luis/"].includes(dados.marcarUrl) ? LINK_LUIS : "";
}
async function carregar(confirmacao = "") {
  $("atualizar").disabled = true;
  try {
    const p = await api("/painel");
    if (p.admin !== modoPedro || !Array.isArray(p.chamadas)) return sair("Sessão comercial inválida.");
    dados = p;
    $("a-ler").hidden = $("login").hidden = true;
    $("painel").hidden = $("atualizar").hidden = $("sair").hidden = false;
    $("financas").hidden = !p.admin;
    $("agenda").hidden = !p.agendaUrl;
    mensagem("aviso-painel");
    $("pessoa").textContent = p.nome + " · " + p.email;
    $("orcamento").textContent = Number.isFinite(p.saldo) ? "Daniela · " + p.saldo.toLocaleString("pt-PT",{minimumFractionDigits:2,maximumFractionDigits:2}) + " USD disponíveis hoje de 5,00 USD" : "";
    $("sinc").textContent = "Atualizado às " + hora.format(new Date()) + " · Lisboa";
    mensagem("estado", [confirmacao, p.ativo === false ? "Ativação pendente no Telegram. Até lá, o Pedro continua responsável pelas chamadas de 15 minutos." : ""].filter(Boolean).join(" "));
    daniela.sincronizar(p);
    metricas();
    lista();
    if (p.admin) equipa.sincronizar(p);
    return true;
  } catch (e) {
    if (!token) return false;
    if (dados) mensagem("aviso-painel", (confirmacao ? confirmacao + " " : "") + "Não foi possível atualizar. " + e.message, true);
    else if (modoPedro) {
      $("a-ler").textContent = e.message;
      $("financas").hidden = $("atualizar").hidden = $("sair").hidden = false;
    } else login(e.message);
    return false;
  } finally { $("atualizar").disabled = false; }
}
function metricas() {
  const todas = dados.chamadas;
  const realizadas = todas.filter(x => x.estado === "realizada").length;
  const faltas = todas.filter(x => x.estado === "faltou").length;
  const passadas = todas.filter(x => x.passada);
  const marcadas = passadas.filter(x => x.data30 || ["marcada","realizada","faltou","ganha"].includes(x.resultado)).length;
  const assistidas = passadas.filter(x => ["realizada","ganha"].includes(x.resultado)).length;
  const faltas30 = passadas.filter(x => x.resultado === "faltou").length;
  const valores = [
    ["Chamadas de 15 min", realizadas, "Realizadas · " + faltas + (faltas === 1 ? " falta" : " faltas")],
    ["Passadas ao Pedro", passadas.length, marcadas + (marcadas === 1 ? " reunião marcada" : " reuniões marcadas")],
    ["Reuniões de 30 min", assistidas, "Realizadas · " + faltas30 + (faltas30 === 1 ? " falta" : " faltas")],
    ["Negócios fechados", dados.fechos, dados.percentagem + "% no próximo fecho"]
  ];
  $("indicadores").replaceChildren(...valores.map(([titulo,n,detalhe]) => {
    const tile = el("div", titulo, "tile");
    tile.append(el("strong",n), el("p",detalhe,"sub"));
    return tile;
  }));
  for (const [k,n] of [["marcadas",marcadas],["realizadas",assistidas]]) {
    const progresso = $("objetivo-" + k);
    progresso.value = Math.min(n,progresso.max);
    $("tot-" + k).textContent = n + " / " + progresso.max;
  }
}
function normalizar(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
}
function celula(rotulo,principal,sub = "",classe = "") {
  const div = el("div");
  div.append(el("span",rotulo,"rotulo"),el("span",principal,classe));
  if (sub) div.append(el("span",sub,"sub"));
  return div;
}
function tom(estado) {
  if (["ganha","realizada"].includes(estado)) return "ok";
  if (["faltou","reagendar"].includes(estado)) return "pendente";
  return estado === "marcada" ? "destaque" : "";
}
function telefone(x) {
  if (!x.telefone || x.bloqueada || ["recusou","cancelada"].includes(x.estado)) return null;
  const numero=String(x.telefone).replace(/[\s().-]/g,"");
  if (!/^\+?\d{7,15}$/.test(numero)) return null;
  const grupo=el("span","","eq-telefone");
  const a=el("a",x.telefone);
  a.href="tel:"+numero;
  grupo.append(a);
  const b=botaoChamada(x);
  if(b)grupo.append(b);
  return grupo;
}
function linha(x) {
  const r = el("article","","linha");
  const empresa = el("div");
  empresa.append(el("strong",x.empresa || x.contacto || "Chamada"));
  if (x.contacto && x.empresa) empresa.append(el("span",x.contacto,"sub"));
  const tel=telefone(x);
  if(tel)empresa.append(tel);
  const acao = el("button","Registar","btn peq");
  acao.setAttribute("aria-label","Registar · " + (x.empresa || x.contacto || quando(x.inicio)));
  acao.onclick = () => detalhe(x);
  const agendada = x.data30 ? quando(x.data30) : x.passada ? "Por marcar" : "—";
  const tipo = { presencial:"Presencial", online:"Online" }[x.formato] || "";
  r.append(empresa,
    celula("15 min",ESTADOS[x.estado],quando(x.inicio),tom(x.estado)),
    celula("30 min",agendada,tipo),
    celula("Seguimento",x.passada ? RESULTADOS[x.resultado] : "—", x.passada && x.resultado === "pendente" ? "Com o Pedro" : "",tom(x.resultado)),
    celula("Comissão",x.comissao == null ? "—" : x.comissao + "%","",x.comissao == null ? "" : "ok"),
    acao
  );
  return r;
}
function lista() {
  const agora = Date.now();
  const q = normalizar($("pesquisa").value);
  const numero = q.replace(/[+\s().-]/g,"");
  const futura = x => x.estado === "marcada" && instante(x.inicio) >= agora;
  const filtros = {
    todas:() => true, proximas:futura,
    tratar:x => (x.estado === "marcada" && !futura(x)) || ["reagendar","faltou"].includes(x.estado)
      || (x.passada && (x.resultado === "faltou" || (x.resultado === "pendente" && !x.data30))),
    faltas:x => x.estado === "faltou" || x.resultado === "faltou",
    passadas:x => x.passada, ganhas:x => x.resultado === "ganha"
  };
  const selecionadas = dados.chamadas.filter(filtros[$("filtro").value]).filter(x =>
    !q || [x.empresa,x.contacto,x.email,x.telefone].some(v => normalizar(v).includes(q)) ||
    (/^\d+$/.test(numero) && String(x.telefone||"").replace(/\D/g,"").includes(numero))
  ).sort((a,b) => {
    if (futura(a) !== futura(b)) return futura(a) ? -1 : 1;
    return (instante(a.inicio) - instante(b.inicio)) * (futura(a) ? 1 : -1);
  });
  const n = selecionadas.length;
  const registos = $("registos");
  $("paginas").hidden = n <= POR_PAGINA;
  if (!n) {
    const div = el("div","","vazio");
    div.append(el("strong",dados.chamadas.length ? "Sem correspondências" : "Ainda não há chamadas"),
      el("p",dados.chamadas.length ? "Revê o filtro ou a pesquisa." : "As chamadas atribuídas vão aparecer aqui.","sub"));
    registos.replaceChildren(div);
    return;
  }
  pagina = Math.min(pagina,Math.floor((n - 1) / POR_PAGINA));
  const de = pagina * POR_PAGINA;
  $("contagem").textContent = (de + 1) + " a " + Math.min(de + POR_PAGINA,n) + " de " + n;
  $("anterior").disabled = !pagina;
  $("seguinte").disabled = de + POR_PAGINA >= n;
  const cab = el("div","","linha cabecalho");
  for (const h of ["Empresa","Chamada · 15 min","Reunião · 30 min","Seguimento","Comissão"]) cab.append(el("span",h));
  registos.replaceChildren(cab,...selecionadas.slice(de,de + POR_PAGINA).map(linha));
}
$("pesquisa").oninput = $("filtro").onchange = () => { pagina = 0; lista(); };
$("seguinte").onclick = () => { pagina++; lista(); $("tit-chamadas").scrollIntoView({block:"center"}); };
$("anterior").onclick = () => { pagina--; lista(); $("tit-chamadas").scrollIntoView({block:"center"}); };

function linkSeguro(s) {
  try {
    const u = new URL(s);
    if (u.protocol === "https:" && !u.username && !u.password) return u.href;
  } catch {}
  return "";
}
$("agenda").onclick = () => {
  mensagem("aviso-agenda");
  $("endereco").hidden = true;
  $("calendario").showModal();
};
$("copiar").onclick = async () => {
  const url = linkSeguro(dados.agendaUrl);
  if (!url) return mensagem("aviso-agenda","Endereço indisponível. Atualiza o painel.",true);
  try {
    await navigator.clipboard.writeText(url);
    mensagem("aviso-agenda","Endereço copiado.");
  } catch {
    $("endereco").value = url;
    $("endereco").hidden = false;
    $("endereco").select();
    mensagem("aviso-agenda","Copia o endereço selecionado.");
  }
};
$("calendario").onclose = () => { $("endereco").value = ""; };
for (const b of document.querySelectorAll(".fechar")) b.onclick = () => b.closest("dialog").close();
function opcoes(id,valores) {
  for (const [valor,titulo] of Object.entries(valores)) $(id).add(new Option(titulo,valor));
}
opcoes("situacao",ESTADOS);
opcoes("resultado",RESULTADOS);
function mostrar(acao) {
  for (const [nome,form] of [["registo","registar"],["hora","nova-hora"],["resultado","desfecho"]]) {
    $(form).hidden = nome !== acao;
    $("ver-" + nome).setAttribute("aria-pressed",String(nome === acao));
  }
  mensagem("aviso-detalhe");
}
for (const nome of ["registo","hora","resultado"]) $("ver-" + nome).onclick = () => mostrar(nome);
function passagem() {
  const realizada = $("situacao").value === "realizada";
  $("opcao-passagem").hidden = !realizada;
  if (!realizada) $("passada").checked = false;
  const passar = $("passada").checked;
  $("nota").required = passar;
  $("reuniao").hidden = !passar;
  $("formato").required = passar && !!$("data30").value;
  $("data30").required = passar && !!$("formato").value;
}
for (const id of ["situacao","passada","formato","data30"]) $(id).onchange = passagem;
function detalhe(x) {
  atual = x;
  $("empresa").textContent = x.empresa || x.contacto || "Chamada";
  $("quando").textContent = [x.empresa && x.contacto,quando(x.inicio),"15 min"].filter(Boolean).join(" · ");
  const contactos = $("contactos");
  contactos.replaceChildren();
  function contacto(texto,href) {
    const a = el("a",texto);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    contactos.append(a);
  }
  const tel=telefone(x);
  if(tel)contactos.append(tel);
  if (x.email) contacto(x.email,"mailto:" + encodeURIComponent(x.email).replace("%40","@"));
  if (linkSeguro(x.meet)) contacto("Abrir reunião ↗",linkSeguro(x.meet));
  $("email-empresa").hidden = !x.email || ["cancelada","recusou"].includes(x.estado);
  $("email-empresa").onclick = () => {
    if (!aGuardar && atual?.id === x.id && !$("email-empresa").hidden) daniela.ficha(x);
  };
  const destino = linkReuniao();
  $("marcar").hidden = !destino;
  if (destino) $("marcar").href = destino;
  else $("marcar").removeAttribute("href");
  if ($("origem-30")) $("origem-30").textContent = dados.admin ? "Origem · Pedro Febrero" : "Origem · Luís Pasadas. Mantém a origem nas notas do Cal.com.";
  $("situacao").value = x.estado;
  $("nota").value = x.nota || "";
  $("nota").maxLength = 1200;
  $("passada").checked = x.passada;
  $("data30").value = lisboa(x.data30);
  $("formato").value = x.formato || "";
  $("resultado").value = x.resultado;
  $("resumo-reuniao").textContent = "Reunião · " + quando(x.data30) + (x.formato ? " · " + x.formato : "");
  $("inicio").value = "";
  const fixo = !["pendente","marcada"].includes(x.resultado) || (!dados.admin && ["cancelada","recusou"].includes(x.estado));
  const enviada = !dados.admin && x.passada;
  $("situacao").disabled = $("passada").disabled = fixo || enviada;
  $("reuniao").disabled = $("nota").disabled = $("ajuda-data").hidden = fixo;
  $("registar").querySelector("button[type=submit]").hidden = fixo;
  $("marcar").hidden ||= fixo;
  if ($("copiar-30")) {
    $("copiar-30").hidden = $("marcar").hidden;
    $("copiar-30").onclick = async () => {
      const link = linkReuniao();
      if (!link || fixo) return;
      const nome = dados.admin ? "Pedro Febrero" : "Luís Pasadas";
      try {
        await navigator.clipboard.writeText(link);
        $("origem-30").textContent = "Link copiado · " + nome + ". Mantém a origem nas notas do Cal.com.";
      } catch { $("origem-30").textContent = nome + " · " + link; }
    };
  }
  const futura = instante(x.inicio) > Date.now();
  for (const o of $("situacao").options) o.disabled = futura && ["realizada","faltou"].includes(o.value);
  $("bloqueio").textContent = fixo ? "O registo está fechado. Fala com o Pedro se for preciso corrigi-lo."
    : futura ? "Podes indicar presença ou falta a partir da hora marcada." : "";
  $("ver-resultado").hidden = !(dados.admin && x.passada);
  $("ver-hora").hidden = fixo || x.passada || x.externa || x.confirmada || !["marcada","faltou","reagendar"].includes(x.estado);
  $("reler").hidden = true;
  passagem();
  mostrar(dados.admin && x.passada ? "resultado" : "registo");
  if (!$("detalhe").open) $("detalhe").showModal();
  $("detalhe").scrollTop = 0;
}
$("detalhe").oncancel = ev => { if (aGuardar) ev.preventDefault(); };
$("reler").onclick = async () => {
  const id = atual.id;
  if (!await carregar()) return mensagem("aviso-detalhe","Não foi possível atualizar o registo.",true);
  const x = dados.chamadas.find(x => x.id === id);
  if (x) detalhe(x);
  else $("detalhe").close();
};
async function guardar(caminho,campos) {
  if (aGuardar) return;
  const botoes = $("detalhe").querySelectorAll("button");
  const { id, versao } = atual;
  aGuardar = true;
  botoes.forEach(b => b.disabled = true);
  mensagem("aviso-detalhe","A guardar…");
  try {
    await api(caminho,{ id, versao, ...campos });
    $("detalhe").close();
    await carregar("Registo atualizado.");
  } catch (e) {
    mensagem("aviso-detalhe",e.message,true);
    $("reler").hidden = e.status !== 409;
  } finally {
    aGuardar = false;
    botoes.forEach(b => b.disabled = false);
  }
}
$("registar").onsubmit = ev => {
  ev.preventDefault();
  const passada = $("passada").checked;
  const nota = $("nota").value.trim();
  if (passada && !nota) return mensagem("aviso-detalhe","Indica o que o Pedro precisa de saber.",true);
  let data30;
  try {
    data30 = passada ? ($("reuniao").disabled ? atual.data30 : utc($("data30").value)) : "";
  } catch (e) { return mensagem("aviso-detalhe",e.message,true); }
  if (data30 && instante(data30) < instante(atual.inicio) + 15 * 60000) return mensagem("aviso-detalhe","A reunião deve começar pelo menos 15 minutos depois do início da chamada.",true);
  const formato = passada ? $("formato").value : "";
  if (!!data30 !== !!formato) return mensagem("aviso-detalhe","Preenche a data e o formato em conjunto.",true);
  guardar("/registar",{ estado:$("situacao").value, nota, passada, data30, formato });
};
$("nova-hora").onsubmit = ev => {
  ev.preventDefault();
  let inicio;
  try { inicio = utc($("inicio").value); }
  catch (e) { return mensagem("aviso-detalhe",e.message,true); }
  if (instante(inicio) <= Date.now()) return mensagem("aviso-detalhe","Escolhe uma hora futura.",true);
  guardar("/reagendar",{ inicio });
};
$("desfecho").onsubmit = ev => {
  ev.preventDefault();
  if (dados.admin && atual.passada) guardar("/resultado",{ resultado:$("resultado").value });
};
iniciar();
