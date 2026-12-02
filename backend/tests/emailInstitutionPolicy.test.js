const { identificarInstituicaoEmail } = require('../services/emailInstitutionPolicy');

const instituicoes = [
    { id: 'inst-morenet-noc', nome: 'MoRENet NOC Central', sigla: 'MoRENet NOC' },
    { id: 'inst-mctd-sede', nome: 'Ministério das Comunicações e Transformação Digital - Sede', sigla: 'MCTD' }
];

describe('Política de domínio de e-mail institucional', () => {
    test('associa morenet.ac.mz à MoRENet NOC', () => {
        const resultado = identificarInstituicaoEmail('Tecnico@MORENET.ac.mz', instituicoes);

        expect(resultado).toMatchObject({
            autorizado: true,
            tipo: 'morenet',
            instituicao: { id: 'inst-morenet-noc' }
        });
    });

    test('associa domínio gov.mz à sigla da instituição', () => {
        const resultado = identificarInstituicaoEmail('operador@mctd.gov.mz', instituicoes);

        expect(resultado).toMatchObject({
            autorizado: true,
            tipo: 'gov',
            instituicao: { id: 'inst-mctd-sede' }
        });
    });

    test('aceita subdomínio que contenha a sigla institucional', () => {
        const resultado = identificarInstituicaoEmail('operador@correio.mctd.gov.mz', instituicoes);

        expect(resultado).toMatchObject({
            autorizado: true,
            instituicao: { id: 'inst-mctd-sede' }
        });
    });

    test.each([
        'utilizador@gmail.com',
        'utilizador@instituicao.gov.mz',
        'utilizador@evilgov.mz',
        'endereco-invalido'
    ])('rejeita email sem associação institucional: %s', email => {
        expect(identificarInstituicaoEmail(email, instituicoes).autorizado).toBe(false);
    });

    test('rejeita domínios que correspondam a mais de uma instituição', () => {
        const resultado = identificarInstituicaoEmail('operador@mctd.gov.mz', [
            instituicoes[1],
            { id: 'inst-mctd-2', nome: 'Outra Instituição', sigla: 'MCTD' }
        ]);

        expect(resultado).toEqual({ autorizado: false, motivo: 'instituicao_ambigua' });
    });
});
