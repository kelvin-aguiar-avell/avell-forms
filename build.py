"""Gera o index.html do aplicativo a partir de src/app.html (o mesmo formulário do AVELL FORMS),
trocando as bibliotecas de CDN pelas cópias locais e ligando a parte de login / nuvem."""
from pathlib import Path
raiz = Path(__file__).parent
app = (raiz / "src" / "app.html").read_text(encoding="utf-8")
trocas = {
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>': '<script src="vendor/html2canvas.min.js"></script>',
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>': '<script src="vendor/jspdf.umd.min.js"></script>',
}
for a, b in trocas.items():
    assert app.count(a) == 1, a
    app = app.replace(a, b)
html = ('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        '<link rel="stylesheet" href="css/nuvem.css">\n</head>\n<body style="margin:0">\n'
        + app +
        '\n<script src="vendor/supabase.js"></script>\n<script src="config.js"></script>\n<script src="js/nuvem.js"></script>\n'
        '</body>\n</html>\n')
(raiz / "index.html").write_text(html, encoding="utf-8")
print("index.html gerado")
