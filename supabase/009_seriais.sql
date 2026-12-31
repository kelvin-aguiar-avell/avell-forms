-- =====================================================================
-- AVELL FORMS — SERIAIS UTILIZADOS (máquinas de depósito)
-- Toda análise de substituição que usa máquina dos estoques MAI-PRE, MAI-OUT,
-- JOI-PRE, JOI-OUT ou JOI-AGT registra o serial, o ticket e quem usou.
-- Um serial em uso não pode ser usado em outro ticket (o envio é barrado).
-- Todos veem a lista; só a supervisão (Kelvin) marca o serial como DISPONÍVEL / EM USO
-- (isso não altera o ticket, só a regra de uso do serial).
-- Supabase > SQL Editor > Create a new snippet > cole tudo > Run (depois do 008).
-- =====================================================================

create table if not exists public.seriais_usados (
  serial           text primary key,
  estoque          text,
  solicitacao_id   bigint references public.solicitacoes(id) on delete cascade,
  protocolo        text,
  solicitante_id   uuid,
  solicitante_nome text,
  disponivel       boolean not null default false,
  usado_em         timestamptz not null default now(),
  alterado_por     text,
  alterado_em      timestamptz
);
alter table public.seriais_usados enable row level security;
drop policy if exists "todos veem os seriais" on public.seriais_usados;
create policy "todos veem os seriais" on public.seriais_usados for select to authenticated using (true);
revoke all on public.seriais_usados from anon, authenticated;
grant select on public.seriais_usados to authenticated;

-- registra / confere o serial sempre que um ticket é enviado ou corrigido
create or replace function public.registrar_serial()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_serial text := upper(trim(coalesce(new.dados->>'serialTroca', '')));
  v_est    text := upper(trim(coalesce(new.dados->>'estoque', '')));
  v_reg    public.seriais_usados;
begin
  -- se o ticket trocou de serial na correção, libera o anterior
  delete from public.seriais_usados where solicitacao_id = new.id and serial <> v_serial;
  if new.tipo <> 'TROCA' or v_serial = '' or v_est not in ('MAI-PRE','MAI-OUT','JOI-PRE','JOI-OUT','JOI-AGT') then
    delete from public.seriais_usados where solicitacao_id = new.id;
    return new;
  end if;
  select * into v_reg from public.seriais_usados where serial = v_serial for update;
  if found and v_reg.solicitacao_id is distinct from new.id and not v_reg.disponivel then
    raise exception 'O serial % (%) já foi utilizado no ticket % por %. Escolha outra máquina.',
      v_serial, coalesce(v_reg.estoque, ''), coalesce(v_reg.protocolo, '—'), coalesce(v_reg.solicitante_nome, '—');
  end if;
  insert into public.seriais_usados (serial, estoque, solicitacao_id, protocolo, solicitante_id, solicitante_nome, disponivel, usado_em)
  values (v_serial, v_est, new.id, coalesce(nullif(new.protocolo, ''), new.dados->>'protocolo'), new.solicitante_id, new.solicitante_nome, false, now())
  on conflict (serial) do update set
    estoque = excluded.estoque, solicitacao_id = excluded.solicitacao_id, protocolo = excluded.protocolo,
    solicitante_id = excluded.solicitante_id, solicitante_nome = excluded.solicitante_nome, disponivel = false,
    usado_em = case when public.seriais_usados.solicitacao_id = excluded.solicitacao_id then public.seriais_usados.usado_em else now() end;
  return new;
end $$;
drop trigger if exists trg_registrar_serial on public.solicitacoes;
create trigger trg_registrar_serial after insert or update of dados on public.solicitacoes
  for each row execute function public.registrar_serial();

-- tickets que já existem entram na lista (o mais antigo fica com o serial)
insert into public.seriais_usados (serial, estoque, solicitacao_id, protocolo, solicitante_id, solicitante_nome, usado_em)
select distinct on (upper(trim(s.dados->>'serialTroca')))
       upper(trim(s.dados->>'serialTroca')), upper(trim(s.dados->>'estoque')), s.id,
       coalesce(nullif(s.protocolo, ''), s.dados->>'protocolo'), s.solicitante_id, s.solicitante_nome, s.criado_em
  from public.solicitacoes s
 where s.tipo = 'TROCA' and coalesce(trim(s.dados->>'serialTroca'), '') <> ''
   and upper(trim(s.dados->>'estoque')) in ('MAI-PRE','MAI-OUT','JOI-PRE','JOI-OUT','JOI-AGT')
 order by upper(trim(s.dados->>'serialTroca')), s.criado_em
on conflict (serial) do nothing;

-- supervisão marca o serial como disponível ou em uso
create or replace function public.definir_serial_disponivel(p_serial text, p_disponivel boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_perfil public.perfis;
begin
  select * into v_perfil from public.perfis where id = auth.uid() and ativo;
  if v_perfil.id is null or (v_perfil.papel <> 'supervisao' and not v_perfil.coringa) then raise exception 'Somente a supervisão pode alterar a situação do serial.'; end if;
  update public.seriais_usados set disponivel = p_disponivel, alterado_por = v_perfil.nome, alterado_em = now() where serial = upper(trim(p_serial));
  if not found then raise exception 'Serial não encontrado.'; end if;
end $$;
revoke all on function public.definir_serial_disponivel(text, boolean) from public, anon;
grant execute on function public.definir_serial_disponivel(text, boolean) to authenticated;

-- tempo real
do $$ begin
  alter publication supabase_realtime add table public.seriais_usados;
exception when duplicate_object then null; end $$;
