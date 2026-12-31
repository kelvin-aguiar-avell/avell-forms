-- =====================================================================
-- AVELL FORMS — integração com o Movidesk (ação interna no ticket a cada etapa)
-- A cada registro e decisão, entra um item na fila "movidesk_fila". A função "movidesk"
-- (Edge Function do Supabase) envia a ação interna ao ticket do Movidesk com o mesmo protocolo,
-- respeitando o limite da API (até 10 chamadas por minuto).
-- Começa em MODO TESTE: só o protocolo definido em protocolo_teste é enviado.
-- O token do Movidesk NÃO fica aqui: ele é guardado como segredo da Edge Function (MOVIDESK_TOKEN).
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 016).
-- =====================================================================
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- configuração (uma linha só)
create table if not exists public.movidesk_config (
  id              int primary key default 1 check (id = 1),
  ativo           boolean not null default false,          -- false = modo teste
  protocolo_teste text,                                     -- protocolo usado no modo teste
  agente_nome     text not null default 'AVELL FORMS',      -- agente que assina as ações
  agente_id       text,                                     -- preenchido automaticamente
  url_funcao      text not null default 'https://suvkbnoqezldoccexqpz.supabase.co/functions/v1/movidesk'
);
insert into public.movidesk_config (id) values (1) on conflict (id) do nothing;
alter table public.movidesk_config enable row level security;
revoke all on public.movidesk_config from anon, authenticated;

-- fila de ações
create table if not exists public.movidesk_fila (
  id                 bigint generated always as identity primary key,
  evento_id          bigint unique,
  solicitacao_id     bigint,
  protocolo          text,
  texto              text not null,
  status             text not null default 'pendente' check (status in ('pendente', 'ok', 'erro', 'ignorado')),
  tentativas         int not null default 0,
  proxima_tentativa  timestamptz not null default now(),
  ultimo_erro        text,
  movidesk_ticket_id text,
  criado_em          timestamptz not null default now(),
  enviado_em         timestamptz
);
create index if not exists movidesk_fila_pend_idx on public.movidesk_fila (status, proxima_tentativa);
alter table public.movidesk_fila enable row level security;
revoke all on public.movidesk_fila from anon, authenticated;

-- segredo interno entre o banco e a função (gerado aqui, nunca sai do Supabase)
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'movidesk_segredo') then
    perform vault.create_secret(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'movidesk_segredo');
  end if;
end $$;

create or replace function public.movidesk_validar_segredo(p_segredo text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p_segredo, '') <> '' and exists (select 1 from vault.decrypted_secrets where name = 'movidesk_segredo' and decrypted_secret = p_segredo);
$$;
revoke all on function public.movidesk_validar_segredo(text) from public, anon, authenticated;
grant execute on function public.movidesk_validar_segredo(text) to service_role;

-- chama a função quando houver itens pendentes
create or replace function public.movidesk_disparar()
returns void language plpgsql security definer set search_path = public as $$
declare v_url text; v_seg text;
begin
  if not exists (select 1 from public.movidesk_fila where status = 'pendente' and proxima_tentativa <= now()) then return; end if;
  select url_funcao into v_url from public.movidesk_config where id = 1;
  select decrypted_secret into v_seg from vault.decrypted_secrets where name = 'movidesk_segredo';
  perform net.http_post(url := v_url, body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-avell-segredo', v_seg), timeout_milliseconds := 60000);
end $$;
revoke all on function public.movidesk_disparar() from public, anon, authenticated;

-- texto básico da ação para cada etapa
create or replace function public.movidesk_enfileirar()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sol public.solicitacoes; v_cfg public.movidesk_config; v_tipo text; v_txt text; v_st text := 'pendente';
begin
  select * into v_sol from public.solicitacoes where id = new.solicitacao_id;
  if v_sol.id is null or coalesce(btrim(v_sol.protocolo), '') = '' then return new; end if;
  v_tipo := case v_sol.tipo when 'TROCA' then 'ANÁLISE DE SUBSTITUIÇÃO' when 'ESTORNO' then 'ANÁLISE DE RESTITUIÇÃO' else upper(coalesce(v_sol.tipo, 'SOLICITAÇÃO')) end;
  v_txt := case
    when new.acao = 'enviado'   then 'Gerada nova solicitação de ' || v_tipo || ' via AVELL FORMS.'
    when new.acao = 'reenviado' then 'Solicitação de ' || v_tipo || ' corrigida e reenviada via AVELL FORMS.'
    when new.para = 'aprovacao' then 'Solicitação de ' || v_tipo || ' encaminhada para aprovação via AVELL FORMS.'
    when new.para = 'correcao'  then 'Solicitação de ' || v_tipo || ' enviada para correção via AVELL FORMS.'
    when new.para = 'aprovado'  then 'Solicitação de ' || v_tipo || ' aprovada via AVELL FORMS.'
    when new.para = 'recusado'  then 'Solicitação de ' || v_tipo || ' reprovada via AVELL FORMS.'
    else null end;
  if v_txt is null then return new; end if;
  select * into v_cfg from public.movidesk_config where id = 1;
  if not coalesce(v_cfg.ativo, false) and btrim(v_sol.protocolo) is distinct from btrim(coalesce(v_cfg.protocolo_teste, '')) then v_st := 'ignorado'; end if;
  insert into public.movidesk_fila (evento_id, solicitacao_id, protocolo, texto, status)
  values (new.id, v_sol.id, btrim(v_sol.protocolo), v_txt, v_st) on conflict (evento_id) do nothing;
  if v_st = 'pendente' then perform public.movidesk_disparar(); end if;
  return new;
exception when others then
  return new;   -- a integração nunca impede o fluxo do AVELL FORMS
end $$;

drop trigger if exists movidesk_evento on public.eventos;
create trigger movidesk_evento after insert on public.eventos for each row execute function public.movidesk_enfileirar();

-- a cada minuto: reenvia o que ficou pendente (limite da API, falhas temporárias)
do $$ begin
  if exists (select 1 from cron.job where jobname = 'movidesk-fila') then perform cron.unschedule('movidesk-fila'); end if;
  perform cron.schedule('movidesk-fila', '* * * * *', 'select public.movidesk_disparar()');
end $$;

-- acompanhamento (para a supervisão consultar no SQL Editor):
--   select id, protocolo, texto, status, tentativas, ultimo_erro, criado_em, enviado_em from public.movidesk_fila order by id desc limit 20;
