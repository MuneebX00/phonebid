update profiles set role = 'admin' where id = (select id from auth.users where email = 'admin@phonebid.pk');
update shops set status = 'approved', rating = 4.8 where shop_name = 'Hafeez Mobiles';
update shops set status = 'approved', rating = 3.9 where shop_name = 'City Phone Hub';
