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
    busca: SV + '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
    quadro: SV + '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/></svg>',
    mais: SV + '<path d="M5 12h14"/><path d="M12 5v14"/></svg>',
    casa: SV + '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    relogio: SV + '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>'
  };
  const tipoNome = t => t === "ESTORNO" ? "Análise de restituição" : "Análise de substituição";
  const quando = iso => { if(!iso) return ""; const d = new Date(iso); return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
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

  /* ---------- workflow: etapas e papéis ---------- */
  const ETAPAS = [
    ["analise",   "SOB ANÁLISE",          "Primeira aprovação"],
    ["segunda",   "SEGUNDA APROVAÇÃO",    "Antes da diretoria"],
    ["diretoria", "APROVAÇÃO DIRETORIA",  "Aguardando a diretoria"],
    ["correcao",  "PENDENTE DE CORREÇÃO", "Com o solicitante"],
    ["aprovado",  "FINALIZADO APROVADO",  "Encerrado"],
    ["recusado",  "FINALIZADO RECUSADO",  "Encerrado"]
  ];
  const STATUS = {
    analise:   { txt: "Sob análise",          cls: "st-env" },
    segunda:   { txt: "Segunda aprovação",    cls: "st-seg" },
    diretoria: { txt: "Aprovação diretoria",  cls: "st-dir" },
    correcao:  { txt: "Pendente de correção", cls: "st-aju" },
    aprovado:  { txt: "Finalizado aprovado",  cls: "st-apr" },
    recusado:  { txt: "Finalizado recusado",  cls: "st-rec" },
    enviado:   { txt: "Sob análise",          cls: "st-env" },
    ajustes:   { txt: "Pendente de correção", cls: "st-aju" }
  };
  const PAPEL = { solicitante: "SOLICITANTE", supervisao: "SUPERVISÃO", gerencia: "SEGUNDA APROVAÇÃO", gestao: "GESTÃO" };
  const papel = () => NUVEM.perfil ? NUVEM.perfil.papel : "";
  const ehGestao = () => ["supervisao", "gerencia"].includes(papel());
  const minhaVez = s => (s.status === "analise" && papel() === "supervisao")
    || (["segunda", "diretoria"].includes(s.status) && papel() === "gerencia")
    || (s.status === "correcao" && NUVEM.perfil && s.solicitante_id === NUVEM.perfil.id);
  const numero = s => s.protocolo || ("Nº " + s.id);
  const diasNaEtapa = s => Math.max(0, Math.floor((Date.now() - new Date(s.etapa_desde || s.atualizado_em).getTime()) / 864e5));
  const atrasoDiretoria = s => s.status === "diretoria" && diasNaEtapa(s) >= 2;
  function textoEvento(e){
    if(e.acao === "enviado") return "Enviou para análise";
    if(e.acao === "reenviado") return "Reenviou com as correções";
    if(e.acao === "ajustes") return "Pediu ajustes";
    const ok = e.acao === "aprovado";
    if(e.de === "analise") return ok ? "Aprovou na primeira análise" : "Recusou na primeira análise";
    if(e.de === "segunda") return ok ? "Aprovou na segunda aprovação e enviou à diretoria" : "Recusou na segunda aprovação";
    if(e.de === "diretoria") return ok ? "Informou: a diretoria aprovou" : "Informou: a diretoria recusou";
    return ok ? "Aprovou" : "Recusou";
  }

  /* ---------- app logado ---------- */
  function montarApp(p){
    if(document.querySelector(".nv-conta")) return;   /* já montado */
    document.body.classList.add("nv-on", ehGestao() ? "nv-gestao" : "nv-solic", "nv-p-" + p.papel);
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
    conta.innerHTML = `<span class="nv-av">${escH(iniciais(p.nome))}</span><span class="nv-quem"><b>${escH(p.nome)}</b><small>${PAPEL[p.papel] || ""}</small></span>
      <button type="button" class="nv-ico" id="nvSair" aria-label="Sair" data-tip="Sair">${ICO.sair}</button>`;
    const barra = document.querySelector(".topbar-in") || document.querySelector(".topbar");
    barra.appendChild(conta);   /* usuário no canto direito, depois da versão */
    $$("nvSair").addEventListener("click", () => sb.auth.signOut());
    /* atalho para o workflow no lugar do histórico local, com o número do que está na sua vez */
    const hist = $$("histBtn");
    const btn = document.createElement("button");
    btn.type = "button"; btn.id = "nvSolBtn"; btn.className = (hist ? hist.className : "app-ver") + " nv-solbtn";
    btn.setAttribute("aria-label", "Workflow"); btn.dataset.tip = "Workflow";
    btn.innerHTML = ICO.quadro + '<span class="nv-badge" id="nvBadge" hidden></span>';
    if(hist) hist.after(btn); else conta.after(btn);
    btn.addEventListener("click", () => irPara("workflow"));
    const sub = $$("submitBtn"); if(sub) sub.textContent = "ENVIAR PARA ANÁLISE";
    /* aviso de correção dentro da solicitação */
    const banner = document.createElement("div");
    banner.id = "nvBanner"; banner.className = "nv-banner"; banner.hidden = true;
    banner.innerHTML = `<div><b id="nvBannerTit"></b><p id="nvBannerTxt"></p></div><button type="button" class="nv-ico" id="nvBannerSair" aria-label="Parar a correção" data-tip="Parar a correção">${ICO.fechar}</button>`;
    const form = $$("form"); form.insertBefore(banner, form.firstElementChild);
    $$("nvBannerSair").addEventListener("click", () => A.abrirConfirmacao({ tit: "PARAR A CORREÇÃO?", txt: "Os dados carregados para correção serão limpos. O ticket continua pendente de correção.", onSim: () => { pararCorrecao(); A.limparTudo(); } }));
    /* telas novas: início e workflow */
    const main = document.querySelector("main.wrap") || document.body;
    const inicio = document.createElement("section");
    inicio.id = "nvInicio"; inicio.className = "nv-inicio";
    inicio.innerHTML = `
      <div class="nv-hub">
        <button type="button" class="nv-hub-card nv-hub-wf" id="nvHubWf">
          <span class="nv-hub-ico">${ICO.quadro}</span>
          <span class="nv-hub-txt"><small>ACOMPANHAMENTO</small><b>WORKFLOW</b><em id="nvHubWfTxt">Tickets de solicitações em andamento</em></span>
          <span class="nv-hub-n" id="nvHubWfN" hidden></span>
        </button>
        <button type="button" class="nv-hub-card nv-hub-nova" id="nvHubNova">
          <span class="nv-hub-ico">${ICO.mais}</span>
          <span class="nv-hub-txt"><small>SUBSTITUIÇÃO OU RESTITUIÇÃO</small><b>NOVA SOLICITAÇÃO</b><em>Abrir uma solicitação para análise</em></span>
        </button>
      </div>`;
    main.insertBefore(inicio, main.firstChild);
    const wf = document.createElement("section");
    wf.id = "nvWorkflow"; wf.className = "nv-wf";
    wf.innerHTML = `
      <div class="nv-wf-topo">
        <button type="button" class="nv-ico nv-ico-box" id="nvWfVoltar" aria-label="Voltar ao início" data-tip="Início">${ICO.casa}</button>
        <h1>WORKFLOW</h1><span class="nv-esp"></span>
        <label class="nv-busca">${ICO.busca}<input type="search" id="nvWfBusca" placeholder="Buscar protocolo, cliente${ehGestao() ? " ou solicitante" : ""}"></label>
      </div>
      <div class="nv-quadro" id="nvQuadro"></div>`;
    main.insertBefore(wf, inicio.nextSibling);
    /* escolha da solicitação com o mesmo cabeçalho do workflow: botão de início + título */
    const cab = document.createElement("div");
    cab.className = "nv-wf-topo nv-tipos-topo";
    cab.innerHTML = `<button type="button" class="nv-ico nv-ico-box" id="nvTiposVoltar" aria-label="Voltar ao início" data-tip="Início">${ICO.casa}</button><h1>NOVA SOLICITAÇÃO</h1>`;
    const picker = $$("picker"); if(picker) picker.insertBefore(cab, picker.firstChild);
    const volta = $$("nvTiposVoltar");
    $$("nvHubWf").addEventListener("click", () => irPara("workflow"));
    $$("nvHubNova").addEventListener("click", () => irPara("tipos"));
    $$("nvWfVoltar").addEventListener("click", () => irPara("inicio"));
    volta.addEventListener("click", () => irPara("inicio"));
    $$("nvWfBusca").addEventListener("input", e => { NUVEM.busca = e.target.value; desenharQuadro(); });
    detalheHTML();
    irPara("inicio");
  }

  /* telas: inicio (hub) | workflow | tipos (escolha da solicitação) — a solicitação aberta é a tela do app principal */
  function irPara(v){
    if(!document.body.classList.contains("home")){
      /* saindo de uma solicitação aberta: volta para a página inicial do app */
      const back = $$("backBtn"); if(back) back.click();
    }
    NUVEM.tela = v;
    document.body.classList.remove("nv-v-inicio", "nv-v-workflow", "nv-v-tipos");
    document.body.classList.add("nv-v-" + v);
    if(v === "workflow") desenharQuadro();
    window.scrollTo(0, 0);
  }

  /* ---------- tickets ---------- */
  async function carregarLista(){
    const { data, error } = await sb.from("solicitacoes")
      .select("id,tipo,status,solicitante_id,solicitante_nome,cliente,protocolo,versao,criado_em,atualizado_em,analisado_em,etapa_desde")
      .order("atualizado_em", { ascending: false }).limit(1000);
    if(error){ A.notifica("Não foi possível carregar os tickets: " + error.message, "err"); return; }
    NUVEM.lista = data || [];
    const n = NUVEM.lista.filter(minhaVez).length;
    const b = $$("nvBadge"); if(b){ b.hidden = !n; b.textContent = n > 9 ? "9+" : n; }
    const hn = $$("nvHubWfN"); if(hn){ hn.hidden = !n; hn.textContent = n; }
    const ht = $$("nvHubWfTxt"); if(ht) ht.textContent = n ? `${n} ${n === 1 ? "ticket aguarda" : "tickets aguardam"} a sua ação` : "Tickets de solicitações em andamento";
    if(NUVEM.tela === "workflow") desenharQuadro();
    avisarDiretoria();
  }

  function desenharQuadro(){
    const q = (NUVEM.busca || "").toLowerCase();
    const itens = NUVEM.lista.filter(s => !q || [s.protocolo, s.cliente, s.solicitante_nome, s.id].join(" ").toLowerCase().includes(q));
    $$("nvQuadro").innerHTML = ETAPAS.map(([st, tit, sub]) => {
      const col = itens.filter(s => s.status === st || (st === "analise" && s.status === "enviado") || (st === "correcao" && s.status === "ajustes"));
      return `<div class="nv-col nv-col-${st}">
        <div class="nv-col-cab"><b>${tit}</b><span>${col.length}</span><small>${sub}</small></div>
        <div class="nv-col-lista">${col.length ? col.map(s => {
          const d = diasNaEtapa(s), vez = minhaVez(s), atraso = atrasoDiretoria(s);
          return `<button type="button" class="nv-tk${vez ? " vez" : ""}${atraso ? " atraso" : ""}" data-id="${s.id}">
            <span class="nv-tk-num">${escH(numero(s))}${s.versao > 1 ? `<i>v${s.versao}</i>` : ""}</span>
            <span class="nv-tk-tipo">${escH(tipoNome(s.tipo))}</span>
            <span class="nv-tk-cli">${escH(s.cliente || "Cliente não informado")}</span>
            <span class="nv-tk-rod"><span>${escH(s.solicitante_nome)}</span><span class="nv-tk-dias">${ICO.relogio}${d === 0 ? "hoje" : d === 1 ? "1 dia" : d + " dias"}</span></span>
            ${vez ? `<span class="nv-tk-vez">${s.status === "correcao" ? "CORRIGIR" : s.status === "diretoria" ? "INFORMAR RESULTADO" : "SUA ANÁLISE"}</span>` : ""}
          </button>`; }).join("") : `<p class="nv-col-vazio">Nenhum ticket</p>`}</div></div>`;
    }).join("");
    $$("nvQuadro").querySelectorAll(".nv-tk").forEach(b => b.addEventListener("click", () => abrirDetalhe(+b.dataset.id)));
  }

  /* aviso de 2 dias na diretoria para a segunda aprovação (uma vez por ticket a cada dia) */
  function avisarDiretoria(){
    if(papel() !== "gerencia") return;
    const hoje = new Date().toISOString().slice(0, 10);
    NUVEM.lista.filter(atrasoDiretoria).forEach(s => {
      const k = "nv-dir-" + s.id + "-" + hoje;
      if(sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
      A.notifica(`O ticket ${numero(s)} (${s.cliente || "cliente não informado"}) está há ${diasNaEtapa(s)} dias na aprovação da diretoria: informe se foi aprovado ou recusado.`, "warn");
    });
  }
  setInterval(() => { if(NUVEM.perfil) avisarDiretoria(); }, 30 * 60 * 1000);

  /* ---------- detalhe do ticket ---------- */
  function detalheHTML(){
    const m = document.createElement("div");
    m.className = "modal nv-modal"; m.id = "nvPainel"; m.hidden = true;
    m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-labelledby", "nvPainelTit");
    m.innerHTML = `<div class="modal-box nv-box">
      <div class="nv-topo"><h2 id="nvPainelTit">TICKET</h2><span class="nv-esp"></span>
        <button type="button" class="nv-ico" id="nvFechar" aria-label="Fechar" data-tip="Fechar">${ICO.fechar}</button></div>
      <div class="nv-corpo" id="nvCorpo"></div></div>`;
    document.body.appendChild(m);
    $$("nvFechar").addEventListener("click", fecharDetalhe);
    m.addEventListener("click", e => { if(e.target === m) fecharDetalhe(); });
    document.addEventListener("keydown", e => { if(e.key === "Escape" && !m.hidden && $$("confirmModal").hidden) fecharDetalhe(); });
  }
  function fecharDetalhe(){ $$("nvPainel").hidden = true; NUVEM.aberto = null; }

  /* carrega os dados de um ticket na tela da solicitação só para gerar a prévia / o PDF */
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
    $$("nvPainel").hidden = false;
    $$("nvPainelTit").textContent = "TICKET";
    $$("nvCorpo").innerHTML = `<p class="nv-vazio">Carregando…</p>`;
    const [r1, r2] = await Promise.all([
      sb.from("solicitacoes").select("*").eq("id", id).maybeSingle(),
      sb.from("eventos").select("*").eq("solicitacao_id", id).order("criado_em", { ascending: true })
    ]);
    if(NUVEM.aberto !== id) return;
    if(r1.error || !r1.data){ $$("nvCorpo").innerHTML = `<p class="nv-vazio">Não foi possível abrir o ticket${r1.error ? ": " + escH(r1.error.message) : "."}</p>`; return; }
    const sol = r1.data, evs = r2.data || [];
    $$("nvPainelTit").textContent = "TICKET " + numero(sol);
    const previa = await comDados(sol, () => $$("sheet").innerHTML);
    const st = STATUS[sol.status] || STATUS.analise;
    const ultRecusa = [...evs].reverse().find(e => e.acao === "recusado" || e.acao === "ajustes");
    const vez = minhaVez(sol);
    const etapaDecisao = vez && ["analise", "segunda", "diretoria"].includes(sol.status) ? sol.status : null;
    const corrigir = vez && sol.status === "correcao";
    const rotulos = {
      analise:   { tit: "PRIMEIRA APROVAÇÃO", sim: "APROVAR", nao: "RECUSAR", ph: "Motivo da decisão (obrigatório)" },
      segunda:   { tit: "SEGUNDA APROVAÇÃO", sim: "APROVAR E ENVIAR À DIRETORIA", nao: "RECUSAR", ph: "Motivo da decisão (obrigatório)" },
      diretoria: { tit: "RESULTADO DA DIRETORIA", sim: "DIRETORIA APROVOU", nao: "DIRETORIA RECUSOU", ph: "Motivo (obrigatório se a diretoria recusou)" }
    }[etapaDecisao] || null;
    $$("nvCorpo").innerHTML = `
      <div class="nv-det">
        <div class="nv-previa"><div class="nv-previa-in"><div class="sheet nv-sheet">${previa}</div></div></div>
        <aside class="nv-lado">
          <div class="nv-cab"><span class="nv-st ${st.cls}">${st.txt}</span>
            <button type="button" class="nv-ico" id="nvPdf" aria-label="Baixar PDF" data-tip="Baixar PDF">${ICO.pdf}</button></div>
          ${atrasoDiretoria(sol) ? `<p class="nv-alerta">Há ${diasNaEtapa(sol)} dias aguardando a diretoria.</p>` : ""}
          <dl class="nv-meta">
            <div><dt>Protocolo</dt><dd>${escH(sol.protocolo || "—")}</dd></div>
            <div><dt>Solicitação</dt><dd>${escH(tipoNome(sol.tipo))}</dd></div>
            <div><dt>Cliente</dt><dd>${escH(sol.cliente || "—")}</dd></div>
            <div><dt>Solicitante</dt><dd>${escH(sol.solicitante_nome)}</dd></div>
            <div><dt>Na etapa desde</dt><dd>${quando(sol.etapa_desde || sol.atualizado_em)}</dd></div>
            <div><dt>Versão</dt><dd>${sol.versao}</dd></div>
          </dl>
          <h3 class="nv-h3">HISTÓRICO</h3>
          <ol class="nv-linha">${evs.map(e => `<li class="ac-${e.acao}${e.de === "diretoria" ? " ac-dir" : ""}"><i></i><div><b>${escH(textoEvento(e))}</b><small>${escH(e.autor_nome || "")} · ${quando(e.criado_em)}</small>${e.comentario ? `<p>${escH(e.comentario)}</p>` : ""}</div></li>`).join("")}</ol>
          ${rotulos ? `<div class="nv-acoes"><h3 class="nv-h3">${rotulos.tit}</h3>
            <textarea id="nvComent" placeholder="${rotulos.ph}"></textarea>
            <p class="nv-msg err" id="nvAcaoMsg" hidden></p>
            <div class="nv-bts"><button type="button" class="nv-btn sec" id="nvRecusar">${rotulos.nao}</button><button type="button" class="nv-btn" id="nvAprovar">${rotulos.sim}</button></div></div>` : ""}
          ${corrigir ? `<div class="nv-acoes"><h3 class="nv-h3">CORREÇÃO PEDIDA</h3>${ultRecusa && ultRecusa.comentario ? `<p class="nv-pedido">${escH(ultRecusa.comentario)}</p>` : ""}
            <div class="nv-bts"><button type="button" class="nv-btn" id="nvCorrigir">CORRIGIR E REENVIAR</button></div></div>` : ""}
          ${sol.status === "recusado" && ultRecusa && ultRecusa.comentario ? `<div class="nv-acoes"><h3 class="nv-h3">MOTIVO DA RECUSA</h3><p class="nv-pedido">${escH(ultRecusa.comentario)}</p></div>` : ""}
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
    if(rotulos){
      const decidir = async aprovar => {
        const c = $$("nvComent").value.trim(), m = $$("nvAcaoMsg");
        const exige = etapaDecisao !== "diretoria" || !aprovar;
        if(exige && !c){ m.textContent = "Informe o motivo da decisão."; m.hidden = false; $$("nvComent").focus(); return; }
        $$("nvRecusar").disabled = $$("nvAprovar").disabled = true;
        const { error } = await sb.rpc("decidir_solicitacao", { p_id: sol.id, p_aprovar: aprovar, p_motivo: c || null });
        if(error){ m.textContent = "Não foi possível concluir: " + error.message; m.hidden = false; $$("nvRecusar").disabled = $$("nvAprovar").disabled = false; return; }
        const destino = { analise: aprovar ? "segunda aprovação" : "pendente de correção", segunda: aprovar ? "aprovação da diretoria" : "pendente de correção", diretoria: aprovar ? "finalizado aprovado" : "finalizado recusado" }[etapaDecisao];
        A.notifica(`Ticket ${numero(sol)} movido para ${destino}.`, aprovar ? "ok" : "warn");
        await carregarLista(); abrirDetalhe(sol.id);
      };
      $$("nvAprovar").addEventListener("click", () => decidir(true));
      $$("nvRecusar").addEventListener("click", () => decidir(false));
    }
    if(corrigir) $$("nvCorrigir").addEventListener("click", () => corrigirTicket(sol, ultRecusa ? ultRecusa.comentario : ""));
  }
  function ajustaPrevia(){
    const box = document.querySelector(".nv-previa-in"), sh = document.querySelector(".nv-sheet"); if(!box || !sh) return;
    const esc = Math.min(1, (box.parentElement.clientWidth - 24) / 794);
    sh.style.transform = `scale(${esc})`; sh.style.transformOrigin = "top left";
    box.style.width = (794 * esc) + "px"; box.style.height = (sh.offsetHeight * esc) + "px";
  }
  window.addEventListener("resize", () => { if(NUVEM.aberto) ajustaPrevia(); });

  /* ---------- correção pelo solicitante ---------- */
  function corrigirTicket(sol, comentario){
    fecharDetalhe();
    NUVEM.editId = sol.id; NUVEM.editComentario = comentario || "";
    const carrega = () => {
      A.write({ ...A.blankData(), ...sol.dados, tipo: sol.tipo }); A.clearInvalid(); A.render(); A.saveDraft();
      $$("nvBannerTit").textContent = `CORRIGINDO O TICKET ${numero(sol)}`;
      $$("nvBannerTxt").textContent = comentario ? "Motivo da correção: " + comentario : "Faça as correções e reenvie para análise.";
      $$("nvBanner").hidden = false; window.scrollTo(0, 0);
    };
    if(document.body.classList.contains("home")){ irPara("tipos"); A.abrirFormulario(sol.tipo); setTimeout(carrega, 450); }
    else if(A.tipoAtual !== sol.tipo){ A.abrirFormulario(sol.tipo); setTimeout(carrega, 450); }
    else carrega();
  }
  function pararCorrecao(){ NUVEM.editId = null; NUVEM.editComentario = ""; const b = $$("nvBanner"); if(b) b.hidden = true; }

  /* ---------- envio (chamado pelo botão da solicitação, depois da validação) ---------- */
  NUVEM.enviar = async d => {
    const btn = $$("submitBtn"); btn.disabled = true; A.setStatus("Enviando…");
    try{
      const era = NUVEM.editId;
      const r = era ? await sb.rpc("reenviar_solicitacao", { p_id: era, p_dados: d })
                    : await sb.rpc("enviar_solicitacao", { p_tipo: d.tipo, p_dados: d });
      if(r.error){ A.setStatus("Não foi possível enviar: " + r.error.message, "err"); A.notifica("Não foi possível enviar: " + r.error.message, "err"); return; }
      pararCorrecao(); A.limparTudo();
      A.notifica(`Ticket ${d.protocolo || d.numProc || ""} ${era ? "reenviado" : "enviado"} para análise.`.replace("  ", " "), "ok");
      try{ A.celebrar(era ? "Solicitação reenviada para análise" : "Solicitação enviada para análise", d); }catch(e){}
      await carregarLista();
      setTimeout(() => irPara("workflow"), 1600);
    } finally { btn.disabled = false; }
  };

  /* ---------- tempo real ---------- */
  function tempoReal(){
    sb.channel("avell-forms")
      .on("postgres_changes", { event: "*", schema: "public", table: "solicitacoes" }, () => carregarLista().then(() => { if(NUVEM.aberto && !$$("nvPainel").hidden && !document.querySelector("#nvComent:focus") && !($$("nvComent") && $$("nvComent").value)) abrirDetalhe(NUVEM.aberto); }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "eventos" }, async ({ new: ev }) => {
        if(!ev || ev.autor_id === NUVEM.perfil.id) return;
        await carregarLista();
        const s = NUVEM.lista.find(x => x.id === ev.solicitacao_id); if(!s) return;
        const tk = `ticket ${numero(s)}${s.cliente ? " (" + s.cliente + ")" : ""}`;
        const meu = s.solicitante_id === NUVEM.perfil.id;
        let msg = "", tipo = "info";
        if(ev.acao === "enviado") msg = `Novo ${tk} de ${ev.autor_nome}, aguardando análise.`;
        else if(ev.acao === "reenviado") msg = `${ev.autor_nome} reenviou o ${tk} com as correções.`;
        else if(ev.acao === "recusado" && ev.para === "correcao"){ msg = meu ? `O seu ${tk} precisa de correção.` : `${ev.autor_nome} devolveu o ${tk} para correção.`; tipo = "warn"; }
        else if(ev.acao === "aprovado" && ev.para === "segunda") msg = papel() === "gerencia" ? `O ${tk} foi aprovado na primeira análise e aguarda a sua aprovação.` : `O ${tk} passou para a segunda aprovação.`;
        else if(ev.acao === "aprovado" && ev.para === "diretoria") msg = `O ${tk} foi enviado à aprovação da diretoria.`;
        else if(ev.para === "aprovado"){ msg = `O ${tk} foi aprovado pela diretoria.`; tipo = "ok"; }
        else if(ev.para === "recusado"){ msg = `O ${tk} foi recusado pela diretoria.`; tipo = "err"; }
        if(msg) A.notifica(msg, tipo);
      })
      .subscribe();
  }

  /* abre o ticket pela notificação do sininho */
  document.addEventListener("click", e => {
    const li = e.target.closest && e.target.closest("#sinoLista li");
    if(!li || !NUVEM.perfil) return;
    const s = NUVEM.lista.find(x => (x.protocolo && li.textContent.includes(x.protocolo)) || li.textContent.includes("Nº " + x.id + " "));
    if(s) abrirDetalhe(s.id);
  });
})();
