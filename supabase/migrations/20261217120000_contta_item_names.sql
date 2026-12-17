-- Connection names. Aggregator connectors such as MeuPluggy report their own
-- name, not the bank's: the sync derives the bank from the accounts
-- (institution_name) and the user may pick another name (display_name).

alter table public.contta_items
  add column institution_name text,
  add column display_name text
    check (display_name is null or char_length(trim(display_name)) between 1 and 40);
