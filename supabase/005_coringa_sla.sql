-- =====================================================================
-- AVELL FORMS — usuário coringa (testes) e SLA por etapa
-- Coringa: tem as permissões de todos os usuários — decide em qualquer etapa
--          (análise, 1ª aprovação e resultado da diretoria) e corrige/reenvia qualquer ticket.
-- O coringa é o perfil da supervisão (sem e-mails neste arquivo).
-- SLA (calculado no app, em dias úteis): análise 1 · 1ª aprovação 2 · 2ª aprovação 2 · correção 1.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 001 a 004).
-- =====================================================================

alter table public.perfis add column if not exists coringa boolean not null default false;
update public.perfis set coringa = true where papel = 'supervisao';

-- correção: o dono do ticket ou o coringa; volta para AGUARDANDO ANÁLISE
create or replace function public.reenviar_solicitacao(p_id bigint, p_dados jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_perfil.id is null or v_sol.id is null or (v_sol.solicitante_id <> v_perfil.id and not v_perfil.coringa) then raise exception 'Solicitação não encontrada.'; end if;
  if v_sol.status <> 'correcao' then raise exception 'Só é possível reenviar uma solicitação pendente de correção.'; end if;
  update public.solicitacoes
     set dados = p_dados, status = 'analise', versao = versao + 1, atualizado_em = now(), etapa_desde = now(),
         cliente = p_dados->>'cliente', protocolo = coalesce(nullif(p_dados->>'protocolo',''), p_dados->>'numProc')
   where id = p_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao, de, para) values (p_id, v_perfil.id, v_perfil.nome, 'reenviado', 'correcao', 'analise');
end $$;

-- decisões: cada etapa com o seu papel, e o coringa em todas
create or replace function public.decidir_solicitacao(p_id bigint, p_aprovar boolean, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes; v_para text; v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_perfil.id is null or v_sol.id is null then raise exception 'Solicitação não encontrada.'; end if;
  if v_sol.status = 'analise' then
    if v_perfil.papel <> 'supervisao' and not v_perfil.coringa then raise exception 'Esta etapa é da supervisão.'; end if;
    if v_motivo is null then raise exception 'Informe o motivo da decisão.'; end if;
    v_para := case when p_aprovar then 'segunda' else 'correcao' end;
  elsif v_sol.status = 'segunda' then
    if v_perfil.papel <> 'gerencia' and not v_perfil.coringa then raise exception 'Esta etapa é da 1ª aprovação.'; end if;
    if v_motivo is null then raise exception 'Informe o motivo da decisão.'; end if;
    v_para := case when p_aprovar then 'diretoria' else 'correcao' end;
  elsif v_sol.status = 'diretoria' then
    if v_perfil.papel <> 'gerencia' and not v_perfil.coringa then raise exception 'O resultado da diretoria é informado pela 1ª aprovação.'; end if;
    if not p_aprovar and v_motivo is null then raise exception 'Informe o motivo da recusa da diretoria.'; end if;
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

revoke all on function public.reenviar_solicitacao(bigint, jsonb), public.decidir_solicitacao(bigint, boolean, text) from public, anon;
grant execute on function public.reenviar_solicitacao(bigint, jsonb), public.decidir_solicitacao(bigint, boolean, text) to authenticated;
