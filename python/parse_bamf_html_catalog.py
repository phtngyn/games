"""Extract the official 460-question HTML catalog without answer keys."""

from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import urlopen

from bs4 import BeautifulSoup


STATES = [
    "baden-wuerttemberg", "bayern", "berlin", "brandenburg", "bremen",
    "hamburg", "hessen", "mecklenburg-vorpommern", "niedersachsen",
    "nordrhein-westfalen", "rheinland-pfalz", "saarland", "sachsen",
    "sachsen-anhalt", "schleswig-holstein", "thueringen",
]
BASE_URL = "https://www.gesetze-im-internet.de/einbtestv/anlage_1.html"


def text_without_children(element) -> str:
    clone = BeautifulSoup(str(element), "html.parser")
    for child in clone.select("dl, img"):
        child.decompose()
    return " ".join(clone.get_text(" ", strip=True).split())


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("html", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    soup = BeautifulSoup(args.html.read_text(encoding="cp1252"), "html.parser")
    questions: list[dict] = []
    for question_dl in soup.select(".jnhtml dl"):
        number_node = question_dl.find("dt", recursive=False)
        answer_node = question_dl.find("dd", recursive=False)
        if not number_node or not answer_node or not number_node.get_text(strip=True).rstrip(".").isdigit():
            continue
        prompt_div = answer_node.find("div", recursive=False)
        if not prompt_div:
            continue
        answers = []
        for answer_dl in prompt_div.find_all("dl", recursive=False):
            answers.extend(
                " ".join(answer.get_text(" ", strip=True).split())
                for answer in answer_dl.find_all("dd", recursive=False)
            )
        for answer_dt in prompt_div.find_all("dt", recursive=False):
            answer = answer_dt.find_next_sibling("dd")
            if answer:
                answers.append(" ".join(answer.get_text(" ", strip=True).split()))
        prompt = text_without_children(prompt_div)
        images = []
        for image in prompt_div.find_all("img"):
            image_url = urljoin(BASE_URL, image.get("src", ""))
            if not image_url:
                continue
            image_bytes = urlopen(image_url, timeout=30).read()
            mime = "image/jpeg" if image_url.lower().endswith((".jpg", ".jpeg")) else "image/png"
            images.append({"url": image_url, "data_uri": f"data:{mime};base64,{base64.b64encode(image_bytes).decode('ascii')}"})
        number = len(questions) + 1
        state = None if number <= 300 else STATES[(number - 301) // 10]
        questions.append({
            "id": number,
            "question": prompt,
            "answers": answers,
            **({"bundesland": state} if state else {}),
            **({"images": images} if images else {}),
        })

    if len(questions) != 460:
        raise RuntimeError(f"Expected 460 questions, found {len(questions)}")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n")
    print(f"Saved {len(questions)} questions without answer keys to {args.output}")


if __name__ == "__main__":
    main()
