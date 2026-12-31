-- =====================================================================
-- AVELL FORMS — excluir reportes (somente a supervisão)
-- Remove o reporte e libera a exclusão do anexo dele no Storage.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 015).
-- =====================================================================
create or replace function public.excluir_reporte(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare v_r public.reportes;
begin
  if not public.eh_supervisao() then raise exception 'Somente a supervisão pode excluir reportes.'; end if;
  select * into v_r from public.reportes where id = p_id;
  if v_r.id is null then raise exception 'Reporte não encontrado.'; end if;
  delete from public.reportes where id = p_id;
  return v_r.anexo_caminho;
end $$;
revoke all on function public.excluir_reporte(bigint) from public, anon;
grant execute on function public.excluir_reporte(bigint) to authenticated;

drop policy if exists "reportes: excluir" on storage.objects;
create policy "reportes: excluir" on storage.objects for delete to authenticated
  using (bucket_id = 'reportes' and public.eh_supervisao());

alter table public.reportes replica identity full;
