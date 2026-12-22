-- Campos profissionais do aluno de Pilates; migração aditiva, preserva todos os cadastros.
alter table public.alunos_pilates
  add column if not exists profissao text,
  add column if not exists cbo text;
