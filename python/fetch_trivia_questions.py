"""Fetch every available verified question from the Open Trivia Database."""

from __future__ import annotations

import argparse
import json
import time
from html import unescape
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen


BASE_URL = "https://opentdb.com"
USER_AGENT = "games-project trivia importer/1.0"


def get_json(path: str, params: dict[str, object] | None = None) -> dict:
    query = f"?{urlencode(params)}" if params else ""
    request = Request(f"{BASE_URL}{path}{query}", headers={"User-Agent": USER_AGENT})
    with urlopen(request, timeout=30) as response:
        return json.load(response)


def normalized_question(raw: dict) -> dict:
    return {
        "category": unescape(raw["category"]),
        "type": raw["type"],
        "difficulty": raw["difficulty"],
        "question": unescape(raw["question"]),
        "correct_answer": unescape(raw["correct_answer"]),
        "incorrect_answers": [unescape(answer) for answer in raw["incorrect_answers"]],
    }


def save(output: Path, questions: list[dict]) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(f"{output.suffix}.tmp")
    temporary.write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(output)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("output/trivia-questions.json"))
    parser.add_argument("--delay", type=float, default=5.1)
    args = parser.parse_args()

    categories = get_json("/api_category.php")["trivia_categories"]
    token_response = get_json("/api_token.php", {"command": "request"})
    if token_response["response_code"] != 0:
        raise RuntimeError(f"Could not obtain session token: {token_response}")
    token = token_response["token"]

    questions: list[dict] = []
    requests = 0

    for category in categories:
        category_id = category["id"]
        category_name = category["name"]
        count_payload = get_json("/api_count.php", {"category": category_id})
        # Category counts describe the approved questions exposed by /api.php.
        verified_count = count_payload["category_question_count"]["total_question_count"]
        fetched_for_category = 0
        while fetched_for_category < verified_count:
            if requests:
                time.sleep(args.delay)
            amount = min(50, verified_count - fetched_for_category)
            payload = get_json(
                "/api.php", {"amount": amount, "category": category_id, "token": token}
            )
            requests += 1
            code = payload["response_code"]
            if code == 5:
                time.sleep(max(args.delay, 5.1))
                continue
            if code == 4:
                raise RuntimeError(
                    f"Token exhausted early for {category_name}: "
                    f"fetched {fetched_for_category} of {verified_count}"
                )
            if code != 0:
                raise RuntimeError(f"API response {code} for {category_name}: {payload}")

            for raw in payload["results"]:
                question = normalized_question(raw)
                questions.append(question)
                fetched_for_category += 1
            save(args.output, questions)
            print(
                f"{category_name}: {fetched_for_category} | total: {len(questions)}",
                flush=True,
            )

        print(
            f"{category_name}: complete ({fetched_for_category}/{verified_count})",
            flush=True,
        )

    save(args.output, questions)
    unique_count = len(
        {
            (question["question"].casefold(), question["correct_answer"].casefold())
            for question in questions
        }
    )
    print(
        f"Saved {len(questions)} verified records ({unique_count} unique) to {args.output}",
        flush=True,
    )


if __name__ == "__main__":
    main()
