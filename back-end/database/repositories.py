# database/repositories.py - COMPLETO E CORRIGIDO
from .conexao import db
import logging
import json
from security import hash_senha
import os

logger = logging.getLogger(__name__)

class AdminRepository:
    @staticmethod
    def criar(admin_data):
        query = "INSERT INTO administradores (nome, email, senha, tipo, status) VALUES (%s, %s, %s, %s, %s) RETURNING id;"
        return db.execute_query(query, (admin_data.get('nome'), admin_data.get('email'), admin_data.get('senha'), admin_data.get('tipo', 'admin'), admin_data.get('status', 'ativo')))

    @staticmethod
    def buscar_por_email(email):
        result = db.execute_query("SELECT * FROM administradores WHERE email = %s", (email,))
        return dict(result[0]) if result else None

    @staticmethod
    def buscar_por_id(admin_id):
        result = db.execute_query("SELECT * FROM administradores WHERE id = %s", (admin_id,))
        return dict(result[0]) if result else None

    @staticmethod
    def atualizar(admin_id, dados):
        if not dados: return False
        set_clause = ", ".join([f"{k} = %s" for k in dados.keys()])
        values = list(dados.values()) + [admin_id]
        db.execute_query(f"UPDATE administradores SET {set_clause} WHERE id = %s", tuple(values))
        return True

class OngRepository:
    @staticmethod
    def criar(ong_data):
        query = """
            INSERT INTO ongs (nome, cnpj, email, senha, telefone, endereco, cidade, uf, 
                              descricao, status, codigo_verificacao, conta_bancaria_criptografada, 
                              consentimento_lgpd, ip_consentimento, user_agent_consentimento)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;
        """
        params = (
            ong_data.get('nome'), ong_data.get('cnpj'), ong_data.get('email'), ong_data.get('senha'), 
            ong_data.get('telefone'), ong_data.get('endereco'), ong_data.get('cidade'), ong_data.get('uf'), 
            ong_data.get('descricao'), ong_data.get('status', 'pendente_verificacao'), 
            ong_data.get('codigo_verificacao'), ong_data.get('conta_bancaria_criptografada'),
            ong_data.get('consentimento_lgpd', False), ong_data.get('ip_consentimento'),
            ong_data.get('user_agent_consentimento')
        )
        return db.execute_query(query, params)

    @staticmethod
    def buscar_por_id(ong_id):
        result = db.execute_query("SELECT * FROM ongs WHERE id = %s", (ong_id,))
        return dict(result[0]) if result else None

    @staticmethod
    def buscar_por_email(email):
        result = db.execute_query("SELECT * FROM ongs WHERE email = %s", (email,))
        return dict(result[0]) if result else None

    @staticmethod
    def buscar_por_cnpj(cnpj):
        result = db.execute_query("SELECT * FROM ongs WHERE cnpj = %s", (cnpj,))
        return dict(result[0]) if result else None

    @staticmethod
    def listar_todos(status=None):
        if status:
            result = db.execute_query("SELECT * FROM ongs WHERE status = %s ORDER BY data_cadastro DESC", (status,))
        else:
            result = db.execute_query("SELECT * FROM ongs ORDER BY data_cadastro DESC")
        return [dict(row) for row in result]

    @staticmethod
    def atualizar(ong_id, dados):
        if not dados: return False
        set_clause = ", ".join([f"{k} = %s" for k in dados.keys()])
        values = list(dados.values()) + [ong_id]
        db.execute_query(f"UPDATE ongs SET {set_clause}, data_atualizacao = CURRENT_TIMESTAMP WHERE id = %s", tuple(values))
        return True

    @staticmethod
    def atualizar_status(ong_id, status, data_verificacao=None, verificado_por=None):
        dados = {'status': status}
        if data_verificacao: dados['data_verificacao'] = data_verificacao
        if verificado_por: dados['verificado_por'] = verificado_por
        return OngRepository.atualizar(ong_id, dados)

class DoadorRepository:
    @staticmethod
    def criar(doador_data):
        query = """
            INSERT INTO doadores (nome, email, senha, telefone, cpf, consentimento_lgpd, ip_consentimento)
            VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id;
        """
        params = (
            doador_data.get('nome'), doador_data.get('email'), doador_data.get('senha'),
            doador_data.get('telefone'), doador_data.get('cpf'), 
            doador_data.get('consentimento_lgpd', False), doador_data.get('ip_consentimento')
        )
        return db.execute_query(query, params)

    @staticmethod
    def buscar_por_email(email):
        result = db.execute_query("SELECT * FROM doadores WHERE email = %s", (email,))
        return dict(result[0]) if result else None

    @staticmethod
    def buscar_por_id(doador_id):
        result = db.execute_query("SELECT * FROM doadores WHERE id = %s", (doador_id,))
        return dict(result[0]) if result else None

    @staticmethod
    def listar_todos(status=None):
        if status:
            result = db.execute_query("SELECT * FROM doadores WHERE status = %s ORDER BY data_cadastro DESC", (status,))
        else:
            result = db.execute_query("SELECT * FROM doadores ORDER BY data_cadastro DESC")
        return [dict(row) for row in result]

    @staticmethod
    def atualizar(doador_id, dados):
        if not dados: return False
        set_clause = ", ".join([f"{k} = %s" for k in dados.keys()])
        values = list(dados.values()) + [doador_id]
        db.execute_query(f"UPDATE doadores SET {set_clause}, data_atualizacao = CURRENT_TIMESTAMP WHERE id = %s", tuple(values))
        return True

class NecessidadeRepository:
    @staticmethod
    def criar(nec_data):
        query = "INSERT INTO necessidades (ong_id, titulo, descricao, categoria, quantidade_necessaria, urgencia) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id;"
        params = (nec_data['ong_id'], nec_data['titulo'], nec_data.get('descricao'), nec_data['categoria'], nec_data['quantidade_necessaria'], nec_data.get('urgencia', 'media'))
        return db.execute_query(query, params)

    @staticmethod
    def buscar_por_id(nec_id):
        result = db.execute_query("SELECT * FROM necessidades WHERE id = %s", (nec_id,))
        return dict(result[0]) if result else None

    @staticmethod
    def buscar_por_ong(ong_id, status=None):
        if status:
            result = db.execute_query("SELECT * FROM necessidades WHERE ong_id = %s AND status = %s ORDER BY data_criacao DESC", (ong_id, status))
        else:
            result = db.execute_query("SELECT * FROM necessidades WHERE ong_id = %s ORDER BY data_criacao DESC", (ong_id,))
        return [dict(row) for row in result]

    @staticmethod
    def atualizar(nec_id, dados):
        if not dados: return False
        set_clause = ", ".join([f"{k} = %s" for k in dados.keys()])
        values = list(dados.values()) + [nec_id]
        db.execute_query(f"UPDATE necessidades SET {set_clause}, data_atualizacao = CURRENT_TIMESTAMP WHERE id = %s", tuple(values))
        return True

    @staticmethod
    def atualizar_quantidade_recebida(nec_id, quantidade):
        db.execute_query("UPDATE necessidades SET quantidade_recebida = quantidade_recebida + %s WHERE id = %s", (quantidade, nec_id))
        return True

    @staticmethod
    def atualizar_status(nec_id, status):
        db.execute_query("UPDATE necessidades SET status = %s, data_atualizacao = CURRENT_TIMESTAMP WHERE id = %s", (status, nec_id))
        return True

class DoacaoRepository:
    @staticmethod
    def criar(doacao_data):
        query = "INSERT INTO doacoes (doador_id, ong_id, necessidade_id, quantidade, mensagem, status) VALUES (%s, %s, %s, %s, %s, 'pendente') RETURNING id;"
        params = (doacao_data['doador_id'], doacao_data['ong_id'], doacao_data['necessidade_id'], doacao_data['quantidade'], doacao_data.get('mensagem'))
        return db.execute_query(query, params)

    @staticmethod
    def buscar_por_id(doacao_id):
        result = db.execute_query("SELECT * FROM doacoes WHERE id = %s", (doacao_id,))
        return dict(result[0]) if result else None

    @staticmethod
    def listar_por_ong(ong_id, status=None, limite=50, offset=0):
        query = "SELECT * FROM doacoes WHERE ong_id = %s"
        params = [ong_id]
        if status:
            query += " AND status = %s"
            params.append(status)
        query += " ORDER BY data_doacao DESC LIMIT %s OFFSET %s"
        params.extend([limite, offset])
        return [dict(row) for row in db.execute_query(query, tuple(params))]

    @staticmethod
    def listar_por_doador(doador_id, status=None, limite=50, offset=0):
        query = "SELECT * FROM doacoes WHERE doador_id = %s"
        params = [doador_id]
        if status:
            query += " AND status = %s"
            params.append(status)
        query += " ORDER BY data_doacao DESC LIMIT %s OFFSET %s"
        params.extend([limite, offset])
        return [dict(row) for row in db.execute_query(query, tuple(params))]

    @staticmethod
    def atualizar_status(doacao_id, status):
        db.execute_query("UPDATE doacoes SET status = %s, data_confirmacao = CURRENT_TIMESTAMP WHERE id = %s", (status, doacao_id))
        return True

class DoacaoFinanceiraRepository:
    @staticmethod
    def criar(doacao_data):
        query = """
            INSERT INTO doacoes_financeiras (doador_id, ong_id, valor, taxa_servico, valor_liquido, mensagem, recorrente, metodo_pagamento, external_reference)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;
        """
        params = (
            doacao_data['doador_id'], doacao_data['ong_id'], doacao_data['valor'], doacao_data['taxa_servico'], 
            doacao_data['valor_liquido'], doacao_data.get('mensagem'), doacao_data.get('recorrente', False), 
            doacao_data.get('metodo_pagamento'), doacao_data['external_reference']
        )
        return db.execute_query(query, params)

    @staticmethod
    def buscar_por_external_reference(ref):
        result = db.execute_query("SELECT * FROM doacoes_financeiras WHERE external_reference = %s", (ref,))
        return dict(result[0]) if result else None

    @staticmethod
    def listar_por_ong(ong_id):
        return [dict(row) for row in db.execute_query("SELECT * FROM doacoes_financeiras WHERE ong_id = %s ORDER BY data_criacao DESC", (ong_id,))]

    @staticmethod
    def atualizar_status(doacao_id, status):
        db.execute_query("UPDATE doacoes_financeiras SET status = %s, data_confirmacao = CURRENT_TIMESTAMP WHERE id = %s", (status, doacao_id))
        return True

class CarteiraRepository:
    @staticmethod
    def criar(ong_id):
        return db.execute_query("INSERT INTO carteiras (ong_id, saldo, total_recebido, total_sacado) VALUES (%s, 0, 0, 0) RETURNING id", (ong_id,))

    @staticmethod
    def buscar_por_ong(ong_id):
        result = db.execute_query("SELECT * FROM carteiras WHERE ong_id = %s", (ong_id,))
        return dict(result[0]) if result else None

    @staticmethod
    def atualizar_saldo(ong_id, valor, tipo):
        if tipo == 'entrada':
            query = "UPDATE carteiras SET saldo = saldo + %s, total_recebido = total_recebido + %s, data_atualizacao = CURRENT_TIMESTAMP WHERE ong_id = %s"
        else:
            query = "UPDATE carteiras SET saldo = saldo - %s, total_sacado = total_sacado + %s, data_atualizacao = CURRENT_TIMESTAMP WHERE ong_id = %s"
        db.execute_query(query, (valor, valor, ong_id))
        return True

class AuditRepository:
    @staticmethod
    def registrar_evento(evento, usuario_id, usuario_tipo, ip, user_agent, detalhes=None, gravidade='info'):
        db.execute_query("INSERT INTO logs_auditoria (evento, usuario_id, usuario_tipo, ip, user_agent, detalhes, gravidade) VALUES (%s, %s, %s, %s, %s, %s, %s)", (evento, usuario_id, usuario_tipo, ip, user_agent, json.dumps(detalhes) if detalhes else None, gravidade))

    @staticmethod
    def obter_logs(limite=100, gravidade=None):
        if gravidade:
            return [dict(row) for row in db.execute_query("SELECT * FROM logs_auditoria WHERE gravidade = %s ORDER BY data_evento DESC LIMIT %s", (gravidade, limite))]
        return [dict(row) for row in db.execute_query("SELECT * FROM logs_auditoria ORDER BY data_evento DESC LIMIT %s", (limite,))]

class FeedbackRepository:
    @staticmethod
    def criar(fb_data):
        return db.execute_query("INSERT INTO feedback (user_id, user_type, user_email, user_nome, mensagem, tipo, anonimo) VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id;", (fb_data['user_id'], fb_data['user_type'], fb_data.get('user_email'), fb_data.get('user_nome'), fb_data['mensagem'], fb_data.get('tipo', 'geral'), fb_data.get('anonimo', False)))
    
    @staticmethod
    def listar_por_usuario(user_id):
        return [dict(row) for row in db.execute_query("SELECT * FROM feedback WHERE user_id = %s ORDER BY data DESC", (user_id,))]

    @staticmethod
    def listar_todos(status=None):
        if status and status != 'todos':
            return [dict(row) for row in db.execute_query("SELECT * FROM feedback WHERE status = %s ORDER BY data DESC", (status,))]
        return [dict(row) for row in db.execute_query("SELECT * FROM feedback ORDER BY data DESC")]

    @staticmethod
    def responder(feedback_id, resposta):
        db.execute_query("UPDATE feedback SET resposta = %s, status = 'respondido', data_resposta = CURRENT_TIMESTAMP WHERE id = %s", (resposta, feedback_id))
        return True

class SuporteRepository:
    @staticmethod
    def criar(sp_data):
        return db.execute_query("INSERT INTO suporte (user_id, user_type, user_nome, user_email, assunto, mensagem, categoria) VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id;", (sp_data['user_id'], sp_data['user_type'], sp_data.get('user_nome'), sp_data.get('user_email'), sp_data['assunto'], sp_data['mensagem'], sp_data.get('categoria', 'duvida')))

    @staticmethod
    def listar_por_usuario(user_id):
        return [dict(row) for row in db.execute_query("SELECT * FROM suporte WHERE user_id = %s ORDER BY data DESC", (user_id,))]

    @staticmethod
    def listar_todos(status=None):
        if status and status != 'todos':
            return [dict(row) for row in db.execute_query("SELECT * FROM suporte WHERE status = %s ORDER BY data DESC", (status,))]
        return [dict(row) for row in db.execute_query("SELECT * FROM suporte ORDER BY data DESC")]

    @staticmethod
    def responder(suporte_id, resposta, status='resolvido'):
        db.execute_query("UPDATE suporte SET resposta = %s, status = %s, data_resposta = CURRENT_TIMESTAMP WHERE id = %s", (resposta, status, suporte_id))
        return True

class ComunicacaoRepository:
    @staticmethod
    def criar(com_data):
        return db.execute_query("INSERT INTO comunicacoes (tipo, titulo, mensagem, prioridade, destinatario_id, destinatario_tipo, destinatario_nome, admin_id, admin_email) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;", (com_data['tipo'], com_data['titulo'], com_data['mensagem'], com_data.get('prioridade', 'normal'), com_data.get('destinatario_id'), com_data.get('destinatario_tipo'), com_data.get('destinatario_nome'), com_data['admin_id'], com_data.get('admin_email')))

    @staticmethod
    def listar_todos():
        return [dict(row) for row in db.execute_query("SELECT * FROM comunicacoes ORDER BY data_envio DESC")]

    @staticmethod
    def listar_por_usuario(usuario_id, usuario_tipo):
        query = "SELECT * FROM comunicacoes WHERE tipo = 'todos' OR tipo = %s OR (tipo = 'especifico' AND destinatario_id = %s) ORDER BY data_envio DESC"
        return [dict(row) for row in db.execute_query(query, (usuario_tipo, usuario_id))]

    @staticmethod
    def deletar(comunicacao_id):
        db.execute_query("DELETE FROM comunicacoes WHERE id = %s", (comunicacao_id,))
        return True

class SolicitacaoExclusaoRepository:
    @staticmethod
    def criar(sol_data):
        return db.execute_query("INSERT INTO solicitacoes_exclusao (usuario_id, usuario_tipo, usuario_email, usuario_nome) VALUES (%s, %s, %s, %s) RETURNING id;", (sol_data['usuario_id'], sol_data['usuario_tipo'], sol_data.get('usuario_email'), sol_data.get('usuario_nome')))

    @staticmethod
    def listar_todas():
        return [dict(row) for row in db.execute_query("SELECT * FROM solicitacoes_exclusao ORDER BY data_solicitacao DESC")]

    @staticmethod
    def buscar_por_id(sol_id):
        result = db.execute_query("SELECT * FROM solicitacoes_exclusao WHERE id = %s", (sol_id,))
        return dict(result[0]) if result else None

    @staticmethod
    def atualizar_status(sol_id, status):
        if status == 'confirmado':
            db.execute_query("UPDATE solicitacoes_exclusao SET status = %s, data_confirmacao = CURRENT_TIMESTAMP WHERE id = %s", (status, sol_id))
        elif status == 'cancelado':
            db.execute_query("UPDATE solicitacoes_exclusao SET status = %s, data_cancelamento = CURRENT_TIMESTAMP WHERE id = %s", (status, sol_id))
        else:
            db.execute_query("UPDATE solicitacoes_exclusao SET status = %s WHERE id = %s", (status, sol_id))
        return True

class EventoRepository:
    @staticmethod
    def criar(ev_data):
        return db.execute_query("INSERT INTO ong_eventos (ong_id, titulo, descricao, data_evento, local_evento, endereco, cidade, uf, imagem_url) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;", (ev_data['ong_id'], ev_data['titulo'], ev_data.get('descricao'), ev_data['data_evento'], ev_data.get('local_evento'), ev_data.get('endereco'), ev_data.get('cidade'), ev_data.get('uf'), ev_data.get('imagem_url')))

    @staticmethod
    def listar_por_ong(ong_id):
        return [dict(row) for row in db.execute_query("SELECT * FROM ong_eventos WHERE ong_id = %s ORDER BY data_evento DESC", (ong_id,))]

    @staticmethod
    def atualizar_status(evento_id, status):
        db.execute_query("UPDATE ong_eventos SET status = %s WHERE id = %s", (status, evento_id))
        return True

class ParceriaRepository:
    @staticmethod
    def criar(par_data):
        return db.execute_query("INSERT INTO ong_parcerias (ong_id, parceiro_nome, tipo_parceria, descricao, logo_url, website_url) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id;", (par_data['ong_id'], par_data['parceiro_nome'], par_data.get('tipo_parceria', 'empresa'), par_data.get('descricao'), par_data.get('logo_url'), par_data.get('website_url')))

    @staticmethod
    def listar_por_ong(ong_id):
        return [dict(row) for row in db.execute_query("SELECT * FROM ong_parcerias WHERE ong_id = %s", (ong_id,))]

    @staticmethod
    def atualizar_status(parceria_id, status):
        db.execute_query("UPDATE ong_parcerias SET status = %s WHERE id = %s", (status, parceria_id))
        return True

class FotoRepository:
    @staticmethod
    def criar(foto_data):
        return db.execute_query("INSERT INTO ong_fotos (ong_id, foto_url, descricao) VALUES (%s, %s, %s) RETURNING id;", (foto_data['ong_id'], foto_data['foto_url'], foto_data.get('descricao')))

    @staticmethod
    def listar_por_ong(ong_id):
        return [dict(row) for row in db.execute_query("SELECT * FROM ong_fotos WHERE ong_id = %s", (ong_id,))]

    @staticmethod
    def deletar(foto_id):
        db.execute_query("DELETE FROM ong_fotos WHERE id = %s", (foto_id,))
        return True

class AdvertenciaRepository:
    @staticmethod
    def criar(adv_data):
        return db.execute_query("INSERT INTO advertencias (anuncio_id, ong_id, motivo, descricao, admin_id) VALUES (%s, %s, %s, %s, %s) RETURNING id;", (adv_data.get('anuncio_id'), adv_data['ong_id'], adv_data['motivo'], adv_data.get('descricao'), adv_data.get('admin_id')))

    @staticmethod
    def listar_por_ong(ong_id):
        return [dict(row) for row in db.execute_query("SELECT * FROM advertencias WHERE ong_id = %s ORDER BY data DESC", (ong_id,))]

def init_admin():
    admin_email = os.getenv('ADMIN_EMAIL', 'admin@doamais.org')
    admin_pass = os.getenv('ADMIN_PASSWORD')
    if not admin_pass:
        logger.warning("⚠️ ADMIN_PASSWORD não definida. Admin não será criado/atualizado.")
        return
    try:
        admin_existente = AdminRepository.buscar_por_email(admin_email)
        senha_hash = hash_senha(admin_pass)
        if admin_existente:
            AdminRepository.atualizar(admin_existente['id'], {'senha': senha_hash})
            logger.info(f"✅ Admin atualizado: {admin_email}")
        else:
            AdminRepository.criar({'nome': 'Administrador', 'email': admin_email, 'senha': senha_hash})
            logger.info(f"✅ Admin criado: {admin_email}")
    except Exception as e:
        logger.error(f"❌ Erro ao inicializar admin: {e}")

# A função init_test_data() foi removida