-- Extend the installed rank writer without changing its grants or result validation.
begin;
do $migration$
declare definition text;
begin
  select pg_get_functiondef(to_regprocedure('public.fanplay_demo_career_rank_write(text,text,text,text)')) into definition;
  if definition is null then
    raise exception 'Apply 2026112502_career_rankings.sql first.';
  end if;
  if strpos(definition, '^[3-9]$') = 0 then
    if strpos(definition, '^[3-8]$') = 0 then
      raise exception 'The installed career ranking rule could not be identified.';
    end if;
    execute replace(definition, '^[3-8]$', '^[3-9]$');
  end if;
end;
$migration$;
notify pgrst, 'reload schema';
commit;
