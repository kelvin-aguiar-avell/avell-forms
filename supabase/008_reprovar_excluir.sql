-- =====================================================================
-- AVELL FORMS — reprovar direto na análise e excluir ticket
-- Somente a supervisão (Kelvin, coringa) pode usar as duas funções.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 007).
-- =====================================================================

-- AGUARDANDO ANÁLISE -> FINALIZADO - REPROVADO (motivo obrigatório)
create or replace function public.reprovar_solicitacao(p_id bigint, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes; v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_perfil.id is null or v_sol.id is null then raise exception 'Solicitação não encontrada.'; end if;
  if v_perfil.papel <> 'supervisao' and not v_perfil.coringa then raise exception 'Somente a supervisão pode reprovar.'; end if;
  if v_sol.status <> 'analise' then raise exception 'Só é possível reprovar direto um ticket aguardando análise.'; end if;
  if v_motivo is null then raise exception 'Informe o motivo da reprovação.'; end if;
  update public.solicitacoes
     set status = 'recusado', analisado_por = v_perfil.id, analisado_em = now(), atualizado_em = now(), etapa_desde = now()
   where id = p_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao, de, para, comentario)
  values (p_id, v_perfil.id, v_perfil.nome, 'recusado', 'analise', 'recusado', v_motivo);
end $$;

-- exclui o ticket e o histórico dele
create or replace function public.excluir_solicitacao(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null or (v_perfil.papel <> 'supervisao' and not v_perfil.coringa) then raise exception 'Somente a supervisão pode excluir tickets.'; end if;
  delete from public.eventos where solicitacao_id = p_id;
  delete from public.solicitacoes where id = p_id;
  if not found then raise exception 'Solicitação não encontrada.'; end if;
end $$;

revoke all on function public.reprovar_solicitacao(bigint, text), public.excluir_solicitacao(bigint) from public, anon;
grant execute on function public.reprovar_solicitacao(bigint, text), public.excluir_solicitacao(bigint) to authenticated;
