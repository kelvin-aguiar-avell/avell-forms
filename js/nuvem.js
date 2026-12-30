/* =====================================================================
   AVELL FORMS na nuvem: login, envio para análise, fila da gestão e
   atualização em tempo real (Supabase). Roda depois do app principal e
   usa as funções dele (write, read, renderBase, makePDF, notifica...).
   ===================================================================== */
(() => {
  "use strict";
  const CFG = window.AVELL_CFG || {};
  const tipoLink = new URLSearchParams(location.hash.slice(1)).get("type");   /* invite | recovery, antes do cliente ler o link */
  const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const NUVEM = window.NUVEM = { ativo: true, sb, perfil: null, editId: null, editComentario: "", preview: false, lista: [], aba: null, busca: "", aberto: null };
  const $$ = id => document.getElementById(id);
  const escH = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  const ICO = {
    caixa: SV + '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    sair: SV + '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
    fechar: SV + '<path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    voltar: SV + '<path d="m15 18-6-6 6-6"/></svg>',
    pdf: SV + '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg>',
    olho: SV + '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/></svg>',
    busca: SV + '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>'
  };
  const STATUS = {
    enviado:  { txt: "Em análise",          cls: "st-env" },
    ajustes:  { txt: "Ajustes solicitados", cls: "st-aju" },
    aprovado: { txt: "Aprovada",            cls: "st-apr" }
  };
  const ACAO = { enviado: "Enviou para análise", reenviado: "Reenviou com os ajustes", ajustes: "Pediu ajustes", aprovado: "Aprovou" };
  const tipoNome = t => t === "ESTORNO" ? "Análise de restituição" : "Análise de substituição";
  const quando = iso => { if(!iso) return ""; const d = new Date(iso); return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
  const ehGestao = () => NUVEM.perfil && NUVEM.perfil.papel === "gestao";
  const iniciais = n => String(n || "").split(/\s+/).filter(Boolean).map(p => p[0]).filter((c, i, a) => i === 0 || i === a.length - 1).join("").toUpperCase();

  const A = window.AVELL_APP;   /* funções do app principal */

  /* ---------- tela de login ---------- */
  const logo = document.querySelector(".brand img");
  const login = document.createElement("div");
  login.id = "nvLogin"; login.className = "nv-login";
  login.innerHTML = `
    <div class="nv-card" role="dialog" aria-labelledby="nvTit">
      <div class="nv-marca">${logo ? `<img src="${logo.src}" alt="Avell">` : ""}<i></i><span>FORMS</span></div>
      <h1 id="nvTit">ENTRAR</h1>
      <p class="nv-sub" id="nvSub">Use o seu e-mail da Avell e a sua senha.</p>
      <form id="nvForm" novalidate autocomplete="on">
        <input type="email" id="nvEmail" placeholder="E-mail" autocomplete="username" required>
        <input type="password" id="nvSenha" placeholder="Senha" autocomplete="current-password" required>
        <input type="password" id="nvSenha2" placeholder="Repita a nova senha" autocomplete="new-password" hidden>
        <p class="nv-msg" id="nvMsg" hidden></p>
        <button type="submit" class="nv-btn" id="nvEntrar">ENTRAR</button>
      </form>
      <button type="button" class="nv-link" id="nvEsqueci">Esqueci minha senha</button>
    </div>`;
  document.body.appendChild(login);
  document.body.classList.add("nv-fora");
  let modoLogin = "entrar";   /* entrar | esqueci | definir */
  function msgLogin(t, tipo){ const m = $$("nvMsg"); m.textContent = t || ""; m.hidden = !t; m.className = "nv-msg" + (tipo ? " " + tipo : ""); }
  function modo(m){
    modoLogin = m; msgLogin("");
    const em = $$("nvEmail"), s1 = $$("nvSenha"), s2 = $$("nvSenha2");
    em.hidden = m === "definir"; s1.hidden = m === "esqueci"; s2.hidden = m !== "definir";
    s1.placeholder = m === "definir" ? "Nova senha (mínimo 8 caracteres)" : "Senha";
    s1.autocomplete = m === "definir" ? "new-password" : "current-password";
    $$("nvTit").textContent = m === "definir" ? "CRIAR SENHA" : m === "esqueci" ? "RECUPERAR SENHA" : "ENTRAR";
    $$("nvSub").textContent = m === "definir" ? "Crie a sua senha para acessar o AVELL FORMS." : m === "esqueci" ? "Informe o seu e-mail e enviaremos um link para criar uma nova senha." : "Use o seu e-mail da Avell e a sua senha.";
    $$("nvEntrar").textContent = m === "definir" ? "SALVAR SENHA" : m === "esqueci" ? "ENVIAR LINK" : "ENTRAR";
    $$("nvEsqueci").textContent = m === "esqueci" ? "Voltar para o login" : "Esqueci minha senha";
    $$("nvEsqueci").hidden = m === "definir";
  }
  $$("nvEsqueci").addEventListener("click", () => modo(modoLogin === "esqueci" ? "entrar" : "esqueci"));
  $$("nvForm").addEventListener("submit", async e => {
    e.preventDefault();
    const btn = $$("nvEntrar"); btn.disabled = true;
    try{
      if(modoLogin === "entrar"){
        const email = $$("nvEmail").value.trim(), password = $$("nvSenha").value;
        if(!email || !password){ msgLogin("Informe o e-mail e a senha.", "err"); return; }
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if(error) msgLogin(/invalid/i.test(error.message) ? "E-mail ou senha incorretos." : "Não foi possível entrar: " + error.message, "err");
      } else if(modoLogin === "esqueci"){
        const email = $$("nvEmail").value.trim();
        if(!email){ msgLogin("Informe o seu e-mail.", "err"); return; }
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if(error) msgLogin("Não foi possível enviar: " + error.message, "err");
        else msgLogin("Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.", "ok");
      } else {
        const s1 = $$("nvSenha").value, s2 = $$("nvSenha2").value;
        if(s1.length < 8){ msgLogin("A senha precisa ter pelo menos 8 caracteres.", "err"); return; }
        if(s1 !== s2){ msgLogin("As senhas não são iguais.", "err"); return; }
        const { error } = await sb.auth.updateUser({ password: s1 });
        /* "nova senha igual à anterior" = a senha já está salva (ex.: clique duplo): segue para o app */
        if(error && !/different from the old/i.test(error.message)){ msgLogin("Não foi possível salvar a senha: " + error.message, "err"); return; }
        modoLogin = "entrar";
        history.replaceState(null, "", location.pathname);
        const { data } = await sb.auth.getSession();
        if(data.session) await entrar(data.session);
      }
    } finally { btn.disabled = false; }
  });
  if(tipoLink === "invite" || tipoLink === "recovery") modo("definir");

  /* ---------- sessão ---------- */
  let entrou = false, entrando = false;
  async function entrar(sessao){
    if(entrou || entrando || !sessao) return;   /* o Supabase avisa o login mais de uma vez: entra uma só */
    if(modoLogin === "definir") return;   /* primeiro cria a senha */
    entrando = true;
    let p, error;
    try{ ({ data: p, error } = await sb.from("perfis").select("*").eq("id", sessao.user.id).maybeSingle()); }
    finally{ entrando = false; }
    if(entrou) return;
    if(error || !p || !p.ativo){
      modo("entrar");
      msgLogin(error ? "Não foi possível carregar o seu perfil: " + error.message : "O seu usuário ainda não tem acesso ao AVELL FORMS. Fale com a gestão.", "err");
      await sb.auth.signOut();
      return;
    }
    entrou = true; NUVEM.perfil = p;
    montarApp(p);
    login.hidden = true; document.body.classList.remove("nv-fora");
    await carregarLista();
    tempoReal();
  }
  sb.auth.onAuthStateChange((ev, sessao) => {
    if(ev === "PASSWORD_RECOVERY"){ modo("definir"); login.hidden = false; return; }
    if(ev === "SIGNED_OUT"){ if(entrou) location.reload(); return; }
    if(sessao && (ev === "SIGNED_IN" || ev === "INITIAL_SESSION")) setTimeout(() => entrar(sessao), 0);
  });

  /* ---------- app logado ---------- */
  function montarApp(p){
    if(document.querySelector(".nv-conta")) return;   /* já montado */
    document.body.classList.add("nv-on", p.papel === "gestao" ? "nv-gestao" : "nv-solic");
    /* solicitante = usuário logado, sem seletor nem senha */
    const nomeForm = p.nome_form || p.nome.toUpperCase();
    NUVEM.nomeForm = nomeForm;
    const sel = $$("solicitante");
    if(sel && ![...sel.options].some(o => o.value === nomeForm)) sel.add(new Option(nomeForm, nomeForm));
    A.solLiberados.add(nomeForm);
    A.solEscolher(nomeForm);
    /* conta no topo, no lugar do seletor de solicitante */
    const sw = $$("userSw");
    const conta = document.createElement("div");
    conta.className = "nv-conta";
    conta.innerHTML = `<span class="nv-av">${escH(iniciais(p.nome))}</span><span class="nv-quem"><b>${escH(p.nome)}</b><small>${p.papel === "gestao" ? "GESTÃO" : "SOLICITANTE"}</small></span>
      <button type="button" class="nv-ico" id="nvSair" aria-label="Sair" data-tip="Sair">${ICO.sair}</button>`;
    if(sw) sw.after(conta); else document.querySelector(".topbar, header").appendChild(conta);
    $$("nvSair").addEventListener("click", () => sb.auth.signOut());
    /* solicitações no lugar do histórico local */
    const hist = $$("histBtn");
    const btn = document.createElement("button");
    btn.type = "button"; btn.id = "nvSolBtn"; btn.className = (hist ? hist.className : "app-ver") + " nv-solbtn";
    btn.setAttribute("aria-label", "Solicitações"); btn.dataset.tip = "Solicitações";
    btn.innerHTML = ICO.caixa + '<span class="nv-badge" id="nvBadge" hidden></span>';
    if(hist) hist.after(btn); else conta.after(btn);
    btn.addEventListener("click", () => abrirPainel());
    const sub = $$("submitBtn"); if(sub) sub.textContent = "ENVIAR PARA ANÁLISE";
    /* aviso de correção dentro do formulário */
    const banner = document.createElement("div");
    banner.id = "nvBanner"; banner.className = "nv-banner"; banner.hidden = true;
    banner.innerHTML = `<div><b id="nvBannerTit"></b><p id="nvBannerTxt"></p></div><button type="button" class="nv-ico" id="nvBannerSair" aria-label="Parar a correção" data-tip="Parar a correção">${ICO.fechar}</button>`;
    const form = $$("form"); form.insertBefore(banner, form.firstElementChild);
    $$("nvBannerSair").addEventListener("click", () => A.abrirConfirmacao({ tit: "PARAR A CORREÇÃO?", txt: "Os dados carregados para correção serão limpos. A solicitação continua com ajustes pendentes.", onSim: () => { pararCorrecao(); A.limparTudo(); } }));
    painelHTML();
  }

  /* ---------- lista de solicitações ---------- */
  async function carregarLista(){
    const { data, error } = await sb.from("solicitacoes")
      .select("id,tipo,status,solicitante_id,solicitante_nome,cliente,protocolo,versao,criado_em,atualizado_em,analisado_em")
      .order("atualizado_em", { ascending: false }).limit(500);
    if(error){ A.notifica("Não foi possível carregar as solicitações: " + error.message, "err"); return; }
    NUVEM.lista = data || [];
    const n = NUVEM.lista.filter(s => ehGestao() ? s.status === "enviado" : s.status === "ajustes" && s.solicitante_id === NUVEM.perfil.id).length;
    const b = $$("nvBadge"); if(b){ b.hidden = !n; b.textContent = n > 9 ? "9+" : n; }
    if(!$$("nvPainel").hidden && !NUVEM.aberto) desenharLista();
  }

  function painelHTML(){
    const m = document.createElement("div");
    m.className = "modal nv-modal"; m.id = "nvPainel"; m.hidden = true;
    m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-labelledby", "nvPainelTit");
    m.innerHTML = `<div class="modal-box nv-box">
      <div class="nv-topo"><button type="button" class="nv-ico" id="nvVoltar" aria-label="Voltar para a lista" data-tip="Voltar" hidden>${ICO.voltar}</button>
        <h2 id="nvPainelTit">SOLICITAÇÕES</h2><span class="nv-esp"></span>
        <button type="button" class="nv-ico" id="nvFechar" aria-label="Fechar" data-tip="Fechar">${ICO.fechar}</button></div>
      <div class="nv-corpo" id="nvCorpo"></div></div>`;
    document.body.appendChild(m);
    $$("nvFechar").addEventListener("click", fecharPainel);
    $$("nvVoltar").addEventListener("click", () => { NUVEM.aberto = null; desenharLista(); });
    m.addEventListener("click", e => { if(e.target === m) fecharPainel(); });
    document.addEventListener("keydown", e => { if(e.key === "Escape" && !m.hidden && $$("confirmModal").hidden) fecharPainel(); });
  }
  function abrirPainel(id){
    NUVEM.aba = NUVEM.aba || (ehGestao() ? "enviado" : "todas");
    $$("nvPainel").hidden = false; document.body.classList.add("nv-painel-aberto");
    if(id) abrirDetalhe(id); else { NUVEM.aberto = null; desenharLista(); }
    carregarLista();
  }
  function fecharPainel(){ $$("nvPainel").hidden = true; NUVEM.aberto = null; document.body.classList.remove("nv-painel-aberto"); }

  function desenharLista(){
    $$("nvVoltar").hidden = true; $$("nvPainelTit").textContent = "SOLICITAÇÕES";
    const abas = ehGestao()
      ? [["enviado", "Pendentes"], ["ajustes", "Com ajustes"], ["aprovado", "Aprovadas"], ["todas", "Todas"]]
      : [["todas", "Todas"], ["enviado", "Em análise"], ["ajustes", "Ajustes"], ["aprovado", "Aprovadas"]];
    const cont = st => NUVEM.lista.filter(s => st === "todas" || s.status === st).length;
    const q = NUVEM.busca.toLowerCase();
    const itens = NUVEM.lista.filter(s => (NUVEM.aba === "todas" || s.status === NUVEM.aba)
      && (!q || [s.id, s.cliente, s.protocolo, s.solicitante_nome].join(" ").toLowerCase().includes(q)));
    $$("nvCorpo").innerHTML = `
      <div class="nv-filtros"><div class="nv-abas" role="tablist">${abas.map(([k, t]) => `<button type="button" role="tab" class="nv-aba${NUVEM.aba === k ? " on" : ""}" data-aba="${k}" aria-selected="${NUVEM.aba === k}">${t}<span>${cont(k)}</span></button>`).join("")}</div>
        <label class="nv-busca">${ICO.busca}<input type="search" id="nvBusca" placeholder="Buscar cliente, protocolo${ehGestao() ? ", solicitante" : ""} ou nº" value="${escH(NUVEM.busca)}"></label></div>
      <div class="nv-lista">${itens.length ? itens.map(s => `
        <button type="button" class="nv-item" data-id="${s.id}">
          <span class="nv-st ${STATUS[s.status].cls}">${STATUS[s.status].txt}</span>
          <span class="nv-it-tit"><b>#${s.id} · ${escH(tipoNome(s.tipo))}</b><small>${escH(s.cliente || "Cliente não informado")}${s.protocolo ? " · " + escH(s.protocolo) : ""}</small></span>
          ${ehGestao() ? `<span class="nv-it-sol">${escH(s.solicitante_nome)}</span>` : ""}
          <span class="nv-it-data">${quando(s.atualizado_em)}${s.versao > 1 ? `<small>versão ${s.versao}</small>` : ""}</span>
        </button>`).join("") : `<p class="nv-vazio">Nenhuma solicitação ${NUVEM.aba === "todas" ? "por aqui ainda" : "nesta lista"}.</p>`}</div>`;
    $$("nvCorpo").querySelectorAll(".nv-aba").forEach(b => b.addEventListener("click", () => { NUVEM.aba = b.dataset.aba; desenharLista(); }));
    $$("nvCorpo").querySelectorAll(".nv-item").forEach(b => b.addEventListener("click", () => abrirDetalhe(+b.dataset.id)));
    const busca = $$("nvBusca");
    busca.addEventListener("input", () => { NUVEM.busca = busca.value; const pos = busca.selectionStart; desenharLista(); const nb = $$("nvBusca"); nb.focus(); nb.setSelectionRange(pos, pos); });
  }

  /* ---------- carrega os dados de uma solicitação no formulário só para gerar a prévia / o PDF ---------- */
  async function comDados(sol, fn){
    const tipoAnt = A.tipoAtual;
    NUVEM.preview = true;
    try{
      A.tipoAtual = sol.tipo;
      A.write({ ...A.blankData(), ...sol.dados, tipo: sol.tipo });
      A.renderBase();
      return await fn();
    } finally {
      A.tipoAtual = tipoAnt;
      A.write({ ...A.blankData(), ...(A.loadDraft(tipoAnt) || {}), tipo: tipoAnt });
      A.renderBase();
      NUVEM.preview = false;
    }
  }
  const nomeArquivo = d => { const clean = v => String(v || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim();
    return [A.tipoNomeDe(d.tipo), clean(d.cliente), clean(d.protocolo || d.numProc)].filter(Boolean).join(" - ") + ".pdf"; };

  async function abrirDetalhe(id){
    NUVEM.aberto = id;
    $$("nvVoltar").hidden = false; $$("nvPainelTit").textContent = "SOLICITAÇÃO #" + id;
    $$("nvCorpo").innerHTML = `<p class="nv-vazio">Carregando…</p>`;
    const [r1, r2] = await Promise.all([
      sb.from("solicitacoes").select("*").eq("id", id).maybeSingle(),
      sb.from("eventos").select("*").eq("solicitacao_id", id).order("criado_em", { ascending: true })
    ]);
    if(NUVEM.aberto !== id) return;
    if(r1.error || !r1.data){ $$("nvCorpo").innerHTML = `<p class="nv-vazio">Não foi possível abrir a solicitação${r1.error ? ": " + escH(r1.error.message) : "."}</p>`; return; }
    const sol = r1.data, evs = r2.data || [];
    const previa = await comDados(sol, () => $$("sheet").innerHTML);
    const st = STATUS[sol.status];
    const ultAjuste = [...evs].reverse().find(e => e.acao === "ajustes");
    const podeAnalisar = ehGestao() && sol.status === "enviado";
    const podeCorrigir = !ehGestao() && sol.status === "ajustes" && sol.solicitante_id === NUVEM.perfil.id;
    $$("nvCorpo").innerHTML = `
      <div class="nv-det">
        <div class="nv-previa"><div class="nv-previa-in"><div class="sheet nv-sheet">${previa}</div></div></div>
        <aside class="nv-lado">
          <div class="nv-cab"><span class="nv-st ${st.cls}">${st.txt}</span>
            <button type="button" class="nv-ico" id="nvPdf" aria-label="Baixar PDF" data-tip="Baixar PDF">${ICO.pdf}</button></div>
          <dl class="nv-meta">
            <div><dt>Formulário</dt><dd>${escH(tipoNome(sol.tipo))}</dd></div>
            <div><dt>Cliente</dt><dd>${escH(sol.cliente || "—")}</dd></div>
            <div><dt>Protocolo</dt><dd>${escH(sol.protocolo || "—")}</dd></div>
            <div><dt>Solicitante</dt><dd>${escH(sol.solicitante_nome)}</dd></div>
            <div><dt>Versão</dt><dd>${sol.versao}</dd></div>
          </dl>
          <h3 class="nv-h3">HISTÓRICO</h3>
          <ol class="nv-linha">${evs.map(e => `<li class="ac-${e.acao}"><i></i><div><b>${escH(ACAO[e.acao] || e.acao)}</b><small>${escH(e.autor_nome || "")} · ${quando(e.criado_em)}</small>${e.comentario ? `<p>${escH(e.comentario)}</p>` : ""}</div></li>`).join("")}</ol>
          ${podeAnalisar ? `<div class="nv-acoes"><h3 class="nv-h3">ANÁLISE</h3>
            <textarea id="nvComent" placeholder="Comentário para o solicitante (obrigatório para pedir ajustes)"></textarea>
            <p class="nv-msg err" id="nvAcaoMsg" hidden></p>
            <div class="nv-bts"><button type="button" class="nv-btn sec" id="nvAjustes">SOLICITAR AJUSTES</button><button type="button" class="nv-btn" id="nvAprovar">APROVAR</button></div></div>` : ""}
          ${podeCorrigir ? `<div class="nv-acoes"><h3 class="nv-h3">AJUSTES PEDIDOS</h3>${ultAjuste && ultAjuste.comentario ? `<p class="nv-pedido">${escH(ultAjuste.comentario)}</p>` : ""}
            <div class="nv-bts"><button type="button" class="nv-btn" id="nvCorrigir">CORRIGIR E REENVIAR</button></div></div>` : ""}
        </aside>
      </div>`;
    ajustaPrevia();
    $$("nvPdf").addEventListener("click", async () => {
      const b = $$("nvPdf"); b.disabled = true;
      document.body.classList.add("nv-gerando");
      try{ const blob = await comDados(sol, () => A.makePDF({ ...sol.dados, tipo: sol.tipo })); A.directSave(blob, nomeArquivo({ ...sol.dados, tipo: sol.tipo })); }
      catch(e){ A.notifica("Não foi possível gerar o PDF" + (e && e.message ? ": " + e.message : "."), "err"); }
      finally{ b.disabled = false; document.body.classList.remove("nv-gerando"); }
    });
    if(podeAnalisar){
      const acao = async tipo => {
        const c = $$("nvComent").value.trim(), m = $$("nvAcaoMsg");
        if(tipo === "ajustes" && !c){ m.textContent = "Descreva os ajustes necessários para o solicitante."; m.hidden = false; $$("nvComent").focus(); return; }
        $$("nvAjustes").disabled = $$("nvAprovar").disabled = true;
        const { error } = await sb.rpc("analisar_solicitacao", { p_id: sol.id, p_acao: tipo, p_comentario: c || null });
        if(error){ m.textContent = "Não foi possível concluir: " + error.message; m.hidden = false; $$("nvAjustes").disabled = $$("nvAprovar").disabled = false; return; }
        A.notifica(tipo === "aprovado" ? `Solicitação #${sol.id} aprovada.` : `Ajustes solicitados na solicitação #${sol.id}.`, tipo === "aprovado" ? "ok" : "warn");
        await carregarLista(); abrirDetalhe(sol.id);
      };
      $$("nvAprovar").addEventListener("click", () => acao("aprovado"));
      $$("nvAjustes").addEventListener("click", () => acao("ajustes"));
    }
    if(podeCorrigir) $$("nvCorrigir").addEventListener("click", () => corrigir(sol, ultAjuste ? ultAjuste.comentario : ""));
  }
  function ajustaPrevia(){
    const box = document.querySelector(".nv-previa-in"), sh = document.querySelector(".nv-sheet"); if(!box || !sh) return;
    const esc = Math.min(1, (box.parentElement.clientWidth - 24) / 794);
    sh.style.transform = `scale(${esc})`; sh.style.transformOrigin = "top left";
    box.style.width = (794 * esc) + "px"; box.style.height = (sh.offsetHeight * esc) + "px";
  }
  window.addEventListener("resize", () => { if(NUVEM.aberto) ajustaPrevia(); });

  /* ---------- correção pelo solicitante ---------- */
  function corrigir(sol, comentario){
    fecharPainel();
    NUVEM.editId = sol.id; NUVEM.editComentario = comentario || "";
    const carrega = () => {
      A.write({ ...A.blankData(), ...sol.dados, tipo: sol.tipo }); A.clearInvalid(); A.render(); A.saveDraft();
      $$("nvBannerTit").textContent = `CORRIGINDO A SOLICITAÇÃO #${sol.id}`;
      $$("nvBannerTxt").textContent = comentario ? "Ajustes pedidos pela gestão: " + comentario : "Faça os ajustes e reenvie para análise.";
      $$("nvBanner").hidden = false; window.scrollTo(0, 0);
    };
    if(document.body.classList.contains("home") || A.tipoAtual !== sol.tipo){ A.abrirFormulario(sol.tipo); setTimeout(carrega, 450); }
    else carrega();
  }
  function pararCorrecao(){ NUVEM.editId = null; NUVEM.editComentario = ""; const b = $$("nvBanner"); if(b) b.hidden = true; }

  /* ---------- envio (chamado pelo botão do formulário, depois da validação) ---------- */
  NUVEM.enviar = async d => {
    const btn = $$("submitBtn"); btn.disabled = true; A.setStatus("Enviando…");
    try{
      const era = NUVEM.editId;
      const r = era ? await sb.rpc("reenviar_solicitacao", { p_id: era, p_dados: d })
                    : await sb.rpc("enviar_solicitacao", { p_tipo: d.tipo, p_dados: d });
      if(r.error){ A.setStatus("Não foi possível enviar: " + r.error.message, "err"); A.notifica("Não foi possível enviar: " + r.error.message, "err"); return; }
      const id = era || r.data;
      pararCorrecao(); A.limparTudo();
      A.notifica(`Solicitação #${id} ${era ? "reenviada" : "enviada"} para análise.`, "ok");
      try{ A.celebrar(era ? "Solicitação reenviada para análise" : "Solicitação enviada para análise", d); }catch(e){}
      carregarLista();
    } finally { btn.disabled = false; }
  };

  /* ---------- tempo real ---------- */
  function tempoReal(){
    sb.channel("avell-forms")
      .on("postgres_changes", { event: "*", schema: "public", table: "solicitacoes" }, () => carregarLista().then(() => { if(NUVEM.aberto && !$$("nvPainel").hidden && !document.querySelector("#nvComent:focus")) abrirDetalhe(NUVEM.aberto); }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "eventos" }, async ({ new: ev }) => {
        if(!ev || ev.autor_id === NUVEM.perfil.id) return;
        await carregarLista();
        const s = NUVEM.lista.find(x => x.id === ev.solicitacao_id);
        const cli = s && s.cliente ? ` (${s.cliente})` : "";
        if(ev.acao === "enviado") A.notifica(`Nova solicitação #${ev.solicitacao_id}${cli} de ${ev.autor_nome}.`, "info");
        else if(ev.acao === "reenviado") A.notifica(`${ev.autor_nome} reenviou a solicitação #${ev.solicitacao_id}${cli} com os ajustes.`, "info");
        else if(ev.acao === "ajustes") A.notifica(`A gestão pediu ajustes na solicitação #${ev.solicitacao_id}${cli}.`, "warn");
        else if(ev.acao === "aprovado") A.notifica(`Solicitação #${ev.solicitacao_id}${cli} aprovada por ${ev.autor_nome}.`, "ok");
      })
      .subscribe();
  }

  /* abre a solicitação pela notificação do sininho */
  document.addEventListener("click", e => {
    const li = e.target.closest && e.target.closest("#sinoLista li");
    if(!li) return;
    const m = li.textContent.match(/#(\d+)/); if(m && NUVEM.perfil) abrirPainel(+m[1]);
  });
})();
