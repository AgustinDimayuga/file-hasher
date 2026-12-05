alter table public.users add column full_name text not null default '';

update public.users set full_name = 'Agustin Dimayuga' where email = 'agustin@secureshare.test';
update public.users set full_name = 'Guy Elyashar' where email = 'guy@secureshare.test';

alter table public.users alter column full_name drop default;
