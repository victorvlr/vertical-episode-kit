# Kit de renderização de episódios verticais

Resumo em português de como usar. O README principal (`README.md`) está em inglês e tem o schema completo, tempos de render e créditos.

## O que é

Uma skill open source (licença MIT) que transforma um briefing em YAML ou JSON num vídeo vertical **1080×1920 a 30 fps**, com narração `edge-tts`, cortes amarrados às palavras, legendas, trilha sintetizada e tela final A/B.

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
# sempre primeiro (testes + typecheck; still se os assets existirem)
npm run smoke

# renderiza o exemplo (o MP4 vai para render/<id>.mp4, nunca para out/, dist/ ou build/)
./bin/render-episode examples/sample-briefing.yaml

# stills de QA
./bin/stills Episode 0.4 30 300 900

# briefing a partir de um item de tendência (plugin manual, offline)
./bin/from-trend --miner manual --id trend-001 --out briefings/trend-001.yaml
```

Em máquina só com GL por software, o render já usa `--gl=swangle` e `--concurrency=6`. Um episódio de ~80 s leva cerca de 26–30 minutos num box de 8 vCPUs.

O briefing precisa de: `id`, `title`, `series`, `language` (`pt` ou `en`), `voice`, `hook`, `caption`, `scenes` (com `env`, `at_word`, `action`) e `choice` (opções A/B e `at_word`). Veja o exemplo em `examples/sample-briefing.yaml` e o schema em `README.md`.
