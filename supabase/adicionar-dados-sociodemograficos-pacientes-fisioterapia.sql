-- Adiciona escolaridade e estado civil ao cadastro de pacientes da Fisioterapia.
-- Não apaga nem altera os registros já existentes.
alter table public.pacientes_fisioterapia
  add column if not exists estado_civil text,
  add column if not exists escolaridade text;
