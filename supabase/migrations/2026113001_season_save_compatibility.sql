begin;

-- Preserve the existing storage implementation underneath two versioned entry points.
do $$
begin
  if to_regprocedure('fanplay_private.fanplay_demo_save(text,integer,jsonb)') is null then
    alter function public.fanplay_demo_save(text,integer,jsonb) set schema fanplay_private;
  end if;
end;
$$;
revoke all on function fanplay_private.fanplay_demo_save(text,integer,jsonb) from public, anon, authenticated;

create or replace function fanplay_private.has_season_career(p_state jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_state#>>'{career,rules}'='9',false)
      or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_state->'careerHistory')='array'
        then p_state->'careerHistory' else '[]'::jsonb end) as entry where entry->>'rules'='9')
      or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_state->'savedCareers')='array'
        then p_state->'savedCareers' else '[]'::jsonb end) as entry where entry#>>'{career,rules}'='9');
$$;
revoke all on function fanplay_private.has_season_career(jsonb) from public, anon, authenticated;

create or replace function public.fanplay_demo_save(p_player_id text, p_revision integer, p_state jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare previous jsonb;
begin
  select state into previous from fanplay_private.demo_records where player_id=p_player_id for update;
  if fanplay_private.has_season_career(previous) or fanplay_private.has_season_career(p_state) then
    raise sqlstate 'PT409' using message='이 계정에는 새 시즌 규칙이 적용된 선수가 있어요. desktop-tutorial FANPLAY에서 기록을 열고 저장해 주세요.';
  end if;
  return fanplay_private.fanplay_demo_save(p_player_id,p_revision,p_state);
end;
$$;

create or replace function public.fanplay_demo_save_season(p_player_id text, p_revision integer, p_state jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  select fanplay_private.fanplay_demo_save(p_player_id,p_revision,p_state);
$$;

revoke all on function public.fanplay_demo_save(text,integer,jsonb), public.fanplay_demo_save_season(text,integer,jsonb) from public, anon, authenticated;
grant execute on function public.fanplay_demo_save(text,integer,jsonb), public.fanplay_demo_save_season(text,integer,jsonb) to anon;
notify pgrst, 'reload schema';
commit;
