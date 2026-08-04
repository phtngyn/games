# Crossword dictionary tools

The deployed crossword dictionary is `public/vn_dictionary.json`, generated from the scanned
Vietnamese dictionary PDF with Vietnamese Tesseract OCR.

```sh
python ocr_vn_dictionary.py
```

The OCR script crops each page into two columns, runs Vietnamese Tesseract, and emits the same
`word`/`clue` shape consumed by the crossword game.
