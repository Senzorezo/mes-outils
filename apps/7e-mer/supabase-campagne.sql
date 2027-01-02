-- 7e Mer 1.3.0 - migration to execute in the Supabase project of Universal Dice Roller.
-- The UDR membership and participant tables must already exist.
begin;

do $$ begin
  if to_regclass('public.dice_channel_members') is null or to_regclass('public.dice_channel_participants') is null then
    raise exception 'Tables Universal Dice Roller absentes';
  end if;
end $$;

create table if not exists public.senzo_7mer_documents (
  channel_id uuid not null,
  kind text not null check (kind in ('identity','hero','story','progress','aid')),
  record_id text not null check (length(record_id) between 1 and 300),
  owner_id uuid not null,
  visibility text not null check (visibility in ('shared','gm_owner','gm')),
  data jsonb not null check (jsonb_typeof(data)='object'),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (channel_id,kind,record_id)
);

-- Determine the caller's role using UDR membership, never browser state.
-- The participant profile is used only when an authenticated membership exists.
create or replace function public.seven_mer_role(p_channel_id uuid)
returns text language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  member_row jsonb;
  participant_row jsonb;
  actual_role text;
begin
  if auth.uid() is null then return null; end if;
  select to_jsonb(m) into member_row
  from public.dice_channel_members m
  where m.channel_id=p_channel_id
    and coalesce(to_jsonb(m)->>'user_id',to_jsonb(m)->>'member_user_id',to_jsonb(m)->>'auth_user_id')=auth.uid()::text
  limit 1;
  if member_row is null then return null; end if;
  actual_role := member_row->>'role';
  if actual_role in ('gm','player') then return actual_role; end if;
  select to_jsonb(p) into participant_row
  from public.dice_channel_participants p
  where p.channel_id=p_channel_id and p.assigned_user_id=auth.uid()
  limit 1;
  actual_role := participant_row->>'role';
  if actual_role in ('gm','player') then return actual_role; end if;
  return null;
end $$;
revoke all on function public.seven_mer_role(uuid) from public;
grant execute on function public.seven_mer_role(uuid) to authenticated;

alter table public.senzo_7mer_documents enable row level security;
revoke all on public.senzo_7mer_documents from anon, authenticated;
grant select on public.senzo_7mer_documents to authenticated;
drop policy if exists seven_mer_read on public.senzo_7mer_documents;
create policy seven_mer_read on public.senzo_7mer_documents for select to authenticated using (
  public.seven_mer_role(channel_id) in ('gm','player') and (
    visibility='shared' or
    (visibility='gm_owner' and (owner_id=auth.uid() or public.seven_mer_role(channel_id)='gm')) or
    (visibility='gm' and public.seven_mer_role(channel_id)='gm')
  )
);

-- All writes pass through this function. One row revision per update prevents
-- silent overwrites, including writes from an older character JSON.
create or replace function public.seven_mer_write(
  p_channel_id uuid, p_kind text, p_record_id text, p_visibility text,
  p_data jsonb, p_revision bigint
) returns public.senzo_7mer_documents
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actual_role text := public.seven_mer_role(p_channel_id);
  caller uuid := auth.uid();
  existing public.senzo_7mer_documents;
  output public.senzo_7mer_documents;
  linked_hero public.senzo_7mer_documents;
  linked_story public.senzo_7mer_documents;
begin
  if actual_role not in ('gm','player') or actual_role is null then
    raise exception 'Accès à cette table refusé' using errcode='42501';
  end if;
  if p_kind not in ('identity','hero','story','progress','aid') or
     p_visibility not in ('shared','gm_owner','gm') or
     p_record_id is null or length(p_record_id) not between 1 and 300 or
     p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>2500000 or
     p_revision is null or p_revision<0 then
    raise exception 'Document invalide' using errcode='22023';
  end if;
  select * into existing from public.senzo_7mer_documents
    where channel_id=p_channel_id and kind=p_kind and record_id=p_record_id for update;
  if p_kind in ('hero','identity','progress') and actual_role<>'player' then
    raise exception 'Cette opération appartient au joueur' using errcode='42501';
  end if;
  if p_kind='hero' then
    if p_visibility<>'gm_owner' or p_data->>'id' is distinct from p_record_id then
      raise exception 'Fiche invalide' using errcode='22023';
    end if;
  elsif p_kind='identity' then
    if p_visibility<>'shared' or p_data->>'id' is distinct from p_record_id or
       p_data - array['id','name','nation','portrait'] <> '{}'::jsonb then
      raise exception 'Identité invalide' using errcode='22023';
    end if;
    select * into linked_hero from public.senzo_7mer_documents
      where channel_id=p_channel_id and kind='hero' and record_id=p_record_id;
    if linked_hero.owner_id is distinct from caller then
      raise exception 'Héros non associé à ce joueur' using errcode='42501';
    end if;
  elsif p_kind='story' then
    if p_data->>'id' is distinct from p_record_id or p_data->>'origin' not in ('hero','mj') or
       p_data->>'origin' is null or jsonb_typeof(p_data->'steps') is distinct from 'array' then
      raise exception 'Histoire invalide' using errcode='22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_data->'steps') step
      where jsonb_typeof(step->'id') is distinct from 'string' or
            coalesce(step->>'id','')='' or jsonb_typeof(step->'text') is distinct from 'string') or
       (select count(*) from jsonb_array_elements(p_data->'steps'))<>
       (select count(distinct step->>'id') from jsonb_array_elements(p_data->'steps') step) then
      raise exception 'Les identifiants des Étapes doivent être uniques';
    end if;
    if p_data->>'origin'='mj' then
      if actual_role<>'gm' or p_visibility not in ('gm','shared') then
        raise exception 'Histoire réservée au MJ' using errcode='42501';
      end if;
    else
      if p_visibility<>'shared' then raise exception 'Histoire personnelle invalide'; end if;
      if actual_role='gm' and existing.record_id is null then
        raise exception 'Un Héros doit créer son Histoire personnelle' using errcode='42501';
      end if;
      if actual_role='player' then
        select * into linked_hero from public.senzo_7mer_documents
          where channel_id=p_channel_id and kind='hero' and record_id=p_data->>'heroId';
        if linked_hero.owner_id is distinct from caller then
          raise exception 'Héros non associé à ce joueur' using errcode='42501';
        end if;
      end if;
    end if;
    if existing.record_id is not null and
       (existing.data->>'origin' is distinct from p_data->>'origin' or existing.data->>'heroId' is distinct from p_data->>'heroId') then
      raise exception 'Impossible de changer le propriétaire de l’Histoire';
    end if;
    if existing.visibility='shared' and p_visibility='gm' then
      raise exception 'Une Histoire publiée reste accessible à ses participants';
    end if;
    if p_visibility='shared' and p_data->>'deleted' is distinct from 'true' and
       (coalesce(btrim(p_data->>'name'),'')='' or
       (p_data->>'origin'='mj' and (coalesce(btrim(p_data->>'end'),'')='' or jsonb_array_length(p_data->'steps')=0))) then
      raise exception 'Complétez l’Histoire avant publication';
    end if;
    if p_data->>'deleted' is distinct from 'true' and exists (
      select 1 from public.senzo_7mer_documents progress
      where progress.channel_id=p_channel_id and progress.kind='progress'
        and progress.data->>'storyId'=p_record_id
        and (
          progress.data->'doneIds' is distinct from coalesce((
            select jsonb_agg(step->>'id' order by n)
            from jsonb_array_elements(p_data->'steps') with ordinality as x(step,n)
            where n<=jsonb_array_length(progress.data->'doneIds')
          ),'[]'::jsonb) or
          (progress.data->>'completed'='true' and existing.data->>'length' is distinct from p_data->>'length'
            and not (coalesce(nullif(existing.data->>'length','')::integer,0)=0 and
                     p_data->>'length'=jsonb_array_length(progress.data->'doneIds')::text))
        )
    ) then raise exception 'Les Étapes déjà accomplies doivent être conservées dans leur ordre'; end if;
  elsif p_kind='progress' then
    if p_visibility<>'shared' or p_record_id is distinct from (p_data->>'storyId')||'|'||(p_data->>'heroId') or
       jsonb_typeof(p_data->'doneIds') is distinct from 'array' then
      raise exception 'Progression invalide' using errcode='22023';
    end if;
    select * into linked_hero from public.senzo_7mer_documents
      where channel_id=p_channel_id and kind='hero' and record_id=p_data->>'heroId';
    select * into linked_story from public.senzo_7mer_documents
      where channel_id=p_channel_id and kind='story' and record_id=p_data->>'storyId';
    if linked_hero.owner_id is distinct from caller or linked_story.visibility is distinct from 'shared' or
       linked_story.data->>'deleted'='true' or
       (linked_story.data->>'origin'='hero' and linked_story.data->>'heroId' is distinct from p_data->>'heroId') then
      raise exception 'Histoire indisponible pour ce Héros' using errcode='42501';
    end if;
    if p_data->'doneIds' is distinct from coalesce((
      select jsonb_agg(step->>'id' order by n)
      from jsonb_array_elements(linked_story.data->'steps') with ordinality as x(step,n)
      where n<=jsonb_array_length(p_data->'doneIds') and btrim(step->>'text')<>''
    ),'[]'::jsonb) then raise exception 'Les Étapes doivent être accomplies dans leur ordre'; end if;
    if p_data->'appliedReward' is not null and p_data->'appliedReward'<>'null'::jsonb and (
      p_data->>'completed' is distinct from 'true' or p_data->>'abandoned'='true' or
      jsonb_array_length(p_data->'doneIds')<>jsonb_array_length(linked_story.data->'steps') or
      (coalesce(nullif(linked_story.data->>'length','')::integer,0)>0 and
        jsonb_array_length(p_data->'doneIds')<>(linked_story.data->>'length')::integer)
    ) then raise exception 'Le Progrès nécessite toutes les Étapes accomplies'; end if;
    if existing.data->'appliedReward' is not null and existing.data->'appliedReward'<>'null'::jsonb and
       (existing.data->'appliedReward' is distinct from p_data->'appliedReward' or p_data->>'completed' is distinct from 'true') then
      raise exception 'Le Progrès déjà attribué doit être conservé';
    end if;
  elsif p_kind='aid' then
    if actual_role<>'gm' or p_visibility<>'gm' then
      raise exception 'Aide de jeu réservée au MJ' using errcode='42501';
    end if;
  end if;
  if existing.record_id is not null then
    if existing.owner_id<>caller and not(actual_role='gm' and p_kind in ('story','aid')) then
      raise exception 'Ce document appartient à un autre participant' using errcode='42501';
    end if;
    if existing.revision<>p_revision then
      raise exception 'Document modifié sur un autre appareil. Actualisez le journal.' using errcode='40001';
    end if;
    update public.senzo_7mer_documents set data=p_data,visibility=p_visibility,
      revision=revision+1,updated_at=now()
      where channel_id=p_channel_id and kind=p_kind and record_id=p_record_id returning * into output;
  else
    if p_revision<>0 then raise exception 'Document introuvable' using errcode='40001'; end if;
    insert into public.senzo_7mer_documents(channel_id,kind,record_id,owner_id,visibility,data)
      values(p_channel_id,p_kind,p_record_id,caller,p_visibility,p_data) on conflict do nothing returning * into output;
    if output.record_id is null then raise exception 'Document créé sur un autre appareil. Actualisez le journal.' using errcode='40001'; end if;
  end if;
  return output;
end $$;
revoke all on function public.seven_mer_write(uuid,text,text,text,jsonb,bigint) from public;
grant execute on function public.seven_mer_write(uuid,text,text,text,jsonb,bigint) to authenticated;

-- Realtime is optional for clients: polling refreshes the journal as well.
do $$ begin
 if exists (select 1 from pg_publication where pubname='supabase_realtime') and not exists (
   select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='senzo_7mer_documents'
 ) then
   alter publication supabase_realtime add table public.senzo_7mer_documents;
 end if;
end $$;
commit;
