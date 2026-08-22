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

The deployed crossword dictionary is generated from Vietnamese Wiktextract records and ranked
with `wordfreq`.

```sh
uv sync
uv run build_crossword_dictionary.py \
  --output ../public/dictionary.json \
  --report output/deployed-dictionary.report.json
```

The build:

- keeps Vietnamese entries with Zipf frequency 5 or greater;
- accepts crossword answers containing letters, spaces, and hyphens;
- keeps normalized answers between 4 and 12 letters and at most three words;
- removes unsupported parts of speech and obsolete or dialect entries;
- consolidates duplicate spellings and chooses the strongest usable clue;
- emits frequency, clue-quality, and tier metadata for runtime puzzle ranking.

`raw-wiktextract-data.jsonl` and generated reports are local build inputs/outputs and are ignored by
Git. The generated `public/dictionary.json` is the deployed artifact.
