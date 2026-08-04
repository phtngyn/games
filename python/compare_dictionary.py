"""Filter Vietnamese Wiktextract entries and compare them with the crossword dictionary."""

from __future__ import annotations

import argparse
import json
from collections.abc import Iterable
from pathlib import Path
from statistics import fmean, median
from typing import Any

from wordfreq import zipf_frequency

from wiktextract import iter_json_objects, word_key

PROJECT_DIR = Path(__file__).resolve().parent
REPOSITORY_DIR = PROJECT_DIR.parent


def load_crossword_words(path: Path) -> dict[str, str]:
    with path.open(encoding="utf-8") as file:
        entries: Any = json.load(file)

    if not isinstance(entries, list):
        raise ValueError(f"{path} must contain a JSON array")

    words: dict[str, str] = {}
    for index, entry in enumerate(entries):
        if not isinstance(entry, dict) or not isinstance(entry.get("word"), str):
            raise ValueError(f"{path} entry {index} has no string 'word'")
        word = entry["word"].strip()
        words.setdefault(word_key(word), word)
    return words


def filter_vietnamese_entries(
    source: Path,
    destination: Path,
) -> tuple[dict[str, str], int, int]:
    words: dict[str, str] = {}
    total_entries = 0
    vietnamese_entries = 0

    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("w", encoding="utf-8") as output_file:
        for entry in iter_json_objects(source):
            total_entries += 1
            if entry.get("lang_code") != "vi":
                continue

            word = entry.get("word")
            if not isinstance(word, str) or not word.strip():
                continue

            vietnamese_entries += 1
            clean_word = word.strip()
            words.setdefault(word_key(clean_word), clean_word)
            json.dump(entry, output_file, ensure_ascii=False, separators=(",", ":"))
            output_file.write("\n")

    return words, total_entries, vietnamese_entries


def write_words(path: Path, words: Iterable[str]) -> None:
    path.write_text("".join(f"{word}\n" for word in sorted(words)), encoding="utf-8")


def percentage(part: int, whole: int) -> float:
    return round(part / whole * 100, 2) if whole else 0.0


def frequency_summary(words: Iterable[str]) -> dict[str, float | int]:
    frequencies = [zipf_frequency(word, "vi") for word in words]
    return {
        "word_count": len(frequencies),
        "mean_zipf_frequency": round(fmean(frequencies), 3) if frequencies else 0.0,
        "median_zipf_frequency": round(median(frequencies), 3) if frequencies else 0.0,
        "recognized_percent": percentage(
            sum(frequency > 0 for frequency in frequencies), len(frequencies)
        ),
        "zipf_at_least_3_percent": percentage(
            sum(frequency >= 3 for frequency in frequencies), len(frequencies)
        ),
        "zipf_at_least_4_percent": percentage(
            sum(frequency >= 4 for frequency in frequencies), len(frequencies)
        ),
        "zipf_at_least_5_percent": percentage(
            sum(frequency >= 5 for frequency in frequencies), len(frequencies)
        ),
    }


def write_ranked_words(path: Path, words: Iterable[str]) -> None:
    ranked = sorted(
        ((zipf_frequency(word, "vi"), word) for word in words),
        key=lambda item: (-item[0], item[1]),
    )
    path.write_text(
        "".join(f"{frequency:.2f}\t{word}\n" for frequency, word in ranked),
        encoding="utf-8",
    )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--wiktextract",
        type=Path,
        default=PROJECT_DIR / "raw-wiktextract-data.jsonl",
    )
    parser.add_argument(
        "--dictionary",
        type=Path,
        default=REPOSITORY_DIR / "public" / "vn_dictionary.json",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=PROJECT_DIR / "output",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    output_dir: Path = args.output_dir
    output_dir.mkdir(parents=True, exist_ok=True)

    crossword_words = load_crossword_words(args.dictionary)
    wiktextract_words, total_entries, vietnamese_entries = filter_vietnamese_entries(
        args.wiktextract,
        output_dir / "vietnamese.jsonl",
    )

    crossword_keys = crossword_words.keys()
    wiktextract_keys = wiktextract_words.keys()
    overlap = crossword_keys & wiktextract_keys
    crossword_only = crossword_keys - wiktextract_keys
    wiktextract_only = wiktextract_keys - crossword_keys

    write_words(output_dir / "overlap.txt", (crossword_words[key] for key in overlap))
    write_words(
        output_dir / "crossword-only.txt",
        (crossword_words[key] for key in crossword_only),
    )
    write_words(
        output_dir / "wiktextract-only.txt",
        (wiktextract_words[key] for key in wiktextract_only),
    )
    write_ranked_words(
        output_dir / "crossword-only-by-frequency.tsv",
        (crossword_words[key] for key in crossword_only),
    )
    write_ranked_words(
        output_dir / "wiktextract-only-by-frequency.tsv",
        (wiktextract_words[key] for key in wiktextract_only),
    )

    report = {
        "wiktextract_entries_total": total_entries,
        "wiktextract_vietnamese_entries": vietnamese_entries,
        "wiktextract_vietnamese_unique_words": len(wiktextract_words),
        "crossword_unique_words": len(crossword_words),
        "overlap_unique_words": len(overlap),
        "crossword_words_in_wiktextract_percent": percentage(
            len(overlap), len(crossword_words)
        ),
        "wiktextract_words_in_crossword_percent": percentage(
            len(overlap), len(wiktextract_words)
        ),
        "crossword_only_unique_words": len(crossword_only),
        "wiktextract_only_unique_words": len(wiktextract_only),
        "wordfreq": {
            "crossword_all": frequency_summary(crossword_words.values()),
            "wiktextract_all": frequency_summary(wiktextract_words.values()),
            "crossword_only": frequency_summary(
                crossword_words[key] for key in crossword_only
            ),
            "wiktextract_only": frequency_summary(
                wiktextract_words[key] for key in wiktextract_only
            ),
        },
    }
    report_path = output_dir / "report.json"
    report_path.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(report, ensure_ascii=False, indent=2))
    print(f"\nDetailed output: {output_dir.resolve()}")


if __name__ == "__main__":
    main()
