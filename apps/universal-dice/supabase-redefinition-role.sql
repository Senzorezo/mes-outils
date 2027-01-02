-- UDR 1.67.0 — Redéfinition du rôle d'un participant existant.
-- Exécuter dans le projet Supabase d'Universal Dice Roller.
begin;

create or replace function public.udr_redefine_participant_role(
  p_channel_id uuid,
  p_target_role text,
  p_participant_id uuid default null,
  p_character_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_owner uuid;
  v_caller_role text;
  v_caller_profile_role text;
  v_target public.dice_channel_participants%rowtype;
  v_character_name text;
  v_can_manage boolean;
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  if p_target_role is null or p_target_role not in ('gm','player') then
    raise exception 'Rôle invalide.';
  end if;

  -- Sérialise les redéfinitions concurrentes dans la même table.
  select c.created_by into v_owner
  from public.dice_channels c where c.id=p_channel_id and c.active
  for update;
  if not found then raise exception 'Table indisponible.'; end if;

  select m.role into v_caller_role from public.dice_channel_members m
  where m.channel_id=p_channel_id and m.user_id=v_user for update;
  if not found then raise exception 'Rejoignez d’abord cette table.'; end if;

  select p.role into v_caller_profile_role from public.dice_channel_participants p
  where p.channel_id=p_channel_id and p.assigned_user_id=v_user
    and p.archived_at is null for update;

  -- Pour une promotion, seuls le propriétaire ou un MJ confirmé peuvent agir.
  v_can_manage := v_owner=v_user or
    (coalesce(v_caller_role,'')='gm' and coalesce(v_caller_profile_role,'')='gm');

  select p.* into v_target from public.dice_channel_participants p
  where p.channel_id=p_channel_id and p.archived_at is null
    and p.assigned_user_id is not null
    and (case when p_participant_id is null then p.assigned_user_id=v_user
              else p.id=p_participant_id end)
  for update;
  if not found then raise exception 'Participant actif introuvable.'; end if;

  if not v_can_manage and (v_target.assigned_user_id<>v_user or p_target_role='gm') then
    raise exception 'Demandez au MJ ou au propriétaire de la table d’autoriser ce rôle.';
  end if;

  perform 1 from public.dice_channel_members m
  where m.channel_id=p_channel_id and m.user_id=v_target.assigned_user_id
  for update;
  if not found then raise exception 'Ce participant doit rejoindre la table.'; end if;

  -- Conserve l'identifiant persistant, les favoris, les jets et les portraits.
  -- Un nom de personnage peut être fourni lorsque le participant devient joueur.
  v_character_name := v_target.character_name;
  if p_target_role='player' then
    v_character_name := coalesce(nullif(btrim(p_character_name),''),v_character_name);
    if v_character_name is null or btrim(v_character_name)='' then
      raise exception 'Renseignez le nom du personnage.';
    end if;
  end if;
  if char_length(coalesce(v_character_name,''))>120 then
    raise exception 'Nom du personnage trop long (120 caractères maximum).';
  end if;

  update public.dice_channel_participants
  set role=p_target_role, character_name=v_character_name
  where id=v_target.id;

  update public.dice_channel_members
  set role=p_target_role, character_name=v_character_name
  where channel_id=p_channel_id and user_id=v_target.assigned_user_id;

  return jsonb_build_object('participant_id',v_target.id,
    'user_id',v_target.assigned_user_id,'role',p_target_role);
end;
$$;

revoke all on function public.udr_redefine_participant_role(uuid,text,uuid,text) from public, anon;
grant execute on function public.udr_redefine_participant_role(uuid,text,uuid,text) to authenticated;

notify pgrst, 'reload schema';
commit;
