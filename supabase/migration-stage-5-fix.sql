-- Christmas Village: fix PIN lock feedback
-- Run once in Supabase SQL Editor.
begin;

create or replace function public.cv_open_letter(
  p_game_id uuid,
  p_house_no int,
  p_pin text
)
returns table(
  success boolean,
  message text,
  participant_name text,
  recipient_name text,
  recipient_wish text
)
language plpgsql
security definer
set search_path=''
as $$
declare
  g public.cv_games%rowtype;
  me public.cv_participants%rowtype;
  target public.cv_participants%rowtype;
begin
  select * into g from public.cv_games where id=p_game_id;
  if not found then raise exception 'Game not found'; end if;
  if g.status<>'drawn' then raise exception 'The draw has not been completed yet'; end if;

  select * into me
  from public.cv_participants
  where game_id=p_game_id and house_no=p_house_no
  for update;
  if not found then raise exception 'House not found'; end if;

  if me.locked_until is not null and me.locked_until>now() then
    return query select false,'House temporarily locked',null::text,null::text,null::text;
    return;
  end if;

  if p_pin is null or p_pin !~ '^[0-9]{4,6}$'
     or extensions.crypt(p_pin,me.pin_hash)<>me.pin_hash then
    update public.cv_participants
    set failed_pin_attempts=failed_pin_attempts+1,
        locked_until=case
          when failed_pin_attempts+1>=5 then now()+interval '15 minutes'
          else locked_until
        end
    where id=me.id;

    -- Return a normal result so PostgreSQL commits the failed-attempt counter.
    if me.failed_pin_attempts+1>=5 then
      return query select false,'House temporarily locked',null::text,null::text,null::text;
    else
      return query select false,'Incorrect PIN',null::text,null::text,null::text;
    end if;
    return;
  end if;

  update public.cv_participants
  set failed_pin_attempts=0,locked_until=null
  where id=me.id;

  select p.* into target
  from private.cv_assignments a
  join public.cv_participants p on p.id=a.recipient_id
  where a.game_id=p_game_id and a.giver_id=me.id;
  if not found then raise exception 'Letter not found'; end if;

  return query
  select true,'Letter opened',me.participant_name,target.participant_name,target.wish;
end;
$$;

revoke all on function public.cv_open_letter(uuid,int,text) from public;
grant execute on function public.cv_open_letter(uuid,int,text) to anon,authenticated;

commit;
