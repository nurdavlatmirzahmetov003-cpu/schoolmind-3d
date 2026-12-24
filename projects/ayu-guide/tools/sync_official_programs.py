"""Snapshot bachelor's program cards from the official AYU catalog."""

import json
import pathlib
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

SOURCE = "https://ayu.edu.kz/kz/programlar/"
DEST = pathlib.Path(__file__).resolve().parents[1] / "app/src/main/assets/programs.json"


def detail(url):
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    page = BeautifulSoup(response.text, "html.parser")
    top = page.select_one(".course-single-top")
    description = top.find("p").get_text(" ", strip=True) if top and top.find("p") else ""
    sections = {}
    for tab in page.select(".course-tab a[href^='#']"):
        pane = page.select_one(tab.get("href"))
        if pane:
            content = pane.select_one(".ck-content")
            if content:
                sections[tab.get_text(" ", strip=True)] = content.get_text(" ", strip=True)
    return {
        "description": description,
        "outcomes": sections.get("Бағдарлама нәтижелері", ""),
        "admission": sections.get("Қабылдау шарттары", ""),
        "careers": sections.get("Кәсіби қызмет саласы", ""),
    }

response = requests.get(SOURCE, timeout=30)
response.raise_for_status()
soup = BeautifulSoup(response.text, "html.parser")
items = {}
for content in soup.select("div.content"):
    level = content.select_one(".course-level")
    link = content.select_one("h6 a[href]")
    faculty = content.select_one(".course-price")
    if not level or not link or not faculty or "Бакалавриат" not in level.get_text(" ", strip=True):
        continue
    title = link.get_text(" ", strip=True)
    match = re.search(r"\((6[BВ]\d{5})\)\s*$", title, re.I)
    if not match:
        continue
    code = match.group(1).replace("В", "B").upper()
    name = title[: match.start()].strip()
    url = urljoin(SOURCE, link["href"])
    items[code] = {
        "code": code,
        "name": name,
        "faculty": faculty.get_text(" ", strip=True),
        "sourceUrl": url,
        "catalogUrl": SOURCE,
    }

if len(items) < 50:
    raise RuntimeError(f"Only {len(items)} programs parsed; catalog structure may have changed")
with ThreadPoolExecutor(max_workers=4) as pool:
    jobs = {pool.submit(detail, item["sourceUrl"]): item for item in items.values()}
    for job in as_completed(jobs):
        item = jobs[job]
        try:
            item.update(job.result())
        except Exception as exc:
            print(f"Could not load details for {item['code']}: {exc}")
DEST.parent.mkdir(parents=True, exist_ok=True)
DEST.write_text(json.dumps(sorted(items.values(), key=lambda x: x["code"]), ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Saved {len(items)} official bachelor's programs to {DEST}; details: {sum('description' in x for x in items.values())}")
