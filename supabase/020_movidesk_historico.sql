-- =====================================================================
-- AVELL FORMS — integração Movidesk: ações no mesmo formato do HISTÓRICO do app
-- Título da ação e "NOME · DATA" em caixa alta e negrito; comentário (motivo) em texto normal.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 019).
-- =====================================================================
alter table public.movidesk_fila add column if not exists titulo text;
alter table public.movidesk_fila add column if not exists autor text;
alter table public.movidesk_fila add column if not exists quando_txt text;
alter table public.movidesk_fila add column if not exists comentario text;

create or replace function public.movidesk_enfileirar()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sol public.solicitacoes; v_cfg public.movidesk_config; v_tit text; v_st text := 'pendente'; v_teste boolean;
begin
  select * into v_sol from public.solicitacoes where id = new.solicitacao_id;
  if v_sol.id is null or coalesce(btrim(v_sol.protocolo), '') = '' then return new; end if;
  v_tit := case
    when new.acao = 'enviado'   then 'ENVIOU PARA ANÁLISE'
    when new.acao = 'reenviado' then 'REENVIOU COM AS CORREÇÕES'
    when new.de = 'analise' and new.para = 'aprovacao' then 'ANALISOU E ENCAMINHOU PARA APROVAÇÃO'
    when new.de = 'analise' and new.para = 'correcao'  then 'ENVIOU PARA CORREÇÃO'
    when new.de = 'analise' and new.para = 'recusado'  then 'REPROVOU'
    when new.de = 'aprovacao' and new.para = 'aprovado' then 'INFORMOU O RETORNO: APROVADO'
    when new.de = 'aprovacao' and new.para = 'recusado' then 'INFORMOU O RETORNO: REPROVADO'
    when new.para = 'aprovado' then 'APROVOU'
    when new.para = 'recusado' then 'REPROVOU'
    else null end;
  if v_tit is null then return new; end if;
  select * into v_cfg from public.movidesk_config where id = 1;
  v_teste := btrim(v_sol.protocolo) = btrim(coalesce(v_cfg.protocolo_teste, ''))
          or exists (select 1 from public.perfis p where p.id = v_sol.solicitante_id and (p.papel = 'supervisao' or p.coringa));
  if not coalesce(v_cfg.ativo, false) and not v_teste then v_st := 'ignorado'; end if;
  insert into public.movidesk_fila (evento_id, solicitacao_id, protocolo, texto, titulo, autor, quando_txt, comentario, status)
  values (new.id, v_sol.id, btrim(v_sol.protocolo), v_tit, v_tit, coalesce(new.autor_nome, ''),
          to_char(coalesce(new.criado_em, now()) at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'),
          nullif(btrim(coalesce(new.comentario, '')), ''), v_st)
  on conflict (evento_id) do nothing;
  if v_st = 'pendente' then perform public.movidesk_disparar(); end if;
  return new;
exception when others then
  return new;   -- a integração nunca impede o fluxo do AVELL FORMS
end $$;

create or replace function public.movidesk_painel()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb; v_ult jsonb;
begin
  if not public.eh_supervisao() then raise exception 'Somente a supervisão acessa a integração.'; end if;
  begin
    select jsonb_build_object('status', r.status_code, 'resposta', left(coalesce(r.content::text, r.error_msg, ''), 300), 'quando', r.created)
      into v_ult from net._http_response r order by r.id desc limit 1;
  exception when others then v_ult := null; end;
  select jsonb_build_object(
    'ativo', c.ativo, 'agente_nome', c.agente_nome, 'agente_id', c.agente_id, 'ultima', v_ult,
    'fila', coalesce((select jsonb_agg(to_jsonb(f) order by f.id desc) from (
      select id, solicitacao_id, protocolo, texto, titulo, autor, quando_txt, comentario, status, tentativas, ultimo_erro, criado_em, enviado_em
      from public.movidesk_fila where status <> 'ignorado' order by id desc limit 50) f), '[]'::jsonb))
  into v from public.movidesk_config c where c.id = 1;
  return v;
end $$;
