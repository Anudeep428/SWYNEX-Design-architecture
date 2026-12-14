#!/usr/bin/env python3
"""Open web/index.html in headless Chrome, click through it, save screenshots, fail on console errors."""
import os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
url = "file://" + os.path.join(ROOT, "web", "index.html")
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1300, "height": 900})
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.click("#p_store")
    pg.screenshot(path=os.path.join(ROOT, "evidence", "web_diagram.png"), full_page=False)
    pg.click(".chip.identity")
    pg.screenshot(path=os.path.join(ROOT, "evidence", "web_identity_focus.png"))
    pg.click(".chip[data-focus=all]")
    pg.click("#run")
    rows = pg.locator("#results tbody tr").count()
    passed = pg.locator("#results td.pass").count()
    score = pg.inner_text("#score")
    pg.locator("#results").scroll_into_view_if_needed()
    pg.screenshot(path=os.path.join(ROOT, "evidence", "web_validation.png"), full_page=True)
    paths = pg.locator("#edges > path").count()
    print("edges drawn:", paths, "| result rows:", rows, "| PASS cells:", passed, "|", score, "| console errors:", errors or "none")
    b.close()
sys.exit(0 if (rows == 6 and passed == 6 and not errors and paths == 9) else 1)
