-- Remove a política RESTRICTIVE antiga que continuava bloqueando os alunos do Julio.
-- A autorização permissiva da Maria criada anteriormente passa a poder conceder o acesso.
-- Nenhum cadastro ou arquivo é apagado.

drop policy if exists "colaborador_pilates_proprio" on public.alunos_pilates;

drop policy if exists "maria_acesso_todos_alunos_pilates" on public.alunos_pilates;
create policy "maria_acesso_todos_alunos_pilates"
on public.alunos_pilates
as permissive
for all
to authenticated
using (
  auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  or lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
)
with check (
  auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  or lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
);
