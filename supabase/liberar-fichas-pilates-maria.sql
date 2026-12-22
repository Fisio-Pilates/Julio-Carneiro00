-- Libera para Maria Naiara a gestão das fichas e dos cadastros de Pilates.
-- Não altera nem apaga registros existentes. Acesso continua restrito à conta da Maria e ao administrador.
do $$
begin
  if not exists (select 1 from auth.users where id = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid) then
    raise exception 'Conta da colaboradora Maria não encontrada. Confira o usuário antes de executar.';
  end if;
end $$;

-- A política antiga era RESTRICTIVE e bloqueava a leitura dos alunos de Julio.
drop policy if exists "colaborador_pilates_proprio" on public.alunos_pilates;
create policy "colaborador_pilates_proprio"
on public.alunos_pilates as restrictive
for all to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  or created_by = auth.uid()
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  or auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  or created_by = auth.uid()
);

-- Maria pode consultar e editar ficha de qualquer aluno de Pilates.
drop policy if exists "acesso_ficha_avaliacao_pilates" on public.fichas_avaliacao_pilates;
create policy "acesso_ficha_avaliacao_pilates"
on public.fichas_avaliacao_pilates for all to authenticated
using (
  lower(coalesce(auth.jwt()->>'email','')) = 'julliussouza@gmail.com'
  or auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  or exists (
    select 1 from public.alunos_pilates a
    where a.id::text = fichas_avaliacao_pilates.aluno_id::text
      and a.created_by = auth.uid()
  )
)
with check (
  lower(coalesce(auth.jwt()->>'email','')) = 'julliussouza@gmail.com'
  or auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  or exists (
    select 1 from public.alunos_pilates a
    where a.id::text = fichas_avaliacao_pilates.aluno_id::text
      and a.created_by = auth.uid()
  )
);

-- Maria pode consultar e anexar documentos nas fichas de todos os alunos de Pilates.
drop policy if exists "acesso_anexos_fichas_pilates" on public.anexos_fichas_pilates;
create policy "acesso_anexos_fichas_pilates"
on public.anexos_fichas_pilates for all to authenticated
using (
  lower(coalesce(auth.jwt()->>'email','')) = 'julliussouza@gmail.com'
  or auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
  or exists (
    select 1 from public.alunos_pilates a
    where a.id::text = anexos_fichas_pilates.aluno_id::text
      and a.created_by = auth.uid()
  )
)
with check (
  lower(coalesce(auth.jwt()->>'email','')) = 'julliussouza@gmail.com'
  or (uploaded_by = auth.uid() and (
    auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
    or exists (
      select 1 from public.alunos_pilates a
      where a.id::text = anexos_fichas_pilates.aluno_id::text
        and a.created_by = auth.uid()
    )
  ))
);

-- Mantém o bucket privado; libera o acesso aos arquivos somente para Julio e Maria,
-- além do colaborador que cadastrou o aluno.
drop policy if exists "acesso_arquivos_avaliacao_pilates" on storage.objects;
create policy "acesso_arquivos_avaliacao_pilates"
on storage.objects for all to authenticated
using (
  bucket_id = 'pilates-avaliacoes'
  and (
    lower(coalesce(auth.jwt()->>'email','')) = 'julliussouza@gmail.com'
    or auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
    or exists (
      select 1 from public.alunos_pilates a
      where a.id::text = (storage.foldername(name))[1]
        and a.created_by = auth.uid()
    )
  )
)
with check (
  bucket_id = 'pilates-avaliacoes'
  and (
    lower(coalesce(auth.jwt()->>'email','')) = 'julliussouza@gmail.com'
    or (
      (storage.foldername(name))[2] = auth.uid()::text
      and (
        auth.uid() = 'fabc96c6-695a-48dd-bf9b-2098f3df2b08'::uuid
        or exists (
          select 1 from public.alunos_pilates a
          where a.id::text = (storage.foldername(name))[1]
            and a.created_by = auth.uid()
        )
      )
    )
  )
);
