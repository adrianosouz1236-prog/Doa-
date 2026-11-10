// admin_plataform.js - COMPLETO E CORRIGIDO (XSS mitigado)
const API_BASE_URL = window.location.origin + '/api';
let csrfToken = '';
let ongsData = [], doadoresData = [], anunciosData = [], comunicacoesData = [];
let doacoesFinanceirasData = [], solicitacoesExclusaoData = [];

async function obterCsrfToken() {
    try {
        const response = await fetch(`${API_BASE_URL}/config/csrf-token`);
        if (!response.ok) {
            console.warn('CSRF token indisponivel');
            return;
        }
        const data = await response.json();
        csrfToken = data.csrf_token || '';
        const el = document.getElementById('csrf-token');
        if (el) el.value = csrfToken;
    } catch (e) {
        console.warn('Falha ao carregar token de seguranca');
    }
}

function showToast(msg, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.querySelector('.toast-message').textContent = msg;
    toast.className = `toast toast-${type}`;
    toast.style.display = 'block';
    setTimeout(() => toast.style.display = 'none', 3000);
}

function getToken() { return localStorage.getItem('token'); }

function getHeaders() {
    return { 
        'Content-Type': 'application/json', 
        'Authorization': `Bearer ${getToken()}`,
        'X-CSRF-Token': csrfToken
    };
}

async function requisicaoApi(endpoint, options = {}) {
    try {
        const res = await fetch(`${API_BASE_URL}${endpoint}`, { 
            ...options, 
            headers: getHeaders() 
        });
        const data = await res.json();
        if (!res.ok) { 
            if (res.status === 401) { 
                localStorage.clear(); 
                window.location.href = '/login.html'; 
            } 
            throw new Error(data.error || 'Erro na requisicao'); 
        }
        return data;
    } catch (error) {
        showToast(error.message, 'error');
        throw error;
    }
}

function escapeHtml(texto) { 
    if(!texto) return ''; 
    const div = document.createElement('div'); 
    div.textContent = texto; 
    return div.innerHTML; 
}

// Helper: cria elemento com texto seguro
function criarEl(tag, className, texto) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (texto !== undefined && texto !== null) el.textContent = texto;
    return el;
}

function abrirModal(id) { 
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'flex'; 
}

function fecharModal(id) { 
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'none'; 
}

function baixarCSV(conteudo, arquivo) { 
    const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8' }); 
    const a = document.createElement('a'); 
    a.href = URL.createObjectURL(blob); 
    a.download = arquivo; 
    document.body.appendChild(a);
    a.click(); 
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href); 
}

function mostrarAba(aba) {
    document.querySelectorAll('.tab-content').forEach(t => {
        t.style.display = 'none';
        t.classList.remove('active');
    });
    const abaElement = document.getElementById(`aba-${aba}`);
    if (abaElement) {
        abaElement.style.display = 'block';
        abaElement.classList.add('active');
    }
    document.querySelectorAll('.nav-link[data-aba]').forEach(l => {
        l.classList.remove('active');
        if (l.dataset.aba === aba) l.classList.add('active');
    });
    
    if (aba === 'dashboard') carregarDashboard();
    if (aba === 'anuncios') carregarAnuncios();
    if (aba === 'ongs') carregarOngs();
    if (aba === 'doadores') carregarDoadores();
    if (aba === 'doacoes') carregarDoacoes();
    if (aba === 'financeiro') { 
        carregarDoacoesFinanceiras(); 
        carregarCarteiras(); 
        carregarCarteiraPlataforma(); 
    }
    if (aba === 'feedback') carregarFeedbacksAdmin();
    if (aba === 'suporte') carregarSuportesAdmin();
    if (aba === 'comunicacao') carregarComunicacoesAdmin();
    if (aba === 'exclusoes') carregarSolicitacoesExclusao();
    if (aba === 'logs') carregarLogs();
    if (aba === 'relatorios') carregarDadosConsentimento();
}

async function carregarDashboard() {
    try {
        const data = await requisicaoApi('/admin/dashboard');
        document.getElementById('total-ongs').textContent = data.total_ongs || 0;
        document.getElementById('total-doadores').textContent = data.total_doadores || 0;
        document.getElementById('total-anuncios').textContent = data.total_anuncios || 0;
        document.getElementById('total-advertencias').textContent = data.total_advertencias || 0;
        document.getElementById('total-doacoes').textContent = data.total_doacoes || 0;
        document.getElementById('total-doacoes-financeiras').textContent = data.total_doacoes_financeiras || 0;
        document.getElementById('total-valor-financeiro').textContent = `R$ ${(data.total_valor_financeiro || 0).toFixed(2)}`;
        document.getElementById('total-comunicacoes').textContent = data.total_comunicacoes || 0;
        document.getElementById('ongs-bloqueadas').textContent = data.ongs_bloqueadas || 0;
        document.getElementById('solicitacoes-exclusao').textContent = data.solicitacoes_exclusao_pendentes || 0;
        
        const logs = data.logs_recentes || [];
        const tbody = document.getElementById('logs-recentes');
        tbody.innerHTML = '';
        logs.slice(0, 10).forEach(l => {
            const tr = document.createElement('tr');
            tr.appendChild(criarEl('td', null, new Date(l.data).toLocaleString()));
            tr.appendChild(criarEl('td', null, l.evento || ''));
            tr.appendChild(criarEl('td', null, l.usuario || '-'));
            tr.appendChild(criarEl('td', null, l.ip || '-'));
            tbody.appendChild(tr);
        });

        await carregarCarteiraPlataforma();
    } catch(e) { 
        console.warn('Erro no dashboard');
        showToast('Erro ao carregar dashboard', 'error'); 
    }
}

async function carregarCarteiraPlataforma() {
    try {
        const data = await requisicaoApi('/admin/carteira');
        const saldo = data.saldo || 0;
        const totalTaxas = data.total_taxas || 0;
        const totalSacado = data.total_sacado || 0;
        
        const elementos = [
            'plataforma-saldo', 'plataforma-saldo-financeiro',
            'plataforma-total-taxas', 'plataforma-total-taxas-financeiro',
            'plataforma-total-sacado', 'plataforma-total-sacado-financeiro'
        ];
        
        const valores = [
            `R$ ${saldo.toFixed(2)}`, `R$ ${saldo.toFixed(2)}`,
            `R$ ${totalTaxas.toFixed(2)}`, `R$ ${totalTaxas.toFixed(2)}`,
            `R$ ${totalSacado.toFixed(2)}`, `R$ ${totalSacado.toFixed(2)}`
        ];
        
        elementos.forEach((id, index) => {
            const el = document.getElementById(id);
            if (el) el.textContent = valores[index];
        });

        const saldoModal = document.getElementById('saque-plataforma-saldo');
        if (saldoModal) saldoModal.textContent = `R$ ${saldo.toFixed(2)}`;

    } catch (error) {
        console.warn('Erro ao carregar carteira da plataforma');
    }
}

function abrirModalSaquePlataforma() {
    const modalExistente = document.getElementById('modal-saque-plataforma');
    if (modalExistente) {
        modalExistente.style.display = 'flex';
        carregarCarteiraPlataforma();
        return;
    }

    // Construção segura via DOM (sem insertAdjacentHTML)
    const modal = criarEl('div', 'modal');
    modal.id = 'modal-saque-plataforma';
    modal.style.display = 'flex';

    const content = criarEl('div', 'modal-content');

    const header = criarEl('div', 'modal-header');
    header.appendChild(criarEl('h3', null, 'Saque da Carteira da Plataforma'));
    const closeBtn = criarEl('span', 'modal-close', '\u00d7');
    closeBtn.addEventListener('click', () => fecharModal('modal-saque-plataforma'));
    header.appendChild(closeBtn);

    const form = document.createElement('form');
    form.id = 'form-saque-plataforma';

    const grupoValor = criarEl('div', 'form-group');
    grupoValor.appendChild(criarEl('label', null, 'Valor (R$) *'));
    const inputValor = document.createElement('input');
    inputValor.type = 'number';
    inputValor.id = 'valor-saque-plataforma';
    inputValor.min = '10';
    inputValor.step = '0.01';
    inputValor.required = true;
    inputValor.placeholder = 'Minimo R$ 10,00';
    grupoValor.appendChild(inputValor);
    const smallSaldo = criarEl('small', null, 'Saldo disponivel: ');
    smallSaldo.style.color = '#7f8c8d';
    const spanSaldo = criarEl('span', null, 'R$ 0,00');
    spanSaldo.id = 'saque-plataforma-saldo';
    smallSaldo.appendChild(spanSaldo);
    grupoValor.appendChild(smallSaldo);

    const grupoConta = criarEl('div', 'form-group');
    grupoConta.appendChild(criarEl('label', null, 'Conta Bancaria *'));
    const inputConta = document.createElement('input');
    inputConta.type = 'text';
    inputConta.id = 'conta-saque-plataforma';
    inputConta.required = true;
    inputConta.placeholder = 'Banco - Agencia - Conta';
    grupoConta.appendChild(inputConta);

    const submitBtn = criarEl('button', 'btn btn-primary', 'Solicitar Saque');
    submitBtn.type = 'submit';
    submitBtn.style.width = '100%';

    form.appendChild(grupoValor);
    form.appendChild(grupoConta);
    form.appendChild(submitBtn);

    content.appendChild(header);
    content.appendChild(form);
    modal.appendChild(content);
    document.body.appendChild(modal);

    carregarCarteiraPlataforma();

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const valor = parseFloat(document.getElementById('valor-saque-plataforma').value);
        const contaBancaria = document.getElementById('conta-saque-plataforma').value;

        if (!valor || valor < 10) {
            showToast('Valor minimo para saque e R$ 10,00', 'error');
            return;
        }
        if (!contaBancaria) {
            showToast('Informe a conta bancaria', 'error');
            return;
        }

        const textoOriginal = submitBtn.textContent;
        submitBtn.textContent = 'Processando...';
        submitBtn.disabled = true;

        try {
            await requisicaoApi('/admin/carteira/sacar', {
                method: 'POST',
                body: JSON.stringify({ valor, conta_bancaria: contaBancaria })
            });
            showToast(`Saque de R$ ${valor.toFixed(2)} realizado com sucesso!`, 'success');
            fecharModal('modal-saque-plataforma');
            carregarCarteiraPlataforma();
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            submitBtn.textContent = textoOriginal;
            submitBtn.disabled = false;
        }
    });
}

async function carregarAnuncios() {
    try {
        const data = await requisicaoApi('/admin/anuncios');
        anunciosData = data.anuncios || [];
        renderizarAnuncios(anunciosData);
    } catch(e) { 
        console.warn('Erro ao carregar anuncios');
        showToast('Erro ao carregar anuncios', 'error'); 
    }
}

function renderizarAnuncios(anuncios) {
    const tbody = document.getElementById('anuncios-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (anuncios.length === 0) {
        const tr = document.createElement('tr');
        const td = criarEl('td', null, 'Nenhum anuncio encontrado');
        td.colSpan = 9;
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    anuncios.forEach(a => {
        let statusBadge = '', statusText = '';
        if (a.excluido) { 
            statusBadge = 'badge-inactive'; 
            statusText = 'Excluido'; 
        } else if (a.total_advertencias > 0) { 
            statusBadge = 'badge-warning'; 
            statusText = `${a.total_advertencias} advertencia(s)`; 
        } else { 
            statusBadge = 'badge-active'; 
            statusText = 'Ativo'; 
        }
        
        const tr = document.createElement('tr');
        tr.appendChild(criarEl('td', null, String(a.id)));
        tr.appendChild(criarEl('td', null, a.ong_nome || ''));
        tr.appendChild(criarEl('td', null, a.titulo || ''));
        const tdCat = document.createElement('td');
        tdCat.appendChild(criarEl('span', 'badge badge-info', a.categoria || ''));
        tr.appendChild(tdCat);
        
        const tdUrg = document.createElement('td');
        if (a.urgencia === 'alta') {
            tdUrg.appendChild(criarEl('span', 'text-danger', 'Alta'));
        } else if (a.urgencia === 'media') {
            tdUrg.appendChild(criarEl('span', 'text-warning', 'Media'));
        } else {
            tdUrg.textContent = 'Baixa';
        }
        tr.appendChild(tdUrg);
        
        const tdStatus = document.createElement('td');
        tdStatus.appendChild(criarEl('span', `badge ${statusBadge}`, statusText));
        tr.appendChild(tdStatus);
        
        tr.appendChild(criarEl('td', null, String(a.total_advertencias || 0)));
        tr.appendChild(criarEl('td', null, new Date(a.data_criacao).toLocaleDateString()));
        
        const tdAcoes = document.createElement('td');
        const btnVer = criarEl('button', 'btn btn-outline btn-sm', 'Ver');
        btnVer.addEventListener('click', () => verAnuncio(a.id));
        tdAcoes.appendChild(btnVer);
        const btnAviso = criarEl('button', 'btn btn-warning btn-sm', 'Aviso');
        btnAviso.addEventListener('click', () => abrirModalAdvertenciaParaId(a.id, a.ong_id));
        tdAcoes.appendChild(btnAviso);
        if (!a.excluido) {
            const btnX = criarEl('button', 'btn btn-danger btn-sm', 'X');
            btnX.addEventListener('click', () => excluirAnuncioPorId(a.id));
            tdAcoes.appendChild(btnX);
        }
        tr.appendChild(tdAcoes);
        
        tbody.appendChild(tr);
    });
}

function filtrarAnuncios() {
    const termo = document.getElementById('buscar-anuncio')?.value.toLowerCase() || '';
    const filtroStatus = document.getElementById('filtro-status-anuncio')?.value || 'todos';
    let filtrados = anunciosData;
    if (termo) filtrados = filtrados.filter(a => a.titulo.toLowerCase().includes(termo) || a.ong_nome.toLowerCase().includes(termo));
    if (filtroStatus === 'normal') filtrados = filtrados.filter(a => !a.excluido && a.total_advertencias === 0);
    else if (filtroStatus === 'advertencia') filtrados = filtrados.filter(a => !a.excluido && a.total_advertencias > 0);
    else if (filtroStatus === 'excluido') filtrados = filtrados.filter(a => a.excluido);
    renderizarAnuncios(filtrados);
}

let anuncioAtualId = null, ongAtualId = null;

async function verAnuncio(id) {
    try {
        const anuncio = await requisicaoApi(`/admin/anuncios/${id}`);
        anuncioAtualId = anuncio.id; 
        ongAtualId = anuncio.ong_id;
        
        const detalhes = document.getElementById('anuncio-detalhes');
        detalhes.innerHTML = '';
        const campos = [
            ['ONG:', anuncio.ong_nome],
            ['Titulo:', anuncio.titulo],
            ['Categoria:', anuncio.categoria],
            ['Descricao:', anuncio.descricao],
            ['Quantidade Necessaria:', `${anuncio.quantidade_necessaria} itens`],
            ['Recebidos:', `${anuncio.quantidade_recebida || 0} itens`],
            ['Urgencia:', anuncio.urgencia]
        ];
        campos.forEach(([label, valor]) => {
            const p = document.createElement('p');
            const strong = document.createElement('strong');
            strong.textContent = label + ' ';
            p.appendChild(strong);
            p.appendChild(document.createTextNode(valor || ''));
            detalhes.appendChild(p);
        });
        
        const advContainer = document.getElementById('anuncio-advertencias');
        advContainer.innerHTML = '';
        if (anuncio.advertencias && anuncio.advertencias.length > 0) {
            const div = criarEl('div', 'advertencia-list');
            const strongTitulo = document.createElement('strong');
            strongTitulo.textContent = 'Historico de Advertencias:';
            div.appendChild(strongTitulo);
            div.appendChild(document.createElement('br'));
            anuncio.advertencias.forEach(adv => {
                const item = criarEl('div', 'advertencia-item');
                const strong = document.createElement('strong');
                strong.textContent = new Date(adv.data).toLocaleDateString();
                item.appendChild(strong);
                item.appendChild(document.createTextNode(' - ' + (adv.motivo || '')));
                item.appendChild(document.createElement('br'));
                const small = criarEl('small', null, adv.descricao || '');
                item.appendChild(small);
                div.appendChild(item);
            });
            advContainer.appendChild(div);
        } else {
            advContainer.appendChild(criarEl('p', 'text-muted', 'Nenhuma advertencia registrada.'));
        }
        abrirModal('modal-anuncio');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function abrirModalAdvertenciaParaId(anuncioId, ongId) {
    anuncioAtualId = anuncioId; 
    ongAtualId = ongId;
    abrirModalAdvertencia();
}

function abrirModalAdvertencia() {
    document.getElementById('form-advertencia').reset();
    document.getElementById('advertencia-anuncio-id').value = anuncioAtualId;
    document.getElementById('advertencia-ong-id').value = ongAtualId;
    abrirModal('modal-advertencia');
}

async function excluirAnuncio() {
    if (!confirm('Tem certeza que deseja EXCLUIR este anuncio?')) return;
    await excluirAnuncioPorId(anuncioAtualId);
}

async function excluirAnuncioPorId(id) {
    try {
        await requisicaoApi(`/admin/anuncios/${id}/excluir`, { method: 'DELETE' });
        showToast('Anuncio excluido com sucesso!', 'success');
        fecharModal('modal-anuncio');
        fecharModal('modal-advertencia');
        carregarAnuncios();
        carregarDashboard();
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

async function carregarOngs() {
    try { 
        const data = await requisicaoApi('/admin/ongs'); 
        ongsData = data.ongs || []; 
        renderizarOngs(ongsData);
    } catch(e) { 
        console.warn('Erro ao carregar ONGs');
        showToast('Erro ao carregar ONGs', 'error'); 
    }
}

function renderizarOngs(ongs) {
    const tbody = document.getElementById('ongs-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (ongs.length === 0) {
        const tr = document.createElement('tr');
        const td = criarEl('td', null, 'Nenhuma ONG encontrada');
        td.colSpan = 11;
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    ongs.forEach(o => {
        const estrelas = '★'.repeat(Math.round(o.media_avaliacao || 0)) + '☆'.repeat(5 - Math.round(o.media_avaliacao || 0));
        const statusMap = {
            'verificado': 'badge-active',
            'pendente_verificacao': 'badge-pending',
            'rejeitado': 'badge-inactive',
            'bloqueado': 'badge-danger'
        };
        const statusClass = statusMap[o.status] || 'badge-pending';
        
        const tr = document.createElement('tr');
        tr.appendChild(criarEl('td', null, String(o.id)));
        tr.appendChild(criarEl('td', null, o.nome || ''));
        tr.appendChild(criarEl('td', null, o.cnpj || '-'));
        tr.appendChild(criarEl('td', null, o.email || ''));
        tr.appendChild(criarEl('td', null, o.cidade || '-'));
        const tdStatus = document.createElement('td');
        tdStatus.appendChild(criarEl('span', `badge ${statusClass}`, o.status || ''));
        tr.appendChild(tdStatus);
        tr.appendChild(criarEl('td', null, String(o.total_advertencias || 0)));
        tr.appendChild(criarEl('td', null, `${estrelas} (${o.media_avaliacao || 0})`));
        tr.appendChild(criarEl('td', null, `R$ ${(o.saldo_carteira || 0).toFixed(2)}`));
        tr.appendChild(criarEl('td', null, new Date(o.data_cadastro).toLocaleDateString()));
        
        const tdAcoes = document.createElement('td');
        const btnVer = criarEl('button', 'btn btn-outline btn-sm', 'Ver');
        btnVer.addEventListener('click', () => verOng(o.id));
        tdAcoes.appendChild(btnVer);
        if (o.status !== 'bloqueado') {
            const btnBloq = criarEl('button', 'btn btn-danger btn-sm', 'Bloquear');
            btnBloq.addEventListener('click', () => bloquearOngPorId(o.id));
            tdAcoes.appendChild(btnBloq);
        }
        if (o.status === 'bloqueado') {
            const btnDesb = criarEl('button', 'btn btn-success btn-sm', 'Desbloquear');
            btnDesbl.addEventListener('click', () => desbloquearOng(o.id));
            tdAcoes.appendChild(btnDesb);
        }
        if (o.status === 'pendente_verificacao') {
            const btnVerif = criarEl('button', 'btn btn-primary btn-sm', 'Verificar');
            btnVerif.addEventListener('click', () => verificarOng(o.id));
            tdAcoes.appendChild(btnVerif);
        }
        tr.appendChild(tdAcoes);
        
        tbody.appendChild(tr);
    });
}

function filtrarOngs() {
    const termo = document.getElementById('buscar-ong')?.value.toLowerCase() || '';
    const filtrados = ongsData.filter(o => o.nome.toLowerCase().includes(termo) || o.email.toLowerCase().includes(termo));
    renderizarOngs(filtrados);
}

async function verOng(id) {
    try {
        const ong = await requisicaoApi(`/admin/ongs/${id}`);
        const estrelas = '★'.repeat(Math.round(ong.media_avaliacao || 0)) + '☆'.repeat(5 - Math.round(ong.media_avaliacao || 0));
        
        const detalhes = document.getElementById('ong-detalhes');
        detalhes.innerHTML = '';
        const campos = [
            ['Nome:', ong.nome],
            ['CNPJ:', ong.cnpj || '-'],
            ['Email:', ong.email],
            ['Telefone:', ong.telefone || '-'],
            ['Endereco:', ong.endereco || '-'],
            ['Cidade:', ong.cidade || '-'],
            ['Avaliacao:', `${estrelas} (${ong.media_avaliacao || 0} de 5)`],
            ['Saldo:', `R$ ${(ong.saldo_carteira || 0).toFixed(2)}`],
            ['Status:', ong.status],
            ['Total de Advertencias:', String(ong.total_advertencias || 0)]
        ];
        campos.forEach(([label, valor]) => {
            const p = document.createElement('p');
            const strong = document.createElement('strong');
            strong.textContent = label + ' ';
            p.appendChild(strong);
            p.appendChild(document.createTextNode(String(valor || '')));
            detalhes.appendChild(p);
        });
        
        const btnBloquear = document.getElementById('btn-bloquear-ong');
        if (ong.status === 'bloqueado') {
            btnBloquear.textContent = 'Desbloquear ONG';
            btnBloquear.onclick = () => desbloquearOng(ong.id);
            btnBloquear.className = 'btn btn-success';
        } else {
            btnBloquear.textContent = 'Bloquear ONG';
            btnBloquear.onclick = () => bloquearOngPorId(ong.id);
            btnBloquear.className = 'btn btn-danger';
        }
        abrirModal('modal-ong');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function verificarOng(id) {
    if (!confirm('Confirmar verificacao desta ONG?')) return;
    try {
        await requisicaoApi(`/admin/ongs/${id}/verificar`, { method: 'PUT' });
        showToast('ONG verificada com sucesso!', 'success');
        carregarOngs();
        carregarDashboard();
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

async function bloquearOngPorId(id) {
    if (!confirm('Tem certeza que deseja BLOQUEAR esta ONG?')) return;
    try {
        await requisicaoApi(`/admin/ongs/${id}/bloquear`, { method: 'PUT' });
        showToast('ONG bloqueada com sucesso!', 'warning');
        carregarOngs();
        carregarDashboard();
        fecharModal('modal-ong');
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

async function desbloquearOng(id) {
    if (!confirm('Deseja DESBLOQUEAR esta ONG?')) return;
    try {
        await requisicaoApi(`/admin/ongs/${id}/desbloquear`, { method: 'PUT' });
        showToast('ONG desbloqueada com sucesso!', 'success');
        carregarOngs();
        carregarDashboard();
        fecharModal('modal-ong');
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

function bloquearOng() {
    const ongId = document.querySelector('#ong-detalhes')?.dataset?.ongId;
    if (ongId) bloquearOngPorId(parseInt(ongId));
}

function exportarOngs() { 
    const csv = ongsData.map(o => `${o.id},${o.nome},${o.email},${o.status},${o.media_avaliacao},${o.saldo_carteira}`).join('\n'); 
    baixarCSV(csv, 'ongs.csv'); 
}

async function carregarDoadores() {
    try { 
        const data = await requisicaoApi('/admin/doadores'); 
        doadoresData = data.doadores || []; 
        renderizarDoadores(doadoresData);
    } catch(e) { 
        console.warn('Erro ao carregar doadores');
        showToast('Erro ao carregar doadores', 'error'); 
    }
}

function renderizarDoadores(doadores) {
    const tbody = document.getElementById('doadores-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (doadores.length === 0) {
        const tr = document.createElement('tr');
        const td = criarEl('td', null, 'Nenhum doador encontrado');
        td.colSpan = 10;
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    doadores.forEach(d => {
        const conquistas = d.conquistas || [];
        const iconesConquistas = conquistas.map(c => {
            const icones = { 'primeira_doacao': '1', 'doador_frequente': '2', 'doador_master': '3', '100_pontos': '4', '500_pontos': '5', '1000_pontos': '6' };
            return icones[c] || '*';
        }).join(' ');
        
        const tr = document.createElement('tr');
        tr.appendChild(criarEl('td', null, String(d.id)));
        tr.appendChild(criarEl('td', null, d.nome || ''));
        tr.appendChild(criarEl('td', null, d.email || ''));
        tr.appendChild(criarEl('td', null, d.telefone || '-'));
        tr.appendChild(criarEl('td', null, String(d.total_doacoes || 0)));
        tr.appendChild(criarEl('td', null, String(d.pontuacao || 0)));
        tr.appendChild(criarEl('td', null, iconesConquistas || '-'));
        const tdStatus = document.createElement('td');
        tdStatus.appendChild(criarEl('span', `badge ${d.status === 'ativo' ? 'badge-active' : 'badge-inactive'}`, d.status || ''));
        tr.appendChild(tdStatus);
        tr.appendChild(criarEl('td', null, new Date(d.data_cadastro).toLocaleDateString()));
        
        const tdAcoes = document.createElement('td');
        const btnVer = criarEl('button', 'btn btn-outline btn-sm', 'Ver');
        btnVer.addEventListener('click', () => verDoador(d.id));
        tdAcoes.appendChild(btnVer);
        if (d.status !== 'bloqueado') {
            const btnBloq = criarEl('button', 'btn btn-danger btn-sm', 'Bloquear');
            btnBloq.addEventListener('click', () => bloquearDoadorPorId(d.id));
            tdAcoes.appendChild(btnBloq);
        }
        tr.appendChild(tdAcoes);
        
        tbody.appendChild(tr);
    });
}

function filtrarDoadores() {
    const termo = document.getElementById('buscar-doador')?.value.toLowerCase() || '';
    const filtrados = doadoresData.filter(d => d.nome.toLowerCase().includes(termo) || d.email.toLowerCase().includes(termo));
    renderizarDoadores(filtrados);
}

function exportarDoadores() { 
    const csv = doadoresData.map(d => `${d.id},${d.nome},${d.email},${d.total_doacoes},${d.pontuacao},${d.status}`).join('\n'); 
    baixarCSV(csv, 'doadores.csv'); 
}

async function verDoador(id) {
    try {
        const doador = await requisicaoApi(`/admin/doadores/${id}`);
        const conquistas = doador.conquistas || [];
        const iconesConquistas = conquistas.map(c => {
            const icones = { 'primeira_doacao': 'Primeira Doacao', 'doador_frequente': 'Doador Frequente', 'doador_master': 'Doador Master', '100_pontos': '100 Pontos', '500_pontos': '500 Pontos', '1000_pontos': '1000 Pontos' };
            return icones[c] || c;
        }).join('\n');
        
        alert(`DOADOR\n\nNome: ${doador.nome}\nEmail: ${doador.email}\nTelefone: ${doador.telefone}\nTotal doacoes: ${doador.total_doacoes}\nPontuacao: ${doador.pontuacao}\nConquistas: ${iconesConquistas || 'Nenhuma'}\nStatus: ${doador.status}`);
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function bloquearDoadorPorId(id) {
    if (!confirm('Bloquear este doador?')) return;
    try {
        await requisicaoApi(`/admin/doadores/${id}/bloquear`, { method: 'PUT' });
        showToast('Doador bloqueado!', 'warning');
        carregarDoadores();
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

async function carregarDoacoes() {
    try { 
        const data = await requisicaoApi('/admin/doacoes'); 
        const tbody = document.getElementById('doacoes-tbody');
        tbody.innerHTML = '';
        const doacoes = data.doacoes || [];
        doacoes.forEach(d => {
            const tr = document.createElement('tr');
            tr.appendChild(criarEl('td', null, new Date(d.data).toLocaleString()));
            tr.appendChild(criarEl('td', null, d.doador_nome || ''));
            tr.appendChild(criarEl('td', null, d.ong_nome || ''));
            tr.appendChild(criarEl('td', null, d.item || ''));
            tr.appendChild(criarEl('td', null, String(d.quantidade)));
            const tdStatus = document.createElement('td');
            tdStatus.appendChild(criarEl('span', `badge ${d.status === 'confirmada' ? 'badge-active' : 'badge-pending'}`, d.status || ''));
            tr.appendChild(tdStatus);
            tbody.appendChild(tr);
        });
    } catch(e) { 
        console.warn('Erro ao carregar doacoes');
        showToast('Erro ao carregar doacoes', 'error'); 
    }
}

async function carregarDoacoesFinanceiras() {
    try {
        const data = await requisicaoApi('/admin/doacoes/financeiras');
        doacoesFinanceirasData = data.doacoes || [];
        const total = doacoesFinanceirasData.length;
        const valorTotal = doacoesFinanceirasData.reduce((sum, d) => sum + (d.status === 'confirmado' ? d.valor : 0), 0);
        const valorMedio = total > 0 ? valorTotal / total : 0;
        const recorrentes = doacoesFinanceirasData.filter(d => d.recorrente).length;
        
        document.getElementById('financeiro-total').textContent = total;
        document.getElementById('financeiro-valor-total').textContent = `R$ ${valorTotal.toFixed(2)}`;
        document.getElementById('financeiro-valor-medio').textContent = `R$ ${valorMedio.toFixed(2)}`;
        document.getElementById('financeiro-recorrentes').textContent = recorrentes;
        renderizarDoacoesFinanceiras(doacoesFinanceirasData);
    } catch(e) { 
        console.warn('Erro ao carregar doacoes financeiras');
        showToast('Erro ao carregar doacoes financeiras', 'error'); 
    }
}

function renderizarDoacoesFinanceiras(doacoes) {
    const filtro = document.getElementById('filtro-status-financeiro')?.value || 'todos';
    let filtradas = doacoes;
    if (filtro !== 'todos') filtradas = filtradas.filter(d => d.status === filtro);
    
    const tbody = document.getElementById('financeiro-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (filtradas.length === 0) {
        const tr = document.createElement('tr');
        const td = criarEl('td', null, 'Nenhuma doacao financeira encontrada');
        td.colSpan = 11;
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    filtradas.forEach(d => {
        const statusMap = { 'confirmado': 'badge-success', 'pendente': 'badge-pending', 'cancelado': 'badge-danger' };
        const statusText = { 'confirmado': 'Confirmado', 'pendente': 'Pendente', 'cancelado': 'Cancelado' };
        
        const tr = document.createElement('tr');
        tr.appendChild(criarEl('td', null, String(d.id)));
        const tdTrans = document.createElement('td');
        tdTrans.appendChild(criarEl('code', null, d.transacao_id || ''));
        tr.appendChild(tdTrans);
        tr.appendChild(criarEl('td', null, d.doador_nome || ''));
        tr.appendChild(criarEl('td', null, d.ong_nome || ''));
        const tdValor = document.createElement('td');
        tdValor.appendChild(criarEl('strong', null, `R$ ${d.valor.toFixed(2)}`));
        tr.appendChild(tdValor);
        tr.appendChild(criarEl('td', null, `R$ ${(d.taxa_servico || 0).toFixed(2)}`));
        tr.appendChild(criarEl('td', null, `R$ ${(d.valor_liquido || d.valor || 0).toFixed(2)}`));
        const tdMetodo = document.createElement('td');
        tdMetodo.appendChild(criarEl('span', 'badge badge-info', d.metodo_pagamento || ''));
        tr.appendChild(tdMetodo);
        tr.appendChild(criarEl('td', null, d.recorrente ? 'Sim' : 'Nao'));
        const tdStatus = document.createElement('td');
        tdStatus.appendChild(criarEl('span', `badge ${statusMap[d.status] || 'badge-pending'}`, statusText[d.status] || d.status || ''));
        tr.appendChild(tdStatus);
        tr.appendChild(criarEl('td', null, new Date(d.data_criacao).toLocaleString()));
        tbody.appendChild(tr);
    });
}

async function gerarRelatorioFinanceiro() {
    try {
        const data = await requisicaoApi('/admin/relatorios/gerar', {
            method: 'POST',
            body: JSON.stringify({ tipo: 'financeiro' })
        });
        const relatorio = data.dados || {};
        
        const modalContent = document.getElementById('relatorio-financeiro-conteudo');
        if (modalContent) {
            modalContent.innerHTML = '';
            const wrapper = criarEl('div', null, '');
            wrapper.style.padding = '1rem';
            wrapper.appendChild(criarEl('h4', null, 'Relatorio Financeiro'));
            const pData = document.createElement('p');
            const strongData = document.createElement('strong');
            strongData.textContent = 'Gerado em: ';
            pData.appendChild(strongData);
            pData.appendChild(document.createTextNode(new Date(relatorio.data_geracao).toLocaleString()));
            wrapper.appendChild(pData);
            wrapper.appendChild(document.createElement('hr'));
            
            const grid = criarEl('div', null, '');
            grid.style.display = 'grid';
            grid.style.gridTemplateColumns = '1fr 1fr';
            grid.style.gap = '1rem';
            
            const stats = [
                ['Total Doacoes', relatorio.total_doacoes_financeiras || 0],
                ['Valor Total', `R$ ${(relatorio.valor_total || 0).toFixed(2)}`],
                ['Valor Medio', `R$ ${(relatorio.valor_medio || 0).toFixed(2)}`],
                ['Taxas Arrecadadas', `R$ ${(relatorio.total_taxas || 0).toFixed(2)}`]
            ];
            stats.forEach(([label, valor]) => {
                const card = criarEl('div', 'stat-card');
                card.appendChild(criarEl('h3', null, label));
                card.appendChild(criarEl('div', 'stat-value', String(valor)));
                grid.appendChild(card);
            });
            wrapper.appendChild(grid);
            
            const btnFechar = criarEl('button', 'btn btn-primary', 'Fechar');
            btnFechar.style.marginTop = '1rem';
            btnFechar.addEventListener('click', () => fecharModal('modal-relatorio-financeiro'));
            wrapper.appendChild(btnFechar);
            
            modalContent.appendChild(wrapper);
        }
        abrirModal('modal-relatorio-financeiro');
    } catch(e) { 
        console.warn('Erro ao gerar relatorio');
        showToast('Erro ao gerar relatorio', 'error'); 
    }
}

async function carregarCarteiras() {
    try {
        const data = await requisicaoApi('/admin/ongs');
        const ongs = data.ongs || [];
        const tbody = document.getElementById('carteiras-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        const ongsComSaldo = ongs.filter(o => (o.saldo_carteira || 0) > 0);
        if (ongsComSaldo.length === 0) {
            const tr = document.createElement('tr');
            const td = criarEl('td', null, 'Nenhuma ONG com saldo');
            td.colSpan = 5;
            td.style.textAlign = 'center';
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }
        
        ongsComSaldo.forEach(o => {
            const tr = document.createElement('tr');
            tr.appendChild(criarEl('td', null, o.nome || ''));
            const tdSaldo = document.createElement('td');
            tdSaldo.appendChild(criarEl('strong', null, `R$ ${(o.saldo_carteira || 0).toFixed(2)}`));
            tr.appendChild(tdSaldo);
            tr.appendChild(criarEl('td', null, `R$ ${(o.total_recebido || 0).toFixed(2)}`));
            tr.appendChild(criarEl('td', null, `R$ ${(o.total_sacado || 0).toFixed(2)}`));
            tr.appendChild(criarEl('td', null, new Date(o.data_atualizacao).toLocaleString()));
            tbody.appendChild(tr);
        });
    } catch(e) { 
        console.warn('Erro ao carregar carteiras');
        showToast('Erro ao carregar carteiras', 'error'); 
    }
}

function abrirModalComunicacao() {
    const form = document.getElementById('form-comunicacao');
    if (form) form.reset();
    const div = document.getElementById('destinatario-especifico');
    if (div) div.style.display = 'none';
    abrirModal('modal-comunicacao');
}

function toggleDestinatarioEspecifico() {
    const tipo = document.getElementById('comunicacao-tipo')?.value;
    const div = document.getElementById('destinatario-especifico');
    if (div) div.style.display = tipo === 'especifico' ? 'block' : 'none';
}

async function carregarComunicacoesAdmin() {
    try {
        const data = await requisicaoApi('/admin/comunicacoes');
        comunicacoesData = data.comunicacoes || [];
        const total = comunicacoesData.length;
        const lidas = comunicacoesData.filter(c => c.lida).length;
        const naoLidas = total - lidas;
        
        document.getElementById('total-enviadas').textContent = total;
        document.getElementById('total-lidas').textContent = lidas;
        document.getElementById('total-nao-lidas').textContent = naoLidas;
        renderizarComunicacoes(comunicacoesData);
    } catch(e) { 
        console.warn('Erro ao carregar comunicacoes');
        showToast('Erro ao carregar comunicacoes', 'error'); 
    }
}

function renderizarComunicacoes(comunicacoes) {
    const tbody = document.getElementById('comunicacoes-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (comunicacoes.length === 0) {
        const tr = document.createElement('tr');
        const td = criarEl('td', null, 'Nenhuma comunicacao enviada');
        td.colSpan = 7;
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    comunicacoes.forEach(c => {
        const tipoLabels = { 'todos': 'Todos', 'doadores': 'Doadores', 'ongs': 'ONGs', 'especifico': 'Especifico' };
        let destinatario = tipoLabels[c.tipo] || c.tipo;
        if (c.tipo === 'especifico' && c.destinatario_nome) destinatario += `: ${c.destinatario_nome} (ID: ${c.destinatario_id})`;
        
        const tr = document.createElement('tr');
        tr.appendChild(criarEl('td', null, new Date(c.data_envio).toLocaleString()));
        const tdTitulo = document.createElement('td');
        tdTitulo.appendChild(criarEl('strong', null, c.titulo || ''));
        tr.appendChild(tdTitulo);
        const tdTipo = document.createElement('td');
        tdTipo.appendChild(criarEl('span', 'badge badge-info', tipoLabels[c.tipo] || c.tipo));
        tr.appendChild(tdTipo);
        tr.appendChild(criarEl('td', null, destinatario));
        
        const tdPrior = document.createElement('td');
        const prioridadeLabels = { 'normal': 'badge-active', 'alta': 'badge-warning', 'urgente': 'badge-danger' };
        const prioridadeText = { 'normal': 'Normal', 'alta': 'Alta', 'urgente': 'Urgente' };
        tdPrior.appendChild(criarEl('span', `badge ${prioridadeLabels[c.prioridade] || 'badge-active'}`, prioridadeText[c.prioridade] || c.prioridade || ''));
        tr.appendChild(tdPrior);
        
        const tdStatus = document.createElement('td');
        tdStatus.appendChild(criarEl('span', `badge ${c.lida ? 'badge-active' : 'badge-pending'}`, c.lida ? 'Lida' : 'Nao lida'));
        tr.appendChild(tdStatus);
        
        const tdAcoes = document.createElement('td');
        const btnVer = criarEl('button', 'btn btn-outline btn-sm', 'Ver');
        btnVer.addEventListener('click', () => verComunicacao(c.id));
        tdAcoes.appendChild(btnVer);
        const btnDel = criarEl('button', 'btn btn-danger btn-sm', 'X');
        btnDel.addEventListener('click', () => deletarComunicacao(c.id));
        tdAcoes.appendChild(btnDel);
        tr.appendChild(tdAcoes);
        
        tbody.appendChild(tr);
    });
}

async function verComunicacao(id) {
    const comunicacao = comunicacoesData.find(c => c.id == id);
    if (comunicacao) {
        const prioridadeColors = { 'normal': '#27ae60', 'alta': '#f39c12', 'urgente': '#e74c3c' };
        const tipoLabels = { 'todos': 'Todos (Doadores + ONGs)', 'doadores': 'Apenas Doadores', 'ongs': 'Apenas ONGs', 'especifico': 'Usuario Especifico' };
        let destinatario = tipoLabels[comunicacao.tipo] || comunicacao.tipo;
        if (comunicacao.tipo === 'especifico' && comunicacao.destinatario_nome) destinatario += `: ${comunicacao.destinatario_nome} (ID: ${comunicacao.destinatario_id})`;
        
        const detalhes = document.getElementById('comunicacao-detalhes');
        detalhes.innerHTML = '';
        const wrapper = criarEl('div', null, '');
        wrapper.style.borderLeft = `4px solid ${prioridadeColors[comunicacao.prioridade] || '#27ae60'}`;
        wrapper.style.paddingLeft = '1rem';
        
        const campos = [
            ['Titulo:', comunicacao.titulo],
            ['Enviado por:', comunicacao.admin_email],
            ['Data:', new Date(comunicacao.data_envio).toLocaleString()],
            ['Destinatarios:', destinatario]
        ];
        campos.forEach(([label, valor]) => {
            const p = document.createElement('p');
            const strong = document.createElement('strong');
            strong.textContent = label + ' ';
            p.appendChild(strong);
            p.appendChild(document.createTextNode(String(valor || '')));
            wrapper.appendChild(p);
        });
        
        const pPrior = document.createElement('p');
        const strongPrior = document.createElement('strong');
        strongPrior.textContent = 'Prioridade: ';
        pPrior.appendChild(strongPrior);
        const spanPrior = criarEl('span', null, (comunicacao.prioridade || '').toUpperCase());
        spanPrior.style.color = prioridadeColors[comunicacao.prioridade] || '#27ae60';
        spanPrior.style.fontWeight = 'bold';
        pPrior.appendChild(spanPrior);
        wrapper.appendChild(pPrior);
        
        wrapper.appendChild(document.createElement('hr'));
        
        const pMsgTitulo = document.createElement('p');
        const strongMsg = document.createElement('strong');
        strongMsg.textContent = 'Mensagem:';
        pMsgTitulo.appendChild(strongMsg);
        wrapper.appendChild(pMsgTitulo);
        
        const msgDiv = criarEl('div', null, comunicacao.mensagem || '');
        msgDiv.style.background = '#f8f9fa';
        msgDiv.style.padding = '1rem';
        msgDiv.style.borderRadius = '5px';
        msgDiv.style.whiteSpace = 'pre-wrap';
        wrapper.appendChild(msgDiv);
        
        detalhes.appendChild(wrapper);
        abrirModal('modal-ver-comunicacao');
    }
}

async function deletarComunicacao(id) {
    if (!confirm('Tem certeza que deseja deletar esta comunicacao?')) return;
    try {
        await requisicaoApi(`/admin/comunicacoes/${id}`, { method: 'DELETE' });
        showToast('Comunicacao deletada com sucesso!', 'success');
        carregarComunicacoesAdmin();
        carregarDashboard();
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

async function carregarFeedbacksAdmin() {
    try {
        const status = document.getElementById('filtro-status-feedback')?.value || 'todos';
        const url = status !== 'todos' ? `/admin/feedback?status=${status}` : '/admin/feedback';
        const data = await requisicaoApi(url);
        const feedbacks = data.feedbacks || [];
        const tbody = document.getElementById('feedback-admin-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        if (feedbacks.length === 0) {
            const tr = document.createElement('tr');
            const td = criarEl('td', null, 'Nenhum feedback encontrado');
            td.colSpan = 6;
            td.style.textAlign = 'center';
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }
        
        feedbacks.forEach(fb => {
            const tr = document.createElement('tr');
            tr.appendChild(criarEl('td', null, new Date(fb.data).toLocaleString()));
            const tdUser = document.createElement('td');
            tdUser.appendChild(document.createTextNode(fb.user_nome || ''));
            tdUser.appendChild(document.createElement('br'));
            const small = criarEl('small', null, fb.user_email || '');
            tdUser.appendChild(small);
            tr.appendChild(tdUser);
            const tdTipo = document.createElement('td');
            tdTipo.appendChild(criarEl('span', 'badge badge-info', fb.tipo || ''));
            tr.appendChild(tdTipo);
            const mensagem = (fb.mensagem || '').substring(0, 80);
            tr.appendChild(criarEl('td', null, mensagem + (fb.mensagem && fb.mensagem.length > 80 ? '...' : '')));
            const tdStatus = document.createElement('td');
            tdStatus.appendChild(criarEl('span', `badge ${fb.status === 'respondido' ? 'badge-active' : 'badge-pending'}`, fb.status || ''));
            tr.appendChild(tdStatus);
            
            const tdAcoes = document.createElement('td');
            const btnVer = criarEl('button', 'btn btn-outline btn-sm', 'Ver');
            btnVer.addEventListener('click', () => verFeedback(fb.id));
            tdAcoes.appendChild(btnVer);
            if (fb.status !== 'respondido') {
                const btnResp = criarEl('button', 'btn btn-primary btn-sm', 'Responder');
                btnResp.addEventListener('click', () => abrirResponderFeedback(fb.id));
                tdAcoes.appendChild(btnResp);
            }
            tr.appendChild(tdAcoes);
            tbody.appendChild(tr);
        });
    } catch(e) { 
        console.warn('Erro ao carregar feedbacks');
        showToast('Erro ao carregar feedbacks', 'error'); 
    }
}

async function verFeedback(id) {
    try {
        const data = await requisicaoApi('/admin/feedback');
        const feedback = data.feedbacks?.find(f => f.id == id);
        if (feedback) {
            const detalhes = document.getElementById('feedback-detalhes');
            detalhes.innerHTML = '';
            
            const campos = [
                ['Usuario:', feedback.user_nome],
                ['Email:', feedback.user_email],
                ['Tipo:', feedback.tipo],
                ['Data:', new Date(feedback.data).toLocaleString()]
            ];
            campos.forEach(([label, valor]) => {
                const p = document.createElement('p');
                const strong = document.createElement('strong');
                strong.textContent = label + ' ';
                p.appendChild(strong);
                p.appendChild(document.createTextNode(String(valor || '')));
                detalhes.appendChild(p);
            });
            
            const pMsg = document.createElement('p');
            const strongMsg = document.createElement('strong');
            strongMsg.textContent = 'Mensagem:';
            pMsg.appendChild(strongMsg);
            detalhes.appendChild(pMsg);
            
            const msgDiv = criarEl('p', null, feedback.mensagem || '');
            msgDiv.style.background = '#f8f9fa';
            msgDiv.style.padding = '0.8rem';
            msgDiv.style.borderRadius = '5px';
            detalhes.appendChild(msgDiv);
            
            if (feedback.resposta) {
                const pResp = document.createElement('p');
                const strongResp = document.createElement('strong');
                strongResp.textContent = 'Resposta:';
                pResp.appendChild(strongResp);
                detalhes.appendChild(pResp);
                
                const respDiv = criarEl('p', null, feedback.resposta);
                respDiv.style.background = '#e8f5e9';
                respDiv.style.padding = '0.8rem';
                respDiv.style.borderRadius = '5px';
                detalhes.appendChild(respDiv);
            }
            
            document.getElementById('feedback-id').value = feedback.id;
            document.getElementById('feedback-resposta').value = '';
            abrirModal('modal-responder-feedback');
        }
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

function abrirResponderFeedback(id) {
    document.getElementById('feedback-id').value = id;
    document.getElementById('feedback-resposta').value = '';
    const detalhes = document.getElementById('feedback-detalhes');
    detalhes.innerHTML = '';
    detalhes.appendChild(criarEl('p', null, 'Carregando...'));
    verFeedback(id);
}

async function carregarSuportesAdmin() {
    try {
        const status = document.getElementById('filtro-status-suporte')?.value || 'todos';
        const url = status !== 'todos' ? `/admin/suporte?status=${status}` : '/admin/suporte';
        const data = await requisicaoApi(url);
        const suportes = data.suportes || [];
        const tbody = document.getElementById('suporte-admin-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        if (suportes.length === 0) {
            const tr = document.createElement('tr');
            const td = criarEl('td', null, 'Nenhuma solicitacao encontrada');
            td.colSpan = 6;
            td.style.textAlign = 'center';
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }
        
        suportes.forEach(sp => {
            const statusMap = { 'aberto': 'badge-pending', 'em_andamento': 'badge-warning', 'resolvido': 'badge-active', 'fechado': 'badge-inactive' };
            const statusClass = statusMap[sp.status] || 'badge-pending';
            
            const tr = document.createElement('tr');
            tr.appendChild(criarEl('td', null, new Date(sp.data).toLocaleString()));
            const tdUser = document.createElement('td');
            tdUser.appendChild(document.createTextNode(sp.user_nome || ''));
            tdUser.appendChild(document.createElement('br'));
            tdUser.appendChild(criarEl('small', null, sp.user_email || ''));
            tr.appendChild(tdUser);
            const tdCat = document.createElement('td');
            tdCat.appendChild(criarEl('span', 'badge badge-info', sp.categoria || ''));
            tr.appendChild(tdCat);
            tr.appendChild(criarEl('td', null, sp.assunto || ''));
            const tdStatus = document.createElement('td');
            tdStatus.appendChild(criarEl('span', `badge ${statusClass}`, sp.status || ''));
            tr.appendChild(tdStatus);
            
            const tdAcoes = document.createElement('td');
            const btnVer = criarEl('button', 'btn btn-outline btn-sm', 'Ver');
            btnVer.addEventListener('click', () => verSuporte(sp.id));
            tdAcoes.appendChild(btnVer);
            if (sp.status !== 'fechado') {
                const btnResp = criarEl('button', 'btn btn-primary btn-sm', 'Responder');
                btnResp.addEventListener('click', () => abrirResponderSuporte(sp.id));
                tdAcoes.appendChild(btnResp);
            }
            tr.appendChild(tdAcoes);
            tbody.appendChild(tr);
        });
    } catch(e) { 
        console.warn('Erro ao carregar suportes');
        showToast('Erro ao carregar suportes', 'error'); 
    }
}

async function verSuporte(id) {
    try {
        const data = await requisicaoApi('/admin/suporte');
        const suporte = data.suportes?.find(s => s.id == id);
        if (suporte) {
            const detalhes = document.getElementById('suporte-detalhes');
            detalhes.innerHTML = '';
            
            const campos = [
                ['Usuario:', suporte.user_nome],
                ['Email:', suporte.user_email],
                ['Categoria:', suporte.categoria],
                ['Status:', suporte.status],
                ['Data:', new Date(suporte.data).toLocaleString()]
            ];
            campos.forEach(([label, valor]) => {
                const p = document.createElement('p');
                const strong = document.createElement('strong');
                strong.textContent = label + ' ';
                p.appendChild(strong);
                p.appendChild(document.createTextNode(String(valor || '')));
                detalhes.appendChild(p);
            });
            
            const pAssunto = document.createElement('p');
            const strongAssunto = document.createElement('strong');
            strongAssunto.textContent = 'Assunto:';
            pAssunto.appendChild(strongAssunto);
            detalhes.appendChild(pAssunto);
            const assuntoDiv = criarEl('p', null, suporte.assunto || '');
            assuntoDiv.style.background = '#f8f9fa';
            assuntoDiv.style.padding = '0.8rem';
            assuntoDiv.style.borderRadius = '5px';
            detalhes.appendChild(assuntoDiv);
            
            const pMsg = document.createElement('p');
            const strongMsg = document.createElement('strong');
            strongMsg.textContent = 'Mensagem:';
            pMsg.appendChild(strongMsg);
            detalhes.appendChild(pMsg);
            const msgDiv = criarEl('p', null, suporte.mensagem || '');
            msgDiv.style.background = '#f8f9fa';
            msgDiv.style.padding = '0.8rem';
            msgDiv.style.borderRadius = '5px';
            detalhes.appendChild(msgDiv);
            
            if (suporte.resposta) {
                const pResp = document.createElement('p');
                const strongResp = document.createElement('strong');
                strongResp.textContent = 'Resposta:';
                pResp.appendChild(strongResp);
                detalhes.appendChild(pResp);
                const respDiv = criarEl('p', null, suporte.resposta);
                respDiv.style.background = '#e8f5e9';
                respDiv.style.padding = '0.8rem';
                respDiv.style.borderRadius = '5px';
                detalhes.appendChild(respDiv);
            }
            
            document.getElementById('suporte-id').value = suporte.id;
            document.getElementById('suporte-resposta').value = '';
            document.getElementById('suporte-status').value = suporte.status || 'em_andamento';
            abrirModal('modal-responder-suporte');
        }
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

function abrirResponderSuporte(id) {
    document.getElementById('suporte-id').value = id;
    document.getElementById('suporte-resposta').value = '';
    document.getElementById('suporte-status').value = 'em_andamento';
    const detalhes = document.getElementById('suporte-detalhes');
    detalhes.innerHTML = '';
    detalhes.appendChild(criarEl('p', null, 'Carregando...'));
    verSuporte(id);
}

async function carregarLogs() {
    try { 
        const data = await requisicaoApi('/admin/logs'); 
        const tbody = document.getElementById('logs-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        const logs = data.logs || [];
        if (logs.length === 0) {
            const tr = document.createElement('tr');
            const td = criarEl('td', null, 'Nenhum log encontrado');
            td.colSpan = 5;
            td.style.textAlign = 'center';
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }
        
        logs.forEach(l => {
            const gravidadeClass = l.gravidade === 'critico' || l.gravidade === 'alta' ? 'badge-danger' : 
                                   l.gravidade === 'media' ? 'badge-warning' : 'badge-active';
            const tr = document.createElement('tr');
            tr.appendChild(criarEl('td', null, new Date(l.data).toLocaleString()));
            tr.appendChild(criarEl('td', null, l.evento || ''));
            tr.appendChild(criarEl('td', null, l.usuario || '-'));
            tr.appendChild(criarEl('td', null, l.ip || '-'));
            const tdGrav = document.createElement('td');
            tdGrav.appendChild(criarEl('span', `badge ${gravidadeClass}`, l.gravidade || 'info'));
            tr.appendChild(tdGrav);
            tbody.appendChild(tr);
        });
    } catch(e) { 
        console.warn('Erro ao carregar logs');
        showToast('Erro ao carregar logs', 'error'); 
    }
}

function exportarLogs() { 
    showToast('Exportacao em desenvolvimento', 'info'); 
}

async function carregarSolicitacoesExclusao() {
    try {
        const data = await requisicaoApi('/admin/solicitacoes/exclusao');
        solicitacoesExclusaoData = data.solicitacoes || [];
        renderizarSolicitacoesExclusao(solicitacoesExclusaoData);
    } catch(e) { 
        console.warn('Erro ao carregar solicitacoes');
        showToast('Erro ao carregar solicitacoes de exclusao', 'error'); 
    }
}

function renderizarSolicitacoesExclusao(solicitacoes) {
    const tbody = document.getElementById('solicitacoes-exclusao-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (solicitacoes.length === 0) {
        const tr = document.createElement('tr');
        const td = criarEl('td', null, 'Nenhuma solicitacao de exclusao pendente');
        td.colSpan = 6;
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    solicitacoes.forEach(s => {
        const diasRestantes = calcularDiasRestantes(s.data_solicitacao);
        const tr = document.createElement('tr');
        tr.appendChild(criarEl('td', null, new Date(s.data_solicitacao).toLocaleString()));
        const tdNome = document.createElement('td');
        tdNome.appendChild(criarEl('strong', null, s.usuario_nome || ''));
        tr.appendChild(tdNome);
        tr.appendChild(criarEl('td', null, s.usuario_email || ''));
        const tdTipo = document.createElement('td');
        tdTipo.appendChild(criarEl('span', 'badge badge-info', s.usuario_tipo || ''));
        tr.appendChild(tdTipo);
        const tdDias = document.createElement('td');
        tdDias.appendChild(criarEl('span', `badge ${diasRestantes > 0 ? 'badge-warning' : 'badge-danger'}`, diasRestantes > 0 ? `${diasRestantes} dias` : 'Excluir agora'));
        tr.appendChild(tdDias);
        
        const tdAcoes = document.createElement('td');
        const btnExc = criarEl('button', 'btn btn-danger btn-sm', 'Excluir Agora');
        btnExc.addEventListener('click', () => confirmarExclusaoAdmin(s.id));
        tdAcoes.appendChild(btnExc);
        const btnCanc = criarEl('button', 'btn btn-outline btn-sm', 'Cancelar');
        btnCanc.addEventListener('click', () => cancelarExclusao(s.id));
        tdAcoes.appendChild(btnCanc);
        tr.appendChild(tdAcoes);
        tbody.appendChild(tr);
    });
}

function calcularDiasRestantes(dataSolicitacao) {
    const data = new Date(dataSolicitacao);
    const agora = new Date();
    const diff = 30 - Math.floor((agora - data) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
}

function filtrarExclusoes() {
    const termo = document.getElementById('buscar-exclusao')?.value.toLowerCase() || '';
    const filtrados = solicitacoesExclusaoData.filter(s => 
        s.usuario_nome.toLowerCase().includes(termo) || 
        s.usuario_email.toLowerCase().includes(termo)
    );
    renderizarSolicitacoesExclusao(filtrados);
}

async function confirmarExclusaoAdmin(solicitacaoId) {
    if (!confirm('Tem certeza que deseja EXCLUIR esta conta imediatamente?')) return;
    if (!confirm('Esta acao e IRREVERSIVEL! Todos os dados serao perdidos.')) return;
    
    try {
        await requisicaoApi(`/admin/solicitacoes/exclusao/${solicitacaoId}/confirmar`, {
            method: 'DELETE'
        });
        showToast('Conta excluida com sucesso!', 'success');
        carregarSolicitacoesExclusao();
        carregarDashboard();
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

async function cancelarExclusao(solicitacaoId) {
    if (!confirm('Deseja cancelar a solicitacao de exclusao?')) return;
    
    try {
        await requisicaoApi(`/admin/solicitacoes/exclusao/${solicitacaoId}/cancelar`, {
            method: 'PUT'
        });
        showToast('Solicitacao cancelada com sucesso!', 'info');
        carregarSolicitacoesExclusao();
    } catch(e) { 
        showToast(e.message, 'error'); 
    }
}

function carregarDadosConsentimento() {
    try {
        const doadores = doadoresData || [];
        const ongs = ongsData || [];
        
        const todosUsuarios = [
            ...doadores.map(d => ({ ...d, tipo: 'doador' })),
            ...ongs.map(o => ({ ...o, tipo: 'ong' }))
        ];
        
        const consentidos = todosUsuarios.filter(u => u.consentimento_lgpd === true);
        const naoConsentidos = todosUsuarios.filter(u => u.consentimento_lgpd !== true);
        
        document.getElementById('rel-total-usuarios').textContent = todosUsuarios.length;
        document.getElementById('rel-consentidos').textContent = consentidos.length;
        document.getElementById('rel-nao-consentidos').textContent = naoConsentidos.length;
        document.getElementById('rel-ultima-atualizacao').textContent = new Date().toLocaleString();
        
        renderizarConsentimentos(consentidos);
        
    } catch (error) {
        console.warn('Erro ao carregar dados de consentimento');
        showToast('Erro ao carregar dados de consentimento', 'error');
    }
}

function renderizarConsentimentos(usuarios) {
    const tbody = document.getElementById('consentimentos-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (usuarios.length === 0) {
        const tr = document.createElement('tr');
        const td = criarEl('td', null, 'Nenhum consentimento registrado');
        td.colSpan = 7;
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    
    usuarios.forEach(u => {
        const dataConsentimento = u.data_consentimento ? new Date(u.data_consentimento) : null;
        const dataFormatada = dataConsentimento ? dataConsentimento.toLocaleString('pt-BR') : 'N/A';
        
        const tr = document.createElement('tr');
        const tdNome = document.createElement('td');
        tdNome.appendChild(criarEl('strong', null, u.nome || 'Nao informado'));
        tr.appendChild(tdNome);
        tr.appendChild(criarEl('td', null, u.email || 'Nao informado'));
        const tdTipo = document.createElement('td');
        tdTipo.appendChild(criarEl('span', 'badge badge-info', u.tipo === 'ong' ? 'ONG' : 'Doador'));
        tr.appendChild(tdTipo);
        tr.appendChild(criarEl('td', null, dataFormatada));
        tr.appendChild(criarEl('td', null, u.ip_consentimento || 'N/A'));
        const tdVersao = document.createElement('td');
        tdVersao.appendChild(criarEl('span', 'badge badge-active', u.versao_termos || 'v1.0'));
        tr.appendChild(tdVersao);
        const tdStatus = document.createElement('td');
        tdStatus.appendChild(criarEl('span', 'badge badge-success', 'Concordou'));
        tr.appendChild(tdStatus);
        tbody.appendChild(tr);
    });
}

function gerarRelatorioConsentimento() {
    try {
        const doadores = doadoresData || [];
        const ongs = ongsData || [];
        
        const todosUsuarios = [
            ...doadores.map(d => ({ ...d, tipo: 'doador' })),
            ...ongs.map(o => ({ ...o, tipo: 'ong' }))
        ];
        
        const consentidos = todosUsuarios.filter(u => u.consentimento_lgpd === true);
        
        if (consentidos.length === 0) {
            showToast('Nenhum consentimento registrado para gerar relatorio', 'warning');
            return;
        }
        
        let relatorio = `
============================================================
RELATORIO DE CONSENTIMENTO LGPD - Doa+
============================================================
Data de geracao: ${new Date().toLocaleString('pt-BR')}

RESUMO:
Total de Usuarios: ${todosUsuarios.length}
Com Consentimento: ${consentidos.length}
Sem Consentimento: ${todosUsuarios.length - consentidos.length}

LISTA DE USUARIOS QUE CONCORDARAM:
------------------------------------------------------------
ID | Nome | Email | Tipo | Data/Hora | IP | Versao
------------------------------------------------------------
`;
        
        consentidos.forEach((u, index) => {
            const data = u.data_consentimento ? new Date(u.data_consentimento).toLocaleString('pt-BR') : 'N/A';
            relatorio += `${index + 1} | ${u.nome || 'N/A'} | ${u.email || 'N/A'} | ${u.tipo || 'N/A'} | ${data} | ${u.ip_consentimento || 'N/A'} | ${u.versao_termos || 'v1.0'}\n`;
        });
        
        relatorio += `
============================================================
FIM DO RELATORIO
============================================================
`;
        
        const blob = new Blob([relatorio], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `relatorio_consentimento_${new Date().toISOString().slice(0,10)}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showToast('Relatorio gerado e baixado com sucesso!', 'success');
        
    } catch (error) {
        showToast('Erro ao gerar relatorio', 'error');
    }
}

function exportarConsentimentosCSV() {
    try {
        const doadores = doadoresData || [];
        const ongs = ongsData || [];
        
        const todosUsuarios = [
            ...doadores.map(d => ({ ...d, tipo: 'doador' })),
            ...ongs.map(o => ({ ...o, tipo: 'ong' }))
        ];
        
        const consentidos = todosUsuarios.filter(u => u.consentimento_lgpd === true);
        
        if (consentidos.length === 0) {
            showToast('Nenhum dado para exportar', 'warning');
            return;
        }
        
        let csv = 'Nome,Email,Tipo,Data/Hora Consentimento,IP,Versao Termos\n';
        
        consentidos.forEach(u => {
            const data = u.data_consentimento ? new Date(u.data_consentimento).toLocaleString('pt-BR') : 'N/A';
            csv += `"${u.nome || 'N/A'}","${u.email || 'N/A'}","${u.tipo || 'N/A'}","${data}","${u.ip_consentimento || 'N/A'}","${u.versao_termos || 'v1.0'}"\n`;
        });
        
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `consentimentos_${new Date().toISOString().slice(0,10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showToast('CSV exportado com sucesso!', 'success');
        
    } catch (error) {
        showToast('Erro ao exportar CSV', 'error');
    }
}

function filtrarConsentimentos() {
    const termo = document.getElementById('buscar-consentimento')?.value?.toLowerCase() || '';
    const rows = document.querySelectorAll('#consentimentos-tbody tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(termo) ? '' : 'none';
    });
}

document.addEventListener('DOMContentLoaded', async function() {
    await obterCsrfToken();
    const token = getToken();
    if (!token) { 
        window.location.href = '/login.html'; 
        return; 
    }
    const userType = localStorage.getItem('userType');
    if (userType !== 'admin') { 
        window.location.href = '/'; 
        return; 
    }
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const adminName = document.getElementById('admin-name');
    if (adminName && user.nome) adminName.textContent = user.nome || 'Admin';
    
    document.querySelectorAll('.nav-link[data-aba]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const aba = this.dataset.aba;
            if (aba) mostrarAba(aba);
        });
    });
    
    document.querySelectorAll('.dropdown-menu a[data-aba]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const aba = this.dataset.aba;
            if (aba) mostrarAba(aba);
        });
    });
    
    mostrarAba('dashboard');
    
    document.getElementById('logout-btn')?.addEventListener('click', function(e) {
        e.preventDefault();
        localStorage.clear();
        window.location.href = '/';
    });
    
    document.getElementById('form-advertencia')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        const dados = {
            anuncio_id: document.getElementById('advertencia-anuncio-id').value,
            ong_id: document.getElementById('advertencia-ong-id').value,
            motivo: document.getElementById('motivo-advertencia').value,
            descricao: document.getElementById('descricao-advertencia').value,
            acao: document.getElementById('acao-advertencia').value
        };
        try {
            await requisicaoApi('/admin/advertencias', { 
                method: 'POST', 
                body: JSON.stringify(dados) 
            });
            showToast('Advertencia aplicada com sucesso!', 'warning');
            fecharModal('modal-advertencia');
            fecharModal('modal-anuncio');
            carregarAnuncios();
            carregarOngs();
            carregarDashboard();
        } catch(e) { 
            showToast(e.message, 'error'); 
        }
    });
    
    document.getElementById('form-comunicacao')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        const tipo = document.getElementById('comunicacao-tipo').value;
        const titulo = document.getElementById('comunicacao-titulo').value;
        const mensagem = document.getElementById('comunicacao-mensagem').value;
        const prioridade = document.getElementById('comunicacao-prioridade').value;
        const destinatarioId = document.getElementById('comunicacao-destinatario-id').value;
        const destinatarioTipo = document.getElementById('comunicacao-destinatario-tipo').value;
        
        if (!titulo || titulo.length < 3) { 
            showToast('Titulo deve ter pelo menos 3 caracteres', 'error'); 
            return; 
        }
        if (!mensagem || mensagem.length < 5) { 
            showToast('Mensagem deve ter pelo menos 5 caracteres', 'error'); 
            return; 
        }
        if (tipo === 'especifico' && !destinatarioId) { 
            showToast('Para envio especifico, informe o ID do usuario', 'error'); 
            return; 
        }
        
        const dados = { tipo, titulo, mensagem, prioridade };
        if (tipo === 'especifico') { 
            dados.destinatario_id = parseInt(destinatarioId); 
            dados.destinatario_tipo = destinatarioTipo; 
        }
        
        const submitBtn = e.target.querySelector('button[type="submit"]');
        const textoOriginal = submitBtn.textContent;
        submitBtn.textContent = 'Enviando...';
        submitBtn.disabled = true;
        
        try {
            await requisicaoApi('/admin/comunicacao/enviar', {
                method: 'POST',
                body: JSON.stringify(dados)
            });
            showToast('Comunicacao enviada com sucesso!', 'success');
            fecharModal('modal-comunicacao');
            carregarComunicacoesAdmin();
            carregarDashboard();
        } catch(e) { 
            showToast(e.message, 'error'); 
        } finally {
            submitBtn.textContent = textoOriginal;
            submitBtn.disabled = false;
        }
    });
    
    document.getElementById('form-responder-feedback')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        const id = document.getElementById('feedback-id').value;
        const resposta = document.getElementById('feedback-resposta').value;
        if (!resposta || resposta.length < 3) { 
            showToast('Resposta deve ter pelo menos 3 caracteres', 'error'); 
            return; 
        }
        try {
            await requisicaoApi(`/admin/feedback/${id}`, { 
                method: 'PUT', 
                body: JSON.stringify({ resposta, status: 'respondido' }) 
            });
            showToast('Feedback respondido com sucesso!', 'success');
            fecharModal('modal-responder-feedback');
            carregarFeedbacksAdmin();
            carregarDashboard();
        } catch(e) { 
            showToast(e.message, 'error'); 
        }
    });
    
    document.getElementById('form-responder-suporte')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        const id = document.getElementById('suporte-id').value;
        const resposta = document.getElementById('suporte-resposta').value;
        const status = document.getElementById('suporte-status').value;
        if (!resposta || resposta.length < 3) { 
            showToast('Resposta deve ter pelo menos 3 caracteres', 'error'); 
            return; 
        }
        try {
            await requisicaoApi(`/admin/suporte/${id}`, { 
                method: 'PUT', 
                body: JSON.stringify({ resposta, status }) 
            });
            showToast('Solicitacao de suporte respondida com sucesso!', 'success');
            fecharModal('modal-responder-suporte');
            carregarSuportesAdmin();
            carregarDashboard();
        } catch(e) { 
            showToast(e.message, 'error'); 
        }
    });
});

window.mostrarAba = mostrarAba;
window.carregarDashboard = carregarDashboard;
window.carregarAnuncios = carregarAnuncios;
window.carregarOngs = carregarOngs;
window.carregarDoadores = carregarDoadores;
window.carregarDoacoes = carregarDoacoes;
window.carregarDoacoesFinanceiras = carregarDoacoesFinanceiras;
window.carregarCarteiras = carregarCarteiras;
window.carregarCarteiraPlataforma = carregarCarteiraPlataforma;
window.carregarFeedbacksAdmin = carregarFeedbacksAdmin;
window.carregarSuportesAdmin = carregarSuportesAdmin;
window.carregarComunicacoesAdmin = carregarComunicacoesAdmin;
window.carregarSolicitacoesExclusao = carregarSolicitacoesExclusao;
window.carregarLogs = carregarLogs;
window.carregarDadosConsentimento = carregarDadosConsentimento;
window.gerarRelatorioFinanceiro = gerarRelatorioFinanceiro;
window.gerarRelatorioConsentimento = gerarRelatorioConsentimento;
window.exportarConsentimentosCSV = exportarConsentimentosCSV;
window.filtrarConsentimentos = filtrarConsentimentos;
window.abrirModalComunicacao = abrirModalComunicacao;
window.abrirModalAdvertencia = abrirModalAdvertencia;
window.abrirModalSaquePlataforma = abrirModalSaquePlataforma;
window.abrirModalAdvertenciaParaId = abrirModalAdvertenciaParaId;
window.verAnuncio = verAnuncio;
window.verOng = verOng;
window.verDoador = verDoador;
window.verFeedback = verFeedback;
window.verSuporte = verSuporte;
window.verComunicacao = verComunicacao;
window.verificarOng = verificarOng;
window.bloquearOngPorId = bloquearOngPorId;
window.desbloquearOng = desbloquearOng;
window.bloquearOng = bloquearOng;
window.bloquearDoadorPorId = bloquearDoadorPorId;
window.excluirAnuncioPorId = excluirAnuncioPorId;
window.excluirAnuncio = excluirAnuncio;
window.deletarComunicacao = deletarComunicacao;
window.confirmarExclusaoAdmin = confirmarExclusaoAdmin;
window.cancelarExclusao = cancelarExclusao;
window.filtrarAnuncios = filtrarAnuncios;
window.filtrarOngs = filtrarOngs;
window.filtrarDoadores = filtrarDoadores;
window.filtrarExclusoes = filtrarExclusoes;
window.exportarOngs = exportarOngs;
window.exportarDoadores = exportarDoadores;
window.exportarLogs = exportarLogs;
window.abrirResponderFeedback = abrirResponderFeedback;
window.abrirResponderSuporte = abrirResponderSuporte;
window.abrirModal = abrirModal;
window.fecharModal = fecharModal;
window.showToast = showToast;
window.toggleDestinatarioEspecifico = toggleDestinatarioEspecifico;