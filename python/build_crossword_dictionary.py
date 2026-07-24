"""Build a clean, frequency-filtered crossword dictionary from Wiktextract JSONL."""

from __future__ import annotations

import argparse
import json
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from wordfreq import zipf_frequency

from wiktextract import iter_vietnamese_entries, normalize_word

PROJECT_DIR = Path(__file__).resolve().parent
ALLOWED_POS = {
    "adj",
    "adv",
    "conj",
    "det",
    "intj",
    "noun",
    "num",
    "particle",
    "phrase",
    "prep",
    "pron",
    "verb",
}
POS_SCORE = {
    "noun": 18,
    "verb": 16,
    "adj": 14,
    "adv": 10,
    "phrase": 10,
    "intj": 6,
    "num": 4,
    "pron": 2,
    "prep": 1,
    "conj": 0,
    "det": 0,
    "particle": 0,
}
STALE_TAGS = {"archaic", "dated", "dialectal", "historical", "obsolete"}
STALE_CATEGORY_MARKERS = ("từ cổ", "từ cũ", "từ lỗi thời", "phương ngữ")
WORD_PATTERN = re.compile(r"^[^\W\d_]+(?:[ -][^\W\d_]+)*$", re.UNICODE)
CIRCULAR_CLUE_PATTERN = re.compile(r"^(?:như|xem)\s+", re.IGNORECASE)
DICTIONARY_LABEL_PATTERN = re.compile(
    r"^(?:(?:d|dt|đ|đg|đgt|đt|t|tt|tr|trgt|tht)\.?\s+|(?:\d+|[IVX]+)[.)]?\s+)",
    re.IGNORECASE,
)


@dataclass
class Candidate:
    word: str
    zipf: float
    clues: dict[str, int] = field(default_factory=dict)


def normalized_answer_length(word: str) -> int:
    decomposed = unicodedata.normalize("NFD", word.replace("đ", "d").replace("Đ", "D"))
    return sum(character.isascii() and character.isalpha() for character in decomposed)


def is_stale(value: dict[str, Any]) -> bool:
    tags = value.get("tags", [])
    if isinstance(tags, list) and STALE_TAGS.intersection(tags):
        return True
    categories = value.get("categories", [])
    return isinstance(categories, list) and any(
        marker in category.casefold()
        for category in categories
        if isinstance(category, str)
        for marker in STALE_CATEGORY_MARKERS
    )


def clean_gloss(gloss: str) -> str:
    clue = " ".join(unicodedata.normalize("NFC", gloss).strip(" .;:-").split())
    while True:
        cleaned = DICTIONARY_LABEL_PATTERN.sub("", clue, count=1)
        if cleaned == clue:
            break
        clue = cleaned
    return clue


def clue_quality(word: str, clue: str, pos: str, has_examples: bool) -> int:
    if CIRCULAR_CLUE_PATTERN.match(clue):
        return 0
    normalized_word = re.escape(normalize_word(word).casefold()).replace(r"\ ", r"\s+")
    if re.search(rf"(?<!\w){normalized_word}(?!\w)", normalize_word(clue).casefold()):
        return 0

    score = 70 + POS_SCORE.get(pos, 0)
    if 25 <= len(clue) <= 100:
        score += 12
    elif len(clue) < 15:
        score -= 12
    else:
        score -= min(abs(len(clue) - 60) // 10, 10)
    if has_examples:
        score += 5
    if "..." in clue:
        score -= 4
    if clue.count("(") + clue.count(")") > 2:
        score -= 4
    return max(0, min(score, 100))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--input",
        type=Path,
        default=PROJECT_DIR / "raw-wiktextract-data.jsonl",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=PROJECT_DIR / "output" / "wiktextract-crossword-zipf-5.json",
    )
    parser.add_argument("--report", type=Path)
    parser.add_argument("--minimum-zipf", type=float, default=5.0)
    return parser.parse_args()


def rejection_reason(entry: dict[str, Any], word: str, frequency: float, minimum: float) -> str | None:
    if frequency < minimum:
        return "below_minimum_zipf"
    if entry.get("pos") not in ALLOWED_POS:
        return "part_of_speech"
    if is_stale(entry):
        return "stale_entry"
    if not WORD_PATTERN.fullmatch(word):
        return "spelling"
    if len(word.replace("-", " ").split()) > 3:
        return "more_than_three_words"
    if not 4 <= normalized_answer_length(word) <= 12:
        return "answer_length"
    return None


def scored_clues(entry: dict[str, Any], word: str) -> list[tuple[str, int]]:
    output: list[tuple[str, int]] = []
    senses = entry.get("senses", [])
    if not isinstance(senses, list):
        return output

    for sense in senses:
        if not isinstance(sense, dict) or is_stale(sense):
            continue
        glosses = sense.get("glosses", [])
        if not isinstance(glosses, list):
            continue
        for gloss in glosses:
            if not isinstance(gloss, str):
                continue
            clue = clean_gloss(gloss)
            if (
                not clue
                or len(clue) > 150
                or any(marker in clue.casefold() for marker in STALE_CATEGORY_MARKERS)
            ):
                continue
            output.append(
                (
                    clue,
                    clue_quality(word, clue, entry["pos"], bool(sense.get("examples"))),
                )
            )
    return output


def collect_candidates(
    path: Path,
    minimum_frequency: float,
) -> tuple[dict[str, Candidate], Counter[str], dict[int, set[str]]]:
    candidates: dict[str, Candidate] = {}
    rejected: Counter[str] = Counter()
    threshold_counts = {threshold: set() for threshold in (5, 6, 7)}

    for entry in iter_vietnamese_entries(path):
        word_value = entry.get("word")
        if not isinstance(word_value, str):
            rejected["missing_word"] += 1
            continue
        word = normalize_word(word_value)
        frequency = zipf_frequency(word, "vi")
        key = word.casefold()

        for threshold, words in threshold_counts.items():
            if frequency >= threshold:
                words.add(key)

        if reason := rejection_reason(entry, word, frequency, minimum_frequency):
            rejected[reason] += 1
            continue
        clues = scored_clues(entry, word)
        if not clues:
            rejected["no_usable_clue"] += 1
            continue

        candidate = candidates.setdefault(key, Candidate(word=word, zipf=frequency))
        for clue, quality in clues:
            candidate.clues[clue] = max(candidate.clues.get(clue, 0), quality)

    return candidates, rejected, threshold_counts


def build_dictionary(
    candidates: dict[str, Candidate],
    rejected: Counter[str],
) -> list[dict[str, Any]]:
    dictionary: list[dict[str, Any]] = []

    for candidate in candidates.values():
        clue, quality = max(
            candidate.clues.items(),
            key=lambda item: (item[1], -abs(len(item[0]) - 60), -len(item[0])),
        )
        if quality < 55:
            rejected["low_clue_quality"] += 1
            continue
        dictionary.append(
            {
                "word": candidate.word,
                "clue": clue,
                "frequency": candidate.zipf,
                "quality": quality,
                "tier": "core" if quality >= 85 else "extended",
            }
        )
    dictionary.sort(
        key=lambda entry: (-entry["quality"], -entry["frequency"], entry["word"].casefold())
    )
    return dictionary


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    args = parse_args()
    candidates, rejected, threshold_counts = collect_candidates(args.input, args.minimum_zipf)
    dictionary = build_dictionary(candidates, rejected)
    write_json(args.output, dictionary)

    report: dict[str, Any] = {
        "raw_unique_words_by_zipf_threshold": {
            f"zipf_at_least_{threshold}": len(words)
            for threshold, words in threshold_counts.items()
        },
        "clean_entries_by_zipf_threshold": {
            f"zipf_at_least_{threshold}": sum(
                entry["frequency"] >= threshold for entry in dictionary
            )
            for threshold in (5, 6, 7)
        },
        "minimum_zipf": args.minimum_zipf,
        "clean_crossword_entries": len(dictionary),
        "rejected_records": dict(rejected.most_common()),
        "output": str(args.output.resolve()),
    }
    report_path = args.report or args.output.with_suffix(".report.json")
    write_json(report_path, report)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
