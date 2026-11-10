// doacoes_financeiras.js - CORRIGIDO
const API_BASE_URL = window.location.origin + '/api';
let csrfToken = '';

// Domínios permitidos para redirecionamento (Mercado Pago)
const DOMINIOS_PERMITIDOS = [
    'mercadopago.com',
    'mercadopago.com.br',
    'www.mercadopago.com',
    'www.mercadopago.com.br',
    'sandbox.mercadopago.com'
];

function validarUrlRedirecionamento(url) {
    if (!url || typeof url !== 'string') return false;
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') return false;
        return DOMINIOS_PERMITIDOS.some(dominio => 
            parsed.hostname === dominio || parsed.hostname.endsWith('.' + dominio)
        );
    } catch (e) {
        return false;
    }
}

async function obterCsrfToken() {
    try {
        const response = await fetch(`${API_BASE_URL}/config/csrf-token`);
        if (!response.ok) return;
        const data = await response.json();
        csrfToken = data.csrf_token || '';
        const el = document.getElementById('csrf-token');
        if (el) el.value = csrfToken;
    } catch (e) {
        console.warn('Falha ao carregar token de seguranca');
    }
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const toastMessage = toast.querySelector('.toast-message');
    toastMessage.textContent = message;
    toast.className = `toast toast-${type}`;
    toast.style.display = 'block';
    setTimeout(() => { toast.style.display = 'none'; }, 3000);
}

function getToken() {
    return localStorage.getItem('token');
}

function getHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    headers['X-CSRF-Token'] = csrfToken;
    return headers;
}

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: getHeaders()
    });
    const data = await response.json();
    if (!response.ok) {
        if (response.status === 401) {
            localStorage.clear();
            window.location.href = '/login.html';
        }
        throw new Error(data.error || 'Erro na requisicao');
    }
    return data;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function updateAuthUI() {
    const token = getToken();
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    const userMenu = document.getElementById('user-menu');
    const userNameSpan = document.getElementById('user-name');

    if (token && user) {
        if (userMenu) {
            userMenu.style.display = 'flex';
            if (userNameSpan) userNameSpan.textContent = user.nome?.split(' ')[0] || 'Usuario';
        }
    } else {
        if (userMenu) userMenu.style.display = 'none';
        window.location.href = '/login.html';
    }
}

function setupAuth() {
    updateAuthUI();
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.clear();
            window.location.href = '/';
        });
    }
}

async function carregarOngs() {
    try {
        const data = await apiRequest('/ongs');
        const ongs = data.ongs || [];
        const select = document.getElementById('ong-select');
        select.innerHTML = '';
        const optionDefault = document.createElement('option');
        optionDefault.value = '';
        optionDefault.textContent = 'Selecione uma ONG';
        select.appendChild(optionDefault);
        ongs.forEach(ong => {
            const opt = document.createElement('option');
            opt.value = ong.id;
            opt.textContent = `${ong.nome} - ${ong.cidade || ''}`;
            select.appendChild(opt);
        });
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function setValor(valor) {
    document.getElementById('valor-doacao').value = valor;
}

async function enviarDoacaoFinanceira(e) {
    e.preventDefault();
    const token = getToken();
    if (!token) {
        showToast('Faca login para doar', 'warning');
        window.location.href = '/login.html';
        return;
    }
    const ongId = document.getElementById('ong-select').value;
    const valor = parseFloat(document.getElementById('valor-doacao').value);
    const mensagem = document.getElementById('mensagem-doacao').value;
    const metodoPagamento = document.getElementById('metodo-pagamento').value;
    const recorrente = document.getElementById('doacao-recorrente').checked;
    
    if (!ongId) { showToast('Selecione uma ONG', 'error'); return; }
    if (!valor || valor < 1) { showToast('Valor minimo e R$ 1,00', 'error'); return; }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const textoOriginal = submitBtn.textContent;
    submitBtn.textContent = 'Processando...';
    submitBtn.disabled = true;
    
    try {
        const data = await apiRequest('/doacoes/financeiras/criar', {
            method: 'POST',
            body: JSON.stringify({
                ong_id: parseInt(ongId),
                valor: valor,
                mensagem: mensagem,
                metodo_pagamento: metodoPagamento,
                recorrente: recorrente
            })
        });
        
        // VALIDAÇÃO DE REDIRECT - Open Redirect fix
        if (data.redirect_url) {
            if (!validarUrlRedirecionamento(data.redirect_url)) {
                showToast('URL de pagamento inválida. Contate o suporte.', 'error');
                return;
            }
            window.location.href = data.redirect_url;
        } else {
            showToast('Erro: URL de pagamento nao disponivel', 'error');
        }
        
        document.getElementById('form-doacao-financeira').reset();
        carregarMinhasDoacoes();
        carregarEstatisticas();
        
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        submitBtn.textContent = textoOriginal;
        submitBtn.disabled = false;
    }
}

async function carregarMinhasDoacoes() {
    const container = document.getElementById('minhas-doacoes-container');
    const token = getToken();
    if (!token) {
        container.innerHTML = '<p class="empty-state">Faca login para ver suas doacoes</p>';
        return;
    }
    try {
        const data = await apiRequest('/doacoes/financeiras/minhas');
        const doacoes = data.doacoes || [];
        if (doacoes.length === 0) {
            container.innerHTML = '<p class="empty-state">Voce ainda nao fez nenhuma doacao financeira</p>';
            return;
        }
        // Construção segura via DOM
        container.innerHTML = '';
        doacoes.forEach(d => {
            const item = document.createElement('div');
            item.className = 'doacao-item';

            const header = document.createElement('div');
            header.className = 'doacao-header';
            const ongSpan = document.createElement('span');
            ongSpan.className = 'doacao-ong';
            ongSpan.textContent = d.ong_nome || '';
            const valorSpan = document.createElement('span');
            valorSpan.className = 'doacao-valor';
            valorSpan.textContent = `R$ ${d.valor.toFixed(2)}`;
            header.appendChild(ongSpan);
            header.appendChild(valorSpan);

            const detalhes = document.createElement('div');
            detalhes.className = 'doacao-detalhes';
            const dataSpan = document.createElement('span');
            dataSpan.textContent = new Date(d.data_criacao).toLocaleString();
            const metodoSpan = document.createElement('span');
            metodoSpan.className = 'doacao-metodo';
            metodoSpan.textContent = d.metodo_pagamento || '';
            detalhes.appendChild(dataSpan);
            detalhes.appendChild(metodoSpan);
            if (d.recorrente) {
                const recSpan = document.createElement('span');
                recSpan.className = 'badge-recorrente';
                recSpan.textContent = 'Recorrente';
                detalhes.appendChild(recSpan);
            }
            const statusSpan = document.createElement('span');
            statusSpan.className = `doacao-status ${d.status === 'confirmado' ? 'status-confirmado' : 'status-pendente'}`;
            statusSpan.textContent = d.status === 'confirmado' ? 'Confirmado' : 'Pendente';
            detalhes.appendChild(statusSpan);

            item.appendChild(header);
            item.appendChild(detalhes);

            if (d.mensagem) {
                const msgP = document.createElement('p');
                msgP.className = 'doacao-mensagem';
                msgP.textContent = d.mensagem;
                item.appendChild(msgP);
            }
            if (d.transacao_id) {
                const transSmall = document.createElement('small');
                transSmall.className = 'doacao-transacao';
                transSmall.textContent = `ID: ${d.transacao_id}`;
                item.appendChild(transSmall);
            }

            container.appendChild(item);
        });
    } catch (error) {
        container.innerHTML = '';
        const p = document.createElement('p');
        p.className = 'error-state';
        p.textContent = `Erro ao carregar doacoes: ${error.message}`;
        container.appendChild(p);
    }
}

async function carregarEstatisticas() {
    const token = getToken();
    if (!token) return;
    try {
        const data = await apiRequest('/doacoes/financeiras/estatisticas');
        document.getElementById('total-doado').textContent = `R$ ${(data.total_valor || 0).toFixed(2)}`;
        document.getElementById('total-doacoes-financeiras').textContent = data.total_doacoes || 0;
        document.getElementById('media-doacao').textContent = `R$ ${(data.media_valor || 0).toFixed(2)}`;
        document.getElementById('doacoes-recorrentes').textContent = data.doacoes_recorrentes || 0;
    } catch (error) {
        console.warn('Erro ao carregar estatisticas');
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    await obterCsrfToken();
    setupAuth();
    carregarOngs();
    carregarMinhasDoacoes();
    carregarEstatisticas();
    const form = document.getElementById('form-doacao-financeira');
    if (form) form.addEventListener('submit', enviarDoacaoFinanceira);
});

window.validarUrlRedirecionamento = validarUrlRedirecionamento;