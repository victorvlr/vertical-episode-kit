# Kit de renderização de episódios verticais

A skill é pensada primeiro para o mercado **inglês**, mas funciona também em **português (pt-BR)**. O idioma sai do campo `lang` do briefing (ou é detectado automaticamente pelo texto). O README principal, em inglês, tem o schema completo, os tempos de render e os créditos.


O inglês continua sendo o mercado principal; o português (`pt-BR`) segue como idioma de primeira classe, junto com um registro maior (es, fr, de, it, ja, ko, zh-CN, hi, ar com legendas RTL, ru, tr, id). Regras de qualidade do personagem 2D e os portões `./bin/qa` estão documentados em inglês no `SKILL.md` e no `README.md`.

## Prévia

Exemplo de terror 3D em inglês, *Stay Inside — Ep. 1: The Second Shadow* (81 s, 1080×1920), gerado a partir de `examples/horror-en-ep1.yaml`. [Assistir ao MP4](https://github.com/victorvlr/vertical-episode-kit/releases/download/v0.1.0/horror-en-ep1.mp4) · [Release v0.1.0](https://github.com/victorvlr/vertical-episode-kit/releases/tag/v0.1.0)

<a href="https://github.com/victorvlr/vertical-episode-kit/releases/download/v0.1.0/horror-en-ep1.mp4"><img src="docs/preview-horror-en-ep1.png" width="270" alt="Miniatura da prévia de terror"></a>

## O que é

Uma skill open source (licença MIT) que transforma um briefing em YAML ou JSON num vídeo vertical **1080×1920 a 30 fps** — **2D para esporte e movimentação, 3D para terror** — com narração `edge-tts`, cortes amarrados às palavras, legendas, trilha sintetizada e tela final A/B no estilo TikTok.

## Idioma

| Campo | Valores | Padrão |
|---|---|---|
| `lang` | `en`, `pt-BR`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `zh-CN`, `hi`, `ar`, `ru`, `tr`, `id` | `en` se omitido; o texto também pode ser detectado automaticamente |
| `language` | os mesmos códigos (e `pt` como alias de `pt-BR`) | aceito como alias de `lang` |

Vozes padrão (com fallback se o edge-tts falhar):

* Inglês: `en-US-GuyNeural`, depois Christopher, depois Andrew
* Português: `pt-BR-AntonioNeural`, depois Francisca

Os textos da interface (incluindo “Comenta A ou B” / “Comment A or B”) ficam em `src/i18n.ts` e acompanham o `lang`.


## Estilo: 2D no esporte, 3D no terror

Vídeos de futebol, esporte e muita movimentação saem em **2D** (personagens vetoriais articulados, sem Three.js). O **3D** fica reservado para terror e nichos parecidos, de atmosfera.

O campo `style` pode ser `2d`, `3d` ou `auto` (padrão). No automático, a skill lê o `niche` e o texto do briefing: horror / terror / mistério / creepy → 3D; futebol / sports / action e todo o resto → 2D. Os exemplos de futebol (`examples/sample-briefing.yaml` e `sample-briefing.pt-BR.yaml`) caem em 2D; `examples/sample-horror.yaml` cai em 3D. Dá para forçar o renderer com `style: 2d` ou `style: 3d`.

O uniforme 2D é original (verde-água e mostarda), sem times, escudos ou jogadores reais. Legenda, tela A/B, idioma, narração e trilha são os mesmos nos dois renderers.

## Instalação

```bash
npm install
python3 -m venv .venv
.venv/bin/pip install edge-tts==7.3.1 numpy
```

Baixe à mão, no itch.io do Quaternius (CC0 1.0), os zips `UBC_Standard.zip` e `UAL1_Standard.zip`. Coloque-os em `./downloads/` e rode:

```bash
./scripts/fetch-assets.sh ./downloads
```

Não use personagens ou malhas com copyright. Só esses packs CC0 e cenários feitos com primitivas do Three.js.

## Uso

```bash
npm run smoke

# inglês (exemplo principal)
./bin/render-episode examples/sample-briefing.yaml

# português
./bin/render-episode examples/sample-briefing.pt-BR.yaml

# espanhol
./bin/render-episode examples/sample-briefing.es.yaml

# stills de QA
./bin/stills Episode 0.4 30 300 900

# briefing a partir de um item de tendência (plugin manual, offline)
./bin/from-trend --miner manual --id trend-001 --out briefings/trend-001.yaml
```

O MP4 vai para `render/<id>.mp4` (nunca para `out/`, `dist/` ou `build/`). Em máquina só com GL por software, o render já usa `--gl=swangle` e `--concurrency=6`. Um episódio de ~80 s leva cerca de 26–30 minutos num box de 8 vCPUs.

O briefing precisa de: `id`, `title`, `series`, `lang` (inglês por padrão; também pt-BR, espanhol e o restante do registro), `hook`, `caption`, `scenes` (com `env`, `at_word`, `action`) e `choice` (opções A/B e `at_word`). A voz pode ser omitida. Veja os exemplos em `examples/` e o schema em `README.md`.
