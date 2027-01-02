"""Render the entire catalog at narrow card widths in Chromium.

From the repo root run CHROMIUM=/path/to/chromium python tests/frames.py
"""
import http.server
import os
import threading

from playwright.sync_api import sync_playwright


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Use the production styles and actual React card face. Batch the catalog to
# bound memory. Hide the fixture from paint, but keep full browser layout.
MEASURE = """async () => {
    const {ce: React, by} = await import('/runtime.js');
    const {Face} = await import('/board.js');
    const {Ma} = await import('/engine.js');
    const cards = (await (await fetch('/data/card-art-catalog.json')).json()).map(Ma);
    const wrapper = document.createElement('div');
    document.body.append(wrapper);
    wrapper.style = 'position:absolute;visibility:hidden;display:block;inset:0';
    const root = by.createRoot(wrapper);
    const h = React.createElement;
    const failures = [];
    const counts = {};
    for (const [name, mode, width, height] of [
        ['dk-view', 'inhand', 145, 203],
        ['intel', 'full', 210, 'auto'],
        ['hand', 'inhand', 120, 92],
        ['zone', 'mini', 54, 42],
    ]) {
        wrapper.className = name === 'dk-view' ? 'dk' : 'arena duel';
        counts[name] = 0;
        for (let i = 0; i < cards.length; i += 100) {
            const batch = cards.slice(i, i+100);
            root.render(batch.map(card => h('div', {
                className: name, key: card.id,
                style: {width, height, padding: 0, position: 'relative'},
            }, h(Face, {card, mode, stats: card}))));
            await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
            const faces = [...wrapper.querySelectorAll('.etched')];
            counts[name] += faces.length;
            faces.forEach((face, j) => {
                const card = batch[j];
                const check = (ok, part) => {
                    if (!ok) failures.push([name, card.id, part]);
                };
                const parts = mode === 'mini' ? ['b'] : ['strong', '.plate'];
                if (mode === 'full') parts.push('.rules', '.edition');
                for (const part of parts) {
                    const el = face.querySelector(part);
                    check(el && el.clientWidth > 0 &&
                          el.scrollWidth <= el.clientWidth + 1 &&
                          el.scrollHeight <= el.clientHeight + 1, part);
                }
                if (mode !== 'mini') check(face.querySelector('strong').textContent === card.name, 'title');
                check(face.querySelector('.illustration').clientHeight > 10, 'art');
                check(face.scrollHeight <= face.clientHeight + 1, 'height');
                check(face.dataset.grade === card.rarity && face.dataset.kind === card.kind, 'frame');
            });
        }
    }
    root.unmount();
    wrapper.remove();
    return {counts, failures};
}"""


with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(reduced_motion="reduce")
    page.goto(f"http://127.0.0.1:{server.server_port}")
    page.get_by_text("Fight ATLAS", exact=True).wait_for()
    result = page.evaluate(MEASURE)
    # Decode the real WebP files from the installed offline cache. Fingerprint
    # interior pixels so labels, borders and adjoining cells cannot fake variety.
    page.wait_for_function("!!navigator.serviceWorker.controller")
    page.context.set_offline(True)
    page.reload()
    page.get_by_text("Fight ATLAS", exact=True).wait_for()
    count = page.evaluate("""async () => {
        const {plates} = await import('/plates.js');
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 96;
        const ctx = canvas.getContext('2d', {willReadFrequently:true});
        const unique = new Set();
        for (const file of Object.keys(plates)) {
            const bitmap = await createImageBitmap(await (await fetch('/'+file+'.webp')).blob());
            const w = bitmap.width/5, h = bitmap.height/4;
            if (Math.abs(w-h)>2 || w<240) throw Error(file);
            // Detect misplaced panel boundaries before overscan hides small
            // seams. A sheet with extra rows can pass every uniqueness test.
            const surface = new OffscreenCanvas(bitmap.width, bitmap.height);
            const src = surface.getContext("2d");
            src.drawImage(bitmap, 0, 0);
            const pixels = src.getImageData(0, 0, bitmap.width, bitmap.height).data;
            function checkJoins(size, count, stride, run, step) {
                for (let i = 1; i < count; i++) {
                    const mid = file === "relics" && count === 4 && i === 3
                        ? 811 : Math.round(size*i);
                    let best = 0, shift = 0;
                    for (let delta = -28; delta <= 28; delta++) {
                        let diff = 0;
                        for (let j=0; j < run; j++) {
                            const k = (mid+delta)*stride + j*step;
                            for (let c=0;c<3;c++)
                                diff += Math.abs(pixels[k+c]-pixels[k+c-stride]);
                        }
                        if (diff > best) { best = diff; shift = delta; }
                    }
                    if (Math.abs(shift) > 9) throw Error(file+" misaligned at "+mid);
                }
            }
            checkJoins(w,5,4,bitmap.height,bitmap.width*4);
            checkJoins(h,4,bitmap.width*4,bitmap.width,4);
            for (let n=0;n<20;n++) {
                ctx.drawImage(bitmap, (n%5+.1)*w,(Math.floor(n/5)+.1)*h,w*.8,h*.8,0,0,96,96);
                const bytes=ctx.getImageData(0,0,96,96).data;
                const signature=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
                unique.add(signature.join(','));
            }
            bitmap.close();
        }
        return unique.size;
    }""")
    assert count == 1200, count
    print(count, 'unique painting crops decoded offline')
    browser.close()
    server.shutdown()
    print(result["counts"])
    assert all(n == 1200 for n in result["counts"].values())
    assert not result["failures"], (len(result["failures"]), result["failures"][:10])
