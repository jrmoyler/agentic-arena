"""Run from repo root with Playwright, setting CHROMIUM if needed."""
import http.server
import os
import threading

from playwright.sync_api import expect, sync_playwright


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(viewport={"width": 320, "height": 568},
                            has_touch=True, is_mobile=True, reduced_motion="reduce")
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(f"http://127.0.0.1:{server.server_port}")
    gallery = page.locator(".dk-gallery")
    title = gallery.locator(".face strong")
    print_area = gallery.locator(".dk-print")
    session = page.context.new_cdp_session(page)

    def tap(name):
        page.get_by_text(name, exact=True).first.tap()

    def swipe(dx):
        box = print_area.bounding_box()
        x = box["x"] + box["width"] / 2
        y = box["y"] + box["height"] / 2
        for kind, pos in [("touchStart", x), ("touchMove", x + dx), ("touchEnd", None)]:
            session.send("Input.dispatchTouchEvent", {
                "type": kind, "touchPoints": [] if pos is None else [{"x": pos, "y": y}],
            })

    tap("Starter deck · Edit")
    tap("Catalog")
    page.locator(".dk-view").first.tap()
    expect(title).to_have_text("AXIS")
    tap("Favorite")
    tap("Artwork")
    expect(gallery.locator(".plate")).to_be_hidden()
    expect(gallery.locator(".illustration")).to_be_visible()
    swipe(-90)
    expect(gallery.locator("nav span")).to_have_text("2 / 1200")
    expect(gallery.locator(".plate")).to_be_hidden()
    swipe(90)
    expect(title).to_have_text("AXIS")
    # Verify keyboard activation while Chromium finishes the synthetic swipe.
    gallery.get_by_role("button", name="Card", exact=True).press("Enter")
    expect(gallery.locator(".plate")).to_be_visible()
    for w, h in [(320, 568), (568, 320), (390, 844), (768, 1024), (1360, 900)]:
        page.set_viewport_size({"width": w, "height": h})
        assert gallery.evaluate("""el => el.scrollWidth <= el.clientWidth + 1 &&
            [...el.querySelectorAll("button")].every(b => b.offsetHeight >= 44) &&
            [...el.querySelectorAll("button, .plate, strong, .edition")].every(b =>
               b.scrollWidth <= b.clientWidth + 1)"""), w
        expect(gallery.locator(".rules:visible, .dk-side-rules:visible")).to_have_count(1)
    tap("Close")
    page.reload()
    tap("Starter deck · Edit")
    tap("Catalog")
    tap("Favorites")
    expect(page.locator(".dk-view")).to_have_count(1)
    page.locator(".dk-view").tap()
    expect(title).to_have_text("AXIS")
    tap("Favorited")
    expect(title).to_have_text("AXIS")
    tap("Close")
    expect(page.locator(".dk-empty")).to_be_visible()
    expect(page.locator(".dk-favorites")).to_be_focused()
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("Gallery passed touch swipes, art mode, 5 viewport layouts, favorite persistence and removal.")
