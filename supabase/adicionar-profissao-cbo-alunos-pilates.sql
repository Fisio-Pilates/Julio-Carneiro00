-- Adiciona profissão e código CBO aos alunos de Pilates sem alterar ou apagar cadastros existentes.
alter table public.alunos_pilates
  add column if not exists profissao text,
  add column if not exists cbo text;
