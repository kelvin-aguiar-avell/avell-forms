-- =====================================================================
-- AVELL FORMS — anexos (PDF e PNG) nos tickets
-- Os arquivos ficam no Storage do Supabase (pasta privada "anexos", até 10 MB cada).
-- Quem vê o ticket (o solicitante dono e a gestão) vê e baixa os anexos e pode incluir novos.
-- Excluir anexo: quem enviou ou a supervisão (Kelvin).
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 009).
-- =====================================================================

-- pasta privada de arquivos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anexos', 'anexos', false, 10485760, array['application/pdf', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf', 'image/png'];

-- quem pode ver o ticket (dono ou gestão)
create or replace function public.pode_ver_ticket(p_id bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.solicitacoes s where s.id = p_id and (s.solicitante_id = auth.uid() or public.eh_gestao()));
$$;
grant execute on function public.pode_ver_ticket(bigint) to authenticated;

-- arquivos: caminho = <id do ticket>/<nome único>
drop policy if exists "anexos: ver" on storage.objects;
create policy "anexos: ver" on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and public.pode_ver_ticket(((storage.foldername(name))[1])::bigint));
drop policy if exists "anexos: enviar" on storage.objects;
create policy "anexos: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and public.pode_ver_ticket(((storage.foldername(name))[1])::bigint));
drop policy if exists "anexos: excluir" on storage.objects;
create policy "anexos: excluir" on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and (owner = auth.uid() or exists (select 1 from public.perfis p where p.id = auth.uid() and (p.papel = 'supervisao' or p.coringa))));

-- lista de anexos de cada ticket
create table if not exists public.anexos (
  id               bigint generated always as identity primary key,
  solicitacao_id   bigint not null references public.solicitacoes(id) on delete cascade,
  nome             text not null,
  caminho          text not null unique,
  tipo             text not null check (tipo in ('application/pdf', 'image/png')),
  tamanho          bigint,
  enviado_por      uuid,
  enviado_por_nome text,
  criado_em        timestamptz not null default now()
);
alter table public.anexos enable row level security;
drop policy if exists "anexos de quem vê o ticket" on public.anexos;
create policy "anexos de quem vê o ticket" on public.anexos for select to authenticated using (public.pode_ver_ticket(solicitacao_id));
revoke all on public.anexos from anon, authenticated;
grant select on public.anexos to authenticated;

create or replace function public.registrar_anexo(p_id bigint, p_nome text, p_caminho text, p_tipo text, p_tamanho bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_id bigint;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null or not public.pode_ver_ticket(p_id) then raise exception 'Ticket não encontrado.'; end if;
  if p_tipo not in ('application/pdf', 'image/png') then raise exception 'Somente arquivos PDF ou PNG.'; end if;
  if split_part(p_caminho, '/', 1) <> p_id::text then raise exception 'Caminho do arquivo inválido.'; end if;
  insert into public.anexos (solicitacao_id, nome, caminho, tipo, tamanho, enviado_por, enviado_por_nome)
  values (p_id, left(p_nome, 200), p_caminho, p_tipo, p_tamanho, v_perfil.id, v_perfil.nome) returning id into v_id;
  return v_id;
end $$;

create or replace function public.excluir_anexo(p_anexo bigint)
returns text language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_a public.anexos;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_a from public.anexos where id = p_anexo;
  if v_perfil.id is null or v_a.id is null then raise exception 'Anexo não encontrado.'; end if;
  if v_a.enviado_por <> v_perfil.id and v_perfil.papel <> 'supervisao' and not v_perfil.coringa then raise exception 'Somente quem enviou ou a supervisão pode excluir o anexo.'; end if;
  delete from public.anexos where id = p_anexo;
  return v_a.caminho;
end $$;

revoke all on function public.registrar_anexo(bigint, text, text, text, bigint), public.excluir_anexo(bigint) from public, anon;
grant execute on function public.registrar_anexo(bigint, text, text, text, bigint), public.excluir_anexo(bigint) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.anexos;
exception when duplicate_object then null; end $$;
