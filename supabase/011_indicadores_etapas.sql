-- =====================================================================
-- AVELL FORMS — base do indicador de SLA total (idas e voltas)
-- Devolve só as passagens de etapa de cada ticket (número interno do ticket,
-- de/para e data), sem nomes, cliente, protocolo ou motivos.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 010).
-- =====================================================================
create or replace function public.indicadores_etapas()
returns table (solicitacao_id bigint, de text, para text, criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select e.solicitacao_id, e.de, e.para, e.criado_em
    from public.eventos e
   where exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo)
   order by e.solicitacao_id, e.criado_em;
$$;
revoke all on function public.indicadores_etapas() from public, anon;
grant execute on function public.indicadores_etapas() to authenticated;
