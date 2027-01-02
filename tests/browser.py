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
    before_puzzles = page.evaluate("localStorage['arena-journey-v1']")
    tap("Puzzles")
    assert page.locator(".trial").count() == 20
    for index in range(20):
        page.locator(".trial").nth(index).tap()
        assert page.get_by_text("Hint", exact=True).count() == 0
        tap("Menu · Win now")
        if index == 0:
            tap("Retry puzzle")
            tap("Menu · Win now")
        tap("Puzzles")
    tap("Close")
    assert page.evaluate("localStorage['arena-journey-v1']") == before_puzzles
    tap("Starter deck · Edit")
    # A sample opening hand uses the real deck without writing a match save.
    before = page.evaluate("localStorage['arena-journey-v1']")
    tap("Test hand")
    tap("Deal again")
    assert page.locator(".dk-tile").count() == 5
    assert page.locator(".dk-tile .seal").evaluate_all(
        "nodes => nodes.some(el => +el.textContent <= 4)"
    )
    assert page.evaluate("localStorage['arena-journey-v1']") == before
    tap("Catalog")
    if os.getenv("AUDIT_CATALOG"):
        page.set_viewport_size({"width": 320, "height": 568})
        total = 0
        for number in range(50):
            cards = page.locator(".dk-view")
            total += cards.count()
            clipped = cards.evaluate_all("""nodes => nodes.filter(el => {
                const text = el.querySelectorAll('strong,.plate');
                return [el, ...text].some(node =>
                    node.scrollWidth > node.clientWidth + 1 ||
                    node.scrollHeight > node.clientHeight + 1
                ) || el.querySelector('.window').clientHeight < 80;
            }).map(el => el.getAttribute('aria-label'))""")
            assert not clipped, clipped
            if number < 49:
                tap("Next")
        assert total == 1200
        print(f"Checked {total} card layouts at 320 × 568", flush=True)
        tap("Catalog")
    for width, height in [(320, 568), (390, 844), (568, 320), (1360, 900)]:
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("""() => ['body','.dk-list','.dk-tabs'].every(s => {
          const el = document.querySelector(s);
          return el.scrollWidth <= el.clientWidth + 1;
        })"""), width
        page.locator(".dk-view").first.tap()
        gallery = page.locator(".dk-gallery")
        assert gallery.locator(".full").count() == 1
        assert gallery.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        page.keyboard.press("Escape")
        gallery.wait_for(state="detached")
    page.get_by_label("Rarity").select_option("Legendary")
    page.get_by_label("Search cards").fill("overseer axis zenflow")
    assert page.locator(".dk-view").count() == 1
    page.locator(".dk-view").first.tap()
    tap("Close")
    tap("Catalog")
    page.locator(".dk-view").last.tap()
    page.keyboard.press("ArrowRight")
    assert page.locator(".dk-gallery nav span").inner_text() == "25 / 1200"
    tap("Close")
    assert "Page 2 / 50" in page.locator(".dk-pages").inner_text()
    tap("Not in deck")
    assert page.locator(".dk-swap:disabled").count() == 0
    page.locator(".dk-swap").first.tap()
    tap("Legal only")
    assert page.locator(".dk-swap:disabled").count() == 0
    page.locator(".dk-view").first.tap()
    tap("Compare effects")
    assert page.locator(".dk-gallery details p").count() == 2
    page.locator(".dk-gallery .dk-swap").tap()
    tap("Undo")
    tap("Catalog")
    for _ in range(2):
        page.locator(".dk-tile .dk-swap:enabled").first.tap()
    tap("Save deck")
    def profile():
        return page.evaluate("JSON.parse(localStorage['arena-journey-v1'])")

    ordinary = profile()["decks"]["1"]
    tap("Campaign map")
    assert page.locator(".maprow").count() == 20
    tap("Close")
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
    before = profile()
    tap("Record")
    tap("Replay")
    tap("Next decision")
    tap("Practice")
    tap("Menu · Practice")
    tap("Surrender")
    tap("Confirm surrender")
    tap("Retry position")
    tap("Menu · Practice")
    tap("Exit practice")
    page.locator(".replay").wait_for()
    assert profile() == before
    tap("Close")
    tap("Close")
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
    page.get_by_label("Difficulty").select_option("3")
    tap("Competitive deck · Edit")
    page.locator(".dk-tile").first.wait_for()
    art = page.evaluate("AgenticArenaArt.audit()")
    assert art["visibleCards"] == art["distinctVisibleArtIds"] == 24, art
    assert page.evaluate("AgenticArenaArt.observer === null")
    tap("Catalog")
    for _ in range(2):
        page.locator(".dk-tile .dk-swap:enabled").first.tap()
    tap("Save deck")
    edited = profile()["competitiveDecks"]["1"]
    assert len(set(edited)) == 40 and profile()["decks"]["1"] == ordinary
    tap("Start duel")
    page.locator(".duel").wait_for()
    state = profile()["saves"]["duel"]["game"]
    assert state["competitive"] and state["aiLevel"] == 2
    assert sorted(state["players"]["you"]["hand"] + state["players"]["you"]["deck"]) == sorted(edited)
    tap("Menu")
    tap("Save & exit")
    tap("Daily challenge")
    assert page.get_by_text("Resume ·").count() == 1
    page.reload()
    tap("Free duel")
    page.get_by_text("Resume ·").first.tap()
    page.locator(".duel").wait_for()
    assert profile()["saves"]["duel"]["game"]["competitive"]
    assert profile()["decks"]["1"] == ordinary
    assert profile()["competitiveDecks"]["1"] == edited
    assert not errors, errors
    browser.close()
server.shutdown()
