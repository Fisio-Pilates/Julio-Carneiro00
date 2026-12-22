-- Campos profissionais do aluno de Pilates; migração aditiva, preserva todos os cadastros.
alter table public.alunos_pilates
  add column if not exists profissao text,
  add column if not exists cbo text;

-- Amplia o prontuário de Pilates com os mesmos espaços de registro do prontuário do Julio,
-- adaptados às aulas de Pilates. Migração aditiva: não apaga dados existentes.
alter table public.fichas_avaliacao_pilates
  add column if not exists evolucao_subjetiva text,
  add column if not exists evolucao_objetiva text,
  add column if not exists evolucao_avaliacao text,
  add column if not exists evolucao_plano text,
  add column if not exists reavaliacao text,
  add column if not exists encerramento text;
