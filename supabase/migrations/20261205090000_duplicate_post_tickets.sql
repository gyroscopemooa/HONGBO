create table public.duplicate_post_tickets (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_won integer not null check (amount_won in (0, 1900)),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  consumed_at timestamptz,
  post_id bigint references public.posts(id) on delete set null
);

alter table public.duplicate_post_tickets enable row level security;
revoke all on public.duplicate_post_tickets from public, anon, authenticated;
grant select, insert, update on public.duplicate_post_tickets to service_role;
grant usage on sequence public.duplicate_post_tickets_id_seq to service_role;
create unique index duplicate_post_tickets_pending_idx
  on public.duplicate_post_tickets(user_id) where approved_at is null;
create index duplicate_post_tickets_available_idx
  on public.duplicate_post_tickets(user_id, id) where approved_at is not null and consumed_at is null;
create unique index duplicate_post_tickets_post_idx on public.duplicate_post_tickets(post_id);

create function public.create_post_with_duplicate_ticket(
  p_user_id uuid, p_ticket_id bigint, p_post jsonb, p_images text[]
) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare
  ticket public.duplicate_post_tickets%rowtype;
  item public.posts%rowtype;
  created_id bigint;
begin
  select * into ticket from public.duplicate_post_tickets
    where id = p_ticket_id and user_id = p_user_id and approved_at is not null
    for update;
  if not found then return null; end if;
  if ticket.consumed_at is not null then return ticket.post_id; end if;

  item := jsonb_populate_record(null::public.posts, p_post);
  insert into public.posts (
    author_id, category, title, short_description, description, primary_image_url,
    external_url, platform, price, region, address, map_url, tags, extra, contact, expires_at
  ) values (
    p_user_id, item.category, item.title, item.short_description, item.description, item.primary_image_url,
    item.external_url, item.platform, item.price, item.region, item.address, item.map_url, item.tags,
    item.extra, item.contact, item.expires_at
  ) returning id into created_id;

  insert into public.post_images(post_id, image_url, sort_order)
    select created_id, image_url, (position - 1)::integer
    from unnest(p_images) with ordinality as images(image_url, position);

  update public.duplicate_post_tickets
    set consumed_at = now(), post_id = created_id where id = ticket.id;
  return created_id;
end;
$$;

revoke all on function public.create_post_with_duplicate_ticket(uuid, bigint, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.create_post_with_duplicate_ticket(uuid, bigint, jsonb, text[]) to service_role;
