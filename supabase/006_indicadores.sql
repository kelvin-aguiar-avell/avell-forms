-- =====================================================================
-- AVELL FORMS — base dos indicadores do INÍCIO
-- Todos os usuários veem os indicadores da equipe inteira, mas só números:
-- a função devolve etapa, datas e versão de cada ticket, sem nome, cliente,
-- protocolo ou dados. As quantidades por etapa continuam seguindo a regra
-- normal (gestão vê todos; solicitante só os seus).
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run.
-- =====================================================================
create or replace function public.indicadores_base()
returns table (status text, criado_em timestamptz, etapa_desde timestamptz, atualizado_em timestamptz, versao int)
language sql stable security definer set search_path = public as $$
  select s.status, s.criado_em, s.etapa_desde, s.atualizado_em, s.versao
    from public.solicitacoes s
   where exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo);
$$;
revoke all on function public.indicadores_base() from public, anon;
grant execute on function public.indicadores_base() to authenticated;
