"""Convert the scanned Vietnamese dictionary PDF into crossword entries."""

from __future__ import annotations

import json
import re
import subprocess
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "python" / "vn_dictionary.pdf"
OUTPUT = ROOT / "public" / "vn_dictionary.json"
TESSDATA = ROOT / "tmp" / "pdfs" / "tess"
PAGE_COUNT = 1501

POS = r"(?:đg\.|d\.|đ\.|t\.|p\.|c\.|tr\.|tht\.|id\.|chm\.)"
ENTRY = re.compile(
    rf"^\s*([\wÀ-ỹ]+(?:\s+[\wÀ-ỹ]+){{0,3}})\s+{POS}\s*(.*)$", re.IGNORECASE
)


def ocr_column(image: Image.Image) -> str:
    with tempfile.NamedTemporaryFile(suffix=".png") as source:
        image.save(source.name, format="PNG")
        result = subprocess.run(
            ["tesseract", source.name, "stdout", "-l", "vie", "--psm", "6"],
            env={**__import__("os").environ, "TESSDATA_PREFIX": str(TESSDATA)},
            check=True,
            capture_output=True,
            text=True,
        )
    return result.stdout


def parse_column(text: str) -> list[dict[str, str]]:
    entries: list[dict[str, str]] = []
    current: dict[str, str] | None = None
    for raw_line in text.splitlines():
        line = " ".join(raw_line.split())
        if not line:
            continue
        match = ENTRY.match(line)
        if match:
            if current:
                entries.append(current)
            current = {"word": match.group(1), "clue": match.group(2).strip()}
        elif current:
            current["clue"] = f"{current['clue']} {line}".strip()
    if current:
        entries.append(current)
    return entries


def process_page(page: int) -> list[dict[str, str]]:
    with tempfile.TemporaryDirectory() as directory:
        prefix = str(Path(directory) / "page")
        subprocess.run(
            ["pdftoppm", "-f", str(page), "-l", str(page), "-png", "-r", "300", "-singlefile", str(PDF), prefix],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        image = Image.open(f"{prefix}.png").convert("L")
        width, height = image.size
        image = ImageOps.autocontrast(image).filter(ImageFilter.SHARPEN)
        top = int(height * 0.065)
        bottom = int(height * 0.965)
        gap = int(width * 0.505)
        left = image.crop((int(width * 0.055), top, gap - 15, bottom))
        right = image.crop((gap + 15, top, int(width * 0.95), bottom))
        return parse_column(ocr_column(left)) + parse_column(ocr_column(right))


def clean(entries: list[dict[str, str]]) -> list[dict[str, str]]:
    output: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()
    for entry in entries:
        word = " ".join(entry["word"].split()).strip(".,:;-")
        clue = " ".join(entry["clue"].split()).strip()
        if not word or not clue or len(word) > 45 or len(clue) > 500:
            continue
        if not re.fullmatch(r"[\wÀ-ỹ]+(?:[ -][\wÀ-ỹ]+){0,3}", word, re.IGNORECASE):
            continue
        key = (word.casefold(), clue.casefold())
        if key in seen:
            continue
        seen.add(key)
        output.append({"word": word, "clue": clue})
    return output


def main() -> None:
    with ProcessPoolExecutor(max_workers=4) as pool:
        pages = pool.map(process_page, range(1, PAGE_COUNT + 1), chunksize=4)
        entries: list[dict[str, str]] = []
        for index, page_entries in enumerate(pages, 1):
            entries.extend(page_entries)
            if index % 25 == 0:
                print(f"processed {index}/{PAGE_COUNT}", flush=True)
    result = clean(entries)
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {len(result)} entries to {OUTPUT}")


if __name__ == "__main__":
    main()
