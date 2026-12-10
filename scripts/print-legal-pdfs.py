"""Render reviewed Legal Center editions with headless Chromium and Playwright."""
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


def main():
    directory = Path(sys.argv[1])
    executable = os.environ.get("LEGAL_CHROME")
    options = {"executable_path": executable} if executable else {}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**options)
        page = browser.new_page()
        for source in sorted(directory.glob("*.html")):
            page.set_content(source.read_text(encoding="utf-8"))
            page.pdf(
                path=source.with_suffix(".pdf"),
                prefer_css_page_size=True,
                tagged=True,
                outline=True,
            )
        browser.close()


if __name__ == "__main__":
    main()
