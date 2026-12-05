begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;

create table if not exists public.cv_games (
 id uuid primary key default gen_random_uuid(),
 capacity int not null check (capacity between 3 and 50),
 status text not null default 'registration' check (status in ('registration','drawn')),
 created_at timestamptz not null default now(),
 drawn_at timestamptz,
 check ((status='registration' and drawn_at is null) or (status='drawn' and drawn_at is not null))
);

create table if not exists public.cv_participants (
 id uuid primary key default gen_random_uuid(),
 game_id uuid not null references public.cv_games(id) on delete cascade,
 house_no int not null,
 participant_name text not null,
 pin_hash text not null,
 door_symbol text not null,
 wish text,
 failed_pin_attempts int not null default 0,
 locked_until timestamptz,
 created_at timestamptz not null default now(),
 unique(game_id,house_no),
 unique(game_id,participant_name),
 unique(game_id,door_symbol),
 check(house_no between 1 and 50),
 check(char_length(participant_name) between 1 and 40),
 check(char_length(door_symbol) between 1 and 80),
 check(wish is null or char_length(wish)<=500)
);

create table if not exists private.cv_assignments (
 game_id uuid not null references public.cv_games(id) on delete cascade,
 giver_id uuid not null references public.cv_participants(id) on delete cascade,
 recipient_id uuid not null references public.cv_participants(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(game_id,giver_id),
 unique(game_id,recipient_id),
 check(giver_id<>recipient_id)
);

create index if not exists cv_participants_game_idx on public.cv_participants(game_id);
alter table public.cv_games enable row level security;
alter table public.cv_participants enable row level security;
alter table private.cv_assignments enable row level security;
revoke all on public.cv_games, public.cv_participants from anon, authenticated;
revoke all on private.cv_assignments from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;

create or replace function public.cv_create_game(p_capacity int)
returns table(game_id uuid, capacity int)
language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if p_capacity is null or p_capacity not between 3 and 50 then
  raise exception 'Participant count must be between 3 and 50';
 end if;
 insert into public.cv_games(capacity) values(p_capacity) returning id into v_id;
 return query select v_id,p_capacity;
end $$;

create or replace function public.cv_get_game_status(p_game_id uuid)
returns table(capacity int,filled_count int,draw_completed boolean)
language sql stable security definer set search_path=''
as $$
 select g.capacity,
  (select count(*)::int from public.cv_participants p where p.game_id=g.id),
  (g.status='drawn')
 from public.cv_games g where g.id=p_game_id;
$$;

create or replace function public.cv_register_participant(
 p_game_id uuid,p_house_no int,p_name text,p_pin text,p_symbol text,p_wish text default null
)
returns table(participant_id uuid,house_no int,door_symbol text)
language plpgsql security definer set search_path=''
as $$
declare g public.cv_games%rowtype; v_id uuid; nm text:=btrim(coalesce(p_name,''));
begin
 if nm !~ '^[A-Za-z][A-Za-z .''-]{0,39}$' then raise exception 'Use Latin letters for the name (1–40 characters)'; end if;
 if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN must contain 4 to 6 digits'; end if;
 if p_symbol is null or btrim(p_symbol)='' or char_length(p_symbol)>80 then raise exception 'Choose a valid symbol'; end if;
 if p_wish is not null and char_length(p_wish)>500 then raise exception 'Wish must be 500 characters or fewer'; end if;
 select * into g from public.cv_games where id=p_game_id for update;
 if not found then raise exception 'Game not found'; end if;
 if g.status<>'registration' then raise exception 'Registration is closed'; end if;
 if p_house_no<1 or p_house_no>g.capacity then raise exception 'Invalid house number'; end if;
 if (select count(*) from public.cv_participants where game_id=p_game_id)>=g.capacity then raise exception 'All houses are occupied'; end if;
 insert into public.cv_participants(game_id,house_no,participant_name,pin_hash,door_symbol,wish)
 values(p_game_id,p_house_no,nm,extensions.crypt(p_pin,extensions.gen_salt('bf',12)),btrim(p_symbol),nullif(btrim(p_wish),''))
 returning id into v_id;
 return query select v_id,p_house_no,btrim(p_symbol);
exception when unique_violation then raise exception 'This house, name or symbol is already taken';
end $$;

create or replace function public.cv_start_draw(p_game_id uuid)
returns table(draw_completed boolean)
language plpgsql security definer set search_path=''
as $$
declare g public.cv_games%rowtype; ids uuid[]; n int; i int; j int; tmp uuid;
begin
 select * into g from public.cv_games where id=p_game_id for update;
 if not found then raise exception 'Game not found'; end if;
 if g.status='drawn' then return query select true; return; end if;
 select array_agg(id order by house_no),count(*)::int into ids,n
 from public.cv_participants where game_id=p_game_id;
 if n<>g.capacity then raise exception 'The village is not full yet'; end if;
 -- Sattolo shuffle: j is always less than i, so there are no fixed points.
 for i in reverse n..2 loop
  j:=1+floor(random()*(i-1))::int;
  tmp:=ids[i]; ids[i]:=ids[j]; ids[j]:=tmp;
 end loop;
 for i in 1..n loop
  insert into private.cv_assignments(game_id,giver_id,recipient_id)
  values(p_game_id,ids[i],ids[(i%n)+1]);
 end loop;
 update public.cv_games set status='drawn',drawn_at=now() where id=p_game_id;
 return query select true;
end $$;

create or replace function public.cv_open_letter(p_game_id uuid,p_house_no int,p_pin text)
returns table(success boolean,message text,participant_name text,recipient_name text,recipient_wish text)
language plpgsql security definer set search_path=''
as $$
declare g public.cv_games%rowtype; me public.cv_participants%rowtype; target public.cv_participants%rowtype;
begin
 select * into g from public.cv_games where id=p_game_id;
 if not found then raise exception 'Game not found'; end if;
 if g.status<>'drawn' then raise exception 'The draw has not been completed yet'; end if;
 select * into me from public.cv_participants
 where game_id=p_game_id and house_no=p_house_no for update;
 if not found then raise exception 'House not found'; end if;
 if me.locked_until is not null and me.locked_until>now() then
  return query select false,'House temporarily locked',null::text,null::text,null::text;
  return;
 end if;
 if p_pin is null or p_pin !~ '^[0-9]{4,6}$'
    or extensions.crypt(p_pin,me.pin_hash)<>me.pin_hash then
  update public.cv_participants
  set failed_pin_attempts=failed_pin_attempts+1,
      locked_until=case when failed_pin_attempts+1>=5 then now()+interval '15 minutes' else locked_until end
  where id=me.id;
  -- Return normally so the failed-attempt counter commits (raising an exception would roll it back).
  return query select false,'Incorrect PIN',null::text,null::text,null::text;
  return;
 end if;
 update public.cv_participants set failed_pin_attempts=0,locked_until=null where id=me.id;
 select p.* into target
 from private.cv_assignments a join public.cv_participants p on p.id=a.recipient_id
 where a.game_id=p_game_id and a.giver_id=me.id;
 if not found then raise exception 'Letter not found'; end if;
 return query select true,'Letter opened',me.participant_name,target.participant_name,target.wish;
end $$;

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

revoke all on function public.cv_create_game(int) from public;
revoke all on function public.cv_get_game_status(uuid) from public;
revoke all on function public.cv_register_participant(uuid,int,text,text,text,text) from public;
revoke all on function public.cv_start_draw(uuid) from public;
revoke all on function public.cv_open_letter(uuid,int,text) from public;
grant execute on function public.cv_create_game(int) to anon,authenticated;
grant execute on function public.cv_get_game_status(uuid) to anon,authenticated;
grant execute on function public.cv_register_participant(uuid,int,text,text,text,text) to anon,authenticated;
grant execute on function public.cv_start_draw(uuid) to anon,authenticated;
grant execute on function public.cv_open_letter(uuid,int,text) to anon,authenticated;
commit;
