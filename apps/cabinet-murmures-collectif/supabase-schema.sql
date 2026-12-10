-- ============================================================================
-- Cabinet des Murmures - Collectif : Schéma Supabase (Temps Réel)
-- À exécuter dans le SQL Editor de votre projet Supabase.
-- ============================================================================

-- 1. Table principale contenant l'état partagé d'une partie
create table if not exists public.cdm_tables (
  id uuid primary key default gen_random_uuid(),
  join_code text not null unique,
  name text not null,
  state jsonb not null default '{}'::jsonb,
  version bigint not null default 1,
  last_actor text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cdm_tables_join_code on public.cdm_tables (join_code);
create index if not exists idx_cdm_tables_updated_at on public.cdm_tables (updated_at desc);

-- 2. Sécurité RLS (Row Level Security)
-- Fonctionne avec l'authentification anonyme (supabase.auth.signInAnonymously)
alter table public.cdm_tables enable row level security;

drop policy if exists "cdm_tables_authenticated_all" on public.cdm_tables;
create policy "cdm_tables_authenticated_all"
  on public.cdm_tables
  for all
  to authenticated
  using (true)
  with check (true);

-- 3. Trigger de mise à jour automatique de updated_at
create or replace function public.cdm_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_cdm_tables_updated_at on public.cdm_tables;
create trigger trg_cdm_tables_updated_at
  before update on public.cdm_tables
  for each row
  execute function public.cdm_touch_updated_at();

-- 4. Fonction RPC pour créer une table avec code d'accès unique à 6 caractères
create or replace function public.create_cdm_table(
  p_name text,
  p_initial_state jsonb default '{}'::jsonb
)
returns public.cdm_tables
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_row public.cdm_tables;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;

  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
    end loop;
    exit when not exists (select 1 from public.cdm_tables where join_code = v_code);
  end loop;

  insert into public.cdm_tables (join_code, name, state, version, created_by)
  values (
    v_code,
    coalesce(nullif(trim(p_name), ''), 'Table Cabinet des Murmures'),
    coalesce(p_initial_state, '{}'::jsonb),
    1,
    auth.uid()
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- 5. Activation du Temps Réel (Supabase Realtime)
alter table public.cdm_tables replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'cdm_tables'
  ) then
    alter publication supabase_realtime add table public.cdm_tables;
  end if;
end;
$$;
