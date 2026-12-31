// AVELL FORMS → Movidesk: envia as ações internas da fila "movidesk_fila" ao ticket com o mesmo protocolo.
// Segredos usados (nenhum fica no código):
//   MOVIDESK_TOKEN            → token da API do Movidesk (Edge Functions > Secrets)
//   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY → fornecidos automaticamente pelo Supabase
// Chamada pelo próprio banco (gatilho e agendamento a cada minuto), com o segredo interno do Vault.
import { createClient } from "npm:@supabase/supabase-js@2";

const API = "https://api.movidesk.com/public/v1";
const POR_EXECUCAO = 4;          // cada item usa até 2 chamadas: fica abaixo de 10 por minuto
const MAX_TENTATIVAS = 6;

const resp = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
// formato das ações: cartão no estilo do AVELL FORMS (inspirado no Salesforce)
//   ANÁLISE DE SUBSTITUIÇÃO VIA AVELL FORMS      → cabeçalho em negrito
//   AÇÃO: INFORMOU O RETORNO: APROVADO           → selo colorido conforme o resultado
//   RESPONSÁVEL AÇÃO: KELVIN AGUIAR · 31/12/2026 02:12
//   COMENTÁRIO: Autorizado.                      → texto normal
const caixaAlta = (t: string) => t.trim().replace(/\.+$/, "").toLocaleUpperCase("pt-BR");
const frase = (t: string) => {
  let x = t.trim().replace(/\s+/g, " ");
  if (x === x.toLocaleUpperCase("pt-BR") && /[A-ZÀ-Ý]/.test(x)) x = x.toLocaleLowerCase("pt-BR");   // digitado todo em maiúsculas
  x = x.charAt(0).toLocaleUpperCase("pt-BR") + x.slice(1);
  return /[.!?…]$/.test(x) ? x : x + ".";
};
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const corAcao = (t: string) =>
  /REPROV/.test(t) ? ["#BA0517", "#FEF1EE"] :
  /APROVADO|APROVOU/.test(t) ? ["#2E844A", "#EBF7E6"] :
  /CORREÇÃO/.test(t) ? ["#A96404", "#FEF1E1"] : ["#0176D3", "#EEF4FF"];
const htmlAcao = (i: { texto: string; origem?: string | null; titulo?: string | null; autor?: string | null; quando_txt?: string | null; comentario?: string | null }) => {
  const acao = caixaAlta(i.titulo || i.texto), [cor, fundo] = corAcao(acao);
  const fonte = "font-family:'Segoe UI',Arial,Helvetica,sans-serif;";
  const rot = `padding:8px 14px;${fonte}font-size:12px;color:#706E6B;white-space:nowrap;vertical-align:middle;width:1%;`;
  const val = `padding:8px 14px 8px 0;${fonte}font-size:13px;color:#181818;vertical-align:middle;`;
  const linha = (r: string, v: string, ultima = false) =>
    `<tr><td style="${rot}${ultima ? "" : "border-bottom:1px solid #E5E5E5;"}">${r}</td><td style="${val}${ultima ? "" : "border-bottom:1px solid #E5E5E5;"}">${v}</td></tr>`;
  const quem = [i.autor, i.quando_txt].filter(Boolean).join(" · ");
  const linhas = [
    ["AÇÃO:", `<span style="display:inline-block;padding:2px 10px;border-radius:12px;background:${fundo};color:${cor};${fonte}font-size:12px;font-weight:700;">${esc(acao)}</span>`],
    ...(quem ? [["RESPONSÁVEL AÇÃO:", esc(caixaAlta(quem))]] : []),
    ...(i.comentario ? [["COMENTÁRIO:", esc(frase(i.comentario))]] : []),
  ];
  return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border:1px solid #DDDBDA;border-left:4px solid ${cor};border-radius:4px;background:#FFFFFF;max-width:620px;">`
    + `<tr><td colspan="2" style="padding:10px 14px;background:#F3F3F3;border-bottom:1px solid #DDDBDA;${fonte}font-size:13px;font-weight:700;color:#181818;letter-spacing:.02em;">${esc(caixaAlta(i.origem || "AVELL FORMS"))}</td></tr>`
    + linhas.map((l, k) => linha(l[0], l[1], k === linhas.length - 1)).join("")
    + `</table>`;
};

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: autorizado } = await sb.rpc("movidesk_validar_segredo", { p_segredo: req.headers.get("x-avell-segredo") ?? "" });
  if (!autorizado) return resp({ erro: "não autorizado" }, 401);

  const token = Deno.env.get("MOVIDESK_TOKEN");
  if (!token) return resp({ erro: "MOVIDESK_TOKEN não configurado nos segredos da função" }, 500);

  const { data: cfg, error: eCfg } = await sb.from("movidesk_config").select("*").eq("id", 1).single();
  if (eCfg) return resp({ erro: "Sem acesso à configuração: " + eCfg.message }, 500);
  const { data: fila, error: eFila } = await sb.from("movidesk_fila").select("*")
    .eq("status", "pendente").lte("proxima_tentativa", new Date().toISOString())
    .order("id").limit(POR_EXECUCAO);
  if (eFila) return resp({ erro: "Sem acesso à fila: " + eFila.message }, 500);
  if (!fila?.length) return resp({ enviados: 0 });

  const chamar = async (url: string, init?: RequestInit) => {
    const r = await fetch(url, init);
    const txt = await r.text();
    let json: unknown = null; try { json = txt ? JSON.parse(txt) : null; } catch { /* resposta sem JSON */ }
    return { ok: r.ok, status: r.status, json, txt };
  };

  // agente que assina as ações (procurado pelo nome uma única vez)
  let agenteId: string | null = cfg?.agente_id ?? null;
  if (!agenteId && cfg?.agente_nome) {
    const f = encodeURIComponent(`businessName eq '${cfg.agente_nome.replace(/'/g, "''")}'`);
    const r = await chamar(`${API}/persons?token=${token}&$select=id,businessName&$filter=${f}`);
    const lista = Array.isArray(r.json) ? r.json : r.json ? [r.json] : [];
    if (r.ok && lista[0]?.id) { agenteId = String(lista[0].id); await sb.from("movidesk_config").update({ agente_id: agenteId }).eq("id", 1); }
  }

  const buscarTicket = async (protocolo: string): Promise<{ id: string | null; status: number }> => {
    for (const rota of ["tickets", "tickets/past"]) {
      const r = await chamar(`${API}/${rota}?token=${token}&$select=id,protocol&protocol=${encodeURIComponent(protocolo)}`);
      if (r.status === 429) return { id: null, status: 429 };
      const lista = Array.isArray(r.json) ? r.json : r.json ? [r.json] : [];
      const t = lista.find((x: { id?: unknown; protocol?: string }) => x?.id && (!x.protocol || x.protocol === protocolo));
      if (t) return { id: String(t.id), status: r.status };
    }
    return { id: null, status: 404 };
  };

  let enviados = 0;
  for (const item of fila) {
    const falha = async (erro: string, esperarMin: number) => {
      const t = item.tentativas + 1;
      await sb.from("movidesk_fila").update({
        tentativas: t, ultimo_erro: erro.slice(0, 500),
        status: t >= MAX_TENTATIVAS ? "erro" : "pendente",
        proxima_tentativa: new Date(Date.now() + esperarMin * 60000).toISOString(),
      }).eq("id", item.id);
    };

    let ticketId: string | null = item.movidesk_ticket_id;
    if (!ticketId) {
      const b = await buscarTicket(item.protocolo);
      if (b.status === 429) { await falha("Limite da API do Movidesk atingido", 2); break; }
      if (!b.id) { await falha(`Ticket com protocolo ${item.protocolo} não encontrado no Movidesk`, 10 * (item.tentativas + 1)); continue; }
      ticketId = b.id;
      await sb.from("movidesk_fila").update({ movidesk_ticket_id: ticketId }).eq("id", item.id);
    }

    const acao: Record<string, unknown> = { type: 1, description: htmlAcao(item) };   // 1 = ação interna
    if (agenteId) acao.createdBy = { id: agenteId };
    const r = await chamar(`${API}/tickets?token=${token}&id=${encodeURIComponent(ticketId)}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actions: [acao] }),
    });
    if (r.status === 429) { await falha("Limite da API do Movidesk atingido", 2); break; }
    if (!r.ok) { await falha(`Movidesk respondeu ${r.status}: ${r.txt}`, 5 * (item.tentativas + 1)); continue; }

    await sb.from("movidesk_fila").update({ status: "ok", enviado_em: new Date().toISOString(), ultimo_erro: null }).eq("id", item.id);
    enviados++;
  }
  return resp({ enviados });
});
