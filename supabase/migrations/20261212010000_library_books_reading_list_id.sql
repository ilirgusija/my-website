-- The reading app's own id for each book. Its export names cover images by this id,
-- so the cover upload route uses it to find which book an image belongs to.

alter table library_books add column if not exists reading_list_id text;
create index if not exists library_books_reading_list_id_idx on library_books (reading_list_id);
