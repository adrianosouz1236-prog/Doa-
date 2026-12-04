# utils/helpers.py - COMPLETO E CORRIGIDO
from datetime import datetime, timedelta
import re
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
import logging

logger = logging.getLogger(__name__)

def calcular_dias_restantes(data_cadastro, prazo_dias=7):
    if not data_cadastro: return prazo_dias
    if isinstance(data_cadastro, str):
        try: data_cadastro = datetime.fromisoformat(data_cadastro)
        except: return prazo_dias
    data_limite = data_cadastro + timedelta(days=prazo_dias)
    hoje = datetime.now()
    if hoje > data_limite: return 0
    return max(0, (data_limite - hoje).days)

def formatar_data(data, formato='%d/%m/%Y %H:%M'):
    if not data: return ''
    if isinstance(data, str):
        try: data = datetime.fromisoformat(data)
        except: return data
    return data.strftime(formato)

def mascara_cnpj(cnpj):
    if not cnpj: return ''
    cnpj = re.sub(r'[^0-9]', '', cnpj)
    if len(cnpj) == 14: return f'{cnpj[:2]}.{cnpj[2:5]}.{cnpj[5:8]}/{cnpj[8:12]}-{cnpj[12:14]}'
    return cnpj

def mascara_cpf(cpf):
    if not cpf: return ''
    cpf = re.sub(r'[^0-9]', '', cpf)
    if len(cpf) == 11: return f'{cpf[:3]}.{cpf[3:6]}.{cpf[6:9]}-{cpf[9:11]}'
    return cpf

def mascara_telefone(telefone):
    if not telefone: return ''
    telefone = re.sub(r'[^0-9]', '', telefone)
    if len(telefone) == 10: return f'({telefone[:2]}) {telefone[2:6]}-{telefone[6:10]}'
    elif len(telefone) == 11: return f'({telefone[:2]}) {telefone[2:7]}-{telefone[7:11]}'
    return telefone

BANCOS_BRASIL = {
    '001': 'Banco do Brasil', '033': 'Santander', '104': 'Caixa Econômica Federal',
    '237': 'Bradesco', '341': 'Itaú', '260': 'Nu Pagamentos (Nubank)',
    '077': 'Banco Inter', '336': 'Banco C6', '290': 'PagSeguro'
}

def enviar_email(destinatario, assunto, mensagem):
    MAIL_SERVER = os.getenv('MAIL_SERVER', 'smtp.gmail.com')
    MAIL_PORT = int(os.getenv('MAIL_PORT', 587))
    MAIL_USERNAME = os.getenv('MAIL_USERNAME', '')
    MAIL_PASSWORD = os.getenv('MAIL_PASSWORD', '')
    MAIL_SENDER = os.getenv('MAIL_DEFAULT_SENDER', MAIL_USERNAME)

    if not MAIL_USERNAME or not MAIL_PASSWORD:
        logger.error(f"❌ SMTP não configurado. E-mail não enviado para {destinatario}")
        return False

    try:
        msg = MIMEMultipart()
        msg['From'] = f"Doa+ <{MAIL_SENDER}>"
        msg['To'] = destinatario
        msg['Subject'] = assunto

        html_content = f"""
        <html>
        <body style="font-family: Arial, sans-serif; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                <h2 style="color: #27ae60;">❤️ Doa+</h2>
                <hr style="border: 0; border-top: 1px solid #eee;">
                <p>{mensagem.replace(chr(10), '<br>')}</p>
                <hr style="border: 0; border-top: 1px solid #eee;">
                <p style="font-size: 12px; color: #888;">Este é um e-mail automático. Não responda.</p>
            </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(html_content, 'html'))

        logger.info(f"📧 Tentando enviar e-mail para {destinatario} via {MAIL_SERVER}:{MAIL_PORT}")
        
        server = smtplib.SMTP(MAIL_SERVER, MAIL_PORT)
        server.starttls()
        server.login(MAIL_USERNAME, MAIL_PASSWORD)
        server.send_message(msg)
        server.quit()

        logger.info(f"✅ E-mail enviado com sucesso para {destinatario}")
        return True
    except smtplib.SMTPAuthenticationError as e:
        logger.error(f"❌ FALHA DE AUTENTICAÇÃO SMTP. Verifique se MAIL_PASSWORD é uma 'Senha de App' do Gmail. Erro: {e}")
        return False
    except Exception as e:
        logger.error(f"❌ Erro ao enviar e-mail para {destinatario}: {e}")
        return False

def is_development():
    return os.getenv('FLASK_ENV', 'development') == 'development'