-- Page counts size each spine on the bookshelf. Progress (0-100) places the
-- ribbon on books still being read; those rows have an empty finished_date.

alter table library_books add column if not exists page_count integer;
alter table library_books add column if not exists progress real;
