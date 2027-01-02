"""Exercise hold-to-inspect, draw order privacy and the endgame on mobile."""
import http.server
import os
import threading

from playwright.sync_api import sync_playwright


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def play(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 844},
                            is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(8000)
    page.goto(url)
    page.evaluate("""() => {
        const random = Math.random;
        const draws = [(4293890 - .5) / 2147483646, .25];
        Math.random = () => draws.length ? draws.shift() : random();
    }""")

    def tap(label):
        page.get_by_text(label, exact=True).first.tap()

    tap("Fight ATLAS")
    page.get_by_text("Hint", exact=True).wait_for()
    saved = "JSON.parse(localStorage['arena-journey-v1']).saves.campaign.game"
    before = page.evaluate(saved)
    expected = page.evaluate(f"""() => {{
        const game = {saved};
        return game.players.you.deck.map(id => game.defs[id].name)
            .sort((a,b) => a.localeCompare(b));
    }}""")
    page.locator(".draw-pile").tap()
    assert page.locator(".grave-entry").evaluate_all(
        "items => items.map(button => button.lastChild.firstChild.textContent)"
    ) == expected
    page.locator(".grave-entry").first.tap()
    assert page.locator("dialog .full strong").inner_text() == expected[0]
    tap("Close")
    page.locator(".grave-entry").first.wait_for()
    tap("Close")

    # Real touch events also exercise the synthetic click following touchend.
    session = page.context.new_cdp_session(page)
    card = page.locator(".hand button").first
    bounds = card.bounding_box()
    finger = {"x": bounds["x"] + 40, "y": bounds["y"] + 40}

    def touch(event, *points):
        session.send("Input.dispatchTouchEvent",
                     {"type": event, "touchPoints": list(points)})

    touch("touchStart", finger)
    page.locator("dialog .full").wait_for()
    touch("touchEnd")
    page.wait_for_timeout(100)
    assert page.locator("dialog .full strong").inner_text() == card.get_attribute("aria-label")
    tap("Close")
    assert page.locator(".hand .chosen").count() == 0
    touch("touchStart", finger)
    touch("touchMove", {**finger, "x": 10})
    page.wait_for_timeout(550)
    touch("touchEnd")
    assert not page.locator("dialog").count()
    assert page.evaluate(saved) == before

    tap("Menu")
    tap("Surrender")
    tap("Confirm surrender")
    assert page.locator(".final-duel strong").all_inner_texts() == ["8000 LP", "8000 LP"]
    tap("Closing plays")
    assert page.locator(".last-plays p").first.is_visible()
    tap("Rematch")
    page.locator(".duel .zone").first.wait_for()
    assert not errors, errors
    print("Verified private deck list, touch inspection, scroll cancellation, recap and rematch.")


if __name__ == "__main__":
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
                play(browser, f"http://127.0.0.1:{server.server_port}")
                browser.close()
        finally:
            server.shutdown()
