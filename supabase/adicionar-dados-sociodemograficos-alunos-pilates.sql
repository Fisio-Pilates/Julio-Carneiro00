-- Adiciona escolaridade e estado civil ao cadastro rápido de alunos do Pilates.
-- Seguro para executar mais de uma vez: não apaga nem altera registros existentes.
alter table public.alunos_pilates
  add column if not exists estado_civil text,
  add column if not exists escolaridade text;
