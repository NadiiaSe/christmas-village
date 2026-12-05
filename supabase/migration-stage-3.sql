-- Christmas Village: stage 3 migration
-- Run once in Supabase SQL Editor in the existing project.
create or replace function public.cv_get_houses(p_game_id uuid)
returns table(house_no int, occupied boolean, door_symbol text)
language sql
stable
security definer
set search_path=''
as $$
  select slots.house_no,
         (p.id is not null) as occupied,
         p.door_symbol
  from public.cv_games g
  cross join lateral generate_series(1,g.capacity) as slots(house_no)
  left join public.cv_participants p
    on p.game_id=g.id and p.house_no=slots.house_no
  where g.id=p_game_id
  order by slots.house_no;
$$;

revoke all on function public.cv_get_houses(uuid) from public;
grant execute on function public.cv_get_houses(uuid) to anon, authenticated;
