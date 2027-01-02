-- 7e Mer 1.4.0 - gestion des Étapes par le MJ.
-- À exécuter après les migrations du journal et de la récupération.
begin;

do $$ begin
  if to_regclass('public.senzo_7mer_documents') is null or to_regprocedure('public.seven_mer_write_unlocked(uuid,text,text,text,jsonb,bigint)') is null then
    raise exception 'Installez d’abord les migrations du journal et de la récupération 7e Mer';
  end if;
end $$;

-- A GM can advance or revert a participant's existing progress. The operation
-- changes only the ordered list of completed steps, not the owner, the local
-- character sheet or the reward receipt. The player still applies the reward.
create or replace function public.seven_mer_gm_progress(
  p_channel_id uuid,p_story_id text,p_hero_id text,p_done_ids jsonb,p_revision bigint
) returns public.senzo_7mer_documents
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  progress public.senzo_7mer_documents;
  story public.senzo_7mer_documents;
  hero public.senzo_7mer_documents;
  output public.senzo_7mer_documents;
  prefix jsonb;
begin
  if public.seven_mer_role(p_channel_id) is distinct from 'gm' then
    raise exception 'Seul le MJ de cette table peut valider une Étape pour un Héros' using errcode='42501';
  end if;
  if p_story_id is null or p_hero_id is null or length(p_story_id) not between 1 and 300 or length(p_hero_id) not between 1 and 300 or
     p_revision is null or p_revision<1 or jsonb_typeof(p_done_ids) is distinct from 'array' then
    raise exception 'Progression invalide' using errcode='22023';
  end if;
  -- Same lock as character writes and ownership recovery.
  perform pg_advisory_xact_lock(hashtextextended(p_channel_id::text||'|'||p_hero_id,0));
  select * into hero from public.senzo_7mer_documents
    where channel_id=p_channel_id and kind='hero' and record_id=p_hero_id;
  select * into story from public.senzo_7mer_documents
    where channel_id=p_channel_id and kind='story' and record_id=p_story_id for share;
  select * into progress from public.senzo_7mer_documents
    where channel_id=p_channel_id and kind='progress' and record_id=p_story_id||'|'||p_hero_id for update;
  if hero.record_id is null or story.record_id is null or progress.record_id is null or
     progress.owner_id is distinct from hero.owner_id or progress.data->>'heroId' is distinct from p_hero_id or
     progress.data->>'storyId' is distinct from p_story_id or story.visibility is distinct from 'shared' or
     story.data->>'deleted'='true' or (story.data->>'origin'='hero' and story.data->>'heroId' is distinct from p_hero_id) then
    raise exception 'Ce Héros ne participe pas à cette Histoire' using errcode='42501';
  end if;
  if progress.revision<>p_revision then
    raise exception 'Progression modifiée sur un autre appareil. Actualisez le journal.' using errcode='40001';
  end if;
  if progress.data->>'completed'='true' or progress.data->>'abandoned'='true' or
     (progress.data->'appliedReward' is not null and progress.data->'appliedReward'<>'null'::jsonb) then
    raise exception 'Une Histoire terminée ou abandonnée ne peut plus être avancée';
  end if;
  select coalesce(jsonb_agg(step->>'id' order by n),'[]'::jsonb) into prefix
    from jsonb_array_elements(story.data->'steps') with ordinality as x(step,n)
    where n<=jsonb_array_length(p_done_ids) and btrim(step->>'text')<>'';
  if p_done_ids is distinct from prefix or jsonb_array_length(p_done_ids)>jsonb_array_length(progress.data->'doneIds')+1 then
    raise exception 'Les Étapes doivent être accomplies une par une dans leur ordre';
  end if;
  if p_done_ids=progress.data->'doneIds' then return progress; end if;
  update public.senzo_7mer_documents set data=jsonb_set(data,'{doneIds}',p_done_ids,true),revision=revision+1,updated_at=now()
    where channel_id=p_channel_id and kind='progress' and record_id=progress.record_id returning * into output;
  return output;
end $$;
revoke all on function public.seven_mer_gm_progress(uuid,text,text,jsonb,bigint) from public;
grant execute on function public.seven_mer_gm_progress(uuid,text,text,jsonb,bigint) to authenticated;
commit;
