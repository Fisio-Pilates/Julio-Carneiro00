-- Atualizações complementares do sistema JULIO CARNEIRO
-- Execute no SQL Editor do Supabase antes de usar os novos cadastros.
-- Alterações aditivas; não apagam pacientes, alunos nem históricos.

ALTER TABLE public.pacientes_fisioterapia
  ADD COLUMN IF NOT EXISTS profissao text,
  ADD COLUMN IF NOT EXISTS cbo text;

ALTER TABLE public.alunos_pilates
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);

ALTER TABLE public.alunos_pilates
  ALTER COLUMN created_by SET DEFAULT auth.uid();

-- Associa os alunos antigos ao administrador, se a conta for encontrada.
UPDATE public.alunos_pilates
SET created_by = (
  SELECT id FROM auth.users
  WHERE lower(email) = 'julliussouza@gmail.com'
  LIMIT 1
)
WHERE created_by IS NULL;

CREATE INDEX IF NOT EXISTS idx_alunos_pilates_created_by
  ON public.alunos_pilates(created_by);

ALTER TABLE public.alunos_pilates ENABLE ROW LEVEL SECURITY;

-- Política restritiva, combinada às políticas permissivas já existentes.
DROP POLICY IF EXISTS "alunos_pilates_dono_ou_admin" ON public.alunos_pilates;
CREATE POLICY "alunos_pilates_dono_ou_admin"
ON public.alunos_pilates
AS RESTRICTIVE
FOR ALL
TO authenticated
USING (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  OR created_by = auth.uid()
)
WITH CHECK (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  OR created_by = auth.uid()
);

-- Impede que colaboradoras consultem agenda e frequências de alunos de outras contas.
ALTER TABLE public.agendamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.controle_presencas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "agenda_pilates_dono_ou_admin" ON public.agendamentos;
CREATE POLICY "agenda_pilates_dono_ou_admin"
ON public.agendamentos AS RESTRICTIVE FOR ALL TO authenticated
USING (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  OR coalesce(modalidade, '') <> 'Pilates'
  OR (
    modalidade = 'Pilates' AND aluno_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.alunos_pilates a
      WHERE a.id = agendamentos.aluno_id AND a.created_by = auth.uid()
    )
  )
)
WITH CHECK (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  OR coalesce(modalidade, '') <> 'Pilates'
  OR (
    modalidade = 'Pilates' AND aluno_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.alunos_pilates a
      WHERE a.id = agendamentos.aluno_id AND a.created_by = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "frequencias_pilates_dono_ou_admin" ON public.controle_presencas;
CREATE POLICY "frequencias_pilates_dono_ou_admin"
ON public.controle_presencas AS RESTRICTIVE FOR ALL TO authenticated
USING (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  OR coalesce(modalidade, '') <> 'Pilates'
  OR (
    modalidade = 'Pilates' AND aluno_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.alunos_pilates a
      WHERE a.id = controle_presencas.aluno_id AND a.created_by = auth.uid()
    )
  )
)
WITH CHECK (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'julliussouza@gmail.com'
  OR coalesce(modalidade, '') <> 'Pilates'
  OR (
    modalidade = 'Pilates' AND aluno_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.alunos_pilates a
      WHERE a.id = controle_presencas.aluno_id AND a.created_by = auth.uid()
    )
  )
);
