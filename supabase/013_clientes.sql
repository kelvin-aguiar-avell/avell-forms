-- =====================================================================
-- AVELL FORMS — CLIENTES
-- Base de clientes (código = CardCode, nome = CardName), atualizada pela supervisão
-- enviando a planilha dentro do app. Todos consultam a base e o perfil do cliente,
-- com a lista resumida das solicitações feitas para ele.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 012).
-- =====================================================================
create table if not exists public.clientes (
  cod           text primary key,
  nome          text not null,
  atualizado_em timestamptz not null default now()
);
create index if not exists clientes_nome_idx on public.clientes (lower(nome));
alter table public.clientes enable row level security;
drop policy if exists "todos consultam clientes" on public.clientes;
create policy "todos consultam clientes" on public.clientes for select to authenticated using (true);
revoke all on public.clientes from anon, authenticated;
grant select on public.clientes to authenticated;

-- importação da planilha (em lotes): insere novos e atualiza nomes; só a supervisão
create or replace function public.importar_clientes(p_linhas jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_n int;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null or (v_perfil.papel <> 'supervisao' and not v_perfil.coringa) then raise exception 'Somente a supervisão pode atualizar a base de clientes.'; end if;
  insert into public.clientes (cod, nome, atualizado_em)
  select distinct on (upper(trim(x->>'cod'))) upper(trim(x->>'cod')), trim(x->>'nome'), now()
    from jsonb_array_elements(p_linhas) x
   where coalesce(trim(x->>'cod'), '') <> '' and coalesce(trim(x->>'nome'), '') <> ''
  on conflict (cod) do update set nome = excluded.nome, atualizado_em = now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- busca por código ou nome (até 100 resultados)
create or replace function public.buscar_clientes(p_q text)
returns table (cod text, nome text, atualizado_em timestamptz, total bigint)
language sql stable security definer set search_path = public as $$
  select c.cod, c.nome, c.atualizado_em, count(*) over () as total
    from public.clientes c
   where exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo)
     and (coalesce(trim(p_q), '') = '' or c.cod ilike '%' || trim(p_q) || '%' or c.nome ilike '%' || trim(p_q) || '%')
   order by (upper(c.cod) = upper(trim(coalesce(p_q, '')))) desc, c.nome
   limit 100;
$$;

-- solicitações do cliente (resumo, sem os dados da solicitação) para o perfil do cliente
create or replace function public.solicitacoes_do_cliente(p_cod text)
returns table (id bigint, protocolo text, tipo text, status text, solicitante_nome text, criado_em timestamptz, atualizado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.protocolo, s.tipo, s.status, s.solicitante_nome, s.criado_em, s.atualizado_em
    from public.solicitacoes s
   where exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo)
     and upper(trim(s.dados->>'crm')) = upper(trim(p_cod))
   order by s.criado_em desc;
$$;

create or replace function public.resumo_clientes()
returns table (total bigint, atualizado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select count(*), max(atualizado_em) from public.clientes
   where exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo);
$$;

revoke all on function public.importar_clientes(jsonb), public.buscar_clientes(text), public.solicitacoes_do_cliente(text), public.resumo_clientes() from public, anon;
grant execute on function public.importar_clientes(jsonb), public.buscar_clientes(text), public.solicitacoes_do_cliente(text), public.resumo_clientes() to authenticated;
