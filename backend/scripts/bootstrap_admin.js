const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const { randomUUID } = require('crypto');

const EMAIL_ADMIN = 'socrates.tavares@morenet.ac.mz';
const SENHA_INICIAL = process.env.ADMIN_INITIAL_PASSWORD;

const senhaInicialForte = typeof SENHA_INICIAL === 'string' &&
    SENHA_INICIAL.length >= 12 &&
    /[a-z]/.test(SENHA_INICIAL) &&
    /[A-Z]/.test(SENHA_INICIAL) &&
    /\d/.test(SENHA_INICIAL) &&
    /[^a-zA-Z0-9]/.test(SENHA_INICIAL) &&
    !/admin123/i.test(SENHA_INICIAL);
if (!senhaInicialForte) {
    console.error('Defina ADMIN_INITIAL_PASSWORD no .env com pelo menos 12 caracteres, incluindo maiúscula, minúscula, número e símbolo; não use admin123.');
    process.exit(1);
}
if (process.env.DB_NAME !== 'gestao_stock') {
    console.error('DB_NAME deve ser exatamente "gestao_stock".');
    process.exit(1);
}

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: 'gestao_stock',
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT
});

async function criarAdministradorInicial() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const instituicaoResult = await client.query(
            `SELECT id, nome
             FROM public.instituicoes
             WHERE id = 'inst-morenet-noc' OR LOWER(sigla) = 'morenet noc'
             ORDER BY CASE WHEN id = 'inst-morenet-noc' THEN 0 ELSE 1 END
             LIMIT 1`
        );
        if (!instituicaoResult.rowCount) {
            throw new Error('A instituição MoRENet NOC não existe. Execute as migrações antes do bootstrap.');
        }

        const senhaHash = await bcrypt.hash(SENHA_INICIAL, 12);
        const existente = await client.query(
            'SELECT id FROM public.usuarios WHERE LOWER(email) = $1 FOR UPDATE',
            [EMAIL_ADMIN]
        );

        if (existente.rowCount) {
            await client.query(
                `UPDATE public.usuarios
                 SET nome = $1, senha = $2, perfil = 'administrador',
                     instituicao_id = $3, instituicao_nome = $4,
                     auth_provider = 'local', ativo = TRUE,
                     must_change_password = TRUE
                 WHERE id = $5`,
                ['Socrates Tavares', senhaHash, instituicaoResult.rows[0].id,
                    instituicaoResult.rows[0].nome, existente.rows[0].id]
            );
        } else {
            await client.query(
                `INSERT INTO public.usuarios
                    (id, nome, email, senha, perfil, instituicao_id, instituicao_nome,
                     auth_provider, ativo, must_change_password)
                 VALUES ($1, $2, $3, $4, 'administrador', $5, $6, 'local', TRUE, TRUE)`,
                [`admin-${randomUUID()}`, 'Socrates Tavares', EMAIL_ADMIN, senhaHash,
                    instituicaoResult.rows[0].id, instituicaoResult.rows[0].nome]
            );
        }

        await client.query('COMMIT');
        console.log(`Administrador inicial preparado: ${EMAIL_ADMIN}. A troca da senha será exigida no primeiro acesso.`);
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

criarAdministradorInicial().catch(error => {
    console.error('Não foi possível preparar o administrador inicial:', error.message);
    process.exitCode = 1;
});
