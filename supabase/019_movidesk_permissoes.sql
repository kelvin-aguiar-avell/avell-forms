-- =====================================================================
-- AVELL FORMS — integração Movidesk: permite que a função "movidesk" leia e atualize a fila
-- e mostra no painel do app o resultado da última execução da função.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 018).
-- =====================================================================
grant select, update on public.movidesk_fila to service_role;
grant select, update on public.movidesk_config to service_role;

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
      select id, solicitacao_id, protocolo, texto, status, tentativas, ultimo_erro, criado_em, enviado_em
      from public.movidesk_fila where status <> 'ignorado' order by id desc limit 50) f), '[]'::jsonb))
  into v from public.movidesk_config c where c.id = 1;
  return v;
end $$;
