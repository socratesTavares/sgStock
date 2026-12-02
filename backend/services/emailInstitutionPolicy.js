function normalizarIdentificador(valor) {
    return String(valor || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

function identificarInstituicaoEmail(email, instituicoes) {
    const normalizado = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const correspondencia = /^[^\s@]+@([^\s@]+)$/.exec(normalizado);
    if (!correspondencia) return { autorizado: false, motivo: 'email_invalido' };

    const dominio = correspondencia[1];
    if (dominio === 'morenet.ac.mz') {
        const instituicao = instituicoes.find(item =>
            String(item.id).toLowerCase() === 'inst-morenet-noc' ||
            normalizarIdentificador(item.sigla) === 'morenetnoc'
        );
        return instituicao
            ? { autorizado: true, tipo: 'morenet', instituicao }
            : { autorizado: false, motivo: 'instituicao_morenet_inexistente' };
    }

    if (!dominio.endsWith('.gov.mz')) {
        return { autorizado: false, motivo: 'dominio_nao_autorizado' };
    }

    const labels = dominio.split('.').slice(0, -2).map(normalizarIdentificador);
    const correspondencias = instituicoes.filter(instituicao => {
        const sigla = normalizarIdentificador(instituicao.sigla);
        const nome = normalizarIdentificador(instituicao.nome);
        return labels.some(label => label && (label === sigla || label === nome));
    });

    if (correspondencias.length !== 1) {
        return {
            autorizado: false,
            motivo: correspondencias.length ? 'instituicao_ambigua' : 'instituicao_nao_correspondente'
        };
    }

    return { autorizado: true, tipo: 'gov', instituicao: correspondencias[0] };
}

module.exports = { identificarInstituicaoEmail };
