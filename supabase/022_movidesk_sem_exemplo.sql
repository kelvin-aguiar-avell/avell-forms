-- =====================================================================
-- AVELL FORMS — integração Movidesk: solicitações de exemplo (protocolo EXEMPLO-...) não geram ações
-- e os itens de exemplo que estavam na fila são descartados.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 021).
-- =====================================================================
create or replace function public.movidesk_enfileirar()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sol public.solicitacoes; v_cfg public.movidesk_config; v_tit text; v_tipo text; v_st text := 'pendente'; v_teste boolean;
begin
  select * into v_sol from public.solicitacoes where id = new.solicitacao_id;
  if v_sol.id is null or coalesce(btrim(v_sol.protocolo), '') = '' then return new; end if;
  if btrim(v_sol.protocolo) ilike 'EXEMPLO%' then return new; end if;   -- solicitação de exemplo nunca vai ao Movidesk
  v_tit := case
    when new.acao = 'enviado'   then 'ENVIOU PARA ANÁLISE'
    when new.acao = 'reenviado' then 'REENVIOU COM AS CORREÇÕES'
    when new.de = 'analise' and new.para = 'aprovacao' then 'ANALISOU E ENCAMINHOU PARA APROVAÇÃO'
    when new.de = 'analise' and new.para = 'correcao'  then 'ENVIOU PARA CORREÇÃO'
    when new.de = 'analise' and new.para = 'recusado'  then 'REPROVOU'
    when new.de = 'aprovacao' and new.para = 'aprovado' then 'INFORMOU O RETORNO: APROVADO'
    when new.de = 'aprovacao' and new.para = 'recusado' then 'INFORMOU O RETORNO: REPROVADO'
    when new.para = 'aprovado' then 'APROVOU'
    when new.para = 'recusado' then 'REPROVOU'
    else null end;
  if v_tit is null then return new; end if;
  v_tipo := case v_sol.tipo when 'TROCA' then 'ANÁLISE DE SUBSTITUIÇÃO' when 'ESTORNO' then 'ANÁLISE DE RESTITUIÇÃO' else upper(coalesce(v_sol.tipo, 'SOLICITAÇÃO')) end;
  select * into v_cfg from public.movidesk_config where id = 1;
  v_teste := btrim(v_sol.protocolo) = btrim(coalesce(v_cfg.protocolo_teste, ''))
          or exists (select 1 from public.perfis p where p.id = v_sol.solicitante_id and (p.papel = 'supervisao' or p.coringa));
  if not coalesce(v_cfg.ativo, false) and not v_teste then v_st := 'ignorado'; end if;
  insert into public.movidesk_fila (evento_id, solicitacao_id, protocolo, texto, origem, titulo, autor, quando_txt, comentario, status)
  values (new.id, v_sol.id, btrim(v_sol.protocolo), v_tit, v_tipo || ' VIA AVELL FORMS', v_tit, coalesce(new.autor_nome, ''),
          to_char(coalesce(new.criado_em, now()) at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'),
          nullif(btrim(coalesce(new.comentario, '')), ''), v_st)
  on conflict (evento_id) do nothing;
  if v_st = 'pendente' then perform public.movidesk_disparar(); end if;
  return new;
exception when others then
  return new;   -- a integração nunca impede o fluxo do AVELL FORMS
end $$;

update public.movidesk_fila set status = 'ignorado', ultimo_erro = null
where btrim(protocolo) ilike 'EXEMPLO%' and status in ('pendente', 'erro');
