"""Measure the real board in emulated Chromium touch viewports.

Run from the repository root: CHROMIUM=/path/to/chromium python tests/mobile.py
Use MOBILE_SCREENS=/tmp/arena to retain screenshots. No physical-device claims.
"""

import csv
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


SIZES = ((320, 568), (360, 640), (390, 844), (568, 320), (667, 375),
         (844, 390), (768, 1024), (820, 1180), (1024, 768))
SNAPSHOTS = os.getenv("MOBILE_SCREENS")

# Sample from after loading. Report observed frame intervals separately from
# click-to-next-frame-pair latency, which includes a rendering opportunity.
PROBE = """() => {
    const frames = [], clicks = [], tasks = [];
    let last = 0, running = true, mounts = 0;
    const tick = now => {
        if (!running) return;
        if (last && now > last) frames.push(now - last);
        last = now;
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) tasks.push(entry.duration);
    });
    observer.observe({entryTypes:['longtask']});
    const changes = new MutationObserver(records => {
        for (const change of records) {
            for (const node of change.addedNodes) {
                if (node.matches?.('button')) mounts++;
            }
        }
    });
    changes.observe(document.querySelector('.hand'), {childList:true});
    const measure = () => {
        const start = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => {
            clicks.push(performance.now() - start);
        }));
    };
    document.addEventListener('click', measure, true);
    window.finishSample = () => {
        running = false;
        document.removeEventListener('click', measure, true);
        observer.disconnect();
        changes.disconnect();
        function p95(values) {
            if (!values.length) return null;
            values.sort((a,b) => a-b);
            return +values[Math.ceil(values.length * 0.95) - 1].toFixed(1);
        }
        return {
            frames: frames.length,
            frame_ms_p95: p95(frames),
            frame_gaps_over_50ms: frames.filter(t => t > 50).length,
            clicks: clicks.length,
            click_to_second_raf_ms_p95: p95(clicks),
            long_tasks: tasks.length,
            max_task_ms: Math.max(0, ...tasks),
            hand_button_mounts: mounts
        };
    };
}"""

LAYOUT = """() => {
    const rect = el => el.getBoundingClientRect();
    const visible = el => {
        const r = rect(el);
        return r.left >= -1 && r.right <= innerWidth + 1 &&
               r.top >= -1 && r.bottom <= innerHeight + 1;
    };
    const zones = [...document.querySelectorAll('.duel .zone')];
    const sections = ['.hud','.commands','.hand','.table-wrap'];
    return {
        offscreen: sections.filter(s => !visible(document.querySelector(s))),
        zones: zones.filter(visible).length,
        smallest_zone: Math.floor(Math.min(...zones.map(el =>
            Math.min(rect(el).width, rect(el).height)))),
        clipped_stats: [...document.querySelectorAll('.mini b')]
            .filter(el => el.scrollWidth > el.clientWidth + 1)
            .map(el => el.textContent),
    };
}"""


def snapshot(page, name):
    if SNAPSHOTS:
        path = Path(SNAPSHOTS)
        path.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=path / (name + ".png"))


def benchmark(browser, url):
    with open("docs/mastery.csv", newline="") as source:
        replay = next(csv.DictReader(source))
    assert replay["division"] == replay["stage"] == "1"
    page = browser.new_page(viewport={"width": 390, "height": 844},
                            device_scale_factor=2, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(response.url)
            if response.status >= 400 else None)
    page.set_default_timeout(15000)
    # Only shorten deliberate AI pauses. Keep animation and frame clocks intact.
    page.add_init_script("""{
        const wait = window.setTimeout.bind(window);
        window.setTimeout = (fn, delay, ...args) =>
            wait(fn, [300,460,930].includes(delay) ? 40 : delay, ...args);
    }""")
    page.goto(url)
    page.wait_for_function("!!navigator.serviceWorker.controller")

    def tap(label):
        page.get_by_text(label, exact=True).first.tap()

    def fix_deal(seed, first):
        # Set only the two UI deal draws. The engine shuffles and plays as usual.
        page.evaluate("""([seed,first]) => {
            const random = Math.random;
            const draws = [(seed - 0.5) / 2147483646, first === 'you' ? 0.25 : 0.75];
            Math.random = () => draws.length ? draws.shift() : random();
        }""", [seed, first])

    fix_deal(int(replay["seed"]), replay["first"])
    tap("Fight ATLAS")
    page.locator(".duel").wait_for()
    match = page.evaluate("JSON.parse(localStorage['arena-journey-v1']).saves.campaign.match")
    assert match["seed"] == int(replay["seed"]) and match["first"] == replay["first"]
    page.get_by_text("Hint", exact=True).wait_for()
    page.locator(".hand .aa-paint").first.wait_for()
    problems = []
    for width, height in SIZES:
        page.set_viewport_size({"width": width, "height": height})
        page.locator(".hand button").first.tap()
        page.locator(".hand .chosen").wait_for()
        result = page.evaluate(LAYOUT)
        name = f"{width}x{height}"
        print(name, json.dumps(result), flush=True)
        snapshot(page, name)
        if result["offscreen"] or result["zones"] != 20 or result["smallest_zone"] < 36:
            problems.append((name, result))
        tap("Read")
        page.locator(".sheet .full").wait_for()
        tap("Close")
        if page.get_by_text("Cancel", exact=True).count():
            tap("Cancel")

    page.set_viewport_size({"width": 390, "height": 844})

    def finish_duel(label):
        page.evaluate(PROBE)
        clipped = set()
        saw_field = False
        for move in range(750):
            page.wait_for_function("""() => [...document.querySelectorAll('button')]
                .some(b => ['Hint','Rematch'].includes(b.textContent))""")
            if page.get_by_text("Rematch", exact=True).count():
                break
            if move == 18:
                snapshot(page, label + "-midmatch")
            if page.locator(".mini b").count():
                saw_field = True
                state = page.evaluate(LAYOUT)
                clipped.update(state["clipped_stats"])
            tap("Hint")
            tap("Play move")
        else:
            raise AssertionError("Duel stalled")
        page.wait_for_timeout(150)
        metrics = page.evaluate("finishSample()")
        print(browser.version, label, json.dumps(metrics), flush=True)
        assert metrics["frames"] and metrics["clicks"]
        assert saw_field, "No field cards observed"
        if clipped:
            problems.append((label, "clipped stats", sorted(clipped)))
        snapshot(page, label + "-result")
        result = page.locator("dialog").inner_text()
        print(result, flush=True)
        return result

    result = finish_duel("campaign")
    assert "3 / 3 stars" in result and "Turn " + replay["turns"] + " " in result
    tap("Divisions")
    page.set_viewport_size({"width": 768, "height": 1024})
    tap("Free duel")
    page.get_by_label("Difficulty").select_option("3")
    page.get_by_label("Opponent").select_option("19")
    fix_deal(7, "rival")
    tap("Start duel")
    page.locator(".duel").wait_for()
    saved = page.evaluate("JSON.parse(localStorage['arena-journey-v1']).saves.duel")
    assert saved["match"]["seed"] == 7 and saved["match"]["level"] == 3
    assert saved["match"]["rival"] == 19 and saved["match"]["first"] == "rival"
    assert saved["game"]["aiLevel"] == 2
    finish_duel("competitive")
    profile = page.evaluate("JSON.parse(localStorage['arena-journey-v1'])")
    assert profile["history"][0]["mode"] == "duel" and profile["history"][0]["level"] == 3
    assert "duel" not in profile["saves"] and profile["stars"] == {"0": 3}
    assert not errors, errors
    assert not problems, problems


if __name__ == "__main__":
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
                benchmark(browser, f"http://127.0.0.1:{server.server_port}")
                browser.close()
        finally:
            server.shutdown()
