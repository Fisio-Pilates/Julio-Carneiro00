-- CORREÇÃO: a política anterior era RESTRICTIVE.
-- Políticas RESTRICTIVE apenas limitam acesso; elas não concedem acesso sozinhas.
-- Esta política PERMISSIVE concede acesso de Pilates à conta específica da Maria.
-- Não altera nem apaga alunos, fichas ou anexos.

do $$
begin
  if not exists (
    select 1 from auth.users
    where id = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  ) then
    raise exception 'Conta da Maria não encontrada. Nenhuma alteração foi aplicada.';
  end if;
end $$;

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
