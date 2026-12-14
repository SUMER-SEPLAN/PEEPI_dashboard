# Dashboard PEEPI — Caderno 3

Esse projeto é referente ao dashboard do Caderno 3 do PEEPI (Componente Social).

Dashboard publicado: <https://sumer-seplan.github.io/PEEPI_dashboard/>

## Organização

```text
dashboard_caderno_3/
├── codigo/          rotinas Python
├── configuracao/    fontes e descrição dos indicadores
├── dados/
│   ├── origem/      cópias selecionadas do Caderno 3
│   └── preparados/  tabelas próprias do dashboard
├── site/            arquivos utilizados pelo navegador
├── testes/          verificações essenciais consolidadas
├── .venv/           ambiente virtual local
├── executar.py      comando principal
└── requirements.txt dependências Python
```

## Preparação do ambiente

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

## Abrir o dashboard

```powershell
.\.venv\Scripts\python.exe -m http.server 8765 --bind 127.0.0.1 --directory site
```

Depois, acesse `http://127.0.0.1:8765` no navegador. 

## Publicação no GitHub Pages

A publicação usa o workflow `.github/workflows/pages.yml`. Cada envio para a
branch `main` publica somente o conteúdo da pasta `site` no GitHub Pages.

As fontes importadas, as bases de trabalho e os controles internos em `dados/`
permanecem fora do Git. Os JSON e GeoJSON efetivamente publicáveis ficam em
`site/dados`.
