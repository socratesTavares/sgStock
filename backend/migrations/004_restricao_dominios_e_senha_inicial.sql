-- Política de acesso institucional e rotação obrigatória da senha inicial.
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

-- Atribui os endereços MoRENet à instituição acordada e normaliza nomes
-- das instituições para manter o escopo RBAC consistente.
WITH morenet AS (
    SELECT id, nome
    FROM public.instituicoes
    WHERE id = 'inst-morenet-noc' OR LOWER(sigla) = 'morenet noc'
    ORDER BY CASE WHEN id = 'inst-morenet-noc' THEN 0 ELSE 1 END
    LIMIT 1
)
UPDATE public.usuarios AS u
SET instituicao_id = i.id,
    instituicao_nome = i.nome
FROM morenet AS i
WHERE LOWER(COALESCE(u.email, '')) LIKE '%@morenet.ac.mz'
  AND (u.instituicao_id IS DISTINCT FROM i.id OR u.instituicao_nome IS DISTINCT FROM i.nome);

UPDATE public.usuarios AS u
SET instituicao_nome = i.nome
FROM public.instituicoes AS i
WHERE u.instituicao_id = i.id
  AND u.instituicao_nome IS DISTINCT FROM i.nome;

-- Preserva o histórico e as contas administrativas, mas desativa cadastros
-- legados não administrativos com endereços fora dos domínios autorizados.
UPDATE public.usuarios
SET ativo = FALSE
WHERE COALESCE(perfil, '') <> 'administrador'
  AND LOWER(COALESCE(email, '')) !~ '^[^@]+@(morenet\.ac\.mz|([a-z0-9-]+\.)+gov\.mz)$';
