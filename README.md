# PEEPI · Dashboard de Indicadores Eletroenergéticos do Piauí

Painel analítico do **Planejamento Eletroenergético do Estado do Piauí (PEEPI)**, coordenado pela **SEPLAN-PI / SUMER** com cooperação técnica do **PNUD (Projeto BRA/19/003)** e governança do **GT Interinstitucional (Decreto Estadual nº 24.520/2026)**.

Dashboard publicado: <https://sumer-seplan.github.io/PEEPI_dashboard/>

## Objetivo

Reunir, em ambiente interativo para gestores públicos, pesquisadores, agentes do setor elétrico e sociedade, os indicadores, séries históricas, projeções e resultados territoriais dos **Cadernos Técnicos do PEEPI**, com recortes pelos **224 municípios** e pelos **12 Territórios de Desenvolvimento** do Piauí (ano-base **BDGD 2025**).

## Estrutura do projeto

```text
PEEPI_dashboard/
├── .github/workflows/pages.yml  publicação automática no GitHub Pages
├── assets/                      identidade visual institucional (SEPLAN-PI)
├── bibliotecas/                 Plotly.js local
├── dados/
│   └── caderno_3/               bases JSON e GeoJSON publicadas do Caderno 3
├── js/
│   └── painel.js                lógica analítica, mapas, gráficos e filtros do Caderno 3
├── recursos/                    ícones e logotipos complementares
├── app.js                       navegação entre os módulos da barra lateral
├── index.html                   estrutura principal com barra institucional e navegação
└── style.css                    estilos do painel e adaptação visual SEPLAN-PI
```

## Módulos do Dashboard (Cadernos 01 a 05)

1. **01 · Diagnóstico** *(em integração)*: linha de base da infraestrutura elétrica — geração centralizada (`7.168,8 MW`) e distribuída (`806,0 MW`), extensão de rede AT/MT/BT (`126.335 km`), `101` subestações, `318` alimentadores, consumo municipal (`4.905,9 GWh`) e qualidade do fornecimento (DEC/FEC e tensão).
2. **02 · Cenários 2035** *(em integração)*: projeções de demanda até 2035, necessidades de reforço por subestação e município (MVA), lacunas de investimento (CAPEX) e integração com obras do PDD 2026–2035.
3. **03 · Social · IVEL** *(ativo)*:
   - **Visão geral:** população (Censo 2022), unidades consumidoras residenciais totais e de baixa renda, acesso à energia elétrica (Brasil, Nordeste e Piauí), disponibilidade parcial/irregular e domicílios sem equipamentos eletrônicos.
   - **Qualidade:** indicador de continuidade (DEC/FEC), mapa coroplético municipal com seleção e ranking estadual.
   - **Inclusão tarifária:** beneficiários da Tarifa Social (TSEE), famílias elegíveis ainda não beneficiadas, cobertura estimada, dependência tarifária, séries históricas (2023–2025) e ranking municipal.
   - **IVEL:** Índice de Vulnerabilidade Elétrica (2025) com radar tridimensional (Qualidade, Renda, Dependência), modo de comparação entre até 3 municípios, mapa municipal com camada de Territórios de Desenvolvimento e ranking da faixa muito alta.
   - **Aptidão e IVEL:** cruzamento entre a matriz de aptidão do Caderno 5 (`AG-A`, `AG-P`, `DC`, `H₂`, `IG-I`, `IG-II`) e o IVEL por território e município.
4. **04 · Ambiental** *(em integração)*: condicionantes ambientais e territoriais (triagem R1–R4), unidades de conservação, APPs, recursos hídricos, estresse hídrico, terras indígenas, quilombolas e biomas Caatinga e Cerrado.
5. **05 · Aptidão C5** *(em integração)*: resultados da modelagem multicritério AHP em grade de 1 km (`254.131` células) para os vetores estratégicos.

## Executar localmente

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Depois, acesse `http://127.0.0.1:8765` no navegador.

## Publicação no GitHub Pages

A publicação usa o workflow `.github/workflows/pages.yml`, que publica a raiz do repositório na branch `main` no GitHub Pages.

## Ecossistema PEEPI

- **Portal de Entrada:** `PEEPI_site`
- **Mapa Eletroenergético Interativo (WebGIS):** [acessar mapa](https://magnificent-fox-2c384a.netlify.app/)
- **Dashboard:** [sumer-seplan.github.io/PEEPI_dashboard](https://sumer-seplan.github.io/PEEPI_dashboard/)
