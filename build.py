"""Gera o index.html do aplicativo a partir de src/app.html (o mesmo formulário do AVELL FORMS),
trocando as bibliotecas de CDN pelas cópias locais e ligando a parte de login / nuvem."""
from pathlib import Path
import time, subprocess
V = str(int(time.time()))
# versão do aplicativo: sobe sozinha a cada atualização enviada (nº de envios ao GitHub)
try: N = int(subprocess.check_output(['git', 'rev-list', '--count', 'HEAD'], cwd=Path(__file__).parent).strip()) + 1
except Exception: N = 1
IDX = 325 + N   # continua a numeração do AVELL FORMS (325 = V33.5), mesma regra: 10 versões por número
VERSAO = f'V{(IDX - 1) // 10 + 1}.{(IDX - 1) % 10 + 1}'   # muda a cada geração: força o navegador a baixar os arquivos novos
raiz = Path(__file__).parent
app = (raiz / "src" / "app.html").read_text(encoding="utf-8")
trocas = {
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>': '<script src="vendor/html2canvas.min.js"></script>',
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>': '<script src="vendor/jspdf.umd.min.js"></script>',
}
# não é mais um formulário: textos da tela falam em solicitação
trocas.update({
    'aria-label="Voltar para a seleção de formulários" data-tip="Voltar aos formulários"': 'aria-label="Voltar para a escolha da solicitação" data-tip="Voltar"',
})
import re
app = re.sub(r"<title>[^<]*</title>", "<title>AVELL FORMS</title>", app, count=1)
for a, b in trocas.items():
    assert app.count(a) == 1, a
    app = app.replace(a, b)
for a, b in {
    "ainda não foram preenchidos no formulário.": "ainda não foram preenchidos na solicitação.",
    "Complete o formulário para abrir o e-mail": "Complete a solicitação para abrir o e-mail",
    "Preencha todo o formulário para abrir o e-mail": "Preencha toda a solicitação para abrir o e-mail",
    "Preencha todo o formulário para copiar": "Preencha toda a solicitação para copiar",
    "Complete o formulário para copiar o texto do e-mail.": "Complete a solicitação para copiar o texto do e-mail.",
    "limpar todos os dados preenchidos no formulário?": "limpar todos os dados preenchidos na solicitação?",
    "LIMPAR TODO O FORMULÁRIO?": "LIMPAR TODA A SOLICITAÇÃO?",
}.items():
    app = app.replace(a, b)
html = ('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        f'<link rel="stylesheet" href="css/nuvem.css?v={V}">\n<link rel="icon" type="image/png" sizes="64x64" href="favicon.png?v={V}">\n<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png?v={V}">\n<link rel="apple-touch-icon" href="apple-touch-icon.png?v={V}">\n<meta name="theme-color" content="#2A2A2A">\n</head>\n<body style="margin:0">\n'
        + app +
        f'\n<script>window.AVELL_VERSAO = "{VERSAO}";</script>\n<script src="vendor/supabase.js"></script>\n<script src="config.js?v={V}"></script>\n<script src="js/nuvem.js?v={V}"></script>\n<link rel="stylesheet" href="css/lightning.css?v={V}">\n'
        '</body>\n</html>\n')
(raiz / "index.html").write_text(html, encoding="utf-8")
print("index.html gerado", VERSAO)
