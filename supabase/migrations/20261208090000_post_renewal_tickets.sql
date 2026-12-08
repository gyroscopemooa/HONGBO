alter table public.duplicate_post_tickets
  drop constraint duplicate_post_tickets_amount_won_check,
  add constraint duplicate_post_tickets_amount_won_check check (amount_won in (0, 1900, 4900));

alter table public.posts
  add column free_renewals_used integer not null default 0 check (free_renewals_used between 0 and 10);

create table public.post_renewal_tickets (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_won integer not null default 1900 check (amount_won = 1900),
  remaining integer not null default 5 check (remaining between 0 and 5),
  approved_at timestamptz
);

alter table public.post_renewal_tickets enable row level security;
revoke all on public.post_renewal_tickets from public, anon, authenticated;
grant select, insert, update on public.post_renewal_tickets to service_role;
grant usage on sequence public.post_renewal_tickets_id_seq to service_role;
create unique index post_renewal_tickets_pending_idx
  on public.post_renewal_tickets(user_id) where approved_at is null;
create index post_renewal_tickets_available_idx
  on public.post_renewal_tickets(user_id, id) where approved_at is not null and remaining > 0;

create function public.renew_promotion_post(
  p_post_id bigint, p_user_id uuid, p_expires_at timestamptz, p_use_ticket boolean
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  post public.posts%rowtype;
  ticket_id bigint;
  renewed_at timestamptz;
begin
  select * into post from public.posts
    where id = p_post_id and author_id = p_user_id and status in ('active', 'expired')
    for update;
  if not found then return 'unavailable'; end if;

  renewed_at := clock_timestamp();
  if post.bumped_at > renewed_at - interval '24 hours'
    and (post.status = 'active' or post.free_renewals_used = 10) then
    return 'cooldown';
  end if;

  if post.free_renewals_used = 10 then
    select id into ticket_id from public.post_renewal_tickets
      where user_id = p_user_id and approved_at is not null and remaining > 0
      order by id limit 1 for update;
    if not found then return 'ticket_required'; end if;
    if p_use_ticket is distinct from true then return 'confirm_ticket'; end if;
    update public.post_renewal_tickets set remaining = remaining - 1 where id = ticket_id;
  end if;

  update public.posts
    set bumped_at = renewed_at, updated_at = renewed_at, expires_at = p_expires_at,
        status = 'active', free_renewals_used = least(post.free_renewals_used + 1, 10)
    where id = post.id;
  if ticket_id is not null then return 'paid'; end if;
  return (9 - post.free_renewals_used)::text;
end;
$$;

revoke all on function public.renew_promotion_post(bigint, uuid, timestamptz, boolean)
  from public, anon, authenticated;
grant execute on function public.renew_promotion_post(bigint, uuid, timestamptz, boolean)
  to service_role;
