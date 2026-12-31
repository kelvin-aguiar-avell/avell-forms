-- =====================================================================
-- AVELL FORMS — painel da integração com o Movidesk (dentro do app, só a supervisão)
-- Modo teste: as solicitações abertas pela supervisão (Kelvin) já são enviadas ao Movidesk;
-- as da equipe só passam a ser enviadas quando a integração for ativada para todos no app.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 017).
-- =====================================================================
create or replace function public.movidesk_enfileirar()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sol public.solicitacoes; v_cfg public.movidesk_config; v_tipo text; v_txt text; v_st text := 'pendente'; v_teste boolean;
begin
  select * into v_sol from public.solicitacoes where id = new.solicitacao_id;
  if v_sol.id is null or coalesce(btrim(v_sol.protocolo), '') = '' then return new; end if;
  v_tipo := case v_sol.tipo when 'TROCA' then 'ANÁLISE DE SUBSTITUIÇÃO' when 'ESTORNO' then 'ANÁLISE DE RESTITUIÇÃO' else upper(coalesce(v_sol.tipo, 'SOLICITAÇÃO')) end;
  v_txt := case
    when new.acao = 'enviado'   then 'Gerada nova solicitação de ' || v_tipo || ' via AVELL FORMS.'
    when new.acao = 'reenviado' then 'Solicitação de ' || v_tipo || ' corrigida e reenviada via AVELL FORMS.'
    when new.para = 'aprovacao' then 'Solicitação de ' || v_tipo || ' encaminhada para aprovação via AVELL FORMS.'
    when new.para = 'correcao'  then 'Solicitação de ' || v_tipo || ' enviada para correção via AVELL FORMS.'
    when new.para = 'aprovado'  then 'Solicitação de ' || v_tipo || ' aprovada via AVELL FORMS.'
    when new.para = 'recusado'  then 'Solicitação de ' || v_tipo || ' reprovada via AVELL FORMS.'
    else null end;
  if v_txt is null then return new; end if;
  select * into v_cfg from public.movidesk_config where id = 1;
  v_teste := btrim(v_sol.protocolo) = btrim(coalesce(v_cfg.protocolo_teste, ''))
          or exists (select 1 from public.perfis p where p.id = v_sol.solicitante_id and (p.papel = 'supervisao' or p.coringa));
  if not coalesce(v_cfg.ativo, false) and not v_teste then v_st := 'ignorado'; end if;
  insert into public.movidesk_fila (evento_id, solicitacao_id, protocolo, texto, status)
  values (new.id, v_sol.id, btrim(v_sol.protocolo), v_txt, v_st) on conflict (evento_id) do nothing;
  if v_st = 'pendente' then perform public.movidesk_disparar(); end if;
  return new;
exception when others then
  return new;   -- a integração nunca impede o fluxo do AVELL FORMS
end $$;

-- painel: situação e últimas ações
create or replace function public.movidesk_painel()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.eh_supervisao() then raise exception 'Somente a supervisão acessa a integração.'; end if;
  select jsonb_build_object(
    'ativo', c.ativo, 'agente_nome', c.agente_nome, 'agente_id', c.agente_id,
    'fila', coalesce((select jsonb_agg(to_jsonb(f) order by f.id desc) from (
      select id, solicitacao_id, protocolo, texto, status, tentativas, ultimo_erro, criado_em, enviado_em
      from public.movidesk_fila where status <> 'ignorado' order by id desc limit 50) f), '[]'::jsonb))
  into v from public.movidesk_config c where c.id = 1;
  return v;
end $$;

-- ativar para todos / voltar ao modo teste
create or replace function public.movidesk_definir_ativo(p_ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_supervisao() then raise exception 'Somente a supervisão altera a integração.'; end if;
  update public.movidesk_config set ativo = coalesce(p_ativo, false) where id = 1;
end $$;

-- reenviar um item com erro
create or replace function public.movidesk_reenviar(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_supervisao() then raise exception 'Somente a supervisão reenvia ações.'; end if;
  update public.movidesk_fila set status = 'pendente', tentativas = 0, proxima_tentativa = now(), ultimo_erro = null where id = p_id and status = 'erro';
  perform public.movidesk_disparar();
end $$;

revoke all on function public.movidesk_painel(), public.movidesk_definir_ativo(boolean), public.movidesk_reenviar(bigint) from public, anon;
grant execute on function public.movidesk_painel(), public.movidesk_definir_ativo(boolean), public.movidesk_reenviar(bigint) to authenticated;
