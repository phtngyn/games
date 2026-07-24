"""Shared streaming helpers for Wiktextract JSONL data."""

from __future__ import annotations

import json
import unicodedata
from collections.abc import Iterator
from pathlib import Path
from typing import Any


def normalize_word(word: str) -> str:
    """Normalize spelling while preserving meaningful Vietnamese diacritics."""
    return " ".join(unicodedata.normalize("NFC", word).split())


def word_key(word: str) -> str:
    return normalize_word(word).casefold()


def iter_json_objects(path: Path) -> Iterator[dict[str, Any]]:
    with path.open(encoding="utf-8") as input_file:
        for line_number, line in enumerate(input_file, start=1):
            if not line.strip():
                continue
            try:
                value: Any = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"Invalid JSON on {path}:{line_number}: {error}") from error
            if isinstance(value, dict):
                yield value


def iter_vietnamese_entries(path: Path) -> Iterator[dict[str, Any]]:
    return (entry for entry in iter_json_objects(path) if entry.get("lang_code") == "vi")
