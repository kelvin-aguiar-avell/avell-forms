-- =====================================================================
-- AVELL FORMS — TRÁFEGO (uso do app por usuário)
-- Um registro por usuário por dia: visitas (aberturas do app) e minutos de uso ativo.
-- Somente a supervisão (Kelvin) consegue ler.
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 011).
-- =====================================================================
create table if not exists public.acessos_diarios (
  usuario_id  uuid not null,
  dia         date not null,
  nome        text,
  papel       text,
  visitas     int not null default 0,
  minutos     int not null default 0,
  primeiro    timestamptz not null default now(),
  ultimo      timestamptz not null default now(),
  primary key (usuario_id, dia)
);
alter table public.acessos_diarios enable row level security;
drop policy if exists "tráfego só da supervisão" on public.acessos_diarios;
create policy "tráfego só da supervisão" on public.acessos_diarios for select to authenticated
  using (exists (select 1 from public.perfis p where p.id = auth.uid() and (p.papel = 'supervisao' or p.coringa)));
revoke all on public.acessos_diarios from anon, authenticated;
grant select on public.acessos_diarios to authenticated;

-- o app registra a visita ao abrir e soma os minutos de uso ativo (no máximo 10 por chamada)
create or replace function public.registrar_acesso(p_visita boolean, p_minutos int)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis; v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null then return; end if;
  insert into public.acessos_diarios (usuario_id, dia, nome, papel, visitas, minutos)
  values (v_perfil.id, v_dia, v_perfil.nome, v_perfil.papel, case when p_visita then 1 else 0 end, greatest(0, least(coalesce(p_minutos, 0), 10)))
  on conflict (usuario_id, dia) do update set
    visitas = public.acessos_diarios.visitas + case when p_visita then 1 else 0 end,
    minutos = public.acessos_diarios.minutos + greatest(0, least(coalesce(p_minutos, 0), 10)),
    nome = excluded.nome, papel = excluded.papel, ultimo = now();
end $$;
revoke all on function public.registrar_acesso(boolean, int) from public, anon;
grant execute on function public.registrar_acesso(boolean, int) to authenticated;
