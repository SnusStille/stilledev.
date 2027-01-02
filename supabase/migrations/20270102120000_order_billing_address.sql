-- Swedish domestic billing address and customer purchase order reference.
alter table public.stille_orders
  add column bill_street text not null default '' check (char_length(bill_street) <= 120),
  add column bill_city text not null default '' check (char_length(bill_city) <= 60),
  add column bill_postcode text not null default '' check (bill_postcode = '' or bill_postcode ~ '^[0-9]{5}$'),
  add column buyer_reference text not null default '' check (char_length(buyer_reference) <= 40),
  add constraint order_address_complete check (
    (bill_street = '' and bill_city = '' and bill_postcode = '') or
    (bill_street <> '' and bill_city <> '' and bill_postcode <> '')
  );
notify pgrst,'reload schema';
