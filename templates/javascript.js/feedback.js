// feedback.js - CORRIGIDO (XSS mitigado com textContent)
const API_BASE_URL = window.location.origin + '/api';
let csrfToken = '';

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

function getToken() { return localStorage.getItem('token'); }

function getHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    headers['X-CSRF-Token'] = csrfToken;
    return headers;
}

async function apiRequest(endpoint, options = {}) {
    try {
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
    } catch (error) {
        console.warn('Erro na API');
        throw error;
    }
}

function updateAuthUI() {
    const token = getToken();
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    const navButtons = document.getElementById('nav-buttons');
    const userMenu = document.getElementById('user-menu');
    const userNameSpan = document.getElementById('user-name');
    const userType = localStorage.getItem('userType');

    if (token && user) {
        if (navButtons) navButtons.style.display = 'none';
        if (userMenu) {
            userMenu.style.display = 'flex';
            if (userNameSpan) userNameSpan.textContent = user.nome?.split(' ')[0] || 'Usuario';
            const dashboardLink = userMenu.querySelector('.dropdown-menu a[href="/dashboard_ong.html"]');
            if (dashboardLink) {
                dashboardLink.style.display = userType === 'doador' ? 'none' : 'block';
            }
        }
    } else {
        if (navButtons) navButtons.style.display = 'flex';
        if (userMenu) userMenu.style.display = 'none';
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
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.getElementById('nav-menu');
    if (hamburger && navMenu) {
        hamburger.addEventListener('click', () => navMenu.classList.toggle('active'));
    }
}

async function enviarFeedback(e) {
    e.preventDefault();
    const token = getToken();
    if (!token) {
        showToast('Faca login para enviar feedback', 'warning');
        window.location.href = '/login.html';
        return;
    }
    const mensagem = document.getElementById('feedback-mensagem').value;
    const tipo = document.getElementById('feedback-tipo').value;
    const anonimo = document.getElementById('feedback-anonimo').checked;
    
    if (!mensagem || mensagem.length < 3) {
        showToast('Mensagem deve ter pelo menos 3 caracteres', 'error');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const textoOriginal = submitBtn.textContent;
    submitBtn.textContent = 'Enviando...';
    submitBtn.disabled = true;
    
    try {
        await apiRequest('/feedback', {
            method: 'POST',
            body: JSON.stringify({ mensagem, tipo, anonimo })
        });
        showToast('Feedback enviado com sucesso!', 'success');
        document.getElementById('feedback-form').reset();
        carregarMeusFeedbacks();
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        submitBtn.textContent = textoOriginal;
        submitBtn.disabled = false;
    }
}

async function carregarMeusFeedbacks() {
    const container = document.getElementById('meus-feedbacks-container');
    const token = getToken();
    if (!token) {
        container.innerHTML = '<div class="empty-state"><p>Faca login para ver seus feedbacks</p></div>';
        return;
    }
    try {
        const data = await apiRequest('/feedback/meus');
        const feedbacks = data.feedbacks || [];
        if (feedbacks.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>Voce ainda nao enviou nenhum feedback</p></div>';
            return;
        }

        // Construção segura via DOM (sem innerHTML com dados)
        container.innerHTML = '';
        feedbacks.forEach(fb => {
            const item = document.createElement('div');
            item.className = 'feedback-item';

            const header = document.createElement('div');
            header.className = 'feedback-header';

            const tipoSpan = document.createElement('span');
            tipoSpan.className = 'feedback-tipo';
            tipoSpan.textContent = fb.tipo || '';

            const statusSpan = document.createElement('span');
            const isRespondido = fb.status === 'respondido';
            statusSpan.className = `feedback-status ${isRespondido ? 'respondido' : 'pendente'}`;
            statusSpan.textContent = isRespondido ? 'Respondido' : 'Pendente';

            const dataSpan = document.createElement('span');
            dataSpan.className = 'feedback-data';
            dataSpan.textContent = new Date(fb.data).toLocaleDateString('pt-BR');

            header.appendChild(tipoSpan);
            header.appendChild(statusSpan);
            header.appendChild(dataSpan);

            const msgP = document.createElement('p');
            msgP.className = 'feedback-mensagem';
            msgP.textContent = fb.mensagem || '';

            item.appendChild(header);
            item.appendChild(msgP);

            if (fb.resposta) {
                const respDiv = document.createElement('div');
                respDiv.className = 'feedback-resposta';

                const strong = document.createElement('strong');
                strong.textContent = 'Resposta:';
                respDiv.appendChild(strong);

                const respP = document.createElement('p');
                respP.textContent = fb.resposta;
                respDiv.appendChild(respP);

                if (fb.data_resposta) {
                    const small = document.createElement('small');
                    small.textContent = new Date(fb.data_resposta).toLocaleDateString('pt-BR');
                    respDiv.appendChild(small);
                }
                item.appendChild(respDiv);
            }

            container.appendChild(item);
        });
    } catch (error) {
        container.innerHTML = '';
        const p = document.createElement('p');
        p.className = 'error-state';
        p.textContent = `Erro ao carregar feedbacks: ${error.message}`;
        container.appendChild(p);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    await obterCsrfToken();
    setupAuth();
    carregarMeusFeedbacks();
    const form = document.getElementById('feedback-form');
    if (form) form.addEventListener('submit', enviarFeedback);
});