-- Несколько фото у товара. Главное фото остаётся в photo_url, дополнительные хранятся в photos.
alter table public.products add column if not exists photos jsonb not null default '[]'::jsonb constraint products_photos_list check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 11);
