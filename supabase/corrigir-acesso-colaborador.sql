-- Corrige a autorização do colaborador sem liberar acesso aos dados de outros colaboradores.
-- O colaborador pode consultar somente o próprio cadastro.
-- Somente Julio pode inserir, alterar ou excluir cadastros de colaboradores.

drop policy if exists "somente_admin_colaboradores" on public.colaboradores;

drop policy if exists "colaborador_consulta_proprio_perfil" on public.colaboradores;
create policy "colaborador_consulta_proprio_perfil"
on public.colaboradores as restrictive
for select to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or user_id = auth.uid()
);

drop policy if exists "somente_admin_insere_colaboradores" on public.colaboradores;
create policy "somente_admin_insere_colaboradores"
on public.colaboradores as restrictive
for insert to authenticated
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
);

drop policy if exists "somente_admin_atualiza_colaboradores" on public.colaboradores;
create policy "somente_admin_atualiza_colaboradores"
on public.colaboradores as restrictive
for update to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
);

drop policy if exists "somente_admin_exclui_colaboradores" on public.colaboradores;
create policy "somente_admin_exclui_colaboradores"
on public.colaboradores as restrictive
for delete to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
);
