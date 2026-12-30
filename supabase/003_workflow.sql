-- =====================================================================
-- AVELL FORMS — workflow de aprovação
-- Etapas: SOB ANÁLISE (supervisão) > SEGUNDA APROVAÇÃO (gerência) >
--         APROVAÇÃO DIRETORIA (gerência informa o resultado) > FINALIZADO APROVADO
--         Recusa na 1ª ou 2ª aprovação: PENDENTE DE CORREÇÃO (solicitante corrige e reenvia)
--         Recusa da diretoria: FINALIZADO RECUSADO
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 001 e do 002).
-- =====================================================================

-- ---------- papéis ----------
alter table public.usuarios_autorizados drop constraint if exists usuarios_autorizados_papel_check;
alter table public.usuarios_autorizados add constraint usuarios_autorizados_papel_check check (papel in ('solicitante','supervisao','gerencia','gestao'));
alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel in ('solicitante','supervisao','gerencia','gestao'));
-- quem é supervisão e gerência: rode o script 004_papeis.sql (enviado à gestão, fora do GitHub)

-- quem analisa (supervisão ou gerência) enxerga todos os tickets
create or replace function public.eh_gestao()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('supervisao','gerencia') and ativo);
$$;

-- ---------- etapas do ticket ----------
alter table public.solicitacoes drop constraint if exists solicitacoes_status_check;
update public.solicitacoes set status = 'analise'  where status = 'enviado';
update public.solicitacoes set status = 'correcao' where status = 'ajustes';
alter table public.solicitacoes alter column status set default 'analise';
alter table public.solicitacoes add constraint solicitacoes_status_check
  check (status in ('analise','segunda','diretoria','correcao','aprovado','recusado'));
alter table public.solicitacoes add column if not exists etapa_desde timestamptz not null default now();

alter table public.eventos drop constraint if exists eventos_acao_check;
alter table public.eventos add column if not exists de text;
alter table public.eventos add column if not exists para text;
alter table public.eventos add constraint eventos_acao_check
  check (acao in ('enviado','reenviado','aprovado','recusado','ajustes'));

-- ---------- ações ----------
create or replace function public.enviar_solicitacao(p_tipo text, p_dados jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_id bigint;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null then raise exception 'Usuário sem acesso ao AVELL FORMS.'; end if;
  if p_tipo not in ('TROCA','ESTORNO') then raise exception 'Tipo de solicitação inválido.'; end if;
  insert into public.solicitacoes (tipo, status, solicitante_id, solicitante_nome, cliente, protocolo, dados, etapa_desde)
  values (p_tipo, 'analise', v_perfil.id, v_perfil.nome, p_dados->>'cliente', coalesce(nullif(p_dados->>'protocolo',''), p_dados->>'numProc'), p_dados, now())
  returning id into v_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao, de, para) values (v_id, v_perfil.id, v_perfil.nome, 'enviado', null, 'analise');
  return v_id;
end $$;

create or replace function public.reenviar_solicitacao(p_id bigint, p_dados jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_perfil.id is null or v_sol.id is null or v_sol.solicitante_id <> v_perfil.id then raise exception 'Solicitação não encontrada.'; end if;
  if v_sol.status <> 'correcao' then raise exception 'Só é possível reenviar uma solicitação pendente de correção.'; end if;
  update public.solicitacoes
     set dados = p_dados, status = 'analise', versao = versao + 1, atualizado_em = now(), etapa_desde = now(),
         cliente = p_dados->>'cliente', protocolo = coalesce(nullif(p_dados->>'protocolo',''), p_dados->>'numProc')
   where id = p_id;
  insert into public.eventos (solicitacao_id, autor_id, autor_nome, acao, de, para) values (p_id, v_perfil.id, v_perfil.nome, 'reenviado', 'correcao', 'analise');
end $$;

drop function if exists public.analisar_solicitacao(bigint, text, text);

-- aprovar ou recusar, conforme a etapa e o papel de quem decide
create or replace function public.decidir_solicitacao(p_id bigint, p_aprovar boolean, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_sol public.solicitacoes; v_para text; v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  select * into v_sol from public.solicitacoes where id = p_id;
  if v_perfil.id is null or v_sol.id is null then raise exception 'Solicitação não encontrada.'; end if;
  if v_sol.status = 'analise' then
    if v_perfil.papel <> 'supervisao' then raise exception 'Esta etapa é da supervisão.'; end if;
    if v_motivo is null then raise exception 'Informe o motivo da decisão.'; end if;
    v_para := case when p_aprovar then 'segunda' else 'correcao' end;
  elsif v_sol.status = 'segunda' then
    if v_perfil.papel <> 'gerencia' then raise exception 'Esta etapa é da segunda aprovação.'; end if;
    if v_motivo is null then raise exception 'Informe o motivo da decisão.'; end if;
    v_para := case when p_aprovar then 'diretoria' else 'correcao' end;
  elsif v_sol.status = 'diretoria' then
    if v_perfil.papel <> 'gerencia' then raise exception 'O resultado da diretoria é informado pela segunda aprovação.'; end if;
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

revoke all on function public.enviar_solicitacao(text, jsonb), public.reenviar_solicitacao(bigint, jsonb),
  public.decidir_solicitacao(bigint, boolean, text), public.eh_gestao() from public, anon;
grant execute on function public.enviar_solicitacao(text, jsonb), public.reenviar_solicitacao(bigint, jsonb),
  public.decidir_solicitacao(bigint, boolean, text), public.eh_gestao() to authenticated;
