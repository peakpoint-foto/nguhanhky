begin;
insert into accounts(id) values ('00000000-0000-0000-0000-000000000001');
insert into characters(account_id, name_normalized)
values ('00000000-0000-0000-0000-000000000001', 'smoke');
insert into items(owner_id, location, slot, template_id)
select id, 'bag', 0, 'tier1_weapon' from characters where name_normalized = 'smoke';
select count(*) as characters from characters;
rollback;
