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
    relogio: SV + '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
    grade: SV + '<circle cx="5" cy="5" r="1.4"/><circle cx="12" cy="5" r="1.4"/><circle cx="19" cy="5" r="1.4"/><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/><circle cx="5" cy="19" r="1.4"/><circle cx="12" cy="19" r="1.4"/><circle cx="19" cy="19" r="1.4"/></svg>',
    ticket: SV + '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>',
    seta: SV + '<path d="m6 9 6 6 6-6"/></svg>',
    ok: SV + '<path d="M20 6 9 17l-5-5"/></svg>',
    troca: SV + '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></svg>',
    dinheiro: SV + '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>',
    hist: SV + '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    decisao: SV + '<path d="m9 12 2 2 4-4"/><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/></svg>'
  };
  const tipoNome = t => t === "ESTORNO" ? "Análise de restituição" : "Análise de substituição";
  const quando = iso => { if(!iso) return ""; const d = new Date(iso); return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
  const iniciais = n => String(n || "").split(/\s+/).filter(Boolean).map(p => p[0]).filter((c, i, a) => i === 0 || i === a.length - 1).join("").toUpperCase();

  const A = window.AVELL_APP;   /* funções do app principal */

  /* ---------- tela de login ---------- */
  const logo = document.querySelector(".brand img");
  const login = document.createElement("div");
  login.id = "nvLogin"; login.className = "nv-login";
  const OLHO = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 5C6.5 5 2.7 9.1 1.5 12c1.2 2.9 5 7 10.5 7s9.3-4.1 10.5-7C21.3 9.1 17.5 5 12 5zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
  const ICO_LG = { pasta: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h6l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>',
    relogio: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.6 3.7 2.2-1 1.7L11 13.4V6h2z"/></svg>',
    elo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.4-3.4a3 3 0 0 1 4.2 4.2l-2.1 2.1-1.4-1.4 2.1-2.1a1 1 0 0 0-1.4-1.4L12 13.4a1 1 0 0 1-1.4 0zm2.8-2.8a1 1 0 0 1 0 1.4L10 15.4a3 3 0 0 1-4.2-4.2l2.1-2.1 1.4 1.4-2.1 2.1a1 1 0 0 0 1.4 1.4L12 10.6a1 1 0 0 1 1.4 0z"/></svg>' };
  login.innerHTML = `
    <main class="nv-lg-lado" role="dialog" aria-labelledby="nvTit">
      <div class="nv-lg-caixa">
        <div class="nv-marca nv-lg-marca">${logo ? `<img src="${logo.src}" alt="Avell">` : ""}<i></i><span>FORMS</span></div>
        <div class="nv-lg-card">
          <h1 id="nvTit">ENTRAR</h1>
          <p class="nv-sub" id="nvSub">Use o seu e-mail corporativo da Avell.</p>
          <form id="nvForm" novalidate autocomplete="on">
            <div class="nv-lg-campo" id="nvCpEmail"><label for="nvEmail">E-MAIL</label><input type="email" id="nvEmail" placeholder="nome@avell.com.br" autocomplete="username" required></div>
            <div class="nv-lg-campo" id="nvCpSenha"><label for="nvSenha" id="nvRotSenha">SENHA</label><div class="nv-lg-senha"><input type="password" id="nvSenha" autocomplete="current-password" required><button type="button" class="nv-lg-olho" data-alvo="nvSenha" aria-label="Mostrar senha" title="Mostrar senha">${OLHO}</button></div></div>
            <div class="nv-lg-campo" id="nvCpSenha2" hidden><label for="nvSenha2">CONFIRMAR NOVA SENHA</label><div class="nv-lg-senha"><input type="password" id="nvSenha2" autocomplete="new-password"><button type="button" class="nv-lg-olho" data-alvo="nvSenha2" aria-label="Mostrar senha" title="Mostrar senha">${OLHO}</button></div></div>
            <ul class="nv-lg-req" id="nvReq" hidden><li data-r="tam">Pelo menos 8 caracteres</li><li data-r="letra">Ao menos uma letra</li><li data-r="num">Ao menos um número</li><li data-r="igual">As duas senhas são iguais</li></ul>
            <p class="nv-msg" id="nvMsg" hidden></p>
            <button type="submit" class="nv-btn" id="nvEntrar">ENTRAR</button>
            <label class="nv-lg-lembrar" id="nvCpLembrar"><input type="checkbox" id="nvLembrar"><span>Lembrar meu e-mail</span></label>
          </form>
          <div class="nv-lg-links"><button type="button" class="nv-link" id="nvEsqueci">Esqueceu sua senha?</button></div>
        </div>
        <p class="nv-lg-ajuda">Ainda não tem acesso? Fale com a supervisão de Pós-Vendas.</p>
      </div>
      <footer class="nv-lg-rod">© ${new Date().getFullYear()} Avell. Todos os direitos reservados.</footer>
    </main>
    <aside class="nv-lg-hero" aria-hidden="true">
      <div class="nv-lg-hero-in">
        <ul>
          <li><span>${ICO_LG.pasta}</span><div><b>TUDO EM UM SÓ LUGAR</b>Solicitações, anexos e histórico de cada ticket.</div></li>
          <li><span>${ICO_LG.relogio}</span><div><b>PRAZOS SOB CONTROLE</b>SLA por etapa, contado em dias úteis.</div></li>
          <li><span>${ICO_LG.elo}</span><div><b>INTEGRADO AO MOVIDESK</b>Cada etapa registrada no ticket do cliente.</div></li>
        </ul>
      </div>
    </aside>`;
  document.body.appendChild(login);
  document.body.classList.add("nv-fora");
  let modoLogin = "entrar";   /* entrar | esqueci | definir */
  function msgLogin(t, tipo){ const m = $$("nvMsg"); m.textContent = t || ""; m.hidden = !t; m.className = "nv-msg" + (tipo ? " " + tipo : ""); }
  function modo(m){
    modoLogin = m; msgLogin("");
    const s1 = $$("nvSenha");
    $$("nvCpEmail").hidden = m === "definir"; $$("nvCpSenha").hidden = m === "esqueci"; $$("nvCpSenha2").hidden = m !== "definir";
    $$("nvReq").hidden = m !== "definir"; $$("nvCpLembrar").hidden = m !== "entrar";
    $$("nvRotSenha").textContent = m === "definir" ? "NOVA SENHA" : "SENHA";
    login.dataset.modo = m; conferirReq();
    s1.autocomplete = m === "definir" ? "new-password" : "current-password";
    $$("nvTit").textContent = m === "definir" ? "CRIAR SENHA" : m === "esqueci" ? "RECUPERAR SENHA" : "ENTRAR";
    $$("nvSub").textContent = m === "definir" ? "Crie a sua senha para acessar o AVELL FORMS." : m === "esqueci" ? "Informe o seu e-mail corporativo. Enviaremos um link para você criar uma nova senha." : "Use o seu e-mail corporativo da Avell.";
    $$("nvEntrar").textContent = m === "definir" ? "SALVAR SENHA" : m === "esqueci" ? "ENVIAR LINK" : "ENTRAR";
    $$("nvEsqueci").textContent = m === "esqueci" ? "Voltar para o login" : "Esqueceu sua senha?";
    $$("nvEsqueci").hidden = m === "definir";
  }
  $$("nvEsqueci").addEventListener("click", () => modo(modoLogin === "esqueci" ? "entrar" : "esqueci"));
  function conferirReq(){
    const a = $$("nvSenha").value, b = $$("nvSenha2").value;
    const ok = { tam: a.length >= 8, letra: /[A-Za-zÀ-ÿ]/.test(a), num: /\d/.test(a), igual: !!a && a === b };
    $$("nvReq").querySelectorAll("li").forEach(li => li.classList.toggle("ok", ok[li.dataset.r]));
    return Object.values(ok).every(Boolean);
  }
  ["nvSenha", "nvSenha2"].forEach(id => $$(id).addEventListener("input", conferirReq));
  login.querySelectorAll(".nv-lg-olho").forEach(b => b.addEventListener("click", () => {
    const inp = $$(b.dataset.alvo), ver = inp.type === "password"; inp.type = ver ? "text" : "password";
    b.classList.toggle("on", ver); b.setAttribute("aria-label", ver ? "Ocultar senha" : "Mostrar senha"); b.title = ver ? "Ocultar senha" : "Mostrar senha";
  }));
  const LEMBRAR = "nv-lembrar-email";
  try{ const em = localStorage.getItem(LEMBRAR); if(em){ $$("nvEmail").value = em; $$("nvLembrar").checked = true; } }catch(e){}
  $$("nvForm").addEventListener("submit", async e => {
    e.preventDefault();
    const btn = $$("nvEntrar"); btn.disabled = true;
    try{
      if(modoLogin === "entrar"){
        const email = $$("nvEmail").value.trim(), password = $$("nvSenha").value;
        if(!email || !password){ msgLogin("Informe o e-mail e a senha.", "err"); return; }
        try{ if($$("nvLembrar").checked) localStorage.setItem(LEMBRAR, email); else localStorage.removeItem(LEMBRAR); }catch(e){}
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
        if(!conferirReq()){ msgLogin(s1 !== s2 && s1.length >= 8 ? "As senhas não são iguais." : "A nova senha ainda não atende a todos os requisitos.", "err"); return; }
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
  try{ if(localStorage.getItem("nv-saiu-inativo")){ localStorage.removeItem("nv-saiu-inativo"); msgLogin("Por segurança, a sua sessão foi encerrada após 15 minutos sem uso. Entre novamente.", "aviso"); } }catch(e){}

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
    tempoReal(); carregarReportes();
    presenca();
    medirUso();
    vigiarInatividade();
    checarBaseClientes();
  }
  sb.auth.onAuthStateChange((ev, sessao) => {
    if(ev === "PASSWORD_RECOVERY"){ modo("definir"); login.hidden = false; return; }
    if(ev === "SIGNED_OUT"){ if(entrou) location.reload(); return; }
    if(sessao && (ev === "SIGNED_IN" || ev === "INITIAL_SESSION")) setTimeout(() => entrar(sessao), 0);
  });

  /* ---------- workflow: etapas e papéis ---------- */
  /* etapas na ordem do solicitante; a gestão não vê a coluna de correção */
  const ETAPAS_TODAS = [
    ["analise",   "AGUARDANDO ANÁLISE",       "Kelvin · SLA 2 dias úteis"],
    ["aprovacao", "AGUARDANDO APROVAÇÃO",     "Por e-mail · SLA 2 dias úteis"],
    ["correcao",  "AGUARDANDO CORREÇÃO",      "Solicitante · SLA 1 dia útil"],
    ["aprovado",  "APROVADO",    "Encerrado"],
    ["recusado",  "REPROVADO",   "Encerrado"]
  ];
  let ETAPAS = ETAPAS_TODAS;
  const STATUS = {
    analise:   { txt: "Aguardando análise",      cls: "st-env" },
    aprovacao: { txt: "Aguardando aprovação",    cls: "st-dir" },
    segunda:   { txt: "Aguardando aprovação",    cls: "st-dir" },
    diretoria: { txt: "Aguardando aprovação",    cls: "st-dir" },
    correcao:  { txt: "Aguardando correção",     cls: "st-aju" },
    aprovado:  { txt: "Aprovado",   cls: "st-apr" },
    recusado:  { txt: "Reprovado",  cls: "st-rec" },
    enviado:   { txt: "Aguardando análise",      cls: "st-env" },
    ajustes:   { txt: "Aguardando correção",     cls: "st-aju" }
  };
  const PAPEL = { solicitante: "SOLICITANTE", supervisao: "SUPERVISÃO", gerencia: "1ª APROVAÇÃO", gestao: "GESTÃO" };
  const papel = () => NUVEM.perfil ? NUVEM.perfil.papel : "";
  const ehGestao = () => ["supervisao", "gerencia"].includes(papel());
  /* só a supervisão (Kelvin) avança etapas; o solicitante só age quando o ticket está em correção */
  const minhaVez = s => (["analise", "enviado", "aprovacao", "segunda", "diretoria"].includes(s.status) && papel() === "supervisao")
    || (s.status === "correcao" && NUVEM.perfil && s.solicitante_id === NUVEM.perfil.id);
  /* usuário coringa (testes): tem as permissões de todos — decide em qualquer etapa e corrige qualquer ticket */
  const coringa = () => !!(NUVEM.perfil && NUVEM.perfil.coringa);
  const ehSup = () => papel() === "supervisao" || coringa();
  const podeAgir = s => minhaVez(s) || (coringa() && ["analise", "enviado", "aprovacao", "segunda", "diretoria", "correcao"].includes(s.status));
  /* status antigos (1ª e 2ª aprovação) contam como AGUARDANDO APROVAÇÃO */
  const etapaDe = s => ({ enviado: "analise", ajustes: "correcao", segunda: "aprovacao", diretoria: "aprovacao" })[s.status] || s.status;
  /* dias úteis: sem sábados, domingos e feriados nacionais (fixos e móveis: Carnaval, Sexta-feira Santa, Corpus Christi) */
  const FERIADOS = {};
  function feriados(ano){
    if(FERIADOS[ano]) return FERIADOS[ano];
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const pascoa = new Date(ano, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
    const rel = n => { const x = new Date(pascoa); x.setDate(x.getDate() + n); return chaveDia(x); };
    return FERIADOS[ano] = new Set(["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"].map(md => ano + "-" + md)
      .concat([rel(-48), rel(-47), rel(-2), rel(60)]));   /* carnaval (seg e ter), sexta-feira santa, corpus christi */
  }
  const chaveDia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const diaUtil = d => { const w = d.getDay(); return w !== 0 && w !== 6 && !feriados(d.getFullYear()).has(chaveDia(d)); };
  /* SLA por etapa, em dias úteis contados a partir da entrada na etapa (entrada em dia não útil conta do início do próximo dia útil) */
  const SLA = { analise: 2, enviado: 2, aprovacao: 2, segunda: 2, diretoria: 2, correcao: 1, ajustes: 1 };
  /* jornada: 8:00–12:00 e 13:00–17:24 (8h24 por dia útil); aguardando correção conta das 8:00 às 17:48 (regra de negócio) */
  const JORNADA = [[8 * 60, 12 * 60], [13 * 60, 17 * 60 + 24]], MIN_DIA = 504;
  const JORNADA_CORR = [[8 * 60, 17 * 60 + 48]], MIN_DIA_CORR = 588;
  const ehCorr = st => st === "correcao" || st === "ajustes";
  const janDe = st => ehCorr(st) ? JORNADA_CORR : JORNADA, diaDe = st => ehCorr(st) ? MIN_DIA_CORR : MIN_DIA;
  function prazoSla(s){
    const n = SLA[s.status]; if(!n) return null;
    const d = new Date(s.etapa_desde || s.atualizado_em); d.setSeconds(0, 0);
    const JOR = janDe(s.status); let resta = n * diaDe(s.status), guarda = 0;
    while(resta > 0 && guarda++ < 400){
      if(!diaUtil(d)){ d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); continue; }
      const m = d.getHours() * 60 + d.getMinutes();
      const jan = JOR.find(([a, b]) => m < b);
      if(!jan){ d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); continue; }
      const ini = Math.max(m, jan[0]), livre = jan[1] - ini;
      if(resta <= livre){ d.setHours(0, ini + resta, 0, 0); resta = 0; }
      else { resta -= livre; d.setHours(0, jan[1], 0, 0); }
    }
    return d;
  }
  function minutosUteis(a, b, JOR = JORNADA){
    a = new Date(a); b = new Date(b); if(!(b > a)) return 0;
    let tot = 0; const d = new Date(a); d.setHours(0, 0, 0, 0);
    for(let g = 0; d <= b && g < 800; g++, d.setDate(d.getDate() + 1)){
      if(!diaUtil(d)) continue;
      JOR.forEach(([i, f]) => { const ini = new Date(d); ini.setHours(0, i, 0, 0); const fim = new Date(d); fim.setHours(0, f, 0, 0);
        const x = Math.max(ini, a), y = Math.min(fim, b); if(y > x) tot += (y - x) / 60000; });
    }
    return tot;
  }
  const fmtUtil = m => m < MIN_DIA ? `${Math.floor(m / 60)}h${String(Math.round(m % 60)).padStart(2, "0")}` : `${(m / MIN_DIA).toFixed(1).replace(".", ",")} ${m / MIN_DIA < 1.95 ? "dia útil" : "dias úteis"}`;
  const foraSla = s => { const p = prazoSla(s); return !!p && Date.now() > p.getTime(); };
  function selo(s){
    const p = prazoSla(s); if(!p) return "";
    const dt = p.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + p.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return foraSla(s) ? `<span class="nv-sla fora" title="Prazo venceu em ${dt}">FORA DO SLA</span>` : `<span class="nv-sla ok" title="Prazo até ${dt}">SLA ATÉ ${dt}</span>`;
  }
  const numero = s => s.protocolo || ("Nº " + s.id);
  const diasNaEtapa = s => Math.max(0, Math.floor((Date.now() - new Date(s.etapa_desde || s.atualizado_em).getTime()) / 864e5));
  const atrasoDiretoria = s => etapaDe(s) === "aprovacao" && foraSla(s);
  function textoEvento(e){
    if(e.acao === "enviado") return "Enviou para análise";
    if(e.acao === "reenviado") return "Reenviou com as correções";
    if(e.acao === "ajustes") return "Pediu ajustes";
    const ok = e.acao === "aprovado";
    if(e.de === "analise" && e.para === "recusado") return "Reprovou";
    if(e.de === "analise") return ok ? "Analisou e encaminhou para aprovação" : "Enviou para correção";
    if(e.de === "aprovacao") return ok ? "Informou o retorno: aprovado" : "Informou o retorno: reprovado";
    if(e.de === "segunda") return ok ? "Deu a 1ª aprovação e enviou à diretoria" : "Pediu correção na 1ª aprovação";
    if(e.de === "diretoria") return ok ? "Informou: a diretoria aprovou (2ª aprovação)" : "Informou: a diretoria reprovou (2ª aprovação)";
    return ok ? "Aprovou" : "Reprovou";
  }


  /* ---------- ícones sólidos, no estilo dos ícones utilitários do Salesforce ---------- */
  const SF = '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">';
  const SOLIDO = {
    casa: '<path d="M12 2.6 1.8 11.5l1.3 1.5L4.5 12v9h6v-6h3v6h6v-9l1.4 1 1.3-1.5z"/>',
    quadro: '<path d="M3 3h5v18H3zM9.5 3h5v12h-5zM16 3h5v15h-5z"/>',
    mais: '<path d="M10.5 3h3v7.5H21v3h-7.5V21h-3v-7.5H3v-3h7.5z"/>',
    busca: '<path d="M10 2a8 8 0 0 1 6.32 12.9l5.39 5.4-1.41 1.41-5.4-5.39A8 8 0 1 1 10 2zm0 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z"/>',
    sair: '<path d="M4 2.5h10a1 1 0 0 1 1 1V8h-2.2V4.7H6.2v14.6h6.6V16H15v4.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z"/><path d="M17.2 7.3 22 12l-4.8 4.7-1.5-1.5 2.1-2.1H9.5v-2.2h8.3l-2.1-2.1z"/>',
    fechar: '<path d="M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z"/>',
    voltar: '<path d="M15.4 4.6 16.8 6l-6 6 6 6-1.4 1.4L8 12z"/>',
    pdf: '<path d="M10.8 3h2.4v9l3.2-3.2 1.7 1.7L12 16.6l-6.1-6.1 1.7-1.7 3.2 3.2zM4 18.3h16V21H4z"/>',
    relogio: '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.2 4.5v6.2l5 3 1.1-1.9-3.7-2.2V6.5z"/>',
    grade: '<path d="M3 3h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zM3 10h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zM3 17h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4z"/>',
    ticket: '<path d="M2 5.5a1 1 0 0 1 1-1h18a1 1 0 0 1 1 1v3.7a2.8 2.8 0 0 0 0 5.6v3.7a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-3.7a2.8 2.8 0 0 0 0-5.6zM14 7v2h1.6V7zm0 4v2h1.6v-2zm0 4v2h1.6v-2z"/>',
    seta: '<path d="M4.6 8.6 6 7.2l6 6 6-6 1.4 1.4L12 16z"/>',
    ok: '<path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>',
    troca: '<path d="M16 2.5 21.5 8 16 13.5V9.7H3.5V6.3H16zM8 10.5v3.8h12.5v3.4H8v3.8L2.5 16z"/>',
    dinheiro: '<path d="M2 5.5h20v13H2zm10 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM4.5 8v2.5A2.5 2.5 0 0 0 7 8zm12.5 0a2.5 2.5 0 0 0 2.5 2.5V8zM4.5 13.5V16H7a2.5 2.5 0 0 0-2.5-2.5zm15 0A2.5 2.5 0 0 0 17 16h2.5z"/>',
    hist: '<path d="M13 3a9 9 0 1 1-8.7 11.3h2.4A6.7 6.7 0 1 0 7.4 7.4l2.1 2.1H3V3l2.7 2.7A9 9 0 0 1 13 3zm-1.2 4.2h2.2v4.4l3.3 2-1.1 1.9-4.4-2.6z"/>',
    decisao: '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.4 14 7-7-1.6-1.6-5.4 5.4-2.6-2.6L6.4 11.8z"/>',
    caixa: '<path d="M5.2 3h13.6L22 11.5V20a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-8.5zm1.5 2.2-2.3 6H9a3 3 0 0 0 6 0h4.6l-2.3-6z"/>',
    lista: '<path d="M3 4.5h3v3H3zm5 0h13v3H8zM3 10.5h3v3H3zm5 0h13v3H8zM3 16.5h3v3H3zm5 0h13v3H8z"/>',
    exemplo: '<path d="M12 1.5l2.4 7.1 7.1 2.4-7.1 2.4L12 20.5l-2.4-7.1L2.5 11l7.1-2.4zM19 15.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"/>',
    borracha: '<path d="M13.7 3.3a2 2 0 0 1 2.8 0l4.2 4.2a2 2 0 0 1 0 2.8L11 20h9v2H8.2l-4.9-4.9a2 2 0 0 1 0-2.8zM8.8 8.2l-4 4 5 5h1.2l2.8-2.8z"/>',
    enviar: '<path d="M2.5 20.5 22 12 2.5 3.5v6.6l13 1.9-13 1.9z"/>',
    ant: '<path d="M15.4 4.6 16.8 6l-6 6 6 6-1.4 1.4L8 12z"/>',
    prox: '<path d="M8.6 4.6 16 12l-7.4 7.4L7.2 18l6-6-6-6z"/>',
    cad: '<path d="M12 2a5 5 0 0 1 5 5v3h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h1V7a5 5 0 0 1 5-5zm0 2.4A2.6 2.6 0 0 0 9.4 7v3h5.2V7A2.6 2.6 0 0 0 12 4.4z"/>',
    sino: '<path d="M12 2a1.5 1.5 0 0 1 1.5 1.5v.8a6.5 6.5 0 0 1 5 6.3v4.6l2 2.5V19h-17v-1.3l2-2.5v-4.6a6.5 6.5 0 0 1 5-6.3v-.8A1.5 1.5 0 0 1 12 2zM9.5 20.2h5a2.5 2.5 0 0 1-5 0z"/>',
    notas: '<path d="M5 2h9.5L20 7.5V21a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm8.5 1.8V8.5h4.7zM7 11v2h10v-2zm0 4v2h10v-2z"/>',
    bug: '<path d="M8.8 2.6 10.5 5a4 4 0 0 1 3 0l1.7-2.4 1.6 1.2-1.6 2.2A4 4 0 0 1 16 8H8a4 4 0 0 1 .8-2L7.2 3.8zM6.5 9.5h11v4h3v2h-3a5.5 5.5 0 0 1-11 0h-3v-2h3zm4.5 2v8.4h2v-8.4zM2.8 7.5l3.5 1.6v2.1L2.8 9.6zm18.4 0v2.1l-3.5 1.6V9.1z"/>',
    alerta: '<path d="M12 2.5 23 21.5H1zM10.8 9v6h2.4V9zm0 7.6v2.3h2.4v-2.3z"/>',
    ajuda: '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.3 13.6v2.5h2.6v-2.5zM12 5.8c-2.3 0-4 1.4-4.2 3.6h2.5c.1-.9.8-1.4 1.7-1.4 1 0 1.6.6 1.6 1.4 0 .7-.4 1.1-1.4 1.8-1.2.8-1.6 1.5-1.6 2.9v.4h2.5v-.3c0-.8.3-1.1 1.3-1.8 1.2-.8 1.9-1.7 1.9-3.1 0-2.1-1.8-3.5-4.3-3.5z"/>',
    casa2: '<path d="M12 2.6 1.8 11.5l1.3 1.5L4.5 12v9h6v-6h3v6h6v-9l1.4 1 1.3-1.5z"/>',
    guia: '<path d="M4 3h11l5 5v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm2 6v2h3V9zm5 0v2h7V9zm-5 4v2h3v-2zm5 0v2h7v-2zm-5 4v2h3v-2zm5 0v2h7v-2z"/>',
    artigo: '<path d="M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm2 4v2h10V6zm0 4v2h10v-2zm0 4v2h6v-2z"/>',
    camera: '<path d="M9 3h6l1.6 2.5H20a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h3.4zm3 5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 2.2a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z"/>',
    cliente: '<path d="M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm8 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6.5 18h11c0-2.5-2.5-4.2-5.5-4.2S6.5 15.5 6.5 18z"/>',
    externo: '<path d="M14 3h7v7h-2.4V7.1l-7.4 7.4-1.7-1.7 7.4-7.4H14zM5 5h6v2.4H7.4v9.2h9.2V13H19v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    upload: '<path d="M10.8 16V6.6L7.6 9.8 5.9 8.1 12 2l6.1 6.1-1.7 1.7-3.2-3.2V16zM4 18.3h16V21H4z"/>',
    pessoas: '<path d="M9 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm7.5 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM9 12.5c3.6 0 6.5 1.9 6.5 4.3V20h-13v-3.2c0-2.4 2.9-4.3 6.5-4.3zm7.5.4c2.9.1 5 1.6 5 3.6V20H17v-3.2c0-1.5-.6-2.8-1.6-3.8z"/>',
    grafico: '<path d="M3 3h2.2v15.8H21V21H3zm4 9h3v5H7zm4.5-5h3v10h-3zM16 10h3v7h-3z"/>',
    seta_d: '<path d="M8.6 4.6 16 12l-7.4 7.4L7.2 18l6-6-6-6z"/>',
    clipe: '<path d="M16.5 6.5v10a4.5 4.5 0 0 1-9 0V5.8a3 3 0 0 1 6 0V16a1.5 1.5 0 0 1-3 0V6.5H9V16a3 3 0 0 0 6 0V5.8a4.5 4.5 0 0 0-9 0v10.7a6 6 0 0 0 12 0v-10z"/>',
    arqpdf: '<path d="M5 2h9.5L20 7.5V21a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm8.5 1.8V8.5h4.7zM7 13v5h1.4v-1.6h.8a1.7 1.7 0 0 0 0-3.4zm1.4 1.1h.7a.6.6 0 0 1 0 1.2h-.7zm2.6-1.1v5h1.6a2.5 2.5 0 0 0 0-5zm1.4 1.1h.2a1.4 1.4 0 0 1 0 2.8h-.2zm3.1-1.1v5h1.4v-2h1.6v-1.1h-1.6v-.8h1.8V13z"/>',
    arqimg: '<path d="M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1.5 13.5h15l-4.8-6.3-3.4 4.4-2.2-2.7zM8 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/>',
    serial: '<path d="M2 4h2v16H2zm3.5 0h1v16h-1zM8 4h2.5v16H8zm4 0h1v16h-1zm2.5 0h2v16h-2zm3.5 0h1v16h-1zM20.5 4H22v16h-1.5z"/>',
    lixo: '<path d="M9 2h6l1 2h4.5v2.4h-17V4H8zM5 8h14l-1 13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zm4 2.5v8.5h2v-8.5zm4 0v8.5h2v-8.5z"/>'
  };
  const sol = k => SF + SOLIDO[k] + "</svg>", sol_ = sol;
  function iconesSolidos(){
    ["casa","quadro","mais","busca","sair","fechar","voltar","pdf","relogio","grade","ticket","seta","ok","troca","dinheiro","hist","decisao","caixa"].forEach(k => { if(k in ICO || SOLIDO[k]) ICO[k] = sol(k); });
    ["lista","exemplo","borracha","enviar"].forEach(k => ICO2[k] = sol(k));
    ICO3.ok = sol("ok"); ICO3.cad = sol("cad"); ICO3.ant = sol("ant"); ICO3.prox = sol("prox");
  }
  /* ---------- app logado: estrutura de CRM (menu lateral + páginas) ---------- */
  const ICO2 = {
    lista: SV + '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/></svg>',
    exemplo: SV + '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>',
    borracha: SV + '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
    enviar: SV + '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/></svg>'
  };
  const MENU = [["inicio", "INÍCIO", ICO.casa], ["workflow", "WORKFLOW", ICO.quadro], ["seriais", "SERIAIS UTILIZADOS", ICO.lista], ["clientes", "CLIENTES", ICO.lista], ["tipos", "NOVA SOLICITAÇÃO", ICO.mais]];
  const DEPOSITO = ["MAI-PRE", "MAI-OUT", "JOI-PRE", "JOI-OUT", "JOI-AGT"];
  const objIco = (ic, cor) => `<span class="nv-obj nv-obj-${cor}" aria-hidden="true">${ic}</span>`;
  const cabPg = (ic, cor, rot, tit, extra = "") => `<div class="nv-pg-cab nv-phead">${objIco(ic, cor)}<div><small class="nv-trilha">${rot}</small><h1>${tit}</h1></div><span class="nv-esp"></span>${extra}</div>`;

  function montarApp(p){
    if(document.querySelector(".nv-conta")) return;   /* já montado */
    iconesSolidos();
    /* marca no padrão de CRM: selo da Avell + nome do app em texto */
    const br = document.querySelector(".topbar .brand");
    if(br && !br.querySelector(".nv-brand")) br.insertAdjacentHTML("afterbegin", `<span class="nv-brand"><img src="favicon.png" alt="" aria-hidden="true"><b>AVELL FORMS</b></span>`);
    document.body.classList.add("nv-on", ehGestao() ? "nv-gestao" : "nv-solic", "nv-p-" + p.papel);
    if(p.coringa) document.body.classList.add("nv-coringa");
    window.__semEtapas = true;
    ETAPAS = ETAPAS_TODAS;   /* cadastro de CRM: todas as seções abertas, sem fechar uma ao abrir a outra */
    /* solicitante = usuário logado, sem seletor nem senha */
    const nomeForm = p.nome_form || p.nome.toUpperCase();
    NUVEM.nomeForm = nomeForm;
    const sel = $$("solicitante");
    if(sel && ![...sel.options].some(o => o.value === nomeForm)) sel.add(new Option(nomeForm, nomeForm));
    A.solLiberados.add(nomeForm);
    if(p.coringa && sel) [...sel.options].forEach(o => o.value && A.solLiberados.add(o.value));
    A.solEscolher(nomeForm);
    /* usuário no canto direito do topo, depois da versão */
    const conta = document.createElement("div");
    conta.className = "nv-conta";
    conta.innerHTML = `<button type="button" class="nv-conta-bt" id="nvMeuPerfil" aria-label="Meu perfil" data-tip="Meu perfil">${avatarHtml(p.nome, p.avatar_url)}<span class="nv-quem"><b>${escH(p.nome)}</b></span></button>
      <span class="nv-on-wrap"><button type="button" class="nv-ico" id="nvOnline" aria-haspopup="dialog" aria-expanded="false" aria-label="Quem está usando o app" data-tip="Quem está online">${SF + SOLIDO.pessoas}</svg><em class="nv-on-n" id="nvOnlineN" hidden></em></button>
        <div class="nv-on-pop" id="nvOnlinePop" role="dialog" aria-label="Quem está online" hidden></div></span>
      <button type="button" class="nv-ico" id="nvSair" aria-label="Sair" data-tip="Sair">${ICO.sair}</button>`;
    (document.querySelector(".topbar-in") || document.querySelector(".topbar")).appendChild(conta);
    const cred = document.createElement("span"); cred.className = "nv-credito"; cred.textContent = "DESENVOLVIDO E CRIADO POR KELVIN AGUIAR VIA CLAUDE.IA";
    conta.parentNode.appendChild(cred);
    $$("nvSair").addEventListener("click", () => sb.auth.signOut());
    $$("nvMeuPerfil").addEventListener("click", () => irPara("perfil"));
    /* central de orientação: ícone de ajuda antes do botão de sair */
    const aj = document.createElement("button");
    aj.type = "button"; aj.className = "nv-ico nv-ajuda-bt"; aj.id = "nvAjuda"; aj.setAttribute("aria-label", "Central de orientação"); aj.dataset.tip = "Central de orientação";
    aj.innerHTML = SF + SOLIDO.ajuda + "</svg>";
    conta.insertBefore(aj, $$("nvSair"));   /* ordem final: sininho · usuário · online · ajuda · sair */
    aj.addEventListener("click", () => abrirGuia());
    $$("nvOnline").addEventListener("click", e => { e.stopPropagation(); const pop = $$("nvOnlinePop"); pop.hidden = !pop.hidden; $$("nvOnline").setAttribute("aria-expanded", String(!pop.hidden)); if(!pop.hidden) desenharOnline(); });
    $$("nvOnlinePop").addEventListener("click", e => e.stopPropagation());
    document.addEventListener("click", () => { const pop = $$("nvOnlinePop"); if(pop && !pop.hidden){ pop.hidden = true; $$("nvOnline").setAttribute("aria-expanded", "false"); } });
    const sw0 = $$("sinoWrap"); if(sw0) conta.parentNode.insertBefore(sw0, conta);
    const sb0 = $$("sinoBtn"); if(sb0){ const sv = sb0.querySelector("svg"); if(sv) sv.outerHTML = sol("sino"); }
    /* ícones sólidos também nos botões de cada seção */
    document.querySelectorAll("#form .erase-btn:not(.warn-btn)").forEach(b => { const sv = b.querySelector("svg"); if(sv) sv.outerHTML = sol("borracha"); });
    document.querySelectorAll("#form .warn-btn").forEach(b => { const sv = b.querySelector("svg"); if(sv) sv.outerHTML = sol("alerta"); });
    const sub = $$("submitBtn"); if(sub) sub.textContent = "ENVIAR PARA ANÁLISE";
    if(window.AVELL_VERSAO){ const v = $$("appVerTxt"); if(v){ v.textContent = window.AVELL_VERSAO; new MutationObserver(() => { if(v.textContent !== window.AVELL_VERSAO) v.textContent = window.AVELL_VERSAO; }).observe(v, { childList: true, characterData: true, subtree: true }); } }

    /* barra de navegação do app: abas no topo, como no Salesforce */
    const menu = document.createElement("nav");
    menu.id = "nvMenu"; menu.className = "nv-menu nv-appnav"; menu.setAttribute("aria-label", "Navegação");
    menu.innerHTML = `<button type="button" class="nv-mi nv-mi-novo nv-mi-casa" data-v="inicio" aria-label="Início" data-tip="Início">${SF + SOLIDO.casa}</svg></button><div class="nv-launch"><button type="button" class="nv-waffle" id="nvWaffle" aria-haspopup="menu" aria-expanded="false" aria-label="Mais opções" data-tip="Mais opções">${ICO.grade}<span class="v-dot nv-wdot" id="nvWDot" hidden></span></button>
        <div class="nv-lmenu" id="nvLMenu" role="menu" hidden>
          <button type="button" role="menuitem" data-a="notas">${sol("notas")}<span>NOTAS DE ATUALIZAÇÃO</span><i class="nv-ldot" id="nvLDot" hidden></i><small class="nv-lver">${escH(window.AVELL_VERSAO || "")}</small></button>
          <button type="button" role="menuitem" data-a="reportes">${sol("bug")}<span>CENTRAL DE REPORTES</span><i class="nv-lcont" id="nvRepN" hidden></i></button>
          ${p.papel === "supervisao" || p.coringa ? `<button type="button" role="menuitem" data-a="trafego">${sol("grafico")}<span>TRÁFEGO</span></button><button type="button" role="menuitem" data-a="movidesk">${sol("externo")}<span>INTEGRAÇÃO MOVIDESK</span></button>` : ""}
        </div></div>`
      + `<button type="button" class="nv-mi nv-mi-novo" data-v="tipos" aria-label="Nova solicitação" data-tip="Nova solicitação">${SF + SOLIDO.mais}</svg></button>`
      + MENU.filter(([v]) => v !== "tipos" && v !== "inicio").map(([v, t]) => `<button type="button" class="nv-mi nv-mi-novo nv-mi-ico" data-v="${v}" aria-label="${t}" data-tip="${t}">${SF + SOLIDO[{ workflow: "ticket", seriais: "serial", clientes: "cliente" }[v] || "lista"]}</svg>${v === "workflow" ? '<em class="nv-badge" id="nvBadge" hidden></em>' : ""}</button>`).join("");
    const topo = document.querySelector(".topbar"); topo.parentNode.insertBefore(menu, topo.nextSibling);
    /* menu das bolinhas: notas de atualização e reporte de erro (saem do topo) */
    const lm = $$("nvLMenu"), wf2 = $$("nvWaffle");
    const lmAbre = ab => { lm.hidden = !ab; wf2.setAttribute("aria-expanded", String(ab)); if(ab) lm.querySelector("button").focus(); };
    wf2.addEventListener("click", e => { e.stopPropagation(); lmAbre(lm.hidden); });
    lm.addEventListener("click", e => { e.stopPropagation(); const b = e.target.closest("button[data-a]"); if(!b) return; lmAbre(false); if(b.dataset.a === "notas") return abrirNotas(); if(b.dataset.a === "trafego") return irPara("trafego"); if(b.dataset.a === "reportes") return irPara("reportes"); if(b.dataset.a === "movidesk") return irPara("movidesk"); const alvo = $$(b.dataset.a); if(alvo) alvo.click(); });
    document.addEventListener("click", () => { if(!lm.hidden) lmAbre(false); });
    document.addEventListener("keydown", e => { if(e.key === "Escape" && !lm.hidden){ lmAbre(false); wf2.focus(); } });
    sincNotasDot();
    /* busca global no cabeçalho: leva para a lista do workflow já filtrada */
    const gb = document.createElement("label");
    gb.className = "nv-gbusca"; gb.innerHTML = `${ICO.busca}<input type="search" id="nvGBusca" placeholder="Pesquisar protocolo${ehGestao() ? ", cliente ou solicitante" : " ou cliente"}" aria-label="Pesquisar tickets"><kbd class="nv-gb-kbd" title="Atalho: tecla /">/</kbd>`;
    menu.appendChild(gb);
    document.addEventListener("keydown", e => { if(e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable){ e.preventDefault(); $$("nvGBusca").focus(); } });
    $$("nvGBusca").addEventListener("keydown", e => { if(e.key !== "Enter") return; NUVEM.busca = e.target.value.trim(); $$("nvWfBusca").value = NUVEM.busca; irPara("workflow"); });
    /* três grupos: páginas à esquerda, busca no centro, bolinhas e + à direita */
    const gEsq = document.createElement("div"), gDir = document.createElement("div");
    gEsq.className = "nv-nav-esq"; gDir.className = "nv-nav-dir";
    ["inicio", "workflow", "seriais", "clientes"].forEach(v => { const b = menu.querySelector(`.nv-mi[data-v="${v}"]`); if(b) gEsq.appendChild(b); });
    gDir.appendChild(menu.querySelector('.nv-mi[data-v="tipos"]')); gDir.appendChild(menu.querySelector(".nv-launch"));
    menu.prepend(gEsq); menu.appendChild(gDir);
    menu.querySelectorAll(".nv-mi").forEach(b => b.addEventListener("click", () => irPara(b.dataset.v)));

    const main = document.querySelector("main.wrap") || document.body;
    /* início */
    const inicio = document.createElement("section");
    inicio.id = "nvInicio"; inicio.className = "nv-pagina nv-inicio";
    inicio.innerHTML = `
      ${cabPg(SF + SOLIDO.casa + "</svg>", "inicio", "AVELL FORMS", "INÍCIO")}
      <div class="nv-kpis" id="nvKpis"></div>
      <div class="nv-bloco nv-lmes"><div class="nv-lmes-cab"><div><h3 class="nv-h3" id="nvMesTit">ABERTOS NO MÊS</h3><small class="nv-sub2" id="nvMesRot"></small></div>
        <div class="nv-lmes-dir"><div class="nv-seg" id="nvPeriodo" role="tablist" aria-label="Período">${[["semana","SEMANA"],["mes","MÊS"],["ano","ANO"]].map(([k,t]) => `<button type="button" role="tab" data-p="${k}"${k === "mes" ? ' class="on" aria-selected="true"' : ""}>${t}</button>`).join("")}</div><b id="nvMesTot"></b></div></div><div id="nvGrafMes"></div></div>
      <div class="nv-ind" id="nvInd"></div>
`;
    main.insertBefore(inicio, main.firstChild);
    /* workflow: quadro ou lista */
    const wf = document.createElement("section");
    wf.id = "nvWorkflow"; wf.className = "nv-pagina nv-wf";
    wf.innerHTML = `
      ${cabPg(SF + SOLIDO.ticket + "</svg>", "wf", "TICKETS", "WORKFLOW")}
      <p class="nv-lv-meta" id="nvLvMeta"></p>
      <div class="nv-filtros-wf">
        <label class="nv-busca">${ICO.busca}<input type="search" id="nvWfBusca" placeholder="Buscar protocolo${ehGestao() ? ", cliente ou solicitante" : " ou cliente"}"></label>
        <select id="nvFiltroEtapa" class="nv-sel" aria-label="Etapa"><option value="">TODAS AS ETAPAS</option>${ETAPAS_TODAS.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
        <select id="nvFiltroTipo" class="nv-sel" aria-label="Tipo"><option value="">TODOS OS TIPOS</option><option value="TROCA">ANÁLISE DE SUBSTITUIÇÃO</option><option value="ESTORNO">ANÁLISE DE RESTITUIÇÃO</option></select>
        <label class="nv-chk"><input type="checkbox" id="nvFiltroVez"><span>SÓ OS QUE AGUARDAM A MINHA AÇÃO</span></label>
      </div>
      <div class="nv-quadro" id="nvQuadro"></div>
`;
    main.insertBefore(wf, inicio.nextSibling);
    /* seriais utilizados (máquinas de depósito) */
    const ser = document.createElement("section");
    ser.id = "nvSeriais"; ser.className = "nv-pagina nv-ser";
    ser.innerHTML = `
      ${cabPg(sol("serial"), "ser", "AVELL FORMS", "SERIAIS UTILIZADOS")}
      <p class="nv-lv-meta" id="nvSerMeta"></p>
      <div class="nv-filtros-wf nv-filtros-ser">
        <label class="nv-busca">${ICO.busca}<input type="search" id="nvSerBusca" placeholder="Buscar serial, ticket ou solicitante"></label>
        <select id="nvSerSit" aria-label="Situação"><option value="">TODAS AS SITUAÇÕES</option><option value="uso">EM USO</option><option value="disp">DISPONÍVEL</option></select>
        <select id="nvSerEst" aria-label="Estoque"><option value="">TODOS OS ESTOQUES</option>${DEPOSITO.map(e => `<option>${e}</option>`).join("")}</select>
      </div>
      <div class="nv-tabela-box nv-ser-box"><table class="nv-tabela"><thead><tr><th><span class="nv-th-btn">SERIAL</span></th><th><span class="nv-th-btn">ESTOQUE</span></th><th><span class="nv-th-btn">TICKET</span></th><th><span class="nv-th-btn">SOLICITANTE</span></th><th><span class="nv-th-btn">USADO EM</span></th><th><span class="nv-th-btn">SITUAÇÃO</span></th>${papel() === "supervisao" || coringa() ? '<th><span class="nv-th-btn">AÇÃO</span></th>' : ""}</tr></thead><tbody id="nvSerTab"></tbody></table></div>`;
    main.insertBefore(ser, wf.nextSibling);
    /* clientes: lista e perfil */
    const cli = document.createElement("section");
    cli.id = "nvClientes"; cli.className = "nv-pagina nv-cli";
    main.insertBefore(cli, ser.nextSibling);
    /* perfil do usuário */
    const pf = document.createElement("section");
    pf.id = "nvPerfil"; pf.className = "nv-pagina nv-perfil";
    main.insertBefore(pf, cli.nextSibling);
    /* central de reportes e tráfego (páginas próprias) */
    const rp = document.createElement("section");
    rp.id = "nvReportes"; rp.className = "nv-pagina nv-rep";
    rp.innerHTML = `${cabPg(sol("bug"), "rep", "AVELL FORMS", "CENTRAL DE REPORTES", `<button type="button" class="nv-btn nv-btn-ico" id="nvRepNovo">${SF + SOLIDO.mais}</svg>NOVO REPORTE</button>`)}
      <p class="nv-lv-meta" id="nvRepMeta"></p>
      <div class="nv-filtros-wf nv-filtros-ser">
        <label class="nv-busca">${ICO.busca}<input type="search" id="nvRepBusca" placeholder="Buscar descrição${ehSup() ? " ou usuário" : ""}"></label>
        <select id="nvRepSt" aria-label="Status"><option value="">TODOS OS STATUS</option><option value="analise">AGUARDANDO ANÁLISE</option><option value="respondido">RESPONDIDO</option></select>
        <select id="nvRepTipo" aria-label="Tipo"><option value="">TODOS OS TIPOS</option><option value="melhoria">SUGESTÃO DE MELHORIA</option><option value="incidente">INCIDENTE</option></select>
      </div>
      <div class="nv-tabela-box nv-rep-box"><table class="nv-tabela"><thead><tr><th><span class="nv-th-btn">Nº</span></th><th><span class="nv-th-btn">USUÁRIO QUE REPORTOU</span></th><th><span class="nv-th-btn">DATA DO REPORTE</span></th><th><span class="nv-th-btn">TIPO DE REPORTE</span></th><th><span class="nv-th-btn">ANEXO</span></th><th><span class="nv-th-btn">STATUS</span></th></tr></thead><tbody id="nvRepTab"></tbody></table></div>`;
    main.insertBefore(rp, pf.nextSibling);
    let antesTk = rp;
    if(ehSup()){
      const tf = document.createElement("section");
      tf.id = "nvTrafegoPg"; tf.className = "nv-pagina nv-traf";
      tf.innerHTML = `${cabPg(sol("grafico"), "traf", "AVELL FORMS", "TRÁFEGO", `<div class="nv-seg" id="nvTrafPer">${[[7, "7 DIAS"], [30, "30 DIAS"], [90, "90 DIAS"]].map(([d, t]) => `<button type="button" data-d="${d}"${d === 30 ? ' class="on"' : ""}>${t}</button>`).join("")}</div>`)}
        <div class="nv-bloco nv-cartao nv-traf-cartao"><div id="nvTrafCorpo"><p class="nv-vazio">Carregando…</p></div></div>`;
      main.insertBefore(tf, rp.nextSibling); antesTk = tf;
      const mv = document.createElement("section");
      mv.id = "nvMovidesk"; mv.className = "nv-pagina nv-mvd";
      mv.innerHTML = `${cabPg(sol("externo"), "mvd", "AVELL FORMS", "INTEGRAÇÃO MOVIDESK", `<button type="button" class="nv-btn sec nv-btn-ico" id="nvMvdAtualizar">ATUALIZAR</button>`)}<div id="nvMvdCorpo"><p class="nv-vazio">Carregando…</p></div>`;
      main.insertBefore(mv, tf.nextSibling); antesTk = mv;
      $$("nvMvdAtualizar").addEventListener("click", desenharMovidesk);
      tf.querySelectorAll("#nvTrafPer button").forEach(b => b.addEventListener("click", () => { NUVEM.trafDias = +b.dataset.d; tf.querySelectorAll("#nvTrafPer button").forEach(x => x.classList.toggle("on", x === b)); desenharTrafego(); }));
    }
    const gp = document.createElement("section");
    gp.id = "nvGuiaPg"; gp.className = "nv-pagina nv-gpg";
    main.insertBefore(gp, antesTk.nextSibling); antesTk = gp;
    $$("nvRepNovo").addEventListener("click", novoReporte);
    ["nvRepBusca", "nvRepSt", "nvRepTipo"].forEach(id => $$(id).addEventListener(id === "nvRepBusca" ? "input" : "change", desenharReportes));
    menuBonito($$("nvRepSt"), true); menuBonito($$("nvRepTipo"), true);
    /* página do ticket */
    const tk = document.createElement("section");
    tk.id = "nvTicket"; tk.className = "nv-pagina nv-ticket";
    main.insertBefore(tk, antesTk.nextSibling);
    /* nova solicitação: mesmo cabeçalho de página */
    const cab = document.createElement("div");
    cab.className = "nv-pg-cab nv-tipos-topo";
    cab.classList.add("nv-phead");
    cab.innerHTML = `${objIco(SF + SOLIDO.mais + "</svg>", "nova")}<div><small class="nv-trilha">SOLICITAÇÕES</small><h1>NOVA SOLICITAÇÃO</h1></div>`;
    const picker = $$("picker"); if(picker) picker.insertBefore(cab, picker.firstChild);
    const pg0 = picker && picker.querySelector(".picker-grid");
    if(pg0){
      const t = document.createElement("div"); t.className = "nv-pick-tit";
      t.innerHTML = `<h2>SELECIONE O TIPO DE REGISTRO</h2>`;
      pg0.parentNode.insertBefore(t, pg0);
      [["pickTroca", "troca", "tro"], ["pickEstorno", "dinheiro", "est"]].forEach(([id, ic, cor]) => { const b = $$(id); if(!b || b.querySelector(".nv-pick-ico")) return;
        b.insertAdjacentHTML("afterbegin", `<span class="nv-pick-ico nv-obj nv-obj-${cor}">${SF + SOLIDO[ic]}</svg></span>`);
        b.insertAdjacentHTML("beforeend", `<span class="nv-pick-seta">${SF + SOLIDO.seta_d}</svg></span>`); });
    }
    /* cadastro da solicitação: cabeçalho de registro com status e ações */
    const rec = document.createElement("div");
    rec.id = "nvRec"; rec.className = "nv-rec";
    rec.innerHTML = `<span class="nv-obj nv-obj-nova" id="nvRecIco" aria-hidden="true">${ICO.troca}</span><div class="nv-rec-tit"><small class="nv-trilha" id="nvRecTrilha">NOVA SOLICITAÇÃO</small><h1 id="nvRecNome"></h1>
        <span class="nv-st st-ras" id="nvRecSt">Rascunho</span></div>
      <div class="nv-rec-acoes">
        ${p.coringa ? `<label class="nv-como" data-tip="Testar como outro solicitante"><select id="nvComo" aria-label="Testar como">${[...$$("solicitante").options].filter(o => o.value).map(o => `<option${o.value === nomeForm ? " selected" : ""}>${escH(o.value)}</option>`).join("")}</select></label>` : ""}
        <button type="button" class="nv-ico nv-ico-box" id="nvRecExemplo" aria-label="Carregar exemplo" data-tip="Exemplo">${ICO2.exemplo}</button>
        <button type="button" class="nv-ico nv-ico-box nv-perigo" id="nvRecLimpar" aria-label="Limpar a solicitação" data-tip="Limpar">${ICO2.borracha}</button>
        <button type="button" class="nv-ico nv-ico-box nv-prim" id="nvRecEnviar" aria-label="Enviar para análise" data-tip="Enviar para análise">${ICO2.enviar}</button>
      </div>`;
    const form = $$("form"); form.insertBefore(rec, form.firstElementChild);
    menuBonito($$("nvComo"), true); menuBonito($$("nvFiltroEtapa"), true); menuBonito($$("nvFiltroTipo"), true); menuBonito($$("nvSerSit"), true); menuBonito($$("nvSerEst"), true);
    $$("nvSerBusca").addEventListener("input", desenharSeriais);
    ["nvSerSit", "nvSerEst"].forEach(id => $$(id).addEventListener("change", desenharSeriais));
    /* aviso já no preenchimento: serial de depósito usado por outro ticket */
    const st0 = $$("serialTroca"); if(st0) st0.addEventListener("change", () => conferirSerial(true));
    ligarCodigoCliente();
    if($$("nvComo")) $$("nvComo").addEventListener("change", e => { A.solEscolher(e.target.value); A.notifica(`Testando como ${e.target.value}: as regras desse solicitante foram aplicadas.`, "ok"); });
    $$("nvRecExemplo").addEventListener("click", () => { const b = $$("exampleBtn"); if(b) b.click(); });
    $$("nvRecLimpar").addEventListener("click", () => { const b = $$("clearBtn"); if(b) b.click(); });
    $$("nvRecEnviar").addEventListener("click", () => { const b = $$("submitBtn"); if(b) b.click(); });
    /* aviso de correção */
    const banner = document.createElement("div");
    banner.id = "nvBanner"; banner.className = "nv-banner"; banner.hidden = true;
    banner.innerHTML = `<div><b id="nvBannerTit"></b><p id="nvBannerTxt"></p></div><button type="button" class="nv-ico" id="nvBannerSair" aria-label="Parar a correção" data-tip="Parar a correção">${ICO.fechar}</button>`;
    form.insertBefore(banner, rec.nextSibling);
    $$("nvBannerSair").addEventListener("click", () => A.abrirConfirmacao({ tit: "PARAR A CORREÇÃO?", txt: "Os dados carregados para correção serão limpos. O ticket continua pendente de correção.", onSim: () => { pararCorrecao(); A.limparTudo(); } }));
    /* nome do registro acompanha a análise aberta */
    new MutationObserver(nomeRegistro).observe($$("formTitle"), { childList: true, characterData: true, subtree: true });
    nomeRegistro();
    montarAbas(rec, form);
    document.querySelectorAll("#form .f textarea:not([hidden])").forEach(limite300);

    $$("nvWfBusca").addEventListener("input", e => { NUVEM.busca = e.target.value; desenharWorkflow(); });
    ["nvFiltroEtapa", "nvFiltroTipo", "nvFiltroVez"].forEach(id => $$(id).addEventListener("change", desenharWorkflow));
    NUVEM.modo = "quadro";
    window.__colsMax = 2;   /* campos em 2 colunas, como num registro do Salesforce */
    irPara("inicio");
  }
  /* ---------- registro em formato de CRM: abas por seção, uma seção por vez, resumo ao lado ---------- */
  const ICO3 = {
    ok: SV + '<path d="M20 6 9 17l-5-5"/></svg>',
    cad: SV + '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    ant: SV + '<path d="m15 18-6-6 6-6"/></svg>',
    prox: SV + '<path d="m9 18 6-6-6-6"/></svg>'
  };
  const nomeSec = fs => { const l = fs.querySelector(":scope > legend"); return l ? (l.childNodes[0] ? l.childNodes[0].textContent : l.textContent).trim().toUpperCase() : ""; };
  function secoesVisiveis(){
    /* a lista de ETAPAS do app diz quais seções valem para a análise e o estado de cada uma */
    const todas = [...document.querySelectorAll("#form > fieldset")];
    return [...document.querySelectorAll("#railList button[data-sec]")].filter(b => b.dataset.sec !== "send").map(b => {
      const t = (b.getAttribute("title") || "").trim().toUpperCase();
      const fs = todas.find(f => nomeSec(f) === t) || todas.find(f => t && nomeSec(f).startsWith(t));
      return fs ? { fs, nome: t, st: b.closest("li").className.trim() || "current" } : null;
    }).filter(Boolean);
  }
  function valoresSec(fs, inteiro){
    const out = [];
    fs.querySelectorAll(".f").forEach(f => {
      if(f.hidden || getComputedStyle(f).display === "none") return;
      let p = f.parentElement, oculto = false; while(p && p !== fs){ if(p.hidden || getComputedStyle(p).display === "none") { oculto = true; break; } p = p.parentElement; }
      if(oculto) return;
      const rot = (f.querySelector(":scope > span, :scope > .lbl") || {}).textContent || "";
      const marc = [...f.querySelectorAll("input[type=radio]:checked, input[type=checkbox]:checked")].map(i => { const l = f.querySelector(`label[for="${i.id}"]`); return l ? l.textContent.trim() : i.value; });
      let v = marc.join(", ");
      if(!v){
        const tot = f.querySelector(".total-box strong"), comp = f.querySelector(".computed"), c = f.querySelector("select, textarea, input:not([type=radio]):not([type=checkbox]):not([type=hidden])");
        if(tot) v = tot.textContent.trim(); else if(comp) v = comp.textContent.replace(/\s+/g, " ").trim();
        else if(c && c.tagName === "SELECT") v = c.value ? ((c.selectedOptions[0] || {}).textContent || c.value) : "";
        else if(c) v = (c.value || "").trim();
        if(c && v && c.closest(".money")) v = "R$ " + v;
        if(c && c.type === "date" && v){ const [a, m, d] = v.split("-"); v = `${d}/${m}/${a}`; }
      }
      if(rot.trim() && v) out.push([rot.replace("*", "").trim(), !inteiro && v.length > 60 ? v.slice(0, 58) + "…" : v]);
    });
    return out;
  }
  function montarAbas(rec, form){
    const abas = document.createElement("nav");
    abas.id = "nvAbas"; abas.className = "nv-sabas"; abas.setAttribute("role", "tablist"); abas.setAttribute("aria-label", "Seções da solicitação");
    rec.appendChild(abas);
    const nav = document.createElement("div");
    nav.id = "nvSecNav"; nav.className = "nv-secnav";
    nav.innerHTML = `<button type="button" class="nv-btn sec" id="nvSecAnt">${ICO3.ant}ANTERIOR</button><span id="nvSecPos"></span><button type="button" class="nv-btn" id="nvSecProx">PRÓXIMA${ICO3.prox}</button>`;
    const acoes = form.querySelector(".actions"); form.insertBefore(nav, $$("unlockHint") || acoes);
    const anx = document.createElement("div");
    anx.id = "nvAnxRec"; anx.className = "nv-bloco nv-cartao nv-anexos";
    anx.innerHTML = cabAnexos("ANEXOS", "nvAnxRecInp") + `<ul class="nv-anx-lista" id="nvAnxRecLista"></ul>`;
    form.insertBefore(anx, nav.nextSibling);
    zonaArquivos(anx, arqs => { NUVEM.pend.push(...arqs); desenharPendentes(); });
    desenharPendentes();
    const cb = $$("clearBtn"); if(cb) $$("confirmSim").addEventListener("click", () => { if(!NUVEM.pend.length) return; setTimeout(() => { if(!document.body.classList.contains("home") && !($$("cliente") || {}).value){ NUVEM.pend = []; desenharPendentes(); } }, 50); });
    let pend = 0;
    const agenda = () => { cancelAnimationFrame(pend); pend = requestAnimationFrame(sincronizarAbas); };
    new MutationObserver(agenda).observe($$("railList"), { childList: true, subtree: true, attributes: true });
    ["input", "change"].forEach(ev => form.addEventListener(ev, () => { clearTimeout(agenda.t); agenda.t = setTimeout(agenda, 120); }));
    new MutationObserver(() => { const home = document.body.classList.contains("home"); if(home !== agenda.home){ agenda.home = home; if(!home){ NUVEM.aba = null; agenda(); } } }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    abas.addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if(b && !b.disabled) irAba(+b.dataset.i); });
    $$("nvSecAnt").addEventListener("click", () => irAba(NUVEM.abaIdx - 1));
    $$("nvSecProx").addEventListener("click", () => {
      const L = secoesVisiveis(), i = NUVEM.abaIdx;
      if(i >= L.length - 1){ $$("nvRecEnviar").click(); return; }
      if(L[i + 1] && L[i + 1].st === "locked"){ A.notifica(`Complete "${L[i].nome.toLowerCase()}" para liberar a próxima seção.`, "warn"); marcarFaltantes(L[i].fs); return; }
      irAba(i + 1);
    });
    /* enviar: se faltar algo, abre a seção que precisa de atenção */
    $$("submitBtn").addEventListener("click", () => setTimeout(() => {
      const inv = document.querySelector("#form > fieldset .f.invalid"), L = secoesVisiveis();
      const alvo = inv ? L.findIndex(x => x.fs.contains(inv)) : L.findIndex(x => x.st !== "done");
      if(alvo >= 0 && (inv || $$("submitBtn").disabled)){ irAba(alvo); if(!inv) A.notifica(`Falta concluir "${L[alvo].nome.toLowerCase()}" para enviar.`, "warn"); }
    }, 60), true);
    sincronizarAbas();
  }
  /* campos de escrita livre: no máximo 300 caracteres, com contador */
  function limite300(t){
    if(!t || t.dataset.nvLim || t.hidden) return; t.dataset.nvLim = "1"; t.maxLength = 300;
    const c = document.createElement("small"); c.className = "nv-cont"; t.insertAdjacentElement("afterend", c);
    const upd = () => { c.textContent = `${t.value.length}/300`; c.classList.toggle("cheio", t.value.length >= 300); };   /* só limita a digitação: dados já salvos não são cortados */
    t.addEventListener("input", upd); t.addEventListener("focus", upd); upd(); (NUVEM.contadores = NUVEM.contadores || []).push(upd);
  }
  function marcarFaltantes(fs){
    const vazio = [...fs.querySelectorAll(".grid input:not([type=hidden]), .grid select, .grid textarea")].find(el => !el.disabled && el.getClientRects().length && !el.value);
    if(vazio) vazio.focus();
  }
  function irAba(i){
    const L = secoesVisiveis(); if(i < 0 || i >= L.length) return;
    NUVEM.aba = L[i].fs; sincronizarAbas();
    try{ A.render(); }catch(e){}   /* recalcula a grade da seção que acabou de aparecer */
    const r = $$("nvRec"); if(r && r.getBoundingClientRect().top < 0 || window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => { const c = [...L[i].fs.querySelectorAll(".grid input:not([type=hidden]), .grid textarea, .grid .csel-btn, .grid select")].find(el => !el.disabled && el.getClientRects().length && !(el.value || "").trim() && !(el.classList.contains("csel-btn") && !el.classList.contains("vazio"))); if(c) c.focus({ preventScroll: true }); }, 250);
  }
  function sincronizarAbas(){
    if(!$$("nvAbas") || document.body.classList.contains("home")) return;
    document.body.classList.add("nv-abas-on");
    (NUVEM.contadores || []).forEach(f => f());
    const L = secoesVisiveis(); if(!L.length) return;
    let i = L.findIndex(x => x.fs === NUVEM.aba);
    if(i < 0 || L[i].st === "locked"){ i = L.findIndex(x => x.st === "current"); if(i < 0) i = 0; NUVEM.aba = L[i].fs; }
    NUVEM.abaIdx = i;
    document.querySelectorAll("#form > fieldset").forEach(fs => fs.classList.toggle("nv-fora", fs !== NUVEM.aba));
    const feitas = L.filter(x => x.st === "done").length;
    $$("nvAbas").innerHTML = L.map((x, k) => `<button type="button" role="tab" data-i="${k}" aria-selected="${k === i}" class="nv-sab ${x.st}${k === i ? " on" : ""}${x.fs.classList.contains("conflict") ? " conf" : ""}"${x.st === "locked" ? " disabled" : ""}>
      <span class="nv-sab-ico">${x.st === "done" ? ICO3.ok : x.st === "locked" ? ICO3.cad : k + 1}</span><span>${escH(x.nome)}</span></button>`).join("");
    const on = $$("nvAbas").querySelector(".on"); if(on && on.scrollIntoView && $$("nvAbas").scrollWidth > $$("nvAbas").clientWidth) on.scrollIntoView({ block: "nearest", inline: "nearest" });
    const ult = i === L.length - 1, prox = $$("nvSecProx");
    $$("nvSecAnt").disabled = i === 0;
    $$("nvSecPos").textContent = `SEÇÃO ${i + 1} DE ${L.length}`;
    prox.innerHTML = ult ? `${ICO2.enviar}ENVIAR PARA ANÁLISE` : `PRÓXIMA${ICO3.prox}`;
    prox.classList.toggle("pronto", L[i].st === "done");
  }
  /* ---------- foto do usuário ---------- */
  const avatarHtml = (nome, url, cls = "") => url ? `<span class="nv-av nv-av-foto ${cls}"><img src="${escH(url)}" alt=""></span>` : `<span class="nv-av ${cls}">${escH(iniciais(nome || ""))}</span>`;
  function atualizarFotoTopo(){
    const b = $$("nvMeuPerfil"); if(!b) return; const p = NUVEM.perfil;
    b.querySelector(".nv-av").outerHTML = avatarHtml(p.nome, p.avatar_url);
    if(NUVEM.chOnline) NUVEM.chOnline.track({ id: p.id, nome: p.nome, avatar: p.avatar_url || null, desde: NUVEM.desde || new Date().toISOString() });
  }
  function reduzirFoto(arq){
    return new Promise((ok, falha) => {
      const img = new Image(), url = URL.createObjectURL(arq);
      img.onload = () => { const lado = Math.min(img.width, img.height), cv = document.createElement("canvas"); cv.width = cv.height = 256;
        cv.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
        URL.revokeObjectURL(url); cv.toBlob(b => b ? ok(b) : falha(new Error("não foi possível processar a imagem")), "image/jpeg", 0.88); };
      img.onerror = () => { URL.revokeObjectURL(url); falha(new Error("arquivo de imagem inválido")); };
      img.src = url;
    });
  }
  async function trocarFoto(arq){
    if(!/^image\/(png|jpe?g|webp)$/.test(arq.type)) return A.notifica("Use uma imagem PNG, JPG ou WEBP.", "warn");
    if(arq.size > 8 * 1024 * 1024) return A.notifica("A imagem passa de 8 MB.", "warn");
    try{
      const p = NUVEM.perfil, blob = await reduzirFoto(arq), caminho = `${p.id}/avatar-${Date.now()}.jpg`;
      const up = await sb.storage.from("avatares").upload(caminho, blob, { contentType: "image/jpeg", upsert: true });
      if(up.error) throw up.error;
      const url = sb.storage.from("avatares").getPublicUrl(caminho).data.publicUrl;
      const r = await sb.rpc("definir_avatar", { p_url: url }); if(r.error) throw r.error;
      const ant = p.avatar_url; p.avatar_url = url;
      if(ant){ const m = ant.match(/\/avatares\/(.+)$/); if(m) sb.storage.from("avatares").remove([decodeURIComponent(m[1].split("?")[0])]); }
      atualizarFotoTopo(); desenharPerfil(); A.notifica("Foto do perfil atualizada.", "ok");
    }catch(e){ A.notifica("Não foi possível trocar a foto: " + (e && e.message ? e.message : e), "err"); }
  }
  async function removerFoto(){
    const p = NUVEM.perfil, ant = p.avatar_url; if(!ant) return;
    const r = await sb.rpc("definir_avatar", { p_url: null }); if(r.error) return A.notifica("Não foi possível remover a foto: " + r.error.message, "err");
    const m = ant.match(/\/avatares\/(.+)$/); if(m) sb.storage.from("avatares").remove([decodeURIComponent(m[1].split("?")[0])]);
    p.avatar_url = null; atualizarFotoTopo(); desenharPerfil(); A.notifica("Foto do perfil removida.", "info");
  }
  /* ---------- perfil do usuário ---------- */
  function desenharPerfil(){
    const pg = $$("nvPerfil"); if(!pg) return; const p = NUVEM.perfil;
    const L = NUVEM.lista.filter(s => s.solicitante_id === p.id);
    const n = k => L.filter(s => (k === "and" ? !["aprovado", "recusado"].includes(s.status) : s.status === k)).length;
    pg.innerHTML = `<div class="nv-hl nv-perfil-hl">
        <div class="nv-hl-top"><div class="nv-perfil-foto">${avatarHtml(p.nome, p.avatar_url, "nv-av-xl")}<button type="button" class="nv-perfil-cam" id="nvFotoBt" aria-label="Alterar foto" data-tip="Alterar foto">${SF + SOLIDO.camera}</svg></button><input type="file" id="nvFotoArq" accept="image/png,image/jpeg,image/webp" hidden></div>
          <div class="nv-hl-tit"><small class="nv-trilha">PERFIL DO USUÁRIO</small><h1>${escH(p.nome.toUpperCase())}</h1></div><span class="nv-esp"></span>
          <div class="nv-cli-acoes">${p.avatar_url ? `<button type="button" class="nv-btn sec nv-btn-perigo" id="nvFotoRem">REMOVER FOTO</button>` : ""}</div></div>
        <dl class="nv-hl-campos"><div class="nv-hl-f"><dt>NOME</dt><dd>${escH(p.nome)}</dd></div><div class="nv-hl-f"><dt>E-MAIL CORPORATIVO</dt><dd>${escH(p.email || "—")}</dd></div><div class="nv-hl-f"><dt>SOLICITAÇÕES</dt><dd>${L.length}</dd></div><div class="nv-hl-f"><dt>EM ANDAMENTO</dt><dd>${n("and")}</dd></div><div class="nv-hl-f"><dt>APROVADO</dt><dd>${n("aprovado")}</dd></div><div class="nv-hl-f"><dt>REPROVADO</dt><dd>${n("recusado")}</dd></div></dl></div>
      <div class="nv-bloco nv-cartao"><div class="nv-card-h">${objIco(ICO.ticket, "wf")}<h3 class="nv-h3">MINHAS SOLICITAÇÕES (${L.length})</h3></div>
        <div class="nv-tabela-box nv-cli-sol"><table class="nv-tabela"><thead><tr><th><span class="nv-th-btn">PROTOCOLO</span></th><th><span class="nv-th-btn">CLIENTE</span></th><th><span class="nv-th-btn">SOLICITAÇÃO</span></th><th><span class="nv-th-btn">ETAPA</span></th><th><span class="nv-th-btn">SLA</span></th><th><span class="nv-th-btn">ABERTO EM</span></th><th><span class="nv-th-btn">ATUALIZADO</span></th></tr></thead>
        <tbody>${L.map(s => { const st = STATUS[s.status] || STATUS.analise; return `<tr data-id="${s.id}" tabindex="0"><td class="nv-td-num"><a href="#" tabindex="-1">${escH(numero(s))}</a></td><td>${escH(s.cliente || "—")}</td><td>${escH(tipoNome(s.tipo))}</td><td><span class="nv-st ${st.cls}">${st.txt}</span></td><td>${selo(s) || "—"}</td><td>${quando(s.criado_em)}</td><td>${quando(s.atualizado_em)}</td></tr>`; }).join("") || '<tr><td colspan="7" class="nv-vazio">Você ainda não abriu nenhuma solicitação.</td></tr>'}</tbody></table></div></div>`;
    const arq = $$("nvFotoArq"), abre = () => arq.click();
    $$("nvFotoBt").addEventListener("click", abre);
    arq.addEventListener("change", () => { const f = arq.files[0]; arq.value = ""; if(f) trocarFoto(f); });
    if($$("nvFotoRem")) $$("nvFotoRem").addEventListener("click", () => A.abrirConfirmacao({ tit: "REMOVER FOTO?", txt: "A sua foto do perfil será removida e voltarão a aparecer as suas iniciais.", onSim: removerFoto }));
    pg.querySelectorAll("tr[data-id]").forEach(tr => { const ab = e => { if(e) e.preventDefault(); abrirDetalhe(+tr.dataset.id); }; tr.addEventListener("click", ab); tr.addEventListener("keydown", e => { if(e.key === "Enter") ab(e); }); });
  }
  /* ---------- central de orientação: página de treinamento ---------- */
  function guiaConteudo(){
    const sup = ehSup();
    const cats = [
      { cat: "PRIMEIROS PASSOS", arts: [
        { id: "bem-vindo", tit: "BEM-VINDO AO AVELL FORMS", min: 2, resumo: "O que é o aplicativo, para que serve e o papel de cada pessoa.", secoes: [
          { t: "O QUE É", p: "O AVELL FORMS reúne as análises de substituição e de restituição do Pós-Vendas em um só lugar. Cada solicitação vira um ticket, que passa por etapas com prazo definido até ser aprovado ou reprovado. Tudo fica registrado: quem enviou, quem decidiu, quando e por quê." },
          { t: "QUEM FAZ O QUÊ", cab: ["PAPEL", "O QUE FAZ"], tabela: [
            ["SOLICITANTE", "Abre solicitações, acompanha os próprios tickets e faz as correções pedidas."],
            ["SUPERVISÃO", "Analisa os tickets, decide cada etapa e administra seriais, clientes e reportes."],
            ["GESTÃO", "Acompanha todos os tickets e indicadores, sem tomar decisões no fluxo."]] },
          { t: "COMO ESTE TREINAMENTO FUNCIONA", itens: [
            "Os artigos estão organizados em trilha: siga a ordem para conhecer o aplicativo do começo ao fim.",
            "Ao terminar um artigo, clique em MARCAR COMO CONCLUÍDO. O seu progresso fica salvo neste navegador.",
            "Você pode voltar a qualquer artigo pelo menu lateral ou pela busca da página inicial da central."] },
          { t: "SAÍDA AUTOMÁTICA", p: "Por segurança, depois de 15 minutos sem uso o app encerra a sua sessão. Um minuto antes aparece um aviso: clique em CONTINUAR CONECTADO para seguir trabalhando. O uso em qualquer aba aberta do app conta como atividade." },
          { nota: "A central de orientação fica sempre disponível no ícone de ajuda, no canto superior direito." }
        ] },
        { id: "navegacao", tit: "NAVEGAÇÃO E MENUS", min: 3, resumo: "Onde fica cada coisa: barra superior, menu principal e busca.", secoes: [
          { t: "BARRA SUPERIOR", cab: ["ITEM", "PARA QUE SERVE"], tabela: [
            ["SININHO", "Abre as notificações. O número vermelho indica quantas ainda não foram lidas."],
            ["SEU NOME", "Abre o seu perfil, com foto, dados e a lista das suas solicitações."],
            ["PESSOAS", "Mostra quem está usando o aplicativo neste momento."],
            ["AJUDA", "Abre esta central de orientação."],
            ["PORTA", "Encerra a sua sessão."]] },
          { t: "MENU PRINCIPAL", cab: ["ITEM", "PARA QUE SERVE"], tabela: [
            ["CASA", "Volta ao INÍCIO, com o resumo por etapa e os indicadores."],
            ["TÍQUETE", "Abre o WORKFLOW, com todos os tickets organizados por etapa."],
            ["CÓDIGO DE BARRAS", "Abre SERIAIS UTILIZADOS, o controle dos seriais das máquinas de depósito."],
            ["CARTÃO DE CONTATO", "Abre CLIENTES, a consulta da base e do histórico de cada cliente."],
            ["+ (À DIREITA)", "Abre uma nova solicitação."],
            ["BOLINHAS (À DIREITA)", "Reúnem as NOTAS DE ATUALIZAÇÃO e a CENTRAL DE REPORTES" + (sup ? ", além do TRÁFEGO." : ".")]] },
          { t: "ATALHO", p: "Pressione a tecla / em qualquer tela para ir direto para a pesquisa." },
          { nota: "O menu principal usa só ícones. Passe o mouse sobre cada um para ver o nome." },
          { t: "BUSCA", p: "O campo de pesquisa, no centro do menu, encontra tickets pelo protocolo ou pelo nome do cliente. Pressione Enter para ver o resultado no WORKFLOW." },
          { nota: "Um ponto vermelho nas bolinhas indica novidade: uma versão nova do aplicativo ou um reporte que precisa da sua atenção." }
        ] },
        { id: "inicio", tit: "PÁGINA INICIAL E INDICADORES", min: 2, resumo: "Como ler o resumo por etapa e os indicadores do INÍCIO.", secoes: [
          { t: "RESUMO POR ETAPA", p: "No topo do INÍCIO aparece a quantidade de tickets em cada etapa: aguardando análise, aguardando aprovação, aguardando correção, aprovado e reprovado. Clique em um dos cartões para abrir o WORKFLOW já filtrado naquela etapa." },
          { t: "INDICADORES", cab: ["INDICADOR", "O QUE MOSTRA"], tabela: [
            ["ABERTOS", "Tickets abertos por período. Use SEMANA, MÊS ou ANO para mudar a visão."],
            ["TAXA DE APROVAÇÃO", "Percentual de tickets aprovados entre os finalizados."],
            ["TAXA DE REPROVAÇÃO", "Percentual de tickets reprovados entre os finalizados."],
            ["TAXA DE CORREÇÃO", "Percentual de tickets que precisaram de correção."],
            ["SLA VENCIDO", "Tickets com o prazo da etapa atual vencido."],
            ["SLA TOTAL", "Tempo médio da abertura à finalização, somando todas as idas e voltas."]] }
        ] },
        { id: "perfil", tit: "O SEU PERFIL", min: 1, resumo: "Foto, dados de contato e a lista das suas solicitações.", secoes: [
          { t: "COMO ABRIR", p: "Clique no seu nome, no canto superior direito." },
          { t: "O QUE VOCÊ ENCONTRA", itens: [
            "Nome e e-mail corporativo.",
            "Totais de solicitações: em andamento, aprovadas e reprovadas.",
            "A lista MINHAS SOLICITAÇÕES, com a etapa e o prazo de cada ticket. Clique em uma linha para abrir o ticket."] },
          { t: "FOTO DO PERFIL", passos: [
            "Clique no ícone de câmera sobre a sua foto.",
            "Escolha uma imagem PNG, JPG ou WEBP. O aplicativo recorta e ajusta o tamanho automaticamente.",
            "Para voltar às iniciais, use REMOVER FOTO."] },
          { nota: "A sua foto aparece no topo do aplicativo e na lista de quem está online." }
        ] }
      ] },
      { cat: "SOLICITAÇÕES", arts: [
        { id: "criar", tit: "CRIAR UMA SOLICITAÇÃO", min: 4, resumo: "Passo a passo para abrir uma análise de substituição ou de restituição.", secoes: [
          { t: "PASSO A PASSO", passos: [
            "Clique no botão + do menu principal.",
            "Escolha o tipo de registro: ANÁLISE DE SUBSTITUIÇÃO ou ANÁLISE DE RESTITUIÇÃO.",
            "Preencha as seções na ordem da barra de etapas. Cada seção fica verde quando está completa, e a próxima é liberada.",
            "Informe o código do cliente: o nome é preenchido automaticamente pela base de clientes.",
            "Se precisar, inclua anexos no cartão ANEXOS, abaixo das seções.",
            "Clique no botão azul com o avião, no topo do registro, para enviar para análise."] },
          { t: "BOAS PRÁTICAS", itens: [
            "Os campos de texto livre aceitam até 300 caracteres. Seja objetivo e inclua o que for essencial para a análise.",
            "Confira o serial e o protocolo antes de enviar: eles identificam o caso em todo o fluxo.",
            "Se faltar alguma informação obrigatória, o aplicativo abre automaticamente a seção pendente."] },
          { t: "ANEXOS", cab: ["REGRA", "DETALHE"], tabela: [
            ["FORMATOS", "PDF ou PNG"],
            ["TAMANHO MÁXIMO", "10 MB por arquivo"],
            ["QUANDO INCLUIR", "Na abertura da solicitação ou depois, na aba ANEXOS do ticket"]] },
          { nota: "Assim que o ticket é enviado, ele aparece no WORKFLOW como AGUARDANDO ANÁLISE e o prazo começa a contar." }
        ] },
        { id: "workflow", tit: "ETAPAS E WORKFLOW", min: 3, resumo: "As etapas de um ticket e como acompanhar tudo pelo quadro.", secoes: [
          { t: "AS ETAPAS", cab: ["ETAPA", "QUEM ATUA"], tabela: [
            ["AGUARDANDO ANÁLISE", "Supervisão"],
            ["AGUARDANDO APROVAÇÃO", "Supervisão, com o retorno da aprovação por e-mail"],
            ["AGUARDANDO CORREÇÃO", "Solicitante"],
            ["APROVADO", "Ticket finalizado"],
            ["REPROVADO", "Ticket finalizado"]] },
          { t: "COMO USAR O QUADRO", itens: [
            "Cada coluna do WORKFLOW é uma etapa, e cada cartão é um ticket.",
            "O selo de SLA mostra até quando a etapa precisa ser concluída. Em vermelho, o prazo já venceu.",
            "Use a busca e os filtros de etapa e de tipo para encontrar um ticket.",
            "Marque SÓ OS QUE AGUARDAM A MINHA AÇÃO para ver apenas o que depende de você."] },
          { nota: "O número ao lado de WORKFLOW, no menu, indica quantos tickets aguardam a sua ação." }
        ] },
        { id: "ticket", tit: "A PÁGINA DO TICKET", min: 3, resumo: "Tudo o que você encontra ao abrir um ticket.", secoes: [
          { t: "CABEÇALHO", itens: [
            "Número do ticket, cliente, etapa atual e prazo.",
            "O número do protocolo é um link: ele abre o atendimento correspondente no Movidesk.",
            "A barra de etapas mostra em que ponto do fluxo o ticket está."] },
          { t: "ABAS", cab: ["ABA", "CONTEÚDO"], tabela: [
            ["DETALHES", "Todas as informações da solicitação, organizadas em seções."],
            ["REGISTRO (PDF)", "A visualização do registro, no mesmo formato do PDF."],
            ["HISTÓRICO", "Cada ação realizada, com o responsável, a data e o motivo."],
            ["ANEXOS", "Os arquivos do ticket. Aqui também é possível incluir novos."]] },
          { t: "PDF", p: "Use o ícone de PDF, no topo do ticket, para baixar o registro completo da solicitação, com histórico e lista de anexos." }
        ] },
        { id: "corrigir", tit: "CORRIGIR UM TICKET", min: 2, resumo: "O que fazer quando a supervisão pede uma correção.", secoes: [
          { t: "QUANDO ACONTECE", p: "Se faltar alguma informação ou houver algo a ajustar, a supervisão envia o ticket para AGUARDANDO CORREÇÃO, sempre com o motivo. Você recebe uma notificação com aviso sonoro." },
          { t: "COMO CORRIGIR", passos: [
            "Abra o ticket pela notificação ou pelo WORKFLOW.",
            "Leia o motivo no cartão CORREÇÃO PEDIDA.",
            "Clique em CORRIGIR E REENVIAR.",
            "Faça os ajustes e envie novamente."] },
          { t: "DEPOIS DO REENVIO", itens: [
            "O ticket volta para AGUARDANDO ANÁLISE, com o prazo contando do zero.",
            "A correção fica registrada no histórico do ticket."] },
          { nota: "A etapa de correção tem prazo de 1 dia útil. Corrija assim que receber o aviso." }
        ] },
        { id: "sla", tit: "PRAZOS (SLA)", min: 2, resumo: "O prazo de cada etapa e as regras de contagem.", secoes: [
          { t: "PRAZOS POR ETAPA", cab: ["ETAPA", "PRAZO"], tabela: [
            ["AGUARDANDO ANÁLISE", "2 dias úteis"],
            ["AGUARDANDO APROVAÇÃO", "2 dias úteis"],
            ["AGUARDANDO CORREÇÃO", "1 dia útil"]] },
          { t: "REGRAS", itens: [
            "Sábados, domingos e feriados nacionais não contam.",
            "Cada vez que o ticket entra em uma etapa, o prazo dela começa do zero.",
            "O selo de SLA mostra a data e a hora limite. Em vermelho, o prazo já venceu."] },
          { nota: "No INÍCIO, o indicador SLA TOTAL mostra o tempo médio da abertura à finalização, somando todas as idas e voltas." }
        ] }
      ] },
      { cat: "CONTROLES", arts: [
        { id: "seriais", tit: "SERIAIS E MÁQUINAS DE DEPÓSITO", min: 2, resumo: "Como o aplicativo evita que o mesmo serial seja usado duas vezes.", secoes: [
          { t: "ESTOQUES CONTROLADOS", itens: ["MAI-PRE e MAI-OUT.", "JOI-PRE, JOI-OUT e JOI-AGT."] },
          { t: "COMO FUNCIONA", passos: [
            "Ao enviar uma substituição com máquina de um desses estoques, o serial é registrado junto com o ticket e o solicitante.",
            "Enquanto estiver EM USO, o serial não pode ser usado em outro ticket: o envio é bloqueado e o aplicativo informa onde ele está.",
            "Se o caso não seguir adiante (por exemplo, o cliente desistiu), a supervisão marca o serial como DISPONÍVEL e ele pode ser usado novamente."] },
          { nota: "A lista completa, com busca e filtros por situação e estoque, fica na aba SERIAIS UTILIZADOS." }
        ] },
        { id: "clientes", tit: "CLIENTES", min: 2, resumo: "Consulta da base e histórico de solicitações de cada cliente.", secoes: [
          { t: "CONSULTAR", itens: [
            "Na aba CLIENTES, busque pelo código ou pelo nome do cliente.",
            "Ao abrir uma solicitação, informe o código do cliente e o nome é preenchido automaticamente."] },
          { t: "PERFIL DO CLIENTE", itens: [
            "Mostra todas as solicitações já feitas para o cliente, com etapa e datas.",
            "Os botões NOVA SUBSTITUIÇÃO e NOVA RESTITUIÇÃO abrem uma solicitação com o cliente já preenchido."] },
          { nota: "A base é atualizada pela supervisão a cada 15 dias. A atualização nunca apaga o histórico." }
        ] }
      ] },
      { cat: "COMUNICAÇÃO", arts: [
        { id: "notificacoes", tit: "NOTIFICAÇÕES", min: 2, resumo: "Como acompanhar os avisos do aplicativo.", secoes: [
          { t: "NO APLICATIVO", itens: [
            "O sininho reúne os avisos sobre os seus tickets e reportes, com título, mensagem e data.",
            "Os avisos não lidos ficam destacados. Clique em um aviso para abrir o ticket ou o reporte relacionado.",
            "Use MARCAR TUDO COMO LIDO quando terminar de conferir.", "Para limpar a lista, use o X ao lado de cada aviso ou, no rodapé do painel, EXCLUIR LIDAS e EXCLUIR TODAS."] },
          { t: "AVISO SONORO E DO NAVEGADOR", itens: [
            "Quando um ticket chega para você, o aplicativo emite um aviso sonoro.",
            "Permita as notificações do navegador para ser avisado mesmo com o aplicativo em outra aba."] }
        ] },
        { id: "reportes", tit: "CENTRAL DE REPORTES", min: 2, resumo: "Como enviar uma sugestão de melhoria ou relatar um incidente.", secoes: [
          { t: "COMO REPORTAR", passos: [
            "Nas bolinhas do menu, abra CENTRAL DE REPORTES.",
            "Clique em NOVO REPORTE.",
            "Escolha SUGESTÃO DE MELHORIA ou INCIDENTE e descreva em até 200 caracteres.",
            "Em incidentes, inclua um anexo em PDF ou PNG como evidência.",
            "Clique em ENVIAR REPORTE."] },
          { t: "STATUS", cab: ["STATUS", "SIGNIFICADO"], tabela: [
            ["AGUARDANDO ANÁLISE", "O reporte foi recebido e aguarda a supervisão."],
            ["RESPONDIDO", "A supervisão respondeu. Você recebe uma notificação."]] },
          { nota: "Reportes respondidos não podem ser reabertos. Se precisar, abra um novo. Os reportes não fazem parte do workflow de solicitações." }
        ] }
      ] }
    ];
    if(sup) cats.push({ cat: "SUPERVISÃO", arts: [
      { id: "decidir", tit: "ANALISAR E DECIDIR", min: 3, resumo: "As decisões de cada etapa e o que acontece em cada uma.", secoes: [
        { t: "EM AGUARDANDO ANÁLISE", cab: ["DECISÃO", "RESULTADO"], tabela: [
          ["ENCAMINHAR PARA APROVAÇÃO", "O ticket vai para aguardando aprovação e o PDF é baixado para envio por e-mail."],
          ["ENVIAR PARA CORREÇÃO", "O ticket volta ao solicitante, que é notificado."],
          ["REPROVAR", "O ticket é finalizado como reprovado."]] },
        { t: "EM AGUARDANDO APROVAÇÃO", cab: ["DECISÃO", "RESULTADO"], tabela: [
          ["APROVADO", "O ticket é finalizado como aprovado."],
          ["REPROVADO", "O ticket é finalizado como reprovado."]] },
        { t: "REGRAS", itens: [
          "Toda decisão exige um motivo, exceto a aprovação final.",
          "O botão de excluir ticket, ao lado do PDF, é exclusivo da supervisão. A exclusão não pode ser desfeita."] }
      ] },
      { id: "administrar", tit: "ADMINISTRAÇÃO", min: 3, resumo: "Seriais, base de clientes, reportes e tráfego.", secoes: [
        { t: "SERIAIS", p: "Em SERIAIS UTILIZADOS, use MARCAR DISPONÍVEL para liberar um serial de um caso que não seguiu, ou MARCAR EM USO para bloqueá-lo novamente." },
        { t: "BASE DE CLIENTES", passos: [
          "Exporte a planilha de clientes com as colunas CardCode e CardName na primeira aba.",
          "Na aba CLIENTES, clique em ATUALIZAR BASE e escolha o arquivo.",
          "Repita a cada 15 dias. O aplicativo lembra você quando a base estiver desatualizada."] },
        { t: "REPORTES", itens: [
          "Os reportes de todos os usuários chegam para você, com notificação e aviso sonoro.",
          "Abra o reporte, escreva a resposta (até 300 caracteres) e clique em RESPONDER. Quem reportou é notificado.",
          "Depois de respondido, o reporte não pode ser reaberto nem alterado.", "Para remover um reporte, abra-o e use EXCLUIR. A exclusão apaga também o anexo e não pode ser desfeita."] },
        { t: "INTEGRAÇÃO MOVIDESK", itens: ["A cada registro e decisão, o AVELL FORMS inclui uma ação interna no ticket do Movidesk com o mesmo protocolo, assinada pelo agente AVELL FORMS.", "Nas bolinhas, INTEGRAÇÃO MOVIDESK mostra a situação, as últimas ações enviadas e os erros, com a opção de reenviar.", "No modo teste, só as solicitações registradas por você geram ações. Use ATIVAR PARA TODOS depois de conferir o ticket de teste."] },
        { t: "TRÁFEGO", p: "Nas bolinhas, TRÁFEGO mostra quem mais usa o aplicativo: visitas, tempo de uso ativo, dias ativos e tickets enviados, nos últimos 7, 30 ou 90 dias." }
      ] }
    ] });
    return cats;
  }
  const guiaChave = () => "nv-guia2-" + (NUVEM.perfil ? NUVEM.perfil.id : "");
  const guiaFeitos = () => { try{ return JSON.parse(localStorage.getItem(guiaChave()) || "{}"); }catch(e){ return {}; } };
  function abrirGuia(artigo){ NUVEM.guiaArt = artigo || ""; if(NUVEM.tela === "guia") desenharGuia(); else irPara("guia"); }
  function desenharGuia(){
    const pg = $$("nvGuiaPg"); if(!pg) return;
    const cats = guiaConteudo(), todos = cats.flatMap(c => c.arts.map(a => Object.assign({ cat: c.cat }, a))), feitos = guiaFeitos();
    const nFeitos = todos.filter(a => feitos[a.id]).length, pct = Math.round(nFeitos / todos.length * 100);
    const a = todos.find(x => x.id === NUVEM.guiaArt);
    const icoArt = x => `<span class="nv-gp-ico${feitos[x.id] ? " ok" : ""}">${SF + SOLIDO[feitos[x.id] ? "ok" : "artigo"]}</svg></span>`;
    const cab = cabPg(SF + SOLIDO.guia + "</svg>", "guia", "AVELL FORMS", "CENTRAL DE ORIENTAÇÃO");
    if(!a){
      const prox = todos.find(x => !feitos[x.id]) || todos[0];
      pg.innerHTML = `${cab}
        <div class="nv-gp-hero nv-cartao"><div class="nv-gp-hero-txt"><small>TRILHA DE TREINAMENTO</small><h2>COMEÇAR A USAR O AVELL FORMS</h2>
          <p>${todos.length} artigos curtos, do primeiro acesso às rotinas do dia a dia. Siga a ordem para aproveitar melhor.</p>
          <div class="nv-gp-prog"><i style="width:${pct}%"></i></div><span class="nv-gp-prog-t">${nFeitos} DE ${todos.length} ARTIGOS CONCLUÍDOS · ${pct}%</span></div>
          <button type="button" class="nv-btn" data-art="${prox.id}">${nFeitos === 0 ? "COMEÇAR" : nFeitos === todos.length ? "REVER DO INÍCIO" : "CONTINUAR"}</button></div>
        <label class="nv-busca nv-gp-busca">${ICO.busca}<input type="search" id="nvGpBusca" placeholder="Buscar artigo"></label>
        ${cats.map(c => `<section class="nv-gp-cat"><h3>${c.cat}</h3><div class="nv-gp-grade">${c.arts.map(x => `<button type="button" class="nv-gp-card nv-cartao" data-art="${x.id}" data-busca="${escH((x.tit + " " + x.resumo).toLowerCase())}">
          ${icoArt(x)}<span class="nv-gp-card-t"><b>${x.tit}</b><span>${x.resumo}</span><small>${feitos[x.id] ? "CONCLUÍDO" : x.min + " MIN DE LEITURA"}</small></span></button>`).join("")}</div></section>`).join("")}
        <p class="nv-vazio nv-gp-nada" hidden>Nenhum artigo encontrado.</p>`;
      const bz = $$("nvGpBusca");
      bz.addEventListener("input", () => { const q = bz.value.trim().toLowerCase(); let n = 0;
        pg.querySelectorAll(".nv-gp-card").forEach(c => { const ok = !q || c.dataset.busca.includes(q); c.hidden = !ok; if(ok) n++; });
        pg.querySelectorAll(".nv-gp-cat").forEach(s => { s.hidden = ![...s.querySelectorAll(".nv-gp-card")].some(c => !c.hidden); });
        pg.querySelector(".nv-gp-nada").hidden = !!n; });
    } else {
      const i = todos.indexOf(a), ant = todos[i - 1], prox = todos[i + 1], ok = !!feitos[a.id];
      const corpo = a.secoes.map(sc => sc.nota
        ? `<div class="nv-guia-nota">${SF + SOLIDO.ajuda}</svg><p>${escH(sc.nota)}</p></div>`
        : `<section class="nv-gp-sec"><h4>${sc.t}</h4>${sc.p ? `<p>${escH(sc.p)}</p>`
          : sc.tabela ? `<table class="nv-gp-tab"><thead><tr>${sc.cab.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${sc.tabela.map(([k, v]) => `<tr><th scope="row">${escH(k)}</th><td>${escH(v)}</td></tr>`).join("")}</tbody></table>`
          : sc.passos ? `<ol class="nv-gp-passos">${sc.passos.map(x => `<li>${escH(x)}</li>`).join("")}</ol>`
          : `<ul class="nv-gp-lista">${sc.itens.map(x => `<li>${escH(x)}</li>`).join("")}</ul>`}</section>`).join("");
      pg.innerHTML = `${cab}
        <div class="nv-gp-art">
          <nav class="nv-gp-menu nv-cartao" aria-label="Artigos"><div class="nv-gp-menu-prog"><small>${nFeitos} DE ${todos.length} CONCLUÍDOS</small><div class="nv-gp-prog"><i style="width:${pct}%"></i></div></div>
            <button type="button" class="nv-gp-voltar" data-art="">${SF + SOLIDO.casa2}</svg>TODOS OS ARTIGOS</button>
            ${cats.map(c => `<h5>${c.cat}</h5>${c.arts.map(x => `<button type="button" data-art="${x.id}" class="${x.id === a.id ? "on" : ""}${feitos[x.id] ? " ok" : ""}">${feitos[x.id] ? SF + SOLIDO.ok + "</svg>" : "<i></i>"}<span>${x.tit}</span></button>`).join("")}`).join("")}</nav>
          <article class="nv-gp-conteudo nv-cartao">
            <small class="nv-gp-trilha">${a.cat} · ARTIGO ${i + 1} DE ${todos.length} · ${a.min} MIN DE LEITURA</small>
            <h2>${a.tit}</h2><p class="nv-gp-lead">${escH(a.resumo)}</p>
            <div class="nv-gp-corpo">${corpo}</div>
            <footer class="nv-gp-rod">
              <button type="button" class="nv-btn ${ok ? "sec" : ""} nv-btn-ico" id="nvGpFeito">${ok ? SF + SOLIDO.ok + "</svg>CONCLUÍDO" : "MARCAR COMO CONCLUÍDO"}</button>
              <span class="nv-esp"></span>
              ${ant ? `<button type="button" class="nv-btn sec" data-art="${ant.id}">ANTERIOR</button>` : ""}
              ${prox ? `<button type="button" class="nv-btn sec" data-art="${prox.id}">PRÓXIMO</button>` : `<button type="button" class="nv-btn sec" data-art="">TODOS OS ARTIGOS</button>`}
            </footer>
          </article></div>`;
      $$("nvGpFeito").addEventListener("click", () => {
        const f = guiaFeitos(); if(f[a.id]) delete f[a.id]; else f[a.id] = 1; localStorage.setItem(guiaChave(), JSON.stringify(f));
        if(f[a.id] && prox){ NUVEM.guiaArt = prox.id; A.notifica(`Artigo ${a.tit} concluído.`, "ok"); }
        desenharGuia(); window.scrollTo(0, 0);
      });
    }
    pg.querySelectorAll("[data-art]").forEach(b => b.addEventListener("click", () => { NUVEM.guiaArt = b.dataset.art; desenharGuia(); window.scrollTo(0, 0); }));
  }
  /* ---------- quem está online (presença em tempo real) ---------- */
  function presenca(){
    const p = NUVEM.perfil;
    const ch = sb.channel("avell-forms-online", { config: { presence: { key: p.id } } });
    ch.on("presence", { event: "sync" }, () => { NUVEM.online = ch.presenceState(); desenharOnline(); })
      .subscribe(async st => { if(st === "SUBSCRIBED") await ch.track({ id: p.id, nome: p.nome, avatar: p.avatar_url || null, desde: NUVEM.desde || (NUVEM.desde = new Date().toISOString()) }); });
    NUVEM.chOnline = ch;
  }
  function desenharOnline(){
    const st = NUVEM.online || {}, eu = NUVEM.perfil && NUVEM.perfil.id;
    const L = Object.values(st).map(v => v && v[0]).filter(Boolean).sort((a, b) => (a.id === eu ? -1 : b.id === eu ? 1 : a.nome.localeCompare(b.nome, "pt-BR")));
    const n = $$("nvOnlineN"); if(n){ n.hidden = !L.length; n.textContent = L.length; }
    const pop = $$("nvOnlinePop"); if(!pop || pop.hidden) return;
    pop.innerHTML = `<div class="nv-on-cab"><b>ONLINE AGORA</b><span>${L.length}</span></div><ul>${L.map(u => `<li>${avatarHtml(u.nome, u.avatar)}<span><b>${escH(u.nome.toUpperCase())}${u.id === eu ? " (VOCÊ)" : ""}</b><small>Desde ${new Date(u.desde).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</small></span><i class="nv-on-dot"></i></li>`).join("") || '<li class="nv-anx-vazio">Ninguém online.</li>'}</ul>`;
  }
  /* ---------- uso do app (para o TRÁFEGO): visita ao abrir + minutos de uso ativo ---------- */
  /* ---------- sessão: sai sozinho após 15 minutos sem uso (aviso no último minuto) ---------- */
  const INATIVO_MS = 15 * 60000, AVISO_MS = 60000, ULT_K = "nv-ultimo-uso";
  function vigiarInatividade(){
    if(vigiarInatividade.ok) return; vigiarInatividade.ok = true;
    let ultimo = Date.now(), avisando = false;
    const marcar = () => { if(avisando) return; ultimo = Date.now(); try{ localStorage.setItem(ULT_K, String(ultimo)); }catch(e){} };
    ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "wheel"].forEach(ev => document.addEventListener(ev, marcar, { passive: true, capture: true }));
    window.addEventListener("storage", e => { if(e.key === ULT_K && +e.newValue > ultimo){ ultimo = +e.newValue; if(avisando) fecharAviso(); } });   /* uso em outra aba conta */
    marcar();
    let m = null;
    const fecharAviso = () => { avisando = false; if(m){ m.hidden = true; document.body.classList.remove("nv-modal-on"); } };
    const abrirAviso = () => {
      avisando = true;
      if(!m){
        m = document.createElement("div"); m.className = "nv-modal-fundo nv-inativo"; document.body.appendChild(m);
        m.innerHTML = `<section class="nv-modal" role="alertdialog" aria-modal="true" aria-labelledby="nvInatTit" aria-describedby="nvInatTxt">
          <header class="nv-modal-h"><h2 id="nvInatTit">SUA SESSÃO VAI EXPIRAR</h2></header>
          <div class="nv-modal-c nv-inat-c"><div class="nv-inat-ico">${SF + SOLIDO.relogio}</svg></div><p id="nvInatTxt">Por segurança, você será desconectado em <b id="nvInatSeg">60</b> segundos por falta de uso.</p></div>
          <footer class="nv-modal-f"><button type="button" class="nv-btn sec" id="nvInatSair">SAIR AGORA</button><button type="button" class="nv-btn" id="nvInatFicar">CONTINUAR CONECTADO</button></footer></section>`;
        $$("nvInatFicar").addEventListener("click", () => { fecharAviso(); marcar(); });
        $$("nvInatSair").addEventListener("click", () => sairPorInatividade());
      }
      m.hidden = false; document.body.classList.add("nv-modal-on"); $$("nvInatFicar").focus();
    };
    async function sairPorInatividade(){
      fecharAviso(); clearInterval(t);
      try{ localStorage.setItem("nv-saiu-inativo", "1"); }catch(e){}
      await sb.auth.signOut();
    }
    const t = setInterval(() => {
      try{ const o = +localStorage.getItem(ULT_K); if(o > ultimo) ultimo = o; }catch(e){}
      const ocioso = Date.now() - ultimo;
      if(ocioso >= INATIVO_MS) return sairPorInatividade();
      if(ocioso >= INATIVO_MS - AVISO_MS){ if(!avisando) abrirAviso(); const sg = $$("nvInatSeg"); if(sg) sg.textContent = Math.max(0, Math.ceil((INATIVO_MS - ocioso) / 1000)); }
      else if(avisando) fecharAviso();
    }, 1000);
  }
  NUVEM.inatividade = { INATIVO_MS };

  function medirUso(){
    sb.rpc("registrar_acesso", { p_visita: true, p_minutos: 0 });
    let ultimo = Date.now(), acum = 0;
    ["mousemove", "keydown", "click", "scroll", "touchstart"].forEach(ev => document.addEventListener(ev, () => { ultimo = Date.now(); }, { passive: true }));
    const enviar = () => { if(acum > 0){ const m = Math.min(acum, 10); acum -= m; sb.rpc("registrar_acesso", { p_visita: false, p_minutos: m }); } };
    setInterval(() => { if(document.visibilityState === "visible" && Date.now() - ultimo < 5 * 60000) acum++; if(acum >= 5) enviar(); }, 60000);
    document.addEventListener("visibilitychange", () => { if(document.visibilityState === "hidden") enviar(); });
  }
  async function desenharTrafego(){
    const dias = NUVEM.trafDias || 30, corpo = $$("nvTrafCorpo"); if(!corpo) return;
    const desde = new Date(); desde.setHours(0, 0, 0, 0); desde.setDate(desde.getDate() - (dias - 1));
    const dStr = desde.toISOString().slice(0, 10);
    const [ra, re] = await Promise.all([sb.from("acessos_diarios").select("*").order("dia", { ascending: false }).limit(5000), sb.from("eventos").select("autor_id,autor_nome,acao,criado_em").order("criado_em", { ascending: false }).limit(5000)]);
    if(ra.error){ corpo.innerHTML = `<p class="nv-vazio">Não foi possível carregar o tráfego: ${escH(ra.error.message)}</p>`; return; }
    const U = {};
    (ra.data || []).filter(r => r.dia >= dStr).forEach(r => { const u = U[r.usuario_id] = U[r.usuario_id] || { nome: r.nome, dias: 0, visitas: 0, min: 0, ult: r.ultimo, env: 0 };
      u.dias++; u.visitas += r.visitas; u.min += r.minutos; if(r.ultimo > u.ult) u.ult = r.ultimo; });
    (re.data || []).filter(e => new Date(e.criado_em) >= desde && (e.acao === "enviado" || e.acao === "reenviado")).forEach(e => { const u = U[e.autor_id] = U[e.autor_id] || { nome: e.autor_nome, dias: 0, visitas: 0, min: 0, ult: null, env: 0 }; u.env++; });
    const L = Object.values(U).sort((a, b) => b.min - a.min || b.visitas - a.visitas), max = Math.max(1, ...L.map(u => u.min));
    const tot = L.reduce((a, u) => a + u.min, 0), vis = L.reduce((a, u) => a + u.visitas, 0);
    const hm = m => m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`;
    corpo.innerHTML = `<div class="nv-traf-kpis"><div><b>${L.filter(u => u.visitas).length}</b><span>USUÁRIOS ATIVOS</span></div><div><b>${vis}</b><span>VISITAS</span></div><div><b>${hm(tot)}</b><span>TEMPO DE USO ATIVO</span></div></div>
      <div class="nv-tabela-box"><table class="nv-tabela nv-traf-tab"><thead><tr><th><span class="nv-th-btn">#</span></th><th><span class="nv-th-btn">USUÁRIO</span></th><th><span class="nv-th-btn">TEMPO ATIVO</span></th><th><span class="nv-th-btn">VISITAS</span></th><th><span class="nv-th-btn">DIAS ATIVOS</span></th><th><span class="nv-th-btn">TICKETS ENVIADOS</span></th><th><span class="nv-th-btn">ÚLTIMO ACESSO</span></th></tr></thead>
      <tbody>${L.map((u, i) => `<tr><td class="nv-td-n">${i + 1}</td><td><b>${escH((u.nome || "—").toUpperCase())}</b></td><td><div class="nv-traf-bar"><i style="width:${Math.round(u.min / max * 100)}%"></i><span>${hm(u.min)}</span></div></td><td>${u.visitas}</td><td>${u.dias}</td><td>${u.env}</td><td>${u.ult ? quando(u.ult) : "—"}</td></tr>`).join("") || '<tr><td colspan="7" class="nv-vazio">Sem registros no período.</td></tr>'}</tbody></table></div>
      <p class="nv-dica">Quem mais usa o app: visitas, tempo de uso ativo e tickets enviados. Tempo ativo: minutos com o app aberto na tela e com uso (mouse ou teclado) nos últimos 5 minutos.</p>`;
  }
  /* ---------- central de reportes (fora do workflow) ---------- */
  const REP_TIPO = { melhoria: "SUGESTÃO DE MELHORIA", incidente: "INCIDENTE" };
  const REP_ST = { analise: ["AGUARDANDO ANÁLISE", "st-env"], respondido: ["RESPONDIDO", "st-apr"] };
  const repNum = r => "REP-" + String(r.id).padStart(4, "0");
  async function carregarReportes(avisar){
    const { data, error } = await sb.from("reportes").select("*").order("criado_em", { ascending: false }).limit(1000);
    if(error){ if($$("nvRepTab")) $$("nvRepTab").innerHTML = `<tr><td colspan="6" class="nv-vazio">Não foi possível carregar os reportes: ${escH(error.message)}</td></tr>`; return; }
    const L = data || [], eu = NUVEM.perfil.id, antes = NUVEM.repMapa;
    NUVEM.reportes = L; NUVEM.repMapa = Object.fromEntries(L.map(r => [r.id, r.status]));
    if(antes && avisar){
      L.forEach(r => {
        if(!(r.id in antes) && ehSup() && r.autor_id !== eu){ const m = `Novo reporte ${repNum(r)} de ${r.autor_nome}: ${REP_TIPO[r.tipo].toLowerCase()}.`; A.notifica(m, r.tipo === "incidente" ? "warn" : "info"); alertarChegada(m); }
        if(antes[r.id] === "analise" && r.status === "respondido" && r.autor_id === eu && r.respondido_por !== NUVEM.perfil.nome){ const m = `O seu reporte ${repNum(r)} foi respondido.`; A.notifica(m, "ok"); alertarChegada(m); }
      });
    } else if(!antes){   /* ao entrar no app */
      const pend = L.filter(r => r.status === "analise").length, novas = L.filter(r => r.autor_id === eu && r.status === "respondido" && !r.visto_autor).length;
      if(ehSup() && pend) A.notifica(`${pend} ${pend === 1 ? "reporte aguarda" : "reportes aguardam"} análise na central de reportes.`, "info");
      if(novas) A.notifica(`${novas === 1 ? "Um reporte seu foi respondido" : novas + " reportes seus foram respondidos"}. Veja na central de reportes.`, "ok");
    }
    sincRepDot();
    if(NUVEM.tela === "reportes"){
      desenharReportes();
      if(L.some(r => r.autor_id === eu && !r.visto_autor)){ await sb.rpc("marcar_reportes_vistos"); L.forEach(r => { if(r.autor_id === eu) r.visto_autor = true; }); sincRepDot(); }
    }
    const ab = $$("nvRepDet"); if(ab && !ab.hidden && ab.dataset.id && !document.querySelector("#nvRepResp:focus") && !($$("nvRepResp") && $$("nvRepResp").value)) abrirReporte(+ab.dataset.id);
  }
  function sincRepDot(){
    const L = NUVEM.reportes || [], eu = NUVEM.perfil && NUVEM.perfil.id;
    const n = ehSup() ? L.filter(r => r.status === "analise").length : L.filter(r => r.autor_id === eu && !r.visto_autor).length;
    const c = $$("nvRepN"); if(c){ c.hidden = !n; c.textContent = n > 9 ? "9+" : n; }
    NUVEM.repPend = n; sincNotasDot();
  }
  function desenharReportes(){
    const tb = $$("nvRepTab"); if(!tb) return; sincMenus();
    const q = ($$("nvRepBusca").value || "").toLowerCase(), st = $$("nvRepSt").value, tp = $$("nvRepTipo").value, T = NUVEM.reportes || [];
    const L = T.filter(r => (!q || [r.descricao, r.autor_nome, repNum(r)].join(" ").toLowerCase().includes(q)) && (!st || r.status === st) && (!tp || r.tipo === tp));
    const pend = T.filter(r => r.status === "analise").length;
    $$("nvRepMeta").textContent = `${L.length} ${L.length === 1 ? "REPORTE" : "REPORTES"} · ${pend} AGUARDANDO ANÁLISE · ${T.length - pend} ${T.length - pend === 1 ? "RESPONDIDO" : "RESPONDIDOS"}`;
    tb.innerHTML = L.length ? L.map(r => `<tr data-id="${r.id}" tabindex="0" class="${r.autor_id === NUVEM.perfil.id && !r.visto_autor ? "nv-rep-novo" : ""}">
        <td class="nv-td-num"><a href="#" tabindex="-1">${repNum(r)}</a></td><td>${escH((r.autor_nome || "—").toUpperCase())}</td><td>${quando(r.criado_em)}</td>
        <td><span class="nv-rep-tipo ${r.tipo}">${REP_TIPO[r.tipo]}</span></td>
        <td>${r.anexo_caminho ? `<span class="nv-rep-clipe" data-tip="${escH(r.anexo_nome || "Anexo")}">${SF + SOLIDO.clipe}</svg></span>` : "—"}</td>
        <td><span class="nv-st ${REP_ST[r.status][1]}">${REP_ST[r.status][0]}</span></td></tr>`).join("")
      : `<tr><td colspan="6" class="nv-vazio">${T.length ? "Nenhum reporte encontrado." : "Nenhum reporte ainda. Use NOVO REPORTE para enviar uma sugestão de melhoria ou um incidente."}</td></tr>`;
    tb.querySelectorAll("tr[data-id]").forEach(tr => { const ab = e => { if(e) e.preventDefault(); abrirReporte(+tr.dataset.id); }; tr.addEventListener("click", ab); tr.addEventListener("keydown", e => { if(e.key === "Enter") ab(e); }); });
  }
  function modalRep(id){
    let m = $$(id);
    if(!m){
      m = document.createElement("div"); m.id = id; m.className = "nv-modal-fundo"; m.hidden = true; document.body.appendChild(m);
      const fecha = () => { m.hidden = true; m.dataset.id = ""; document.body.classList.remove("nv-modal-on"); };
      m.addEventListener("click", e => { if(e.target === m || e.target.closest("[data-fechar]")) fecha(); });
      document.addEventListener("keydown", e => { if(e.key === "Escape" && !m.hidden) fecha(); });
      m.fecha = fecha;
    }
    return m;
  }
  function novoReporte(){
    const m = modalRep("nvRepForm"); let tipo = "", arq = null;
    m.innerHTML = `<section class="nv-modal" role="dialog" aria-modal="true" aria-labelledby="nvRepFTit">
      <header class="nv-modal-h"><button type="button" class="nv-ico nv-ico-box nv-modal-x" data-fechar aria-label="Fechar">${SF + SOLIDO.fechar}</svg></button><h2 id="nvRepFTit">NOVO REPORTE</h2></header>
      <div class="nv-modal-c nv-rep-form">
        <div class="nv-rep-campo"><span class="nv-rep-rot"><abbr title="obrigatório">*</abbr>TIPO DE REPORTE</span>
          <div class="nv-rep-tipos" role="radiogroup">${Object.entries(REP_TIPO).map(([k, t]) => `<button type="button" role="radio" aria-checked="false" data-t="${k}">${SF + SOLIDO[k === "incidente" ? "alerta" : "guia"]}</svg><span>${t}</span></button>`).join("")}</div></div>
        <label class="nv-rep-campo"><span class="nv-rep-rot"><abbr title="obrigatório">*</abbr>DESCRIÇÃO</span><textarea id="nvRepDesc" maxlength="200" rows="4"></textarea><small class="nv-cont" id="nvRepCont">0/200</small></label>
        <div class="nv-rep-campo" id="nvRepAnxCampo" hidden><span class="nv-rep-rot">ANEXO</span>
          <div class="nv-rep-anx"><button type="button" class="nv-btn sec nv-btn-ico" id="nvRepAnxBt">${SF + SOLIDO.clipe}</svg>INCLUIR EVIDÊNCIA</button><span id="nvRepAnxNome" class="nv-rep-anx-nome">PDF ou PNG, até 10 MB</span><input type="file" id="nvRepAnxArq" accept="application/pdf,image/png,.pdf,.png" hidden></div></div>
        <p class="nv-rep-erro" id="nvRepErro" hidden></p>
      </div>
      <footer class="nv-modal-f"><button type="button" class="nv-btn sec" data-fechar>CANCELAR</button><button type="button" class="nv-btn" id="nvRepEnviar">ENVIAR REPORTE</button></footer></section>`;
    m.hidden = false; document.body.classList.add("nv-modal-on");
    const desc = $$("nvRepDesc"), cont = $$("nvRepCont"), erro = $$("nvRepErro");
    desc.addEventListener("input", () => { erro.hidden = true; cont.textContent = `${desc.value.length}/200`; cont.classList.toggle("cheio", desc.value.length >= 200); });
    m.querySelectorAll(".nv-rep-tipos button").forEach(b => b.addEventListener("click", () => {
      tipo = b.dataset.t; erro.hidden = true; m.querySelectorAll(".nv-rep-tipos button").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
      $$("nvRepAnxCampo").hidden = tipo !== "incidente"; if(tipo !== "incidente"){ arq = null; $$("nvRepAnxNome").textContent = "PDF ou PNG, até 10 MB"; }
    }));
    $$("nvRepAnxBt").addEventListener("click", () => $$("nvRepAnxArq").click());
    $$("nvRepAnxArq").addEventListener("change", e => { const ok = validarArquivos(e.target.files); e.target.value = ""; if(ok.length){ arq = ok[0]; $$("nvRepAnxNome").textContent = `${arq.name} · ${tamTxt(arq.size)}`; } });
    $$("nvRepEnviar").addEventListener("click", async () => {
      const t = desc.value.trim();
      if(!tipo || !t){ erro.textContent = !tipo ? "Escolha o tipo de reporte." : "Descreva o reporte."; erro.hidden = false; return; }
      erro.hidden = true; const bt = $$("nvRepEnviar"); bt.disabled = true; bt.textContent = "ENVIANDO…";
      const { data: id, error } = await sb.rpc("criar_reporte", { p_tipo: tipo, p_descricao: t });
      if(error){ erro.textContent = "Não foi possível enviar: " + error.message; erro.hidden = false; bt.disabled = false; bt.textContent = "ENVIAR REPORTE"; return; }
      if(arq){
        const tp = tipoArq(arq), caminho = `${id}/${Date.now()}-${nomeSeguro(arq.name)}`;
        const up = await sb.storage.from("reportes").upload(caminho, arq, { contentType: tp });
        const rg = up.error ? up : await sb.rpc("anexar_reporte", { p_id: id, p_nome: arq.name, p_caminho: caminho, p_tipo: tp, p_tamanho: arq.size });
        if(rg.error) A.notifica("Reporte enviado, mas o anexo não foi incluído: " + rg.error.message, "warn");
      }
      m.fecha(); A.notifica(`Reporte ${repNum({ id })} enviado. Você será avisado quando for respondido.`, "ok");
      carregarReportes(true);
    });
    setTimeout(() => m.querySelector(".nv-rep-tipos button").focus(), 30);
  }
  function abrirReporte(id){
    const r = (NUVEM.reportes || []).find(x => x.id === id); if(!r) return;
    const m = modalRep("nvRepDet"); m.dataset.id = id;
    const campo = (rot, val, largo) => `<div class="nv-rep-f${largo ? " largo" : ""}"><dt>${rot}</dt><dd>${val}</dd></div>`;
    const podeResp = ehSup() && r.status === "analise";
    m.innerHTML = `<section class="nv-modal" role="dialog" aria-modal="true" aria-labelledby="nvRepDTit">
      <header class="nv-modal-h"><button type="button" class="nv-ico nv-ico-box nv-modal-x" data-fechar aria-label="Fechar">${SF + SOLIDO.fechar}</svg></button><h2 id="nvRepDTit">REPORTE ${repNum(r)}</h2></header>
      <div class="nv-modal-c">
        <dl class="nv-rep-dl">
          ${campo("USUÁRIO QUE REPORTOU", escH(r.autor_nome))}${campo("DATA DO REPORTE", quando(r.criado_em))}
          ${campo("TIPO DE REPORTE", `<span class="nv-rep-tipo ${r.tipo}">${REP_TIPO[r.tipo]}</span>`)}${campo("STATUS", `<span class="nv-st ${REP_ST[r.status][1]}">${REP_ST[r.status][0]}</span>`)}
          ${campo("DESCRIÇÃO", `<span class="nv-rep-texto">${escH(r.descricao)}</span>`, true)}
          ${campo("ANEXO", r.anexo_caminho ? `<button type="button" class="nv-rep-baixar" id="nvRepBaixar">${SF + SOLIDO[r.anexo_tipo === "image/png" ? "arqimg" : "arqpdf"]}</svg><span>${escH(r.anexo_nome || "anexo")}</span><small>${tamTxt(r.anexo_tamanho)}</small></button>` : "—", true)}
        </dl>
        ${r.status === "respondido" ? `<div class="nv-rep-resposta"><h3>RESPOSTA</h3><p>${escH(r.resposta)}</p><small>${escH((r.respondido_por || "").toUpperCase())} · ${quando(r.respondido_em)}</small></div>` : ""}
        ${podeResp ? `<label class="nv-rep-campo nv-rep-resp"><span class="nv-rep-rot"><abbr title="obrigatório">*</abbr>RESPOSTA</span><textarea id="nvRepResp" maxlength="300" rows="4"></textarea><small class="nv-cont" id="nvRepRCont">0/300</small></label><p class="nv-rep-erro" id="nvRepRErro" hidden></p>` : ""}
        ${!podeResp && r.status === "analise" ? `<p class="nv-dica">Aguardando análise da supervisão. Você será notificado quando houver resposta.</p>` : ""}
      </div>
      <footer class="nv-modal-f">${ehSup() ? `<button type="button" class="nv-btn sec nv-btn-perigo nv-btn-ico" id="nvRepExcluir">${SF + SOLIDO.lixo}</svg>EXCLUIR</button><span class="nv-esp"></span>` : ""}<button type="button" class="nv-btn sec" data-fechar>FECHAR</button>${podeResp ? `<button type="button" class="nv-btn" id="nvRepResponder">RESPONDER</button>` : ""}</footer></section>`;
    m.hidden = false; document.body.classList.add("nv-modal-on");
    if($$("nvRepBaixar")) $$("nvRepBaixar").addEventListener("click", async () => {
      const { data, error } = await sb.storage.from("reportes").download(r.anexo_caminho);
      if(error || !data){ A.notifica("Não foi possível baixar o anexo" + (error ? ": " + error.message : "."), "err"); return; }
      A.directSave(data, r.anexo_nome || "anexo");
    });
    if($$("nvRepExcluir")) $$("nvRepExcluir").addEventListener("click", () => A.abrirConfirmacao({ tit: "EXCLUIR REPORTE?", txt: `O reporte ${repNum(r)} e o anexo dele serão excluídos definitivamente. Esta ação não pode ser desfeita.`, onSim: async () => {
      const { data: cam, error } = await sb.rpc("excluir_reporte", { p_id: r.id });
      if(error){ A.notifica("Não foi possível excluir o reporte: " + error.message, "err"); return; }
      if(cam) await sb.storage.from("reportes").remove([cam]);
      m.fecha(); A.notifica(`Reporte ${repNum(r)} excluído.`, "warn"); carregarReportes(true);
    } }));
    if(podeResp){
      const ta = $$("nvRepResp"), c = $$("nvRepRCont"), er = $$("nvRepRErro");
      ta.addEventListener("input", () => { c.textContent = `${ta.value.length}/300`; c.classList.toggle("cheio", ta.value.length >= 300); });
      $$("nvRepResponder").addEventListener("click", () => {
        const t = ta.value.trim(); if(!t){ er.textContent = "Escreva a resposta."; er.hidden = false; return; }
        er.hidden = true;
        A.abrirConfirmacao({ tit: "RESPONDER REPORTE?", txt: "Depois de respondido, o reporte não pode ser reaberto nem alterado. Quem reportou será notificado.", onSim: async () => {
          const { error } = await sb.rpc("responder_reporte", { p_id: r.id, p_resposta: t });
          if(error){ er.textContent = "Não foi possível responder: " + error.message; er.hidden = false; return; }
          A.notifica(`Reporte ${repNum(r)} respondido.`, "ok"); ta.value = "";
          await carregarReportes(true); abrirReporte(r.id);
        } });
      });
    }
  }

  /* ---------- integração com o Movidesk (painel da supervisão) ---------- */
  const MVD_ST = { pendente: ["NA FILA", "st-env"], ok: ["ENVIADA", "st-apr"], erro: ["ERRO", "st-rec"] };
  async function desenharMovidesk(){
    const corpo = $$("nvMvdCorpo"); if(!corpo) return;
    const { data: d, error } = await sb.rpc("movidesk_painel");
    if(error){ corpo.innerHTML = `<div class="nv-bloco nv-cartao nv-mvd-cartao"><p class="nv-vazio">Não foi possível carregar a integração: ${escH(error.message)}</p></div>`; return; }
    const F = d.fila || [], n = st => F.filter(f => f.status === st).length;
    const link = pr => `https://avell.movidesk.com/Ticket/EditByProtocol/${encodeURIComponent(pr)}`;
    corpo.innerHTML = `<div class="nv-bloco nv-cartao nv-mvd-cartao">
        <div class="nv-mvd-sit"><span class="nv-mvd-dot ${d.ativo ? "on" : ""}"></span><div><small>SITUAÇÃO</small><b>${d.ativo ? "ATIVA PARA TODOS" : "MODO TESTE"}</b>
          <p>${d.ativo ? "Toda solicitação com protocolo gera uma ação interna no ticket do Movidesk a cada etapa." : "Só as solicitações registradas por você geram ações no Movidesk. Crie uma solicitação com o protocolo de um ticket de teste e acompanhe abaixo."}</p></div>
          <span class="nv-esp"></span><button type="button" class="nv-btn ${d.ativo ? "sec" : ""}" id="nvMvdAtivar">${d.ativo ? "VOLTAR PARA MODO TESTE" : "ATIVAR PARA TODOS"}</button></div>
        <dl class="nv-hl-campos nv-mvd-kpis"><div class="nv-hl-f"><dt>AGENTE</dt><dd>${escH(d.agente_nome || "—")} ${d.agente_id ? "· ENCONTRADO" : "· AINDA NÃO LOCALIZADO"}</dd></div><div class="nv-hl-f"><dt>ENVIADAS</dt><dd>${n("ok")}</dd></div><div class="nv-hl-f"><dt>NA FILA</dt><dd>${n("pendente")}</dd></div><div class="nv-hl-f"><dt>COM ERRO</dt><dd>${n("erro")}</dd></div>${d.ultima ? `<div class="nv-hl-f nv-mvd-ult"><dt>ÚLTIMA EXECUÇÃO DA FUNÇÃO</dt><dd>${quando(d.ultima.quando)} · ${d.ultima.status || "SEM RESPOSTA"} · ${escH(d.ultima.resposta || "")}</dd></div>` : ""}</dl></div>
      <div class="nv-bloco nv-cartao"><div class="nv-card-h">${objIco(sol("externo"), "mvd")}<h3 class="nv-h3">ÚLTIMAS AÇÕES (${F.length})</h3></div>
        <div class="nv-tabela-box nv-mvd-box"><table class="nv-tabela"><thead><tr><th><span class="nv-th-btn">DATA</span></th><th><span class="nv-th-btn">PROTOCOLO</span></th><th><span class="nv-th-btn">AÇÃO</span></th><th><span class="nv-th-btn">STATUS</span></th><th><span class="nv-th-btn">DETALHE</span></th><th></th></tr></thead>
        <tbody>${F.map(f => `<tr><td>${quando(f.criado_em)}</td><td><a class="nv-ser-tk" href="${link(f.protocolo)}" target="_blank" rel="noopener">${escH(f.protocolo)}</a></td><td class="nv-mvd-txt">${f.origem ? `<b>${escH(f.origem.toLocaleUpperCase("pt-BR"))}</b><br>` : ""}<b>AÇÃO: ${escH((f.titulo || f.texto).trim().replace(/\.+$/, "").toLocaleUpperCase("pt-BR"))}</b>${f.autor ? `<br><b>RESPONSÁVEL AÇÃO: ${escH(`${f.autor} · ${f.quando_txt || ""}`.toLocaleUpperCase("pt-BR"))}</b>` : ""}${f.comentario ? `<br><b>COMENTÁRIO:</b> <span>${escH(f.comentario)}</span>` : ""}</td>
          <td><span class="nv-st ${(MVD_ST[f.status] || MVD_ST.pendente)[1]}">${(MVD_ST[f.status] || MVD_ST.pendente)[0]}</span></td>
          <td class="nv-mvd-det">${f.status === "ok" ? `Enviada em ${quando(f.enviado_em)}` : f.ultimo_erro ? escH(f.ultimo_erro) + (f.tentativas ? ` · ${f.tentativas} ${f.tentativas === 1 ? "tentativa" : "tentativas"}` : "") : "Aguardando envio"}</td>
          <td>${f.status === "erro" ? `<button type="button" class="nv-btn sec nv-mvd-re" data-id="${f.id}">REENVIAR</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="6" class="nv-vazio">Nenhuma ação enviada ainda.</td></tr>'}</tbody></table></div></div>`;
    $$("nvMvdAtivar").addEventListener("click", () => A.abrirConfirmacao(d.ativo
      ? { tit: "VOLTAR PARA MODO TESTE?", txt: "As solicitações da equipe deixam de gerar ações no Movidesk. Só as suas continuam sendo enviadas.", onSim: () => definirMovidesk(false) }
      : { tit: "ATIVAR PARA TODOS?", txt: "Confirme antes no ticket de teste que as ações antigas foram mantidas. A partir de agora, toda solicitação com protocolo gera ações internas no Movidesk.", onSim: () => definirMovidesk(true) }));
    corpo.querySelectorAll(".nv-mvd-re").forEach(b => b.addEventListener("click", async () => {
      b.disabled = true; const { error: e } = await sb.rpc("movidesk_reenviar", { p_id: +b.dataset.id });
      if(e){ A.notifica("Não foi possível reenviar: " + e.message, "err"); b.disabled = false; return; }
      A.notifica("Ação colocada na fila novamente.", "ok"); desenharMovidesk();
    }));
  }
  async function definirMovidesk(ativo){
    const { error } = await sb.rpc("movidesk_definir_ativo", { p_ativo: ativo });
    if(error){ A.notifica("Não foi possível alterar a integração: " + error.message, "err"); return; }
    A.notifica(ativo ? "Integração com o Movidesk ativada para todos." : "Integração com o Movidesk em modo teste.", ativo ? "ok" : "warn"); desenharMovidesk();
  }

  /* ---------- anexos (PDF e PNG, até 10 MB) ---------- */
  const ANX_TIPOS = ["application/pdf", "image/png"], ANX_MAX = 10 * 1024 * 1024;
  const tipoArq = f => f.type && ANX_TIPOS.includes(f.type) ? f.type : /\.pdf$/i.test(f.name) ? "application/pdf" : /\.png$/i.test(f.name) ? "image/png" : "";
  const tamTxt = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round((n || 0) / 1024)) + " KB";
  const nomeSeguro = n => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80);
  function validarArquivos(lista){
    const ok = [], recusa = [];
    [...lista].forEach(f => { const t = tipoArq(f); if(!t) recusa.push(`${f.name}: só PDF ou PNG`); else if(f.size > ANX_MAX) recusa.push(`${f.name}: maior que 10 MB`); else ok.push(f); });
    if(recusa.length) A.notifica("Arquivo não incluído — " + recusa.join("; ") + ".", "warn");
    return ok;
  }
  async function enviarAnexos(id, arquivos){
    let n = 0; const erros = [];
    for(const f of arquivos){
      const tipo = tipoArq(f), caminho = `${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${nomeSeguro(f.name)}`;
      const up = await sb.storage.from("anexos").upload(caminho, f, { contentType: tipo, upsert: false });
      if(up.error){ erros.push(`${f.name} (${up.error.message})`); continue; }
      const rg = await sb.rpc("registrar_anexo", { p_id: id, p_nome: f.name, p_caminho: caminho, p_tipo: tipo, p_tamanho: f.size });
      if(rg.error){ erros.push(`${f.name} (${rg.error.message})`); await sb.storage.from("anexos").remove([caminho]); continue; }
      n++;
    }
    if(erros.length) A.notifica("Não foi possível anexar: " + erros.join("; ") + ".", "err");
    return n;
  }
  async function carregarAnexos(id){
    const { data } = await sb.from("anexos").select("*").eq("solicitacao_id", id).order("criado_em", { ascending: true });
    return data || [];
  }
  async function baixarAnexo(a){
    const { data, error } = await sb.storage.from("anexos").download(a.caminho);
    if(error || !data){ A.notifica("Não foi possível baixar o anexo" + (error ? ": " + error.message : "."), "err"); return; }
    A.directSave(data, a.nome);
  }
  /* anexos escolhidos na solicitação: sobem junto com o envio */
  NUVEM.pend = [];
  function desenharPendentes(){
    const box = $$("nvAnxRecLista"); if(!box) return;
    box.innerHTML = NUVEM.pend.length ? NUVEM.pend.map((f, i) => `<li><span class="nv-anx-ico">${sol(tipoArq(f) === "image/png" ? "arqimg" : "arqpdf")}</span><span class="nv-anx-nome">${escH(f.name)}</span><small>${tamTxt(f.size)}</small><button type="button" class="nv-ico nv-ico-box nv-perigo" data-i="${i}" aria-label="Remover ${escH(f.name)}" data-tip="Remover">${sol("fechar")}</button></li>`).join("")
      : `<li class="nv-anx-vazio">Nenhum anexo. Arraste arquivos PDF ou PNG para cá ou use o botão.</li>`;
    box.querySelectorAll("button[data-i]").forEach(b => b.addEventListener("click", () => { NUVEM.pend.splice(+b.dataset.i, 1); desenharPendentes(); }));
  }
  function zonaArquivos(el, aoEscolher){
    const inp = el.querySelector('input[type="file"]');
    el.querySelector(".nv-anx-add").addEventListener("click", () => inp.click());
    inp.addEventListener("change", () => { const ok = validarArquivos(inp.files); inp.value = ""; if(ok.length) aoEscolher(ok); });
    el.addEventListener("dragover", e => { e.preventDefault(); el.classList.add("arrastando"); });
    el.addEventListener("dragleave", () => el.classList.remove("arrastando"));
    el.addEventListener("drop", e => { e.preventDefault(); el.classList.remove("arrastando"); const ok = validarArquivos(e.dataTransfer.files); if(ok.length) aoEscolher(ok); });
  }
  const cabAnexos = (tit, id) => `<div class="nv-card-h">${objIco(sol("clipe"), "anx")}<h3 class="nv-h3">${tit}</h3><span class="nv-esp"></span>
      <button type="button" class="nv-btn sec nv-anx-add">${sol("clipe")}ADICIONAR</button><input type="file" id="${id}" accept=".pdf,.png,application/pdf,image/png" multiple hidden></div>
      <p class="nv-dica">PDF ou PNG, até 10 MB cada.</p>`;
  /* ---------- notas de atualização do app (no padrão do app) ---------- */
  const NOTAS = [
    ["V40.6", "31/12/2026", "SAÍDA AUTOMÁTICA", ["Por segurança, o app encerra a sessão após 15 minutos sem uso. Um minuto antes, aparece um aviso com a opção de continuar conectado."]],
    ["V40.5", "31/12/2026", "MELHORIA VISUAL", []],
    ["V40.3", "31/12/2026", "MELHORIA VISUAL", []],
    ["V40.2", "31/12/2026", "MELHORIA VISUAL", []],
    ["V40.1", "31/12/2026", "MELHORIA VISUAL", []],
    ["V39.10", "31/12/2026", "MELHORIA VISUAL", []],
    ["V39.9", "31/12/2026", "MELHORIA VISUAL", []],
    ["V39.8", "31/12/2026", "MELHORIA VISUAL", []],
    ["V39.7", "31/12/2026", "NOVA TELA DE ENTRADA", ["A tela de entrada foi redesenhada: agora tem opção de mostrar a senha e de lembrar o seu e-mail.", "Ao criar ou trocar a senha, os requisitos aparecem na tela e são conferidos enquanto você digita."]],
    ["V39.6", "31/12/2026", "EXCLUIR NOTIFICAÇÕES", ["Agora é possível excluir notificações: uma a uma, pelo X ao lado de cada aviso, ou de uma vez com EXCLUIR LIDAS e EXCLUIR TODAS, no rodapé do painel."]],
    ["V38.7", "31/12/2026", "MELHORIA VISUAL", []],
    ["V38.5", "31/12/2026", "NOVA CENTRAL DE ORIENTAÇÃO", ["A central de orientação agora é uma página própria, com uma trilha de treinamento completa: artigos organizados por tema, progresso salvo e navegação entre os artigos."]],
    ["V38.4", "31/12/2026", "CENTRAL DE REPORTES", ["As etapas finais passam a se chamar APROVADO e REPROVADO.", "O reporte de erro agora é a central de reportes, nas bolinhas: envie sugestões de melhoria ou incidentes (com anexo de evidência) e acompanhe o status de cada um.", "Você é notificado quando o seu reporte for respondido."]],
    ["V38.3", "31/12/2026", "PRAZO DA CORREÇÃO", ["O prazo de AGUARDANDO CORREÇÃO passa a contar das 8:00 às 17:48."]],
    ["V38.2", "31/12/2026", "MELHORIA VISUAL", []],
    ["V38.1", "31/12/2026", "MELHORIA VISUAL", []],
    ["V37.10", "31/12/2026", "MELHORIA VISUAL", []],
    ["V37.9", "31/12/2026", "PERFIL, NOTIFICAÇÕES E CENTRAL DE ORIENTAÇÃO", ["Clique no seu nome para abrir o seu perfil: foto, nome, e-mail corporativo e a lista das suas solicitações.", "As notificações mostram título, mensagem e data, ficam destacadas até serem lidas e têm a opção marcar tudo como lido.", "Nova central de orientação no ícone de ajuda, com o passo a passo de como usar o aplicativo e artigos sobre SLA, seriais e clientes."]],
    ["V37.8", "31/12/2026", "MELHORIA VISUAL", []],
    ["V37.7", "31/12/2026", "MELHORIA VISUAL", []],
    ["V37.6", "30/12/2026", "MELHORIA VISUAL", []],
    ["V37.5", "30/12/2026", "MELHORIA VISUAL", []],
    ["V37.4", "30/12/2026", "CLIENTES E MOVIDESK", ["Nova aba clientes: consulta da base por código ou nome e perfil do cliente com as solicitações feitas para ele.", "No perfil do cliente é possível abrir uma nova solicitação já com o cliente preenchido.", "Na solicitação, ao informar o código do cliente, o nome é preenchido automaticamente.", "No ticket, o número do protocolo abre o atendimento no Movidesk."]],
    ["V37.3", "30/12/2026", "ONLINE, TRÁFEGO E INDICADORES", ["Novo botão ao lado do sair mostra quem está usando o app no momento.", "Indicadores do início: taxa de aprovação, taxa de correção, taxa de reprovação e SLA vencido.", "A escolha do tipo de solicitação foi redesenhada no padrão de registro."]],
    ["V37.2", "30/12/2026", "MELHORIA VISUAL", []],
    ["V37.1", "30/12/2026", "MELHORIA VISUAL", []],
    ["V36.10", "30/12/2026", "SLA E NOTIFICAÇÕES", ["O SLA de aguardando análise passa a ser de 2 dias úteis.", "A cada vez que o ticket volta para uma etapa, o prazo recomeça do zero.", "Novo indicador de SLA total, somando o tempo de todas as idas e voltas, com a média por etapa e o percentual no prazo.", "Quando um ticket chega para o responsável, há notificação com som e, com o app em segundo plano, aviso do sistema."]],
    ["V36.9", "30/12/2026", "ANEXOS", ["É possível anexar arquivos PDF ou PNG (até 10 MB cada) ao criar a solicitação e depois, dentro do ticket.", "Os anexos ficam listados no ticket para baixar, e o PDF do registro traz a lista de anexos.", "Os títulos das ações do histórico aparecem em letras maiúsculas."]],
    ["V36.8", "30/12/2026", "TOTAL DE DIAS DE OS", ["Com mais de uma ordem de serviço, a tabela mostra o total de dias somando todas elas, no PDF e nos detalhes do ticket."]],
    ["V36.7", "30/12/2026", "MELHORIA VISUAL", []],
    ["V36.6", "30/12/2026", "SERIAIS UTILIZADOS", ["Nova aba que registra os seriais das máquinas de depósito (MAI-PRE, MAI-OUT, JOI-PRE, JOI-OUT e JOI-AGT), com o ticket e quem usou.", "Um serial em uso não pode ser usado em outro ticket: o envio é barrado com o aviso de onde ele está.", "A supervisão pode marcar o serial como disponível ou em uso, sem alterar o ticket.", "No PDF e nos detalhes, as ordens de serviço aparecem em tabela, uma por linha.", "O PDF não mostra mais a barra de etapas, e o histórico fica em letras maiúsculas."]],
    ["V36.5", "30/12/2026", "SLA, REPROVAÇÃO E EXCLUSÃO", ["O SLA conta apenas o horário de trabalho: das 8:00 às 17:24, com uma hora de almoço.", "Na análise, o ticket pode ser reprovado direto, com motivo obrigatório.", "A supervisão pode excluir um ticket pelo botão ao lado do PDF.", "Campos de escrita livre aceitam no máximo 300 caracteres, com contador."]],
    ["V36.4", "30/12/2026", "PDF NO FORMATO DE REGISTRO", ["O PDF segue o layout do registro: cabeçalho com campos-chave, etapas, seções em duas colunas e histórico.", "Produto adquirido e produto para troca aparecem lado a lado, com as diferenças destacadas.", "A aba registro (PDF) do ticket mostra a mesma prévia."]],
    ["V36.3", "30/12/2026", "MELHORIA VISUAL", []],
    ["V36.2", "30/12/2026", "NOVO FLUXO DE APROVAÇÃO", ["Etapas: aguardando análise, aguardando aprovação, aguardando correção, finalizado - aprovado e finalizado - reprovado.", "Ao encaminhar para aprovação, o PDF da solicitação é baixado para envio por e-mail.", "O retorno do e-mail é informado no ticket como aprovado ou reprovado.", "Somente a supervisão avança as etapas; o solicitante edita apenas quando o ticket está em correção."]],
    ["V36.1", "30/12/2026", "MELHORIA VISUAL", []],
    ["V35.10", "30/12/2026", "MELHORIA VISUAL", []],
    ["V35.9", "30/12/2026", "MELHORIA VISUAL", []],
    ["V35.8", "30/12/2026", "MELHORIA VISUAL", []],
    ["V35.7", "30/12/2026", "MELHORIA VISUAL", []],
    ["V35.6", "30/12/2026", "MELHORIA VISUAL", []],
    ["V35.5", "30/12/2026", "SOLICITAÇÃO EM SEÇÕES", ["A solicitação é preenchida uma seção por vez, com os botões anterior e próxima.", "Ao enviar com algo pendente, o app abre a seção que falta concluir."]],
    ["V35.4", "30/12/2026", "DIAS ÚTEIS", ["O SLA e o gráfico de abertos desconsideram sábados, domingos e feriados nacionais."]],
    ["V35.3", "30/12/2026", "FILTRO DE PERÍODO", ["O gráfico de abertos pode ser visto por semana, mês ou ano."]],
    ["V35.2", "30/12/2026", "INDICADORES DA EQUIPE", ["Abertos no mês, taxa de aprovação, tickets que precisaram de correção e SLA vencido por etapa.", "Os indicadores consideram todos os tickets da equipe, sem exibir nomes."]],
    ["V35.1", "30/12/2026", "SLA POR ETAPA", ["Cada etapa tem prazo em dias úteis, com selo de prazo nos tickets.", "O responsável é avisado no sininho quando o prazo vence."]],
    ["V34.10", "30/12/2026", "INÍCIO COM RESUMO", ["Quantidade de tickets por etapa, com acesso direto ao workflow filtrado."]],
    ["V34.9", "29/12/2026", "ETAPAS DO WORKFLOW", ["Etapas do workflow renomeadas e indicadores por etapa no início."]],
    ["V34.8", "29/12/2026", "MELHORIA VISUAL", []],
    ["V34.7", "29/12/2026", "FORMATO DE CRM", ["Página própria para cada ticket, com resumo, registro e histórico.", "Workflow com busca e filtros por etapa e tipo."]],
    ["V34.6", "29/12/2026", "MELHORIA VISUAL", []],
    ["V34.5", "29/12/2026", "CORREÇÃO", ["O navegador passa a carregar sempre a versão mais recente do app."]],
    ["V34.4", "29/12/2026", "MELHORIA VISUAL", []],
    ["V34.3", "29/12/2026", "MELHORIA VISUAL", []],
    ["V34.2", "29/12/2026", "WORKFLOW DE APROVAÇÃO", ["Quadro de tickets por etapa, com decisão e motivo registrados no histórico."]],
    ["V34.1", "29/12/2026", "CORREÇÃO", ["O exemplo passa a preencher todos os campos para a gestão."]],
    ["V33.10", "29/12/2026", "CORREÇÃO", ["Botões duplicados no topo após o login."]],
    ["V33.9", "29/12/2026", "CORREÇÃO", ["Criação de senha: o app segue normalmente quando a senha já estava salva."]],
    ["V33.8", "29/12/2026", "APP NA NUVEM", ["Login individual para cada usuário.", "As solicitações são enviadas dentro do app para análise, em tempo real, sem baixar PDF."]]
  ];
  const NOTA_VISTA = "nv-notas-vista";
  function sincNotasDot(){ const nova = (localStorage.getItem(NOTA_VISTA) || "") !== (window.AVELL_VERSAO || ""); if($$("nvWDot")) $$("nvWDot").hidden = !nova && !NUVEM.repPend; if($$("nvLDot")) $$("nvLDot").hidden = !nova; }
  function abrirNotas(){
    let m = $$("nvNotas");
    if(!m){
      m = document.createElement("div"); m.id = "nvNotas"; m.className = "nv-modal-fundo";
      document.body.appendChild(m);
      m.addEventListener("click", e => { if(e.target === m || e.target.closest("[data-fechar]")) fechar(); });
      document.addEventListener("keydown", e => { if(e.key === "Escape" && !m.hidden) fechar(); });
    }
    const atual = window.AVELL_VERSAO || NOTAS[0][0];
    const item = ([v, d, t, itens], i) => `<li class="nv-nota${i === 0 ? " atual" : ""}"><div class="nv-nota-cab"><b>${escH(v)}</b><span>${escH(d)}</span>${v === atual ? '<em class="nv-st st-env">ATUAL</em>' : ""}</div><h3>${escH(t)}</h3>${itens.length ? `<ul>${itens.map(x => `<li>${escH(x)}</li>`).join("")}</ul>` : ""}</li>`;
    m.innerHTML = `<section class="nv-modal" role="dialog" aria-modal="true" aria-labelledby="nvNotasTit">
      <header class="nv-modal-h"><button type="button" class="nv-ico nv-ico-box nv-modal-x" data-fechar aria-label="Fechar">${sol("fechar")}</button>
        <h2 id="nvNotasTit">NOTAS DE ATUALIZAÇÃO</h2><p>VERSÃO ATUAL: ${escH(atual)}</p></header>
      <div class="nv-modal-c"><ol class="nv-notas">${NOTAS.slice(0, 6).map(item).join("")}</ol>
        ${NOTAS.length > 6 ? `<details class="nv-notas-ant"><summary>VERSÕES ANTERIORES</summary><ol class="nv-notas">${NOTAS.slice(6).map((n, i) => item(n, i + 6)).join("")}</ol></details>` : ""}</div>
      <footer class="nv-modal-f"><button type="button" class="nv-btn sec" data-fechar>FECHAR</button></footer></section>`;
    m.hidden = false; document.body.classList.add("nv-modal-on");
    localStorage.setItem(NOTA_VISTA, atual); sincNotasDot();
    m.querySelector(".nv-modal-x").focus();
    function fechar(){ m.hidden = true; document.body.classList.remove("nv-modal-on"); const w = $$("nvWaffle"); if(w) w.focus(); }
  }
  function nomeRegistro(){
    const t = ($$("formTitle") || {}).textContent || "";
    $$("nvRecNome").textContent = t || "SOLICITAÇÃO";
    const ic = $$("nvRecIco"); if(ic){ const est = A.tipoAtual === "ESTORNO"; ic.innerHTML = est ? ICO.dinheiro : ICO.troca; ic.className = "nv-obj " + (est ? "nv-obj-est" : "nv-obj-tro"); }
    $$("nvRecTrilha").textContent = NUVEM.editId ? "SOLICITAÇÃO · CORREÇÃO DO TICKET" : "SOLICITAÇÃO · NOVO REGISTRO";
    const st = $$("nvRecSt"); st.textContent = NUVEM.editId ? "Em correção" : "Rascunho"; st.className = "nv-st " + (NUVEM.editId ? "st-aju" : "st-ras");
  }

  /* telas: inicio | workflow | tipos | ticket — a solicitação aberta é a tela do app principal */
  function irPara(v, semVoltar){
    if(!document.body.classList.contains("home") && !semVoltar){
      const back = $$("backBtn"); if(back) back.click();   /* saindo de uma solicitação aberta */
    }
    NUVEM.tela = v;
    if(v !== "ticket") NUVEM.aberto = null;
    document.body.classList.remove("nv-v-inicio", "nv-v-workflow", "nv-v-seriais", "nv-v-clientes", "nv-v-perfil", "nv-v-tipos", "nv-v-ticket", "nv-v-reportes", "nv-v-trafego", "nv-v-guia", "nv-v-movidesk");
    document.body.classList.add("nv-v-" + v);
    document.querySelectorAll(".nv-mi").forEach(b => b.classList.toggle("on", b.dataset.v === (v === "ticket" ? "workflow" : v)));
    if(v === "workflow") desenharWorkflow();
    if(v === "inicio") desenharKpis();
    if(v === "seriais") carregarSeriais();
    if(v === "perfil") desenharPerfil();
    if(v === "reportes") carregarReportes();
    if(v === "trafego") desenharTrafego();
    if(v === "guia") desenharGuia();
    clearInterval(NUVEM.mvdTimer); if(v === "movidesk"){ desenharMovidesk(); NUVEM.mvdTimer = setInterval(() => { if(!document.querySelector(".nv-modal-fundo:not([hidden])")) desenharMovidesk(); }, 15000); }
    if(v === "clientes" && !NUVEM.abrindoCliente) listarClientes();
    window.scrollTo(0, 0);
  }
  /* entrar numa solicitação: o item do menu fica em NOVA SOLICITAÇÃO */
  document.addEventListener("click", e => { if(e.target.closest && e.target.closest("#pickTroca, #pickEstorno")) document.querySelectorAll(".nv-mi").forEach(b => b.classList.toggle("on", b.dataset.v === "tipos")); }, true);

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
    if(NUVEM.tela === "workflow") desenharWorkflow();
    if(NUVEM.tela === "inicio") desenharKpis();
    avisarDiretoria();
  }
  /* medidor semicircular (estilo dos painéis do Salesforce) */
  function medidor(v, cor){
    const R = 64, C = Math.PI * R, pct = v == null ? null : Math.max(0, Math.min(1, v));
    const arco = `M ${80 - R} 80 A ${R} ${R} 0 0 1 ${80 + R} 80`;
    return `<div class="nv-med" title="${pct == null ? "Sem dados" : Math.round(pct * 100) + "%"}"><svg viewBox="0 0 160 104" aria-hidden="true">
      <path d="${arco}" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round"/>
      ${pct ? `<path d="${arco}" fill="none" stroke="${cor}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}"/>` : ""}
      <text x="${80 - R}" y="102" text-anchor="middle" class="nv-med-ext">0%</text><text x="${80 + R}" y="102" text-anchor="middle" class="nv-med-ext">100%</text></svg>
      <b>${pct == null ? "—" : Math.round(pct * 100) + "%"}</b></div>`;
  }
  function desenharKpis(){
    /* um indicador por etapa do workflow (a gestão não tem a etapa de correção) */
    const norm = etapaDe;
    $$("nvKpis").innerHTML = ETAPAS.map(([k, t]) => {
      const n = NUVEM.lista.filter(s => norm(s) === k).length, vez = NUVEM.lista.filter(s => norm(s) === k && minhaVez(s)).length;
      return `<button type="button" class="nv-kpi k-${k}" data-etapa="${k}"><b>${n}</b><span>${t}</span>${vez ? `<em>${vez} com você</em>` : ""}</button>`;
    }).join("");
    $$("nvKpis").querySelectorAll(".nv-kpi").forEach(b => b.addEventListener("click", () => { irPara("workflow"); $$("nvFiltroEtapa").value = b.dataset.etapa; desenharWorkflow(); }));
    desenharIndicadores();
  }

  /* indicadores do início: base geral da equipe (todos veem), só números agregados e sem nomes.
     Vem da função indicadores_base (status e datas, sem identificação); sem ela, usa os tickets visíveis. */
  async function baseIndicadores(){
    const { data, error } = await sb.rpc("indicadores_base");
    return !error && Array.isArray(data) ? data : NUVEM.lista;
  }
  /* abertos no período: DIA (hoje, por hora) · SEMANA (por dia) · MÊS (por dia) · ANO (por mês) */
  function desenharAbertos(){
    const L = NUVEM.baseInd || [], per = NUVEM.periodo || "mes", agora = new Date();
    const dd = n => String(n).padStart(2, "0");
    const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
    const DSEM = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
    let ini, n, idx, rot, dica, ate, marca, tit, sub;
    if(per === "dia"){
      ini = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()); n = 24; idx = d => d.getHours();
      rot = i => dd(i) + "h"; dica = i => `${dd(i)}h–${dd(i)}h59`; ate = agora.getHours(); marca = i => i % 3 === 0 || i === 23;
      tit = "ABERTOS HOJE"; sub = agora.toLocaleDateString("pt-BR") + (diaUtil(agora) ? " · POR HORA" : " · NÃO É DIA ÚTIL");
    } else if(per === "semana" || per === "mes"){
      const semana = per === "semana";
      ini = semana ? new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - ((agora.getDay() + 6) % 7)) : new Date(agora.getFullYear(), agora.getMonth(), 1);
      const fim = semana ? new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + 6) : new Date(agora.getFullYear(), agora.getMonth() + 1, 0);
      const uteis = []; for(const d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) if(diaUtil(d)) uteis.push(new Date(d));
      n = uteis.length;
      idx = d => { const k = chaveDia(d); let j = -1; uteis.forEach((u, q) => { if(chaveDia(u) <= k) j = q; }); return Math.max(0, j); };
      const hojeK = chaveDia(agora); ate = -1; uteis.forEach((u, q) => { if(chaveDia(u) <= hojeK) ate = q; });
      rot = i => semana ? `${DSEM[(uteis[i].getDay() + 6) % 7]} ${dd(uteis[i].getDate())}` : dd(uteis[i].getDate());
      dica = i => `${DSEM[(uteis[i].getDay() + 6) % 7]} ${uteis[i].toLocaleDateString("pt-BR")}`;
      marca = i => semana || n <= 12 || i === 0 || i === n - 1 || i % 2 === 0;
      tit = semana ? "ABERTOS NA SEMANA" : "ABERTOS NO MÊS";
      sub = (semana ? `${ini.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} A ${fim.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}`
        : agora.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }).toUpperCase().replace(" DE ", "/")) + " · POR DIA ÚTIL";
    } else if(per === "ano"){
      ini = new Date(agora.getFullYear(), 0, 1); n = 12; idx = d => d.getMonth();
      rot = i => MESES[i]; dica = i => `${MESES[i]}/${agora.getFullYear()}`; ate = agora.getMonth(); marca = () => true;
      tit = "ABERTOS NO ANO"; sub = agora.getFullYear() + " · POR MÊS";
    }
    if(!n){ n = 1; ate = -1; rot = () => ""; dica = () => ""; marca = () => false; }
    const vals = [...Array(n)].map(() => 0);
    L.forEach(s => { const d = new Date(s.criado_em); if(d < ini || d > agora) return; const k = idx(d); if(k >= 0 && k < n) vals[k]++; });
    const tot = vals.reduce((a, b) => a + b, 0);
    $$("nvMesTit").textContent = tit; $$("nvMesRot").textContent = sub;
    $$("nvMesTot").innerHTML = `${tot}<small>${tot === 1 ? "TICKET" : "TICKETS"}</small>`;
    document.querySelectorAll("#nvPeriodo button").forEach(b => { const on = b.dataset.p === per; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    const W = 1000, H = 220, pl = 34, pr = 14, pt = 14, pb = 28, max = Math.max(2, ...vals);
    const passo = max <= 5 ? 1 : Math.ceil(max / 4), topo = Math.ceil(max / passo) * passo;
    const x = i => pl + (W - pl - pr) * (n === 1 ? 0 : i / (n - 1)), y = v => pt + (H - pt - pb) * (1 - v / topo);
    const pts = vals.slice(0, ate + 1).map((v, i) => [x(i), y(v), v, i]);
    const grade = [...Array(topo / passo + 1)].map((_, k) => { const v = k * passo; return `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }).join("");
    const eixo = vals.map((_, i) => marca(i) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${rot(i)}</text>` : "").join("");
    const linha = pts.map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const area = pts.length > 1 ? `${linha} L${pts[pts.length - 1][0].toFixed(1)} ${y(0)} L${pts[0][0].toFixed(1)} ${y(0)} Z` : "";
    const larg = Math.max(10, (W - pl - pr) / Math.max(1, n - 1));
    $$("nvGrafMes").innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="nv-svg" role="img" aria-label="${tit}: ${tot} no total">${grade}${eixo}
      <path d="${area}" class="a"/><path d="${linha}" class="l"/>
      ${pts.map(p => `<g class="pt"><rect x="${p[0] - larg / 2}" y="${pt}" width="${larg}" height="${H - pt - pb}" fill="transparent"/><line x1="${p[0]}" x2="${p[0]}" y1="${pt}" y2="${y(0)}" class="cruz"/><circle cx="${p[0]}" cy="${p[1]}" r="${p[2] ? 4.5 : 3}" class="${p[2] ? "c" : "c z"}"/><title>${dica(p[3])}: ${p[2]} ${p[2] === 1 ? "ticket aberto" : "tickets abertos"}</title></g>`).join("")}</svg>`;
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#nvPeriodo button"); if(!b) return; NUVEM.periodo = b.dataset.p; desenharAbertos(); });
  async function desenharIndicadores(){
    const L = await baseIndicadores(); if(!$$("nvInd")) return;
    NUVEM.baseInd = L; desenharAbertos();
    /* 2) aprovação, 3) correção, 4) SLA vencido por etapa */
    const fin = L.filter(s => ["aprovado", "recusado"].includes(s.status)), apr = fin.filter(s => s.status === "aprovado").length, rec = fin.length - apr;
    const corr = L.filter(s => s.versao > 1).length;
    const etapas = [["analise", "AGUARDANDO ANÁLISE"], ["aprovacao", "AGUARDANDO APROVAÇÃO"], ["correcao", "AGUARDANDO CORREÇÃO"]];
    const norm = etapaDe;
    const venc = etapas.map(([k, t]) => [t, L.filter(s => norm(s) === k && foraSla(s)).length, L.filter(s => norm(s) === k).length]);
    const vt = venc.reduce((a, v) => a + v[1], 0);
    $$("nvInd").innerHTML = `
      <div class="nv-tile nv-tile-g"><span>TAXA DE APROVAÇÃO</span>${medidor(fin.length ? apr / fin.length : null, "#2E844A")}<small>${fin.length ? `${apr} DE ${fin.length} FINALIZADOS` : "NENHUM FINALIZADO AINDA"}</small></div>
      <div class="nv-tile nv-tile-g"><span>TAXA DE REPROVAÇÃO</span>${medidor(fin.length ? rec / fin.length : null, "#BA0517")}<small>${fin.length ? `${rec} DE ${fin.length} FINALIZADOS` : "NENHUM FINALIZADO AINDA"}</small></div>
      <div class="nv-tile nv-tile-g"><span>TAXA DE CORREÇÃO</span>${medidor(L.length ? corr / L.length : null, "#DD7A01")}<small>${corr} DE ${L.length} ${L.length === 1 ? "TICKET PRECISOU" : "TICKETS PRECISARAM"} DE CORREÇÃO</small></div>
      <div class="nv-tile nv-tile-sla"><span>SLA VENCIDO</span><b>${vt}</b>
        <ul>${venc.map(([t, n, de]) => `<li class="${n ? "v" : ""}"><em>${t}</em><strong>${n}</strong><small>de ${de}</small></li>`).join("")}</ul></div>
      <div class="nv-tile nv-tile-sla nv-tile-ciclo" id="nvCiclo"><span>SLA TOTAL · IDAS E VOLTAS</span><b>…</b></div>`;
    desenharCiclo();
  }
  /* SLA total: soma do tempo útil de cada passagem pelas etapas (análise, correção, aprovação), da abertura à finalização */
  async function desenharCiclo(){
    let { data, error } = await sb.rpc("indicadores_etapas");
    if(error || !Array.isArray(data)){ const r = await sb.from("eventos").select("solicitacao_id,de,para,criado_em").order("criado_em", { ascending: true }); data = r.data || []; }
    const porTk = {}; data.forEach(e => (porTk[e.solicitacao_id] = porTk[e.solicitacao_id] || []).push(e));
    const ET = { analise: "AGUARDANDO ANÁLISE", correcao: "AGUARDANDO CORREÇÃO", aprovacao: "AGUARDANDO APROVAÇÃO" };
    const st = { analise: { m: 0, n: 0, ok: 0 }, correcao: { m: 0, n: 0, ok: 0 }, aprovacao: { m: 0, n: 0, ok: 0 } };
    const ciclos = [], voltas = [], agora = new Date();
    Object.values(porTk).forEach(evs => {
      evs.sort((a, b) => new Date(a.criado_em) - new Date(b.criado_em));
      let tot = 0, fim = false, nCorr = 0;
      evs.forEach((e, i) => {
        const et = { segunda: "aprovacao", diretoria: "aprovacao", enviado: "analise", ajustes: "correcao" }[e.para] || e.para;
        if(et === "aprovado" || et === "recusado"){ fim = true; return; }
        if(!st[et]) return;
        if(et === "correcao") nCorr++;
        const prox = evs[i + 1], m = minutosUteis(e.criado_em, prox ? prox.criado_em : agora, janDe(et)), lim = SLA[et] * diaDe(et);
        tot += m;
        if(prox || m > lim){ st[et].n++; st[et].m += m; if(m <= lim) st[et].ok++; }
      });
      if(fim){ ciclos.push(tot); voltas.push(nCorr); }
    });
    const el = $$("nvCiclo"); if(!el) return;
    const media = ciclos.length ? ciclos.reduce((a, b) => a + b, 0) / ciclos.length : null;
    const mvolt = voltas.length ? voltas.reduce((a, b) => a + b, 0) / voltas.length : 0;
    el.innerHTML = `<span>SLA TOTAL · IDAS E VOLTAS</span><b>${media === null ? "—" : fmtUtil(media)}</b>
      <small>${ciclos.length ? `MÉDIA DA ABERTURA À FINALIZAÇÃO · ${ciclos.length} ${ciclos.length === 1 ? "FINALIZADO" : "FINALIZADOS"} · ${mvolt.toFixed(1).replace(".", ",")} ${mvolt >= 0.95 && mvolt < 1.05 ? "CORREÇÃO" : "CORREÇÕES"} POR TICKET EM MÉDIA` : "NENHUM TICKET FINALIZADO AINDA"}</small>
      <ul>${Object.entries(st).map(([k, v]) => `<li class="${v.n && v.ok < v.n ? "v" : ""}"><em>${ET[k]}</em><strong>${v.n ? fmtUtil(v.m / v.n) : "—"}</strong><small>${v.n ? `média por passagem · ${Math.round(v.ok / v.n * 100)}% no prazo de ${v.n}` : "sem passagens"}</small></li>`).join("")}</ul>`;
  }

  function filtrados(){
    const q = (NUVEM.busca || "").toLowerCase(), et = $$("nvFiltroEtapa").value, tp = $$("nvFiltroTipo").value, vez = $$("nvFiltroVez").checked;
    const norm = etapaDe;
    return NUVEM.lista.filter(s => (!q || [s.protocolo, s.cliente, s.solicitante_nome, s.id].join(" ").toLowerCase().includes(q))
      && (!et || norm(s) === et) && (!tp || s.tipo === tp) && (!vez || minhaVez(s)));
  }
  /* ---------- menus no padrão do app (no lugar da lista nativa do sistema) ---------- */
  const MENUS = [];
  function sincMenus(){ MENUS.forEach(m => { const o = m.sel.options[m.sel.selectedIndex]; m.btn.textContent = o ? o.textContent : "Selecione…"; m.btn.classList.toggle("vazio", !m.sel.value && !m.vazioOk); }); }
  function menuBonito(sel, vazioOk){
    if(!sel || sel.dataset.nvMenu) return; sel.dataset.nvMenu = "1";
    const wrap = document.createElement("div"); wrap.className = "csel nv-csel";
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel);
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "csel-btn"; btn.id = sel.id + "-btn";
    btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-label", sel.getAttribute("aria-label") || "");
    sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true"); wrap.appendChild(btn);
    const lbl = sel.closest("label"); if(lbl) lbl.htmlFor = btn.id;
    const m = { sel, btn, wrap, vazioOk }; MENUS.push(m);
    const fechar = foco => { const l = wrap.querySelector(".csel-list"); if(l) l.remove(); wrap.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); if(foco) btn.focus(); };
    const escolher = i => { sel.selectedIndex = i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); fechar(true); sincMenus(); };
    const abrir = () => {
      document.querySelectorAll(".nv-csel.open").forEach(w => w !== wrap && w.querySelector(".csel-btn").dispatchEvent(new Event("nv-fechar")));
      const ul = document.createElement("ul"); ul.className = "csel-list"; ul.setAttribute("role", "listbox");
      [...sel.options].forEach((o, i) => { if(o.hidden) return; const li = document.createElement("li"); li.className = "csel-opt"; li.setAttribute("role", "option"); li.dataset.i = i; li.textContent = o.textContent; li.setAttribute("aria-selected", String(i === sel.selectedIndex)); ul.appendChild(li); });
      wrap.appendChild(ul); wrap.classList.add("open"); btn.setAttribute("aria-expanded", "true");
      const at = ul.querySelector('[aria-selected="true"]') || ul.firstChild; if(at){ at.classList.add("ativo"); at.scrollIntoView({ block: "nearest" }); }
      ul.addEventListener("mousedown", e => e.preventDefault());
      ul.addEventListener("click", e => { e.preventDefault(); const li = e.target.closest(".csel-opt"); if(li) escolher(+li.dataset.i); });
      ul.addEventListener("mousemove", e => { const li = e.target.closest(".csel-opt"); if(!li) return; ul.querySelectorAll(".ativo").forEach(x => x.classList.remove("ativo")); li.classList.add("ativo"); });
    };
    btn.addEventListener("nv-fechar", () => fechar());
    btn.addEventListener("click", () => wrap.classList.contains("open") ? fechar() : abrir());
    btn.addEventListener("blur", () => setTimeout(() => { if(wrap.classList.contains("open") && !wrap.contains(document.activeElement)) fechar(); }, 120));
    btn.addEventListener("keydown", e => {
      const aberto = wrap.classList.contains("open");
      if(!aberto){ if(["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)){ e.preventDefault(); abrir(); } return; }
      const ops = [...wrap.querySelectorAll(".csel-opt")]; let k = ops.findIndex(x => x.classList.contains("ativo"));
      if(e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); k = e.key === "ArrowDown" ? Math.min(ops.length - 1, k + 1) : Math.max(0, k - 1); ops.forEach(x => x.classList.remove("ativo")); ops[k].classList.add("ativo"); ops[k].scrollIntoView({ block: "nearest" }); }
      else if(e.key === "Enter" || e.key === " "){ e.preventDefault(); if(ops[k]) escolher(+ops[k].dataset.i); }
      else if(e.key === "Escape"){ e.preventDefault(); fechar(true); }
      else if(e.key === "Tab") fechar();
      else if(e.key.length === 1){ const x = ops.find(o => o.textContent.toUpperCase().startsWith(e.key.toUpperCase())); if(x){ ops.forEach(o => o.classList.remove("ativo")); x.classList.add("ativo"); x.scrollIntoView({ block: "nearest" }); } }
    });
    sincMenus();
  }
  function desenharWorkflow(){
    sincMenus();
    const itens = filtrados();
    const ord = NUVEM.ord || (NUVEM.ord = { k: "atualizado_em", d: -1 });
    const COLS = [["numero", "PROTOCOLO", s => numero(s)], ["tipo", "SOLICITAÇÃO", s => tipoNome(s.tipo)], ["cliente", "CLIENTE", s => s.cliente || ""]]
      .concat(ehGestao() ? [["solicitante_nome", "SOLICITANTE", s => s.solicitante_nome || ""]] : [])
      .concat([["status", "ETAPA", s => ["analise", "correcao", "aprovacao", "aprovado", "recusado"].indexOf(etapaDe(s))], ["etapa_desde", "NA ETAPA", s => -new Date(s.etapa_desde || s.atualizado_em)],
        ["sla", "SLA", s => { const p = prazoSla(s); return p ? p.getTime() : Infinity; }], ["atualizado_em", "ATUALIZADO", s => new Date(s.atualizado_em).getTime()]]);
    const col = COLS.find(c => c[0] === ord.k) || COLS[COLS.length - 1];
    itens.sort((a, b) => { const x = col[2](a), y = col[2](b); return (typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y) * ord.d; });
    $$("nvLvMeta").textContent = `${itens.length} ${itens.length === 1 ? "ITEM" : "ITENS"} · ATUALIZADO ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
    $$("nvQuadro").innerHTML = ETAPAS.map(([st, tit, sub]) => {
      const col = itens.filter(s => etapaDe(s) === st);
      return `<div class="nv-col nv-col-${st}">
        <div class="nv-col-cab"><b>${tit}</b><span>${col.length}</span><small>${sub}</small></div>
        <div class="nv-col-lista">${col.length ? col.map(s => {
          const d = diasNaEtapa(s), vez = minhaVez(s), atraso = foraSla(s);
          return `<button type="button" class="nv-tk${vez ? " vez" : ""}${atraso ? " atraso" : ""}" data-id="${s.id}">
            <span class="nv-tk-num">${escH(numero(s))}${s.versao > 1 ? `<i>v${s.versao}</i>` : ""}</span>
            <span class="nv-tk-tipo">${escH(tipoNome(s.tipo))}</span>
            <span class="nv-tk-cli">${escH(s.cliente || "Cliente não informado")}</span>
            <span class="nv-tk-rod"><span>${escH(s.solicitante_nome)}</span><span class="nv-tk-dias">${ICO.relogio}${d === 0 ? "hoje" : d === 1 ? "1 dia" : d + " dias"}</span></span>
            ${selo(s)}
            ${vez ? `<span class="nv-tk-vez">${etapaDe(s) === "correcao" ? "CORRIGIR" : etapaDe(s) === "aprovacao" ? "INFORMAR RETORNO" : "SUA ANÁLISE"}</span>` : ""}
          </button>`; }).join("") : `<p class="nv-col-vazio">Nenhum ticket</p>`}</div></div>`;
    }).join("");
    $$("nvQuadro").querySelectorAll(".nv-tk").forEach(b => b.addEventListener("click", () => abrirDetalhe(+b.dataset.id)));
  }

  /* ---------- clientes ---------- */
  const podeImportar = () => papel() === "supervisao" || coringa();
  async function listarClientes(){
    NUVEM.clienteAberto = null;
    const pg = $$("nvClientes");
    pg.innerHTML = `${cabPg(sol("cliente"), "cli", "AVELL FORMS", "CLIENTES", podeImportar() ? `<button type="button" class="nv-btn sec nv-btn-ico" id="nvCliImp">${sol("upload")}ATUALIZAR BASE</button><input type="file" id="nvCliArq" accept=".xlsx,.xls,.csv" hidden>` : "")}
      <p class="nv-lv-meta" id="nvCliMeta"></p>
      <div class="nv-filtros-wf"><label class="nv-busca">${ICO.busca}<input type="search" id="nvCliBusca" placeholder="Buscar por código ou nome do cliente" value="${escH(NUVEM.cliBusca || "")}"></label></div>
      <div class="nv-tabela-box"><table class="nv-tabela"><thead><tr><th><span class="nv-th-btn">COD CLIENTE</span></th><th><span class="nv-th-btn">NOME DO CLIENTE</span></th><th><span class="nv-th-btn">ATUALIZADO EM</span></th></tr></thead><tbody id="nvCliTab"><tr><td colspan="3" class="nv-vazio">Carregando…</td></tr></tbody></table></div>`;
    $$("nvCliBusca").addEventListener("input", e => { NUVEM.cliBusca = e.target.value; clearTimeout(listarClientes.t); listarClientes.t = setTimeout(buscarClientes, 250); });
    if($$("nvCliImp")){ $$("nvCliImp").addEventListener("click", () => $$("nvCliArq").click()); $$("nvCliArq").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if(f) importarClientes(f); }); }
    const b = await situacaoBase();
    if($$("nvCliMeta")) $$("nvCliMeta").innerHTML = `${b.total.toLocaleString("pt-BR")} ${b.total === 1 ? "CLIENTE" : "CLIENTES"} NA BASE${b.ult ? " · ATUALIZADA EM " + quando(b.ult.toISOString()) : ""}${b.prox ? ` · PRÓXIMA ATUALIZAÇÃO ATÉ ${b.prox.toLocaleDateString("pt-BR")}` : ""}`
      + (podeImportar() && b.atrasada ? `<span class="nv-base-alerta">${b.ult ? "ATUALIZAÇÃO ATRASADA" : "BASE AINDA NÃO CARREGADA"}</span>` : "");
    const mi = document.querySelector('.nv-mi[data-v="clientes"]'); if(mi && podeImportar()) mi.classList.toggle("nv-mi-alerta", b.atrasada);
    buscarClientes();
  }
  /* base de clientes: atualização a cada 15 dias, com aviso para a supervisão */
  const PRAZO_BASE = 15;
  async function situacaoBase(){
    const r = await sb.rpc("resumo_clientes"); const rs = (r.data || [])[0] || null;
    const ult = rs && rs.atualizado_em ? new Date(rs.atualizado_em) : null;
    const prox = ult ? new Date(ult.getTime() + PRAZO_BASE * 864e5) : null;
    return { total: rs ? +rs.total : 0, ult, prox, atrasada: !ult || Date.now() > prox.getTime() };
  }
  async function checarBaseClientes(){
    if(!podeImportar()) return;
    const b = await situacaoBase(), mi = document.querySelector('.nv-mi[data-v="clientes"]');
    if(mi) mi.classList.toggle("nv-mi-alerta", b.atrasada);
    if(!b.atrasada) return;
    const k = "nv-base-cli-" + new Date().toISOString().slice(0, 10);
    if(localStorage.getItem(k)) return; localStorage.setItem(k, "1");
    const dias = b.ult ? Math.floor((Date.now() - b.ult.getTime()) / 864e5) : null;
    A.notifica(b.ult ? `A base de clientes está há ${dias} dias sem atualização (prazo de ${PRAZO_BASE} dias). Atualize em CLIENTES → ATUALIZAR BASE.` : "A base de clientes ainda não foi carregada. Envie a planilha em CLIENTES → ATUALIZAR BASE.", "warn");
    if(NUVEM.tocarSom) NUVEM.tocarSom();
  }
  setInterval(() => { if(NUVEM.perfil) checarBaseClientes(); }, 6 * 3600 * 1000);
  async function buscarClientes(){
    const tb = $$("nvCliTab"); if(!tb) return;
    const { data, error } = await sb.rpc("buscar_clientes", { p_q: NUVEM.cliBusca || "" });
    if(error){ tb.innerHTML = `<tr><td colspan="3" class="nv-vazio">Não foi possível carregar os clientes: ${escH(error.message)}</td></tr>`; return; }
    const L = data || [];
    tb.innerHTML = L.length ? L.map(c => `<tr data-cod="${escH(c.cod)}" tabindex="0"><td class="nv-td-num"><a href="#" tabindex="-1">${escH(c.cod)}</a></td><td>${escH(c.nome)}</td><td>${quando(c.atualizado_em)}</td></tr>`).join("")
      + (L[0] && +L[0].total > L.length ? `<tr><td colspan="3" class="nv-vazio">Mostrando ${L.length} de ${(+L[0].total).toLocaleString("pt-BR")}. Refine a busca para encontrar outros clientes.</td></tr>` : "")
      : `<tr><td colspan="3" class="nv-vazio">${NUVEM.cliBusca ? "Nenhum cliente encontrado." : "A base de clientes ainda está vazia."}</td></tr>`;
    tb.querySelectorAll("tr[data-cod]").forEach(tr => { const abre = e => { if(e) e.preventDefault(); abrirCliente(L.find(c => c.cod === tr.dataset.cod)); }; tr.addEventListener("click", abre); tr.addEventListener("keydown", e => { if(e.key === "Enter") abre(e); }); });
  }
  function carregarXlsx(){
    if(window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((ok, falha) => { const sc = document.createElement("script"); sc.src = "vendor/xlsx.full.min.js"; sc.onload = () => ok(window.XLSX); sc.onerror = () => falha(new Error("não foi possível carregar o leitor de planilhas")); document.head.appendChild(sc); });
  }
  async function importarClientes(arq){
    try{
      const X = await carregarXlsx();
      const wb = X.read(await arq.arrayBuffer(), { type: "array" });
      const linhas = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "", raw: false });
      if(!linhas.length) throw new Error("a planilha está vazia");
      const chaves = Object.keys(linhas[0]), acha = nomes => chaves.find(k => nomes.includes(k.trim().toUpperCase().replace(/\s+/g, " ")));
      const kc = acha(["CARDCODE", "COD CLIENTE", "CÓD CLIENTE", "CODIGO", "CÓDIGO"]), kn = acha(["CARDNAME", "NOME DO CLIENTE", "NOME"]);
      if(!kc || !kn) throw new Error("não encontrei as colunas CardCode e CardName na primeira aba");
      const dados = linhas.map(l => ({ cod: String(l[kc]).trim(), nome: String(l[kn]).trim() })).filter(x => x.cod && x.nome);
      if(!dados.length) throw new Error("nenhuma linha com código e nome preenchidos");
      A.abrirConfirmacao({ tit: "ATUALIZAR BASE DE CLIENTES?", txt: `${dados.length.toLocaleString("pt-BR")} clientes encontrados em ${arq.name}. Clientes novos serão incluídos e os nomes dos existentes serão atualizados. Nenhum cliente e nenhuma solicitação são excluídos.`, onSim: async () => {
        let feitos = 0;
        for(let i = 0; i < dados.length; i += 1000){
          A.notifica(`Atualizando a base de clientes… ${Math.min(i + 1000, dados.length)} de ${dados.length}`, "info");
          const { data, error } = await sb.rpc("importar_clientes", { p_linhas: dados.slice(i, i + 1000) });
          if(error){ A.notifica("A atualização parou com erro: " + error.message, "err"); break; }   /* nunca apaga clientes nem solicitações: só inclui novos e atualiza nomes */
          feitos += data || 0;
        }
        A.notifica(`Base de clientes atualizada: ${feitos.toLocaleString("pt-BR")} clientes incluídos ou atualizados.`, "ok");
        listarClientes();
      } });
    }catch(e){ A.notifica("Não foi possível ler a planilha: " + (e && e.message ? e.message : e), "err"); }
  }
  async function abrirCliente(c){
    if(!c) return;
    if(NUVEM.tela !== "clientes"){ NUVEM.abrindoCliente = true; irPara("clientes"); NUVEM.abrindoCliente = false; }
    NUVEM.clienteAberto = c;
    const pg = $$("nvClientes");
    pg.innerHTML = `<p class="nv-vazio">Carregando…</p>`;
    const { data, error } = await sb.rpc("solicitacoes_do_cliente", { p_cod: c.cod });
    const L = error ? [] : (data || []);
    const n = k => L.filter(s => (k === "and" ? !["aprovado", "recusado"].includes(s.status) : s.status === k)).length;
    pg.innerHTML = `<div class="nv-hl">
        <div class="nv-hl-top">${objIco(sol("cliente"), "cli")}<div class="nv-hl-tit"><small class="nv-trilha">CLIENTE</small><h1>${escH(c.nome)}</h1></div><span class="nv-esp"></span>
          <div class="nv-cli-acoes"><button type="button" class="nv-btn sec nv-btn-ico" data-novo="TROCA">${sol("troca")}NOVA SUBSTITUIÇÃO</button><button type="button" class="nv-btn sec nv-btn-ico" data-novo="ESTORNO">${sol("dinheiro")}NOVA RESTITUIÇÃO</button></div></div>
        <dl class="nv-hl-campos"><div class="nv-hl-f"><dt>COD CLIENTE</dt><dd>${escH(c.cod)}</dd></div><div class="nv-hl-f"><dt>SOLICITAÇÕES</dt><dd>${L.length}</dd></div><div class="nv-hl-f"><dt>EM ANDAMENTO</dt><dd>${n("and")}</dd></div><div class="nv-hl-f"><dt>APROVADO</dt><dd>${n("aprovado")}</dd></div><div class="nv-hl-f"><dt>REPROVADO</dt><dd>${n("recusado")}</dd></div></dl></div>
      <div class="nv-bloco nv-cartao"><div class="nv-card-h">${objIco(ICO.ticket, "wf")}<h3 class="nv-h3">SOLICITAÇÕES DO CLIENTE (${L.length})</h3></div>
        ${error ? `<p class="nv-vazio">Não foi possível carregar as solicitações: ${escH(error.message)}</p>` : `<div class="nv-tabela-box nv-cli-sol"><table class="nv-tabela"><thead><tr><th><span class="nv-th-btn">PROTOCOLO</span></th><th><span class="nv-th-btn">SOLICITAÇÃO</span></th><th><span class="nv-th-btn">ETAPA</span></th><th><span class="nv-th-btn">SOLICITANTE</span></th><th><span class="nv-th-btn">ABERTO EM</span></th><th><span class="nv-th-btn">ATUALIZADO</span></th></tr></thead>
          <tbody>${L.map(s => { const st = STATUS[s.status] || STATUS.analise, ok = NUVEM.lista.some(x => x.id === s.id);
            return `<tr${ok ? ` data-id="${s.id}" tabindex="0"` : ' class="nv-sem-acesso"'}><td class="nv-td-num">${ok ? `<a href="#" tabindex="-1">${escH(s.protocolo || "Nº " + s.id)}</a>` : escH(s.protocolo || "Nº " + s.id)}</td><td>${escH(tipoNome(s.tipo))}</td><td><span class="nv-st ${st.cls}">${st.txt}</span></td><td>${escH(s.solicitante_nome || "—")}</td><td>${quando(s.criado_em)}</td><td>${quando(s.atualizado_em)}</td></tr>`; }).join("") || '<tr><td colspan="6" class="nv-vazio">Nenhuma solicitação para este cliente.</td></tr>'}</tbody></table></div>`}
      </div>`;
    pg.querySelectorAll("tr[data-id]").forEach(tr => { const abre = e => { if(e) e.preventDefault(); abrirDetalhe(+tr.dataset.id); }; tr.addEventListener("click", abre); tr.addEventListener("keydown", e => { if(e.key === "Enter") abre(e); }); });
    pg.querySelectorAll("[data-novo]").forEach(b => b.addEventListener("click", () => novaParaCliente(b.dataset.novo, c)));
  }
  /* nova solicitação já com o cliente preenchido */
  function novaParaCliente(tipo, c){
    irPara("tipos");
    document.querySelectorAll(".nv-mi").forEach(b => b.classList.toggle("on", b.dataset.v === "tipos"));
    A.abrirFormulario(tipo);
    setTimeout(() => {
      [["crm", c.cod], ["cliente", c.nome]].forEach(([id, v]) => { const el = $$(id); if(!el) return; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); });
      A.notifica(`Nova solicitação para ${c.nome} (${c.cod}).`, "info");
    }, 450);
  }
  /* código do cliente na solicitação: busca o nome na base */
  function ligarCodigoCliente(){
    const crm = $$("crm"); if(!crm || crm.dataset.nvCli) return; crm.dataset.nvCli = "1";
    const dica = document.createElement("small"); dica.className = "nv-crm-dica"; dica.hidden = true; crm.insertAdjacentElement("afterend", dica);
    const busca = async () => {
      if(NUVEM.preview) return;
      const cod = crm.value.trim().toUpperCase(); if(!cod){ dica.hidden = true; return; }
      const { data } = await sb.from("clientes").select("cod,nome").eq("cod", cod).maybeSingle();
      if(crm.value.trim().toUpperCase() !== cod) return;
      if(data){ const nm = $$("cliente"); if(nm && nm.value !== data.nome){ nm.value = data.nome; nm.dispatchEvent(new Event("input", { bubbles: true })); nm.dispatchEvent(new Event("change", { bubbles: true })); }
        dica.textContent = "Cliente encontrado na base."; dica.className = "nv-crm-dica ok"; }
      else { dica.textContent = "Código não encontrado na base de clientes: informe o nome manualmente."; dica.className = "nv-crm-dica nao"; }
      dica.hidden = false;
    };
    crm.addEventListener("input", () => { clearTimeout(busca.t); busca.t = setTimeout(busca, 450); });
    crm.addEventListener("change", busca);
  }
  /* ---------- seriais utilizados ---------- */
  async function carregarSeriais(){
    const { data, error } = await sb.from("seriais_usados").select("*").order("usado_em", { ascending: false }).limit(2000);
    if(error){ $$("nvSerTab").innerHTML = `<tr><td colspan="7" class="nv-vazio">Não foi possível carregar os seriais: ${escH(error.message)}</td></tr>`; return; }
    NUVEM.seriais = data || []; desenharSeriais();
  }
  function desenharSeriais(){
    if(!$$("nvSerTab")) return; sincMenus();
    const q = ($$("nvSerBusca").value || "").toLowerCase(), sit = $$("nvSerSit").value, est = $$("nvSerEst").value;
    const L = (NUVEM.seriais || []).filter(r => (!q || [r.serial, r.protocolo, r.solicitante_nome].join(" ").toLowerCase().includes(q))
      && (!sit || (sit === "disp") === !!r.disponivel) && (!est || r.estoque === est));
    const adm = papel() === "supervisao" || coringa(), emUso = (NUVEM.seriais || []).filter(r => !r.disponivel).length;
    $$("nvSerMeta").textContent = `${L.length} ${L.length === 1 ? "SERIAL" : "SERIAIS"} · ${emUso} EM USO · ${(NUVEM.seriais || []).length - emUso} ${(NUVEM.seriais || []).length - emUso === 1 ? "DISPONÍVEL" : "DISPONÍVEIS"}`;
    $$("nvSerTab").innerHTML = L.length ? L.map(r => {
      const tk = NUVEM.lista.find(s => s.id === r.solicitacao_id);
      return `<tr>
        <td class="nv-td-num"><b>${escH(r.serial)}</b></td><td>${escH(r.estoque || "—")}</td>
        <td>${tk ? `<a href="#" class="nv-ser-tk" data-id="${tk.id}">${escH(r.protocolo || numero(tk))}</a>` : escH(r.protocolo || "—")}</td>
        <td>${escH(r.solicitante_nome || "—")}</td><td>${quando(r.usado_em)}</td>
        <td><span class="nv-st ${r.disponivel ? "st-apr" : "st-aju"}">${r.disponivel ? "DISPONÍVEL" : "EM USO"}</span>${r.alterado_por ? `<small class="nv-ser-alt">Alterado por ${escH(r.alterado_por)} · ${quando(r.alterado_em)}</small>` : ""}</td>
        ${adm ? `<td><button type="button" class="nv-btn sec nv-ser-bt" data-serial="${escH(r.serial)}" data-disp="${r.disponivel ? "0" : "1"}">${r.disponivel ? "MARCAR EM USO" : "MARCAR DISPONÍVEL"}</button></td>` : ""}</tr>`; }).join("")
      : `<tr><td colspan="7" class="nv-vazio">Nenhum serial encontrado.</td></tr>`;
    $$("nvSerTab").querySelectorAll(".nv-ser-tk").forEach(a => a.addEventListener("click", e => { e.preventDefault(); abrirDetalhe(+a.dataset.id); }));
    $$("nvSerTab").querySelectorAll(".nv-ser-bt").forEach(b => b.addEventListener("click", async () => {
      const disp = b.dataset.disp === "1"; b.disabled = true;
      const { error } = await sb.rpc("definir_serial_disponivel", { p_serial: b.dataset.serial, p_disponivel: disp });
      if(error){ A.notifica("Não foi possível alterar o serial: " + error.message, "err"); b.disabled = false; return; }
      A.notifica(`Serial ${b.dataset.serial} marcado como ${disp ? "disponível" : "em uso"}.`, "ok"); carregarSeriais();
    }));
  }
  /* confere se o serial de depósito escolhido já está em uso por outro ticket */
  async function conferirSerial(soAvisar){
    if(A.tipoAtual !== "TROCA") return true;
    const serial = (($$("serialTroca") || {}).value || "").trim().toUpperCase(), est = (($$("estoque") || {}).value || "").trim().toUpperCase();
    if(!serial || !DEPOSITO.includes(est)) return true;
    const { data } = await sb.from("seriais_usados").select("*").eq("serial", serial).maybeSingle();
    if(data && !data.disponivel && data.solicitacao_id !== NUVEM.editId){
      const msg = `O serial ${serial} (${data.estoque}) já foi utilizado no ticket ${data.protocolo || "—"} por ${data.solicitante_nome || "—"}. Escolha outra máquina.`;
      A.notifica(msg, soAvisar ? "warn" : "err");
      const f = $$("serialTroca").closest(".f"); if(f) f.classList.add("invalid");
      if(!soAvisar){ A.setStatus(msg, "err"); const L = secoesVisiveis(), i = L.findIndex(x => x.fs.contains($$("serialTroca"))); if(i >= 0) irAba(i); }
      return false;
    }
    return true;
  }
  /* aviso de 2 dias na diretoria para a segunda aprovação (uma vez por ticket a cada dia) */
  function avisarDiretoria(){
    if(!NUVEM.perfil) return;
    const hoje = new Date().toISOString().slice(0, 10);
    NUVEM.lista.filter(s => foraSla(s) && minhaVez(s)).forEach(s => {
      const k = "nv-sla-" + s.id + "-" + s.status + "-" + hoje;
      if(sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
      const tk = `O ticket ${numero(s)} (${s.cliente || "cliente não informado"})`;
      A.notifica(etapaDe(s) === "aprovacao" ? `${tk} passou do SLA de 2 dias úteis aguardando aprovação: informe o retorno do e-mail (aprovado ou reprovado).`
        : s.status === "correcao" ? `${tk} passou do SLA de 1 dia útil para correção.`
        : `${tk} passou do SLA de ${SLA[s.status]} ${SLA[s.status] === 1 ? "dia útil" : "dias úteis"} em ${(STATUS[s.status] || STATUS.analise).txt.toLowerCase()}.`, "warn");
    });
  }
  setInterval(() => { if(NUVEM.perfil) avisarDiretoria(); }, 30 * 60 * 1000);

  /* ---------- página do ticket ---------- */
  /* protocolo do Movidesk (não vale para o número de processo do jurídico) */
  const linkMovidesk = s => { const p = String((s.dados && s.dados.protocolo) || "").trim(); return p ? "https://avell.movidesk.com/Ticket/EditByProtocol/" + encodeURIComponent(p) : ""; };
  function fecharDetalhe(){ NUVEM.aberto = null; }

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
    if(NUVEM.tela !== "ticket") irPara("ticket");
    NUVEM.aberto = id;
    const pg = $$("nvTicket");
    if(!pg.dataset.id || +pg.dataset.id !== id) pg.innerHTML = `<p class="nv-vazio">Carregando…</p>`;
    pg.dataset.id = id;
    const [r1, r2, anexos] = await Promise.all([
      sb.from("solicitacoes").select("*").eq("id", id).maybeSingle(),
      sb.from("eventos").select("*").eq("solicitacao_id", id).order("criado_em", { ascending: true }),
      carregarAnexos(id)
    ]);
    if(NUVEM.aberto !== id) return;
    if(r1.error || !r1.data){ pg.innerHTML = `<p class="nv-vazio">Não foi possível abrir o ticket${r1.error ? ": " + escH(r1.error.message) : "."}</p>`; return; }
    const sol = r1.data, evs = r2.data || [];
    const { previa, secs } = await comDados(sol, () => {
      try{ A.render(); }catch(e){}
      return { previa: $$("sheet").innerHTML, secs: secoesVisiveis().map(x => ({ nome: x.nome, campos: valoresSec(x.fs, true) })).filter(x => x.campos.length) };
    });
    const st = STATUS[sol.status] || STATUS.analise;
    const ultRecusa = [...evs].reverse().find(e => e.acao === "recusado" || e.acao === "ajustes");
    const vez = podeAgir(sol);
    const etapaDecisao = vez && ["analise", "aprovacao"].includes(etapaDe(sol)) ? etapaDe(sol) : null;
    const corrigir = vez && etapaDe(sol) === "correcao";
    const rotulos = {
      analise:   { tit: "ANÁLISE", sim: "ENCAMINHAR PARA APROVAÇÃO", nao: "ENVIAR PARA CORREÇÃO", rep: "REPROVAR", ph: "Motivo da decisão (obrigatório)", dica: "Ao encaminhar, o PDF da solicitação é baixado para você enviar por e-mail." },
      aprovacao: { tit: "RETORNO DA APROVAÇÃO", sim: "APROVADO", nao: "REPROVADO", ph: "Motivo (obrigatório se reprovado)", dica: "Informe o retorno recebido por e-mail." }
    }[etapaDecisao] || null;
    /* path (barra de etapas em seta) */
    const fim = ["aprovado", "recusado"].includes(sol.status);
    const pos = { analise: 0, correcao: 0, aprovacao: 1, aprovado: 2, recusado: 2 }[etapaDe(sol)] || 0;
    const corr = ["correcao", "ajustes"].includes(sol.status);
    const path = [["AGUARDANDO ANÁLISE", "SLA 2 dias úteis"], ["AGUARDANDO APROVAÇÃO", "Por e-mail · SLA 2 dias úteis"],
      [sol.status === "recusado" ? "REPROVADO" : sol.status === "aprovado" ? "APROVADO" : "FINALIZADO", "Aprovado ou reprovado"]].map(([t, d], i) => {
      let cls = i < pos || (fim && i < 2) ? "comp" : i === pos ? "atual" : "inc";
      if(i === 2 && fim) cls = sol.status === "recusado" ? "perd" : "ganho";
      if(i === 0 && corr){ cls = "aviso"; t = "AGUARDANDO CORREÇÃO"; d = "Com o solicitante · SLA 1 dia útil"; }
      return `<li class="nv-path-i ${cls}" title="${t} · ${d}"><span class="nv-path-ico">${cls === "comp" || cls === "ganho" ? ICO.ok : ""}</span><span class="nv-path-t">${t}</span></li>`; }).join("");
    const ehEst = sol.tipo === "ESTORNO";
    const campo = (rot, val) => `<div class="nv-hl-f"><dt>${rot}</dt><dd>${val}</dd></div>`;
    pg.innerHTML = `
      <div class="nv-hl">
        <div class="nv-hl-top">
          ${objIco(ehEst ? ICO.dinheiro : ICO.troca, ehEst ? "est" : "tro")}
          <div class="nv-hl-tit"><small class="nv-trilha">SOLICITAÇÃO · ${escH(tipoNome(sol.tipo).toUpperCase())}</small><h1>${linkMovidesk(sol) ? `<a class="nv-movi" href="${linkMovidesk(sol)}" target="_blank" rel="noopener" data-tip="Abrir no Movidesk">${escH(numero(sol))}${sol_("externo")}</a>` : escH(numero(sol))}</h1></div>
          <span class="nv-st ${st.cls}">${st.txt}</span><span class="nv-esp"></span>
          <div class="nv-bgrupo">
            <button type="button" class="nv-ico nv-ico-box" id="nvPdf" aria-label="Baixar PDF" data-tip="Baixar PDF">${ICO.pdf}</button>
            ${papel() === "supervisao" || coringa() ? `<button type="button" class="nv-ico nv-ico-box nv-perigo" id="nvExcluir" aria-label="Excluir ticket" data-tip="Excluir ticket">${sol_("lixo")}</button>` : ""}
          </div>
        </div>
        <dl class="nv-hl-campos">
          ${campo("CLIENTE", escH(sol.cliente || "—"))}
          ${campo("SOLICITANTE", escH(sol.solicitante_nome))}
          ${campo("ABERTO EM", quando(sol.criado_em))}
          ${campo("NA ETAPA DESDE", quando(sol.etapa_desde || sol.atualizado_em))}
          ${campo("PRAZO DA ETAPA", selo(sol) || "—")}
          ${campo("VERSÃO", sol.versao)}
        </dl>
      </div>
      <div class="nv-bloco nv-path-card"><ol class="nv-path">${path}</ol>
        ${foraSla(sol) ? `<p class="nv-alerta">Fora do SLA: a etapa ${escH(st.txt.toLowerCase())} passou do prazo.</p>` : ""}</div>
      <div class="nv-tk-grid">
        <div class="nv-tk-esq">
          <div class="nv-bloco nv-tabs-card">
            <div class="nv-tabs" role="tablist">
              <button type="button" role="tab" class="nv-tab on" data-t="det" aria-selected="true">DETALHES</button>
              <button type="button" role="tab" class="nv-tab" data-t="reg" aria-selected="false">REGISTRO (PDF)</button>
            </div>
            <div class="nv-tabp" data-t="det">${secs.map((x, k) => `
              <section class="nv-dsec"><button type="button" class="nv-dsec-h" aria-expanded="true">${ICO.seta}<span>${escH(x.nome)}</span></button>
                ${agrupar(x.campos) ? `<div class="nv-dtab">${tabelaGrupo(agrupar(x.campos), "nv-grupo")}</div>` : `<dl class="nv-dgrid">${x.campos.map(([a, b]) => `<div class="nv-df${b.length > 70 ? " lg" : ""}"><dt>${escH(a)}</dt><dd>${escH(b)}</dd></div>`).join("")}</dl>`}</section>`).join("") || `<p class="nv-vazio">Sem dados para exibir.</p>`}</div>
            <div class="nv-tabp" data-t="reg" hidden><div class="nv-previa"><div class="nv-previa-in">${htmlRegistro(sol, secs, evs, anexos)}</div></div></div>
          </div>
        </div>
        <aside class="nv-tk-dir">
          ${rotulos ? `<div class="nv-bloco nv-acoes nv-cartao"><div class="nv-card-h">${objIco(ICO.decisao, "dec")}<h3 class="nv-h3">${rotulos.tit}</h3></div>
            <p class="nv-dica">${rotulos.dica}</p>
            <textarea id="nvComent" placeholder="${rotulos.ph}" maxlength="300"></textarea>
            <p class="nv-msg err" id="nvAcaoMsg" hidden></p>
            <div class="nv-bts">${rotulos.rep ? `<button type="button" class="nv-btn sec nv-btn-perigo" id="nvReprovar">${rotulos.rep}</button>` : ""}<button type="button" class="nv-btn sec" id="nvRecusar">${rotulos.nao}</button><button type="button" class="nv-btn" id="nvAprovar">${rotulos.sim}</button></div></div>` : ""}
          ${corrigir ? `<div class="nv-bloco nv-acoes nv-cartao"><div class="nv-card-h">${objIco(ICO.decisao, "aviso")}<h3 class="nv-h3">CORREÇÃO PEDIDA</h3></div>${ultRecusa && ultRecusa.comentario ? `<p class="nv-pedido">${escH(ultRecusa.comentario)}</p>` : ""}
            <div class="nv-bts"><button type="button" class="nv-btn" id="nvCorrigir">CORRIGIR E REENVIAR</button></div></div>` : ""}
          ${sol.status === "recusado" && ultRecusa && ultRecusa.comentario ? `<div class="nv-bloco nv-acoes nv-cartao"><div class="nv-card-h">${objIco(ICO.fechar, "perd")}<h3 class="nv-h3">MOTIVO DA REPROVAÇÃO</h3></div><p class="nv-pedido">${escH(ultRecusa.comentario)}</p></div>` : ""}
          <div class="nv-bloco nv-cartao"><div class="nv-card-h">${objIco(ICO.hist, "hist")}<h3 class="nv-h3">HISTÓRICO (${evs.length})</h3></div>
            <ol class="nv-linha nv-tl">${[...evs].reverse().map(e => { const t = e.para === "recusado" ? "rep" : e.para === "correcao" || e.acao === "ajustes" ? "cor" : e.para === "aprovado" ? "apr" : e.para === "aprovacao" ? "enc" : "env";
              return `<li class="ac-${e.acao} tl-${t}${e.de === "aprovacao" || e.de === "diretoria" ? " ac-dir" : ""}"><i>${sol_({ env: "enviar", enc: "prox", apr: "ok", cor: "alerta", rep: "fechar" }[t])}</i><div><b>${escH(textoEvento(e).toUpperCase())}</b><small>${escH(e.autor_nome || "")} · ${quando(e.criado_em)}</small>${e.comentario ? `<p>${escH(e.comentario)}</p>` : ""}</div></li>`; }).join("")}</ol></div>
          <div class="nv-bloco nv-cartao nv-anexos" id="nvAnxTk">${cabAnexos(`ANEXOS (${anexos.length})`, "nvAnxTkInp")}
            <ul class="nv-anx-lista">${anexos.length ? anexos.map(a => `<li><span class="nv-anx-ico">${sol_(a.tipo === "image/png" ? "arqimg" : "arqpdf")}</span>
              <span class="nv-anx-txt"><a href="#" class="nv-anx-nome" data-a="${a.id}">${escH(a.nome)}</a><small>${escH(a.enviado_por_nome || "")} · ${quando(a.criado_em)} · ${tamTxt(a.tamanho)}</small></span>
              ${a.enviado_por === NUVEM.perfil.id || papel() === "supervisao" || coringa() ? `<button type="button" class="nv-ico nv-ico-box nv-perigo" data-x="${a.id}" aria-label="Excluir ${escH(a.nome)}" data-tip="Excluir anexo">${sol_("lixo")}</button>` : ""}</li>`).join("")
              : `<li class="nv-anx-vazio">Nenhum anexo neste ticket.</li>`}</ul></div>
        </aside>
      </div>`;
    limite300($$("nvComent"));
    const anxTk = $$("nvAnxTk");
    zonaArquivos(anxTk, async arqs => { anxTk.classList.add("enviando"); const n = await enviarAnexos(sol.id, arqs); anxTk.classList.remove("enviando"); if(n) A.notifica(`${n} ${n === 1 ? "anexo incluído" : "anexos incluídos"} no ticket ${numero(sol)}.`, "ok"); abrirDetalhe(sol.id); });
    anxTk.querySelectorAll(".nv-anx-nome[data-a]").forEach(l => l.addEventListener("click", e => { e.preventDefault(); const a = anexos.find(x => x.id === +l.dataset.a); if(a) baixarAnexo(a); }));
    anxTk.querySelectorAll("button[data-x]").forEach(b => b.addEventListener("click", () => { const a = anexos.find(x => x.id === +b.dataset.x); if(!a) return;
      A.abrirConfirmacao({ tit: "EXCLUIR ANEXO?", txt: `O arquivo ${a.nome} será excluído do ticket.`, onSim: async () => {
        const { data, error } = await sb.rpc("excluir_anexo", { p_anexo: a.id });
        if(error){ A.notifica("Não foi possível excluir o anexo: " + error.message, "err"); return; }
        await sb.storage.from("anexos").remove([data || a.caminho]); A.notifica(`Anexo ${a.nome} excluído.`, "warn"); abrirDetalhe(sol.id); } }); }));
    pg.querySelectorAll(".nv-tab").forEach(b => b.addEventListener("click", () => {
      pg.querySelectorAll(".nv-tab").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", String(on)); });
      pg.querySelectorAll(".nv-tabp").forEach(x => x.hidden = x.dataset.t !== b.dataset.t);
      if(b.dataset.t === "reg") ajustaPrevia();
    }));
    pg.querySelectorAll(".nv-dsec-h").forEach(b => b.addEventListener("click", () => { const ab = b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", String(ab)); b.nextElementSibling.hidden = !ab; }));
    ajustaPrevia();
    $$("nvPdf").addEventListener("click", async () => {
      const b = $$("nvPdf"); b.disabled = true;
      document.body.classList.add("nv-gerando");
      try{ await baixarPdf(sol.id); }
      catch(e){ A.notifica("Não foi possível gerar o PDF" + (e && e.message ? ": " + e.message : "."), "err"); }
      finally{ b.disabled = false; document.body.classList.remove("nv-gerando"); }
    });
    if(rotulos){
      const decidir = async aprovar => {
        const c = $$("nvComent").value.trim(), m = $$("nvAcaoMsg");
        const exige = etapaDecisao !== "aprovacao" || !aprovar;
        if(exige && !c){ m.textContent = "Informe o motivo da decisão."; m.hidden = false; $$("nvComent").focus(); return; }
        $$("nvRecusar").disabled = $$("nvAprovar").disabled = true;
        const { error } = await sb.rpc("decidir_solicitacao", { p_id: sol.id, p_aprovar: aprovar, p_motivo: c || null });
        if(error){ m.textContent = "Não foi possível concluir: " + error.message; m.hidden = false; $$("nvRecusar").disabled = $$("nvAprovar").disabled = false; return; }
        const destino = { analise: aprovar ? "aguardando aprovação" : "aguardando correção", aprovacao: aprovar ? "aprovado" : "reprovado" }[etapaDecisao];
        A.notifica(`Ticket ${numero(sol)} movido para ${destino}.`, aprovar ? "ok" : "warn");
        /* encaminhado para aprovação: baixa o PDF para enviar por e-mail */
        if(etapaDecisao === "analise" && aprovar){
          document.body.classList.add("nv-gerando");
          try{ await baixarPdf(sol.id); A.notifica(`PDF do ticket ${numero(sol)} baixado: envie por e-mail para aprovação.`, "info"); }
          catch(e){ A.notifica("O ticket foi encaminhado, mas não foi possível gerar o PDF" + (e && e.message ? ": " + e.message : ".") + " Use o botão de PDF no ticket.", "err"); }
          finally{ document.body.classList.remove("nv-gerando"); }
        }
        await carregarLista(); abrirDetalhe(sol.id);
      };
      $$("nvAprovar").addEventListener("click", () => decidir(true));
      if($$("nvReprovar")) $$("nvReprovar").addEventListener("click", async () => {
        const c = $$("nvComent").value.trim(), m = $$("nvAcaoMsg");
        if(!c){ m.textContent = "Informe o motivo da reprovação."; m.hidden = false; $$("nvComent").focus(); return; }
        const bts = ["nvReprovar", "nvRecusar", "nvAprovar"].map($$); bts.forEach(b => b.disabled = true);
        const { error } = await sb.rpc("reprovar_solicitacao", { p_id: sol.id, p_motivo: c });
        if(error){ m.textContent = "Não foi possível reprovar: " + error.message; m.hidden = false; bts.forEach(b => b.disabled = false); return; }
        A.notifica(`Ticket ${numero(sol)} reprovado.`, "warn");
        await carregarLista(); abrirDetalhe(sol.id);
      });
      $$("nvRecusar").addEventListener("click", () => decidir(false));
    }
    if($$("nvExcluir")) $$("nvExcluir").addEventListener("click", () => A.abrirConfirmacao({ tit: "EXCLUIR TICKET?", txt: `O ticket ${numero(sol)} e todo o histórico dele serão excluídos. Essa ação não pode ser desfeita.`, onSim: async () => {
      const caminhos = anexos.map(a => a.caminho);
      const { error } = await sb.rpc("excluir_solicitacao", { p_id: sol.id });
      if(!error && caminhos.length) await sb.storage.from("anexos").remove(caminhos);
      if(error){ A.notifica("Não foi possível excluir: " + error.message, "err"); return; }
      A.notifica(`Ticket ${numero(sol)} excluído.`, "warn"); await carregarLista(); irPara("workflow");
    } }));
    if(corrigir) $$("nvCorrigir").addEventListener("click", () => corrigirTicket(sol, ultRecusa ? ultRecusa.comentario : ""));
  }

  /* ---------- PDF no formato de registro do Salesforce ---------- */
  const ALIAS_CMP = { "VALOR DE VENDA": "VALOR DO PRODUTO" };
  /* seção com campos que se repetem (ex.: mais de uma ordem de serviço): uma linha por item */
  function agrupar(campos){
    const rot = l => l.toUpperCase().trim(), cont = {};
    campos.forEach(([a]) => cont[rot(a)] = (cont[rot(a)] || 0) + 1);
    if(!Object.values(cont).some(n => n > 1)) return null;
    const grupos = []; let cur = [], vistos = new Set();
    campos.forEach(([a, b]) => { const k = rot(a); if(vistos.has(k)){ grupos.push(cur); cur = []; vistos = new Set(); } cur.push([k, b]); vistos.add(k); });
    if(cur.length) grupos.push(cur);
    const cols = [...new Set(grupos.flat().map(([k]) => k))];
    return { cols, linhas: grupos.map(g => { const m = new Map(g); return cols.map(c => m.get(c) || "—"); }) };
  }
  /* colunas de dias (ex.: DIAS DE OS) ganham total somando todas as linhas */
  const ehDias = c => /^DIAS\b/.test(c), numDias = v => { const m = String(v).match(/\d+/); return m ? +m[0] : null; };
  const fmtDias = v => { const n = numDias(v); return n === null ? v : `${n} ${n === 1 ? "dia" : "dias"}`; };
  function tabelaGrupo(g, cls){
    const temDias = g.cols.some(ehDias) && g.linhas.length > 1;
    const total = temDias ? `<tfoot><tr class="sfp-blk sfp-total"><td></td>${g.cols.map((c, j) => {
      if(j === 0) return `<td><b>TOTAL</b></td>`;
      if(!ehDias(c)) return "<td></td>";
      const soma = g.linhas.reduce((a, l) => a + (numDias(l[j]) || 0), 0);
      return `<td><b>${soma} ${soma === 1 ? "dia" : "dias"}</b></td>`; }).join("")}</tr></tfoot>` : "";
    return `<table class="${cls}"><thead><tr class="sfp-blk"><th>Nº</th>${g.cols.map(c => `<th>${escH(c)}</th>`).join("")}</tr></thead><tbody>${g.linhas.map((l, i) => `<tr class="sfp-blk"><td>${i + 1}</td>${l.map((v, j) => `<td>${escH(ehDias(g.cols[j]) ? fmtDias(v) : v)}</td>`).join("")}</tr>`).join("")}</tbody>${total}</table>`;
  }
  const ehAdq = n => /PRODUTO ADQUIRIDO/.test(n), ehTroca = n => /PRODUTO PARA TROCA/.test(n);
  function htmlRegistro(sol, secs, evs, anexos){
    const st = STATUS[sol.status] || STATUS.analise, ehEst = sol.tipo === "ESTORNO";
    const logo = (document.querySelector(".brand img") || {}).src || "";
    const fim = ["aprovado", "recusado"].includes(sol.status), corr = etapaDe(sol) === "correcao";
    const pos = { analise: 0, correcao: 0, aprovacao: 1, aprovado: 2, recusado: 2 }[etapaDe(sol)] || 0;
    const etapas = [["AGUARDANDO ANÁLISE"], ["AGUARDANDO APROVAÇÃO"], [sol.status === "recusado" ? "REPROVADO" : sol.status === "aprovado" ? "APROVADO" : "FINALIZADO"]].map(([t], i) => {
      let c = i < pos || (fim && i < 2) ? "comp" : i === pos ? "atual" : "inc";
      if(i === 2 && fim) c = sol.status === "recusado" ? "perd" : "ganho";
      if(i === 0 && corr){ c = "aviso"; t = "AGUARDANDO CORREÇÃO"; }
      return `<li class="${c}">${c === "comp" || c === "ganho" ? "✓ " : ""}${escH(t)}</li>`; }).join("");
    const linhas = campos => { const out = []; let par = [];
      campos.forEach(([a, b]) => { const f = `<div class="sfp-f"><dt>${escH(a)}</dt><dd>${escH(b)}</dd></div>`;
        if(b.length > 70){ if(par.length) out.push(par); par = []; out.push([f, "lg"]); } else { par.push(f); if(par.length === 2){ out.push(par); par = []; } } });
      if(par.length) out.push(par);
      return out.map(r => r[1] === "lg" ? `<div class="sfp-row sfp-blk lg">${r[0]}</div>` : `<div class="sfp-row sfp-blk">${r.join("")}</div>`).join(""); };
    const sec = (t, corpo) => `<section class="sfp-sec"><h2 class="sfp-sec-h sfp-blk">${escH(t)}</h2>${corpo}</section>`;
    const adq = secs.find(x => ehAdq(x.nome)), tro = secs.find(x => ehTroca(x.nome));
    let corpo = "";
    secs.forEach(x => {
      if(adq && tro && (x === adq || x === tro)){
        if(x !== adq) return;
        const norm = l => { const u = l.toUpperCase().trim(); return ALIAS_CMP[u] || u; }, ma = new Map(), mb = new Map();
        adq.campos.forEach(([a, b]) => ma.set(norm(a), b)); tro.campos.forEach(([a, b]) => mb.set(norm(a), b));
        const rot = [...new Set([...ma.keys(), ...mb.keys()])];
        corpo += sec("COMPARATIVO DE PRODUTOS", `<table class="sfp-cmp"><thead><tr class="sfp-blk"><th></th><th>PRODUTO ADQUIRIDO</th><th>PRODUTO PARA TROCA</th></tr></thead><tbody>${rot.map(r => {
          const a = ma.get(r), b = mb.get(r), dif = a && b && a !== b;
          return `<tr class="sfp-blk${dif ? " dif" : ""}"><th>${escH(r)}</th><td>${escH(a || "—")}</td><td>${escH(b || "—")}</td></tr>`; }).join("")}</tbody></table>`);
        return;
      }
      const g = agrupar(x.campos);
      corpo += sec(x.nome, g ? tabelaGrupo(g, "sfp-grupo") : linhas(x.campos));
    });
    const hist = (evs || []).map(e => `<tr class="sfp-blk"><td>${quando(e.criado_em)}</td><td><b>${escH(textoEvento(e).toUpperCase())}</b>${e.comentario ? `<br><span>${escH(e.comentario)}</span>` : ""}</td><td>${escH((e.autor_nome || "").toUpperCase())}</td></tr>`).join("");
    const agora = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    return `<div class="sfp nv-sheet">
      <header class="sfp-top sfp-blk">${logo ? `<img src="${logo}" alt="Avell">` : "<b>AVELL</b>"}<b class="sfp-forms">FORMS</b><span>REGISTRO DA SOLICITAÇÃO</span><small>Gerado em ${agora}</small></header>
      <section class="sfp-hl sfp-blk">
        <div class="sfp-hl-top"><span class="sfp-obj ${ehEst ? "est" : "tro"}">${ehEst ? ICO.dinheiro : ICO.troca}</span>
          <div><small>SOLICITAÇÃO · ${escH(tipoNome(sol.tipo).toUpperCase())}</small><h1>${escH(numero(sol))}</h1></div><em class="sfp-badge">${escH(st.txt.toUpperCase())}</em></div>
        <dl class="sfp-campos">
          <div><dt>CLIENTE</dt><dd>${escH(sol.cliente || "—")}</dd></div><div><dt>SOLICITANTE</dt><dd>${escH(sol.solicitante_nome || "—")}</dd></div>
          <div><dt>ABERTO EM</dt><dd>${quando(sol.criado_em)}</dd></div><div><dt>NA ETAPA DESDE</dt><dd>${quando(sol.etapa_desde || sol.atualizado_em)}</dd></div><div><dt>VERSÃO</dt><dd>${sol.versao || 1}</dd></div>
        </dl>
      </section>
      ${corpo}
      ${anexos && anexos.length ? sec(`ANEXOS (${anexos.length})`, `<table class="sfp-hist"><thead><tr class="sfp-blk"><th>ARQUIVO</th><th>ENVIADO POR</th><th>DATA</th></tr></thead><tbody>${anexos.map(a => `<tr class="sfp-blk"><td>${escH(a.nome)} <span>· ${tamTxt(a.tamanho)}</span></td><td>${escH((a.enviado_por_nome || "").toUpperCase())}</td><td>${quando(a.criado_em)}</td></tr>`).join("")}</tbody></table>`) : ""}
      ${hist ? sec("HISTÓRICO", `<table class="sfp-hist"><thead><tr class="sfp-blk"><th>DATA</th><th>AÇÃO</th><th>RESPONSÁVEL</th></tr></thead><tbody>${hist}</tbody></table>`) : ""}
    </div>`;
  }
  async function pdfRegistro(sol, secs, evs, anexos){
    const { jsPDF } = window.jspdf || {};
    if(!window.html2canvas || !jsPDF) throw new Error("bibliotecas de PDF indisponíveis");
    const box = document.createElement("div");
    box.className = "sfp-box"; box.style.cssText = "position:fixed;left:-12000px;top:0;width:794px;z-index:-1";
    box.innerHTML = htmlRegistro(sol, secs, evs, anexos); document.body.appendChild(box);
    try{
      if(document.fonts && document.fonts.ready) await document.fonts.ready;
      const raiz = box.firstElementChild, escala = 2;
      const canvas = await window.html2canvas(raiz, { scale: escala, backgroundColor: "#ffffff", useCORS: true, logging: false });
      const topo0 = raiz.getBoundingClientRect().top;
      const blocos = [...raiz.querySelectorAll(".sfp-blk")].map(el => { const r = el.getBoundingClientRect(); return { t: r.top - topo0, b: r.bottom - topo0, cab: el.classList.contains("sfp-sec-h") || el.tagName === "TR" && el.parentElement.tagName === "THEAD" }; });
      const total = raiz.offsetHeight, PAG = 1123, MT = 36, MB = 48;
      const paginas = []; let ini = 0;
      while(ini < total - 1){
        const util = PAG - MB - (paginas.length ? MT : 0), lim = ini + util;
        if(lim >= total){ paginas.push([ini, total]); break; }
        let corte = ini, k = -1;
        blocos.forEach((x, i) => { if(x.t >= ini - 0.5 && x.b <= lim){ if(x.b > corte){ corte = x.b; k = i; } } });
        while(k > 0 && blocos[k].cab && blocos[k].t > ini + 1){ corte = blocos[k].t; k--; }   /* título não fica sozinho no fim da página */
        if(corte <= ini + 40) corte = lim;
        paginas.push([ini, corte]); ini = corte;
      }
      const pdf = new jsPDF({ unit: "px", format: [794, 1123], hotfixes: ["px_scaling"] });
      paginas.forEach(([a, b], i) => {
        if(i) pdf.addPage([794, 1123]);
        const c = document.createElement("canvas"); c.width = canvas.width; c.height = Math.ceil((b - a) * escala);
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(canvas, 0, Math.floor(a * escala), canvas.width, c.height, 0, 0, canvas.width, c.height);
        pdf.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, i ? MT : 0, 794, b - a);
        pdf.setFontSize(9); pdf.setTextColor(112, 110, 107);
        pdf.text(`${numero(sol)} · ${tipoNome(sol.tipo)}`, 32, PAG - 20);
        pdf.text(`Página ${i + 1} de ${paginas.length}`, 794 - 32, PAG - 20, { align: "right" });
      });
      return pdf.output("blob");
    } finally { box.remove(); }
  }
  /* baixa o PDF com os dados atuais do ticket (etapa e histórico em dia) */
  async function baixarPdf(id){
    const [r1, r2] = await Promise.all([
      sb.from("solicitacoes").select("*").eq("id", id).maybeSingle(),
      sb.from("eventos").select("*").eq("solicitacao_id", id).order("criado_em", { ascending: true })
    ]);
    if(r1.error || !r1.data) throw new Error(r1.error ? r1.error.message : "ticket não encontrado");
    const sol = r1.data;
    const secs = await comDados(sol, () => { try{ A.render(); }catch(e){} return secoesVisiveis().map(x => ({ nome: x.nome, campos: valoresSec(x.fs, true) })).filter(x => x.campos.length); });
    const blob = await pdfRegistro(sol, secs, r2.data || [], await carregarAnexos(id));
    A.directSave(blob, nomeArquivo({ ...sol.dados, tipo: sol.tipo }));
    return sol;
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
      /* coringa corrigindo ticket de outro solicitante: mantém o solicitante original e as regras dele */
      const solOrig = sol.dados && sol.dados.solicitante;
      if(coringa() && solOrig){
        A.solLiberados.add(solOrig); A.solEscolher(solOrig);
        const como = $$("nvComo"); if(como){ if(![...como.options].some(o => o.value === solOrig)) como.add(new Option(solOrig, solOrig)); como.value = solOrig; sincMenus(); }
      }
      A.write({ ...A.blankData(), ...sol.dados, tipo: sol.tipo }); A.clearInvalid(); A.render(); A.saveDraft();
      $$("nvBannerTit").textContent = `CORRIGINDO O TICKET ${numero(sol)}`;
      $$("nvBannerTxt").textContent = comentario ? "Motivo da correção: " + comentario : "Faça as correções e reenvie para análise.";
      $$("nvBanner").hidden = false; nomeRegistro(); window.scrollTo(0, 0);
    };
    if(document.body.classList.contains("home")){ irPara("tipos"); A.abrirFormulario(sol.tipo); setTimeout(() => { carrega(); nomeRegistro(); }, 450); }
    else if(A.tipoAtual !== sol.tipo){ A.abrirFormulario(sol.tipo); setTimeout(carrega, 450); }
    else carrega();
  }
  function pararCorrecao(){ NUVEM.editId = null; NUVEM.editComentario = ""; const b = $$("nvBanner"); if(b) b.hidden = true; if($$("nvRecNome")) nomeRegistro(); }

  /* ---------- envio (chamado pelo botão da solicitação, depois da validação) ---------- */
  NUVEM.enviar = async d => {
    const btn = $$("submitBtn");
    if(!(await conferirSerial(false))) return;
    btn.disabled = true; A.setStatus("Enviando…");
    try{
      const era = NUVEM.editId;
      const r = era ? await sb.rpc("reenviar_solicitacao", { p_id: era, p_dados: d })
                    : await sb.rpc("enviar_solicitacao", { p_tipo: d.tipo, p_dados: d });
      if(r.error){ A.setStatus("Não foi possível enviar: " + r.error.message, "err"); A.notifica("Não foi possível enviar: " + r.error.message, "err"); return; }
      const idTk = era || r.data;
      if(NUVEM.pend.length && idTk){ A.setStatus("Enviando anexos…"); await enviarAnexos(idTk, NUVEM.pend.slice()); }
      NUVEM.pend = []; desenharPendentes();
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
      .on("postgres_changes", { event: "*", schema: "public", table: "solicitacoes" }, () => carregarLista().then(() => { if(NUVEM.aberto && NUVEM.tela === "ticket" && !document.querySelector("#nvComent:focus") && !($$("nvComent") && $$("nvComent").value)) abrirDetalhe(NUVEM.aberto); }))
      .on("postgres_changes", { event: "*", schema: "public", table: "anexos" }, () => { if(NUVEM.aberto && NUVEM.tela === "ticket" && !document.querySelector("#nvComent:focus") && !($$("nvComent") && $$("nvComent").value)) abrirDetalhe(NUVEM.aberto); })
      .on("postgres_changes", { event: "*", schema: "public", table: "reportes" }, () => carregarReportes(true))
      .on("postgres_changes", { event: "*", schema: "public", table: "seriais_usados" }, () => { if(NUVEM.tela === "seriais") carregarSeriais(); })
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
        else if(ev.acao === "aprovado" && ev.para === "aprovacao") msg = meu ? `O seu ${tk} foi analisado e está aguardando aprovação.` : `O ${tk} passou para aguardando aprovação.`;
        else if(ev.para === "aprovado"){ msg = `O ${tk} foi aprovado.`; tipo = "ok"; }
        else if(ev.para === "recusado"){ msg = `O ${tk} foi reprovado.`; tipo = "err"; }
        if(msg) A.notifica(msg, tipo);
        const chegou = (["analise", "aprovacao"].includes(ev.para) && (papel() === "supervisao" || coringa())) || (ev.para === "correcao" && meu);
        if(chegou && msg) alertarChegada(msg);
      })
      .subscribe();
  }

  /* ---------- alerta de ticket recebido: som + notificação do sistema (quando a aba está em segundo plano) ---------- */
  let somCtx = null;
  const liberarSom = () => { try{ somCtx = somCtx || new (window.AudioContext || window.webkitAudioContext)(); if(somCtx.state === "suspended") somCtx.resume(); }catch(e){} 
    if(window.Notification && Notification.permission === "default" && NUVEM.perfil && !liberarSom.pediu){ liberarSom.pediu = true; try{ Notification.requestPermission(); }catch(e){} } };
  ["click", "keydown"].forEach(ev => document.addEventListener(ev, liberarSom, { passive: true }));
  function tocarSom(){
    try{
      somCtx = somCtx || new (window.AudioContext || window.webkitAudioContext)(); if(somCtx.state === "suspended") somCtx.resume();
      const t0 = somCtx.currentTime;
      [[880, 0], [1318.5, .16]].forEach(([f, d]) => { const o = somCtx.createOscillator(), g = somCtx.createGain();
        o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.25, t0 + d + .02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + .45);
        o.connect(g).connect(somCtx.destination); o.start(t0 + d); o.stop(t0 + d + .5); });
    }catch(e){}
  }
  function alertarChegada(msg){
    tocarSom();
    if(document.hidden && window.Notification && Notification.permission === "granted"){ try{ const n = new Notification("AVELL FORMS", { body: msg, tag: "avell-forms-" + Date.now() }); n.onclick = () => { window.focus(); n.close(); }; }catch(e){} }
  }
  NUVEM.tocarSom = tocarSom;
  /* abre o ticket pela notificação do sininho */
  document.addEventListener("click", e => {
    if(e.target.closest && e.target.closest(".sino-del")) return;
    const li = e.target.closest && e.target.closest("#sinoLista li");
    if(!li || !NUVEM.perfil) return;
    if(/reporte/i.test(li.textContent)) return irPara("reportes");
    const s = NUVEM.lista.find(x => (x.protocolo && li.textContent.includes(x.protocolo)) || li.textContent.includes("Nº " + x.id + " "));
    if(s) abrirDetalhe(s.id);
  });
})();
