# Crossword dictionary tools

## BAMF trivia import

Parse the official HTML catalog into the single trivia dataset:

```sh
uv run python parse_bamf_html_catalog.py catalog.html \
  --output ../public/games/trivia/leben-in-deutschland-catalog.json
```

The dataset contains all 460 official questions and answer choices. Correct answers
are intentionally absent until they are validated separately against the interactive
catalog. Question images are embedded as base64 data URIs only when needed; general
questions omit the optional `bundesland` field.

The deployed crossword dictionary is `public/vn_dictionary.json`, generated from the scanned
Vietnamese dictionary PDF with Vietnamese Tesseract OCR.

```sh
python ocr_vn_dictionary.py
```

The OCR script crops each page into two columns, runs Vietnamese Tesseract, and emits the same
`word`/`clue` shape consumed by the crossword game.
