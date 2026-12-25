-- FAKE test data. Run once in the Supabase SQL Editor. Test PIN for everyone: 1234
insert into org_units (id, level, name) values
  ('00000000-0000-0000-0000-000000000001', 'family', 'የሙከራ ቤተሰብ 1');

insert into members (id, family_id, full_name, pin_hash)
select id, '00000000-0000-0000-0000-000000000001', 'የሙከራ አባል ' || n,
       encode(sha256(convert_to(id::text || ':1234', 'UTF8')), 'hex')
from (select gen_random_uuid() as id, n from generate_series(1, 12) n) t;

insert into documents (title, eth_year, eth_month) values ('የሙከራ መወያያ ሰነድ', 2019, 4);
