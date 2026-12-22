-- Permissões por colaborador: Maria (e demais colaboradores) só acessa o Pilates próprio.
-- Execute este arquivo no SQL Editor do Supabase. Não apaga nem altera registros existentes.

alter table public.agendamentos
  add column if not exists created_by uuid references auth.users(id);

alter table public.controle_presencas
  add column if not exists created_by uuid references auth.users(id);

alter table public.alunos_pilates enable row level security;
alter table public.agendamentos enable row level security;
alter table public.controle_presencas enable row level security;
alter table public.pacientes_fisioterapia enable row level security;
alter table public.prontuarios enable row level security;
alter table public.evolucoes_clinicas enable row level security;
alter table public.lancamentos_financeiros enable row level security;
alter table public.colaboradores enable row level security;

-- O administrador continua vendo e gerenciando todos os alunos.
drop policy if exists "colaborador_pilates_proprio" on public.alunos_pilates;
create policy "colaborador_pilates_proprio"
on public.alunos_pilates as restrictive
for all to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or created_by = auth.uid()
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or created_by = auth.uid()
);

-- Colaborador só acessa seus agendamentos de Pilates e alunos que ele próprio cadastrou.
drop policy if exists "colaborador_agenda_pilates_propria" on public.agendamentos;
create policy "colaborador_agenda_pilates_propria"
on public.agendamentos as restrictive
for all to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or (
    modalidade = 'Pilates'
    and created_by = auth.uid()
    and exists (
      select 1
      from public.alunos_pilates a
      where a.id = agendamentos.aluno_id
        and a.created_by = auth.uid()
    )
  )
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or (
    modalidade = 'Pilates'
    and created_by = auth.uid()
    and exists (
      select 1
      from public.alunos_pilates a
      where a.id = agendamentos.aluno_id
        and a.created_by = auth.uid()
    )
  )
);

-- Colaborador só acessa frequências de Pilates dos próprios alunos.
drop policy if exists "colaborador_frequencia_pilates_propria" on public.controle_presencas;
create policy "colaborador_frequencia_pilates_propria"
on public.controle_presencas as restrictive
for all to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or (
    modalidade = 'Pilates'
    and created_by = auth.uid()
    and aluno_id is not null
    and exists (
      select 1
      from public.alunos_pilates a
      where a.id = controle_presencas.aluno_id
        and a.created_by = auth.uid()
    )
  )
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or (
    modalidade = 'Pilates'
    and created_by = auth.uid()
    and aluno_id is not null
    and exists (
      select 1
      from public.alunos_pilates a
      where a.id = controle_presencas.aluno_id
        and a.created_by = auth.uid()
    )
  )
);

-- Somente Julio acessa pacientes, prontuários e evoluções clínicas.
drop policy if exists "somente_admin_fisioterapia" on public.pacientes_fisioterapia;
create policy "somente_admin_fisioterapia"
on public.pacientes_fisioterapia as restrictive
for all to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com')
with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com');

drop policy if exists "somente_admin_prontuarios" on public.prontuarios;
create policy "somente_admin_prontuarios"
on public.prontuarios as restrictive
for all to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com')
with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com');

drop policy if exists "somente_admin_evolucoes" on public.evolucoes_clinicas;
create policy "somente_admin_evolucoes"
on public.evolucoes_clinicas as restrictive
for all to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com')
with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com');

-- Financeiro e gerenciamento de colaboradores continuam exclusivos do administrador.
drop policy if exists "somente_admin_financeiro" on public.lancamentos_financeiros;
create policy "somente_admin_financeiro"
on public.lancamentos_financeiros as restrictive
for all to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com')
with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com');

drop policy if exists "somente_admin_colaboradores" on public.colaboradores;
create policy "somente_admin_colaboradores"
on public.colaboradores as restrictive
for all to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com')
with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com');
