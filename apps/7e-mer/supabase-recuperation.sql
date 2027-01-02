-- 7e Mer 1.3.3 - récupération d'un Héros par le joueur, validée par le MJ.
-- À exécuter une seule fois après la migration du journal déjà installée.
begin;

do $$ begin
  if to_regclass('public.senzo_7mer_documents') is null or to_regprocedure('public.seven_mer_role(uuid)') is null then
    raise exception 'Installez d’abord la migration du journal 7e Mer';
  end if;
end $$;

create table if not exists public.senzo_7mer_recovery_requests (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null,
  hero_id text not null,
  hero_name text not null,
  old_owner_id uuid not null,
  requester_id uuid not null,
  requester_name text not null,
  requester_character text not null default '',
  status text not null default 'pending' check(status in ('pending','approved','rejected','superseded')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create unique index if not exists seven_mer_recovery_pending_unique on public.senzo_7mer_recovery_requests(channel_id,hero_id,requester_id) where status='pending';
alter table public.senzo_7mer_recovery_requests enable row level security;
revoke all on public.senzo_7mer_recovery_requests from anon, authenticated;
grant select on public.senzo_7mer_recovery_requests to authenticated;
drop policy if exists seven_mer_recovery_read on public.senzo_7mer_recovery_requests;
create policy seven_mer_recovery_read on public.senzo_7mer_recovery_requests for select to authenticated using (
  public.seven_mer_role(channel_id)='gm' or
  (public.seven_mer_role(channel_id)='player' and requester_id=auth.uid())
);

-- Serialize a Hero's normal writes and ownership recovery using the same
-- transaction lock. A write from the former owner cannot race a transfer.
do $$ begin
  if to_regprocedure('public.seven_mer_write_unlocked(uuid,text,text,text,jsonb,bigint)') is null then
    alter function public.seven_mer_write(uuid,text,text,text,jsonb,bigint) rename to seven_mer_write_unlocked;
  end if;
end $$;
revoke all on function public.seven_mer_write_unlocked(uuid,text,text,text,jsonb,bigint) from public, anon, authenticated;
create or replace function public.seven_mer_write(
  p_channel_id uuid,p_kind text,p_record_id text,p_visibility text,p_data jsonb,p_revision bigint
) returns public.senzo_7mer_documents
language plpgsql security definer set search_path=public,pg_temp as $$
declare hero_id text;
begin
  if public.seven_mer_role(p_channel_id) is null then raise exception 'Accès à cette table refusé' using errcode='42501'; end if;
  hero_id := case when p_kind in ('hero','identity') then p_record_id
                  when p_kind='progress' or (p_kind='story' and p_data->>'origin'='hero') then p_data->>'heroId' end;
  if hero_id is not null then perform pg_advisory_xact_lock(hashtextextended(p_channel_id::text||'|'||hero_id,0)); end if;
  return public.seven_mer_write_unlocked(p_channel_id,p_kind,p_record_id,p_visibility,p_data,p_revision);
end $$;
revoke all on function public.seven_mer_write(uuid,text,text,text,jsonb,bigint) from public;
grant execute on function public.seven_mer_write(uuid,text,text,text,jsonb,bigint) to authenticated;

-- Only an existing member can request a recovery. Merely knowing a JSON/Hero ID
-- does not grant access to the private character or its associated documents.
create or replace function public.seven_mer_request_recovery(p_channel_id uuid,p_hero_id text)
returns public.senzo_7mer_recovery_requests
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  caller uuid := auth.uid();
  hero public.senzo_7mer_documents;
  participant jsonb;
  result public.senzo_7mer_recovery_requests;
begin
  if public.seven_mer_role(p_channel_id) is distinct from 'player' then
    raise exception 'Seul un joueur de la table peut demander une récupération' using errcode='42501';
  end if;
  if p_hero_id is null or length(p_hero_id) not between 1 and 300 then raise exception 'Héros invalide'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_channel_id::text||'|'||p_hero_id,0));
  select * into hero from public.senzo_7mer_documents
    where channel_id=p_channel_id and kind='hero' and record_id=p_hero_id for update;
  if hero.record_id is null then raise exception 'Ce Héros est introuvable dans cette table'; end if;
  if hero.owner_id=caller then raise exception 'Ce Héros est déjà rattaché à votre identité'; end if;
  select * into result from public.senzo_7mer_recovery_requests
    where channel_id=p_channel_id and hero_id=p_hero_id and requester_id=caller and status='pending';
  if result.id is not null then return result; end if;
  select to_jsonb(p) into participant from public.dice_channel_participants p
    where p.channel_id=p_channel_id and p.assigned_user_id=caller limit 1;
  insert into public.senzo_7mer_recovery_requests(channel_id,hero_id,hero_name,old_owner_id,requester_id,requester_name,requester_character)
    values(p_channel_id,p_hero_id,coalesce(nullif(hero.data->>'name',''),'Héros sans nom'),hero.owner_id,caller,
      coalesce(nullif(participant->>'display_name',''),'Joueur UDR'),coalesce(participant->>'character_name',''))
    returning * into result;
  return result;
end $$;
revoke all on function public.seven_mer_request_recovery(uuid,text) from public;
grant execute on function public.seven_mer_request_recovery(uuid,text) to authenticated;

-- A GM in this exact table must authorize the request. Transfer only records
-- belonging to the requested Hero, atomically, retaining data and revisions.
create or replace function public.seven_mer_decide_recovery(p_channel_id uuid,p_request_id uuid,p_approve boolean)
returns public.senzo_7mer_recovery_requests
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  request public.senzo_7mer_recovery_requests;
  hero public.senzo_7mer_documents;
  membership jsonb;
  target_role text;
  participant jsonb;
begin
  if public.seven_mer_role(p_channel_id) is distinct from 'gm' then
    raise exception 'Seul le MJ de cette table peut valider une récupération' using errcode='42501';
  end if;
  if p_approve is null then raise exception 'Décision invalide'; end if;
  select * into request from public.senzo_7mer_recovery_requests where id=p_request_id and channel_id=p_channel_id;
  if request.id is null then raise exception 'Demande de récupération introuvable'; end if;
  -- Lock the hero before locking the request to use the same order as submission.
  perform pg_advisory_xact_lock(hashtextextended(p_channel_id::text||'|'||request.hero_id,0));
  select * into hero from public.senzo_7mer_documents
    where channel_id=p_channel_id and kind='hero' and record_id=request.hero_id for update;
  select * into request from public.senzo_7mer_recovery_requests where id=p_request_id and channel_id=p_channel_id for update;
  if request.status<>'pending' then return request; end if;
  if not p_approve then
    update public.senzo_7mer_recovery_requests set status='rejected',decided_at=now(),decided_by=auth.uid()
      where id=request.id returning * into request;
    return request;
  end if;
  if hero.record_id is null or hero.owner_id is distinct from request.old_owner_id then
    update public.senzo_7mer_recovery_requests set status='superseded',decided_at=now(),decided_by=auth.uid()
      where id=request.id returning * into request;
    return request;
  end if;
  -- The new owner must still be a player of this UDR table when approved.
  select to_jsonb(m) into membership from public.dice_channel_members m where m.channel_id=p_channel_id
    and coalesce(to_jsonb(m)->>'user_id',to_jsonb(m)->>'member_user_id',to_jsonb(m)->>'auth_user_id')=request.requester_id::text limit 1;
  if membership is null then raise exception 'Le joueur doit rejoindre la table UDR avant validation'; end if;
  target_role:=membership->>'role';
  if target_role is null or target_role not in ('gm','player') then
    select to_jsonb(p) into participant from public.dice_channel_participants p
      where p.channel_id=p_channel_id and p.assigned_user_id=request.requester_id limit 1;
    target_role:=participant->>'role';
  end if;
  if target_role is distinct from 'player' then raise exception 'Le demandeur doit être joueur de cette table'; end if;
  update public.senzo_7mer_documents set owner_id=request.requester_id, revision=revision+1, updated_at=now()
    where channel_id=p_channel_id and (
      (kind in ('hero','identity') and record_id=request.hero_id) or
      (kind='story' and data->>'origin'='hero' and data->>'heroId'=request.hero_id) or
      (kind='progress' and data->>'heroId'=request.hero_id)
    );
  update public.senzo_7mer_recovery_requests set status='superseded',decided_at=now(),decided_by=auth.uid()
    where channel_id=p_channel_id and hero_id=request.hero_id and id<>request.id and status='pending';
  update public.senzo_7mer_recovery_requests set status='approved',decided_at=now(),decided_by=auth.uid()
    where id=request.id returning * into request;
  return request;
end $$;
revoke all on function public.seven_mer_decide_recovery(uuid,uuid,boolean) from public;
grant execute on function public.seven_mer_decide_recovery(uuid,uuid,boolean) to authenticated;

do $$ begin
 if exists (select 1 from pg_publication where pubname='supabase_realtime') and not exists (
  select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='senzo_7mer_recovery_requests'
 ) then alter publication supabase_realtime add table public.senzo_7mer_recovery_requests; end if;
end $$;
commit;
