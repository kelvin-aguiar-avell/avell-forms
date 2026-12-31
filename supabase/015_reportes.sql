-- =====================================================================
-- AVELL FORMS — central de reportes (sugestão de melhoria / incidente)
-- Separado do workflow. Cada usuário vê só os próprios reportes; a supervisão (Kelvin) vê todos
-- e é a única que responde. Reporte respondido não pode ser reaberto nem alterado.
-- Anexo opcional (PDF ou PNG, até 10 MB) na pasta privada "reportes".
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 014).
-- =====================================================================

create or replace function public.eh_supervisao()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo and (p.papel = 'supervisao' or p.coringa));
$$;
grant execute on function public.eh_supervisao() to authenticated;

create table if not exists public.reportes (
  id               bigint generated always as identity primary key,
  autor_id         uuid not null,
  autor_nome       text not null,
  criado_em        timestamptz not null default now(),
  tipo             text not null check (tipo in ('melhoria', 'incidente')),
  descricao        text not null check (char_length(descricao) between 1 and 200),
  anexo_nome       text,
  anexo_caminho    text unique,
  anexo_tipo       text check (anexo_tipo in ('application/pdf', 'image/png')),
  anexo_tamanho    bigint,
  status           text not null default 'analise' check (status in ('analise', 'respondido')),
  resposta         text check (resposta is null or char_length(resposta) between 1 and 300),
  respondido_por   text,
  respondido_em    timestamptz,
  visto_autor      boolean not null default true
);
alter table public.reportes enable row level security;
drop policy if exists "reportes: dono ou supervisão" on public.reportes;
create policy "reportes: dono ou supervisão" on public.reportes for select to authenticated
  using (autor_id = auth.uid() or public.eh_supervisao());
revoke all on public.reportes from anon, authenticated;
grant select on public.reportes to authenticated;

create or replace function public.pode_ver_reporte(p_id bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.reportes r where r.id = p_id and (r.autor_id = auth.uid() or public.eh_supervisao()));
$$;
grant execute on function public.pode_ver_reporte(bigint) to authenticated;

-- abrir um reporte
create or replace function public.criar_reporte(p_tipo text, p_descricao text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_id bigint;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null then raise exception 'Usuário não autorizado.'; end if;
  if p_tipo not in ('melhoria', 'incidente') then raise exception 'Tipo de reporte inválido.'; end if;
  if coalesce(btrim(p_descricao), '') = '' then raise exception 'Descreva o reporte.'; end if;
  if char_length(btrim(p_descricao)) > 200 then raise exception 'A descrição tem no máximo 200 caracteres.'; end if;
  insert into public.reportes (autor_id, autor_nome, tipo, descricao)
  values (v_perfil.id, v_perfil.nome, p_tipo, btrim(p_descricao)) returning id into v_id;
  return v_id;
end $$;

-- anexo do reporte (só quem reportou, enquanto aguarda análise, um arquivo)
create or replace function public.anexar_reporte(p_id bigint, p_nome text, p_caminho text, p_tipo text, p_tamanho bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_r public.reportes;
begin
  select * into v_r from public.reportes where id = p_id;
  if v_r.id is null or v_r.autor_id <> auth.uid() then raise exception 'Reporte não encontrado.'; end if;
  if v_r.status <> 'analise' then raise exception 'Reporte já respondido.'; end if;
  if p_tipo not in ('application/pdf', 'image/png') then raise exception 'Somente arquivos PDF ou PNG.'; end if;
  if split_part(p_caminho, '/', 1) <> p_id::text then raise exception 'Caminho do arquivo inválido.'; end if;
  update public.reportes set anexo_nome = left(p_nome, 200), anexo_caminho = p_caminho, anexo_tipo = p_tipo, anexo_tamanho = p_tamanho where id = p_id;
end $$;

-- responder (só a supervisão, uma única vez: respondido não reabre)
create or replace function public.responder_reporte(p_id bigint, p_resposta text)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_r public.reportes;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null or not (v_perfil.papel = 'supervisao' or v_perfil.coringa) then raise exception 'Somente a supervisão responde reportes.'; end if;
  select * into v_r from public.reportes where id = p_id for update;
  if v_r.id is null then raise exception 'Reporte não encontrado.'; end if;
  if v_r.status = 'respondido' then raise exception 'Este reporte já foi respondido e não pode ser reaberto.'; end if;
  if coalesce(btrim(p_resposta), '') = '' then raise exception 'Escreva a resposta.'; end if;
  if char_length(btrim(p_resposta)) > 300 then raise exception 'A resposta tem no máximo 300 caracteres.'; end if;
  update public.reportes set status = 'respondido', resposta = btrim(p_resposta), respondido_por = v_perfil.nome, respondido_em = now(), visto_autor = false where id = p_id;
end $$;

-- quem reportou já viu a resposta
create or replace function public.marcar_reportes_vistos()
returns void language sql security definer set search_path = public as $$
  update public.reportes set visto_autor = true where autor_id = auth.uid() and not visto_autor;
$$;

revoke all on function public.criar_reporte(text, text), public.anexar_reporte(bigint, text, text, text, bigint), public.responder_reporte(bigint, text), public.marcar_reportes_vistos() from public, anon;
grant execute on function public.criar_reporte(text, text), public.anexar_reporte(bigint, text, text, text, bigint), public.responder_reporte(bigint, text), public.marcar_reportes_vistos() to authenticated;

-- pasta privada dos anexos: caminho = <id do reporte>/<nome único>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reportes', 'reportes', false, 10485760, array['application/pdf', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf', 'image/png'];

drop policy if exists "reportes: ver" on storage.objects;
create policy "reportes: ver" on storage.objects for select to authenticated
  using (bucket_id = 'reportes' and public.pode_ver_reporte(((storage.foldername(name))[1])::bigint));
drop policy if exists "reportes: enviar" on storage.objects;
create policy "reportes: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'reportes' and exists (select 1 from public.reportes r where r.id = ((storage.foldername(name))[1])::bigint and r.autor_id = auth.uid() and r.status = 'analise'));

do $$ begin
  alter publication supabase_realtime add table public.reportes;
exception when duplicate_object then null; end $$;
