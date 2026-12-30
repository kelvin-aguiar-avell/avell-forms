-- =====================================================================
-- AVELL FORMS — estrutura do banco (Supabase)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar de novo sem problema: o script só cria o que falta.
-- =====================================================================

-- ---------- 1. Usuários autorizados (quem pode entrar e com qual perfil) ----------
-- A gestão convida a pessoa no painel do Supabase; ao aceitar o convite,
-- o perfil é criado a partir desta lista. E-mail fora da lista não entra no app.
create table if not exists public.usuarios_autorizados (
  email      text primary key,
  nome       text not null,
  nome_form  text,                      -- nome usado no formulário (regras de origem/criticidade)
  papel      text not null check (papel in ('solicitante','gestao'))
);
alter table public.usuarios_autorizados enable row level security;   -- sem políticas: ninguém lê pelo app

-- a lista de usuários fica fora do repositório (público): rode o script 002_usuarios.sql enviado à gestão

-- ---------- 2. Perfis (um por usuário que já aceitou o convite) ----------
create table if not exists public.perfis (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text unique not null,
  nome       text not null,
  nome_form  text,
  papel      text not null check (papel in ('solicitante','gestao')),
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);
alter table public.perfis enable row level security;

-- cria o perfil quando a conta é criada no Supabase (convite aceito ou usuário criado no painel)
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, email, nome, nome_form, papel)
  select new.id, lower(new.email), a.nome, a.nome_form, a.papel
  from public.usuarios_autorizados a where a.email = lower(new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- contas que já existiam antes deste script também ganham perfil
insert into public.perfis (id, email, nome, nome_form, papel)
select u.id, lower(u.email), a.nome, a.nome_form, a.papel
from auth.users u join public.usuarios_autorizados a on a.email = lower(u.email)
on conflict (id) do nothing;

create or replace function public.eh_gestao()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'gestao' and ativo);
$$;

-- ---------- 3. Solicitações e histórico ----------
create table if not exists public.solicitacoes (
  id               bigint generated always as identity primary key,
  tipo             text not null check (tipo in ('TROCA','ESTORNO')),
  status           text not null default 'enviado' check (status in ('enviado','ajustes','aprovado')),
  solicitante_id   uuid not null references public.perfis(id),
  solicitante_nome text not null,
  cliente          text,
  protocolo        text,
  dados            jsonb not null,
  versao           int not null default 1,
  analisado_por    uuid references public.perfis(id),
  analisado_em     timestamptz,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);
create index if not exists solicitacoes_status_idx on public.solicitacoes (status, atualizado_em desc);
create index if not exists solicitacoes_solicitante_idx on public.solicitacoes (solicitante_id, atualizado_em desc);
alter table public.solicitacoes enable row level security;

create table if not exists public.eventos (
  id              bigint generated always as identity primary key,
  solicitacao_id  bigint not null references public.solicitacoes(id) on delete cascade,
  autor_id        uuid references public.perfis(id),
  autor_nome      text,
  acao            text not null check (acao in ('enviado','reenviado','ajustes','aprovado')),
  comentario      text,
  criado_em       timestamptz not null default now()
);
create index if not exists eventos_solicitacao_idx on public.eventos (solicitacao_id, criado_em);
alter table public.eventos enable row level security;

-- ---------- 4. Quem vê o quê ----------
drop policy if exists "perfil próprio ou gestão" on public.perfis;
create policy "perfil próprio ou gestão" on public.perfis
  for select to authenticated using (id = auth.uid() or public.eh_gestao());

drop policy if exists "solicitação própria ou gestão" on public.solicitacoes;
create policy "solicitação própria ou gestão" on public.solicitacoes
  for select to authenticated using (solicitante_id = auth.uid() or public.eh_gestao());

drop policy if exists "histórico de quem vê a solicitação" on public.eventos;
create policy "histórico de quem vê a solicitação" on public.eventos
  for select to authenticated using (exists (
    select 1 from public.solicitacoes s
    where s.id = solicitacao_id and (s.solicitante_id = auth.uid() or public.eh_gestao())));

-- leitura só para quem está logado; gravação só pelas funções abaixo (que conferem as regras)
revoke all on public.perfis, public.solicitacoes, public.eventos, public.usuarios_autorizados from anon, authenticated;
grant select on public.perfis, public.solicitacoes, public.eventos to authenticated;

-- ---------- 5. Ações do app ----------
-- solicitante envia uma nova solicitação
create or replace function public.enviar_solicitacao(p_tipo text, p_dados jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_id bigint;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null then raise exception 'Usuário sem acesso ao AVELL FORMS.'; end if;
  if p_tipo not in ('TROCA','ESTORNO') then raise exception 'Tipo de formulário inválido.'; end if;
  insert into public.solicitacoes (tipo, solicitante_id, solicitante_nome, cliente, protocolo, dados)
  values (p_tipo, v_perfil.id, v_perfil.nome, p_dados->>'cliente', coalesce(nullif(p_dados->>'protocolo',''), p_dados->>'numProc'), p_dados)
  returning id into v_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao) values (v_id, v_perfil.id, v_perfil.nome, 'enviado');
  return v_id;
end $$;

-- solicitante corrige e reenvia uma solicitação que voltou para ajustes
create or replace function public.reenviar_solicitacao(p_id bigint, p_dados jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_perfil.id is null or v_sol.id is null or v_sol.solicitante_id <> v_perfil.id then raise exception 'Solicitação não encontrada.'; end if;
  if v_sol.status <> 'ajustes' then raise exception 'Só é possível reenviar uma solicitação com ajustes solicitados.'; end if;
  update public.solicitacoes
     set dados = p_dados, status = 'enviado', versao = versao + 1, atualizado_em = now(),
         cliente = p_dados->>'cliente', protocolo = coalesce(nullif(p_dados->>'protocolo',''), p_dados->>'numProc')
   where id = p_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao) values (p_id, v_perfil.id, v_perfil.nome, 'reenviado');
end $$;

-- gestão aprova ou pede ajustes
create or replace function public.analisar_solicitacao(p_id bigint, p_acao text, p_comentario text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo and papel = 'gestao';
  if v_perfil.id is null then raise exception 'Somente a gestão pode analisar solicitações.'; end if;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_sol.id is null then raise exception 'Solicitação não encontrada.'; end if;
  if v_sol.status <> 'enviado' then raise exception 'Esta solicitação já foi analisada.'; end if;
  if p_acao not in ('aprovado','ajustes') then raise exception 'Ação inválida.'; end if;
  if p_acao = 'ajustes' and coalesce(trim(p_comentario), '') = '' then raise exception 'Descreva os ajustes necessários.'; end if;
  update public.solicitacoes
     set status = p_acao, analisado_por = v_perfil.id, analisado_em = now(), atualizado_em = now()
   where id = p_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao, comentario)
  values (p_id, v_perfil.id, v_perfil.nome, p_acao, nullif(trim(p_comentario), ''));
end $$;

revoke all on function public.enviar_solicitacao(text, jsonb), public.reenviar_solicitacao(bigint, jsonb),
  public.analisar_solicitacao(bigint, text, text), public.eh_gestao(), public.criar_perfil() from public, anon;
grant execute on function public.enviar_solicitacao(text, jsonb), public.reenviar_solicitacao(bigint, jsonb),
  public.analisar_solicitacao(bigint, text, text), public.eh_gestao() to authenticated;

-- ---------- 6. Tempo real ----------
do $$ begin
  begin alter publication supabase_realtime add table public.solicitacoes; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.eventos; exception when duplicate_object then null; end;
end $$;
