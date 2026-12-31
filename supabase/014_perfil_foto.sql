-- =====================================================================
-- AVELL FORMS — foto do perfil do usuário
-- Pasta "avatares" no Storage: cada usuário só envia, troca e remove a própria foto
-- (até 2 MB, PNG / JPG / WEBP). As fotos aparecem para a equipe dentro do app.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 013).
-- =====================================================================
alter table public.perfis add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "avatares: ver" on storage.objects;
create policy "avatares: ver" on storage.objects for select to authenticated using (bucket_id = 'avatares');
drop policy if exists "avatares: enviar a própria" on storage.objects;
create policy "avatares: enviar a própria" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatares: trocar a própria" on storage.objects;
create policy "avatares: trocar a própria" on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatares: remover a própria" on storage.objects;
create policy "avatares: remover a própria" on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.definir_avatar(p_url text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_url is not null and p_url !~ ('/avatares/' || auth.uid()::text || '/') then raise exception 'Endereço da foto inválido.'; end if;
  update public.perfis set avatar_url = p_url where id = auth.uid();
end $$;
revoke all on function public.definir_avatar(text) from public, anon;
grant execute on function public.definir_avatar(text) to authenticated;
