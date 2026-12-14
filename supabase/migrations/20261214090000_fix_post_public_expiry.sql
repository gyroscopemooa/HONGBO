-- Use a fixed 180-day duration from publication, including for older bumped posts.
create function public.set_post_public_expiry() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not new.is_seed then
    new.expires_at := new.published_at + interval '4320 hours';
  end if;
  return new;
end;
$$;

create trigger posts_set_public_expiry
  before insert or update of published_at, expires_at, is_seed on public.posts
  for each row execute function public.set_post_public_expiry();

update public.posts
  set expires_at = published_at + interval '4320 hours'
  where not is_seed
    and expires_at is distinct from published_at + interval '4320 hours';

-- Keep the existing RPC signature for callers during rollout.
create or replace function public.renew_promotion_post(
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
  if post.status = 'expired' or post.expires_at <= renewed_at then
    return 'expired';
  end if;
  if post.bumped_at > renewed_at - interval '24 hours' then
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
    set bumped_at = renewed_at, free_renewals_used = least(post.free_renewals_used + 1, 10)
    where id = post.id;
  if ticket_id is not null then return 'paid'; end if;
  return (9 - post.free_renewals_used)::text;
end;
$$;
