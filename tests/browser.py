"""Run from the repository root with Python Playwright and Chromium."""
import http.server
import os
import threading

from playwright.sync_api import sync_playwright


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(viewport={"width": 1360, "height": 900}, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(e))
    page.set_default_timeout(10000)
    # Keep the real reducer and input handlers, shorten only the CPU think time.
    page.add_init_script("""{
        const wait = window.setTimeout.bind(window);
        window.setTimeout = (f, delay, ...args) =>
          wait(f, [300,460,930].includes(delay) ? 20 : delay, ...args);
    }""")

    def tap(label):
        page.get_by_text(label, exact=True).first.tap()

    page.goto(f"http://127.0.0.1:{server.server_port}")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    tap("Starter deck · Edit")
    tap("Catalog")
    for _ in range(2):
        page.locator(".dk-tile button:enabled").first.tap()
    tap("Save deck")
    tap("Fight ATLAS")
    tap("Menu")
    tap("Save & exit")
    page.context.set_offline(True)
    page.reload()
    page.get_by_text("Resume ·").first.tap()
    page.set_viewport_size({"width": 390, "height": 844})
    for _ in range(750):
        page.wait_for_function("""() => Array.from(document.querySelectorAll('button'))
            .some(b => ['Rematch','Hint'].includes(b.innerText))""")
        if page.get_by_text("Rematch", exact=True).count():
            break
        tap("Hint")
        tap("Play move")
    else:
        raise AssertionError("Match did not end")
    print(page.locator("dialog").inner_text())
    tap("Divisions")
    tap("Daily challenge")
    tap("Start duel")
    tap("Menu")
    tap("Surrender")
    tap("Confirm surrender")
    tap("Rematch")
    tap("Menu")
    tap("Save & exit")
    assert page.get_by_text("Resume ·").count() == 1
    tap("Free duel")
    tap("Start duel")
    tap("Menu")
    tap("Save & exit")
    tap("Daily challenge")
    assert page.get_by_text("Resume ·").count() == 1
    assert not errors, errors
    browser.close()
server.shutdown()
