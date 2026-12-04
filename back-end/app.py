# app.py - COMPLETO E CORRIGIDO
from flask import Flask, send_from_directory, jsonify
from flask_cors import CORS
import os
import sys
from dotenv import load_dotenv

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
load_dotenv()

from config import get_config
from security import add_security_headers, configurar_sessao_segura, is_development, gerar_csrf_token

from blueprints import (
    auth_bp, admin_bp, doacoes_bp, doacoes_financeiras_bp,
    ong_bp, doador_bp, public_bp, comunicacoes_bp, chat_bp,
    suporte_bp, feedback_bp, carteira_bp, ajuda_bp, usuario_bp
)

from middleware.rate_limiter import RateLimiterMiddleware
from database.repositories import init_admin

config = get_config()
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEMPLATES_DIR = os.path.join(BASE_DIR, '..', 'templates')

app = Flask(__name__, static_folder=TEMPLATES_DIR, static_url_path='')
app.config['SECRET_KEY'] = config.SECRET_KEY
app.config['JWT_SECRET_KEY'] = config.JWT_SECRET_KEY
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = config.JWT_ACCESS_TOKEN_EXPIRES
app.config['DEBUG'] = config.DEBUG
app.config['PORT'] = config.PORT
app.config['HOST'] = config.HOST
app.config['GOOGLE_MAPS_API_KEY'] = config.GOOGLE_MAPS_API_KEY

configurar_sessao_segura(app)
CORS(app, origins=['http://localhost:5000', 'http://127.0.0.1:5000', 'https://doa-b988.onrender.com'])

app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(admin_bp, url_prefix='/api/admin')
app.register_blueprint(doacoes_bp, url_prefix='/api/doacoes')
app.register_blueprint(doacoes_financeiras_bp, url_prefix='/api/doacoes/financeiras')
app.register_blueprint(ong_bp, url_prefix='/api/ongs')
app.register_blueprint(doador_bp, url_prefix='/api/doador')
app.register_blueprint(public_bp, url_prefix='/api')
app.register_blueprint(comunicacoes_bp, url_prefix='/api/comunicacoes')
app.register_blueprint(chat_bp, url_prefix='/api/chat')
app.register_blueprint(suporte_bp, url_prefix='/api/suporte')
app.register_blueprint(feedback_bp, url_prefix='/api/feedback')
app.register_blueprint(carteira_bp, url_prefix='/api/carteira')
app.register_blueprint(ajuda_bp, url_prefix='/api/ajuda')
app.register_blueprint(usuario_bp, url_prefix='/api/usuario')

RateLimiterMiddleware(app)

@app.route('/')
def index():
    return send_from_directory(TEMPLATES_DIR, 'index.html')

@app.route('/sobre')
def sobre():
    return send_from_directory(TEMPLATES_DIR, 'sobre.html')

@app.route('/<path:filename>')
def serve_static(filename):
    if filename.startswith('api/'):
        return jsonify({'error': 'Rota não encontrada'}), 404
    if filename.startswith('javascript.js/'):
        filepath = filename.replace('javascript.js/', '')
        return send_from_directory(os.path.join(TEMPLATES_DIR, 'javascript.js'), filepath)
    if filename.startswith('estilos.css/'):
        filepath = filename.replace('estilos.css/', '')
        return send_from_directory(os.path.join(TEMPLATES_DIR, 'estilos.css'), filepath)
    filepath = os.path.join(TEMPLATES_DIR, filename)
    if os.path.exists(filepath) and os.path.isfile(filepath):
        return send_from_directory(TEMPLATES_DIR, filename)
    if filename.endswith('.html'):
        return send_from_directory(TEMPLATES_DIR, filename)
    try:
        return send_from_directory(TEMPLATES_DIR, filename)
    except:
        return send_from_directory(TEMPLATES_DIR, 'index.html')

@app.route('/api/config/csrf-token', methods=['GET'])
def get_csrf_token():
    token = gerar_csrf_token()
    return jsonify({'csrf_token': token}), 200

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'ok', 'message': 'Servidor Doa+ está rodando'}), 200

@app.route('/webhook/mercadopago', methods=['POST', 'GET'])
def webhook_mercadopago():
    from blueprints.doacoes_financeiras import processar_webhook
    return processar_webhook()

@app.after_request
def add_security_headers_to_response(response):
    return add_security_headers(response)

if __name__ == '__main__':
    init_admin()
    port = int(os.environ.get('PORT', 5000))
    debug_mode = is_development()
    print("\n" + "="*70)
    print("🚀 Servidor Doa+ iniciado!")
    print(f"📍 Acesse: http://127.0.0.1:{port}")
    print(f"🔧 Modo: {'DESENVOLVIMENTO' if debug_mode else 'PRODUÇÃO'}")
    print("="*70 + "\n")
    app.run(host='0.0.0.0', port=port, debug=debug_mode)