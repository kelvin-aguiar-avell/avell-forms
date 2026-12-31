-- =====================================================================
-- AVELL FORMS — fluxo simplificado (sem a etapa do Henry por enquanto)
-- AGUARDANDO ANÁLISE  -> Kelvin analisa:
--      sem erros  -> AGUARDANDO APROVAÇÃO (o app baixa o PDF para enviar por e-mail)
--      com erros  -> AGUARDANDO CORREÇÃO (com o solicitante; ao corrigir volta para análise)
-- AGUARDANDO APROVAÇÃO -> retorno do e-mail: FINALIZADO - APROVADO ou FINALIZADO - REPROVADO
-- Só a supervisão (Kelvin, coringa) avança etapas. Os demais só editam em AGUARDANDO CORREÇÃO.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 001 a 006).
-- =====================================================================

-- nova etapa 'aprovacao'; tickets que estavam nas etapas antigas de aprovação passam para ela
alter table public.solicitacoes drop constraint if exists solicitacoes_status_check;
update public.solicitacoes set status = 'aprovacao' where status in ('segunda', 'diretoria');
alter table public.solicitacoes add constraint solicitacoes_status_check
  check (status in ('analise','aprovacao','correcao','aprovado','recusado'));

-- decisões: só a supervisão / coringa
create or replace function public.decidir_solicitacao(p_id bigint, p_aprovar boolean, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes; v_para text; v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_perfil.id is null or v_sol.id is null then raise exception 'Solicitação não encontrada.'; end if;
  if v_perfil.papel <> 'supervisao' and not v_perfil.coringa then raise exception 'Somente a supervisão pode avançar as etapas.'; end if;
  if v_sol.status = 'analise' then
    if v_motivo is null then raise exception 'Informe o motivo da decisão.'; end if;
    v_para := case when p_aprovar then 'aprovacao' else 'correcao' end;
  elsif v_sol.status = 'aprovacao' then
    if not p_aprovar and v_motivo is null then raise exception 'Informe o motivo da reprovação.'; end if;
    v_para := case when p_aprovar then 'aprovado' else 'recusado' end;
  else
    raise exception 'Esta solicitação não está aguardando decisão.';
  end if;
  update public.solicitacoes
     set status = v_para, analisado_por = v_perfil.id, analisado_em = now(), atualizado_em = now(), etapa_desde = now()
   where id = p_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao, de, para, comentario)
  values (p_id, v_perfil.id, v_perfil.nome, case when p_aprovar then 'aprovado' else 'recusado' end, v_sol.status, v_para, v_motivo);
end $$;

revoke all on function public.decidir_solicitacao(bigint, boolean, text) from public, anon;
grant execute on function public.decidir_solicitacao(bigint, boolean, text) to authenticated;
