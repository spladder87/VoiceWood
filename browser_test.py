"""Run against localhost or published Pages. Only synthetic inputs."""
import io, os, sys, tempfile, wave
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from PIL import Image, ImageDraw
import zxingcpp
from playwright.sync_api import sync_playwright

root = sys.argv[1]
samples = Path("docs/samples")

def image_file(im):
    stream = io.BytesIO()
    im.save(stream, format="PNG")
    return dict(name="scan.png", mimeType="image/png", buffer=stream.getvalue())

def wait_for(page, test):
    for _ in range(120):
        if page.evaluate(test): return
        page.wait_for_timeout(100)
    raise AssertionError((test,page.inner_text("#message"),page.inner_text("#progress")))

def verify(page):
    wait_for(page, "document.querySelector('audio')?.duration > .95")
    page.click("#wav")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    assert page.evaluate("document.querySelector('audio').src.startsWith('blob:')")

def run(browser, tmp):
    page = browser.new_page(viewport={"width":390,"height":844}, locale="sv-SE")
    page.set_default_timeout(20000)
    traffic, errors = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.context.on("request", lambda r: traffic.append((r.method,r.url.split('#')[0])) if r.url.startswith("http") else None)
    for code in ["VW2","VW2N","WG3-4","WG3-5","WG3-6","WG3-7"]:
        is_qr = code.startswith("V")
        route = "q/maker.html" if is_qr else "grid/"
        page.goto(root+route)
        page.select_option("#mode", str(int(code.endswith("N")) if is_qr else int(code[-1])-4))
        page.click("#demo")
        page.wait_for_selector("#preview")
        verify(page)
        for ext in ["png","svg"]:
            with page.expect_download() as e:
                page.click("#"+ext)
            path = tmp / e.value.suggested_filename
            e.value.save_as(path)
            assert path.name == f"VoiceWood-{code}.{ext}"
        for ext in ["png","svg"]:
            path = tmp / f"VoiceWood-{code}.{ext}"
            page.reload()
            page.set_input_files("#photo",path)
            verify(page)
            if is_qr and ext=="png":
                url=zxingcpp.read_barcode(Image.open(path)).text
                prefix="https://spladder87.github.io/VoiceWood/q/#"+code+"."
                assert url.startswith(prefix)
                page.goto(root+"q/#"+url.split("#")[1])
                verify(page)
                with page.expect_download() as download:
                    page.click("#wav")
                download.value.save_as(tmp/"decoded.wav")
                with wave.open(str(tmp/"decoded.wav")) as audio:
                    assert audio.getnframes()==16000 and audio.getframerate()==16000
                    assert len(set(audio.readframes(16000)))>30
                page.goto(root+route)
                page.set_input_files("#sound",tmp/"decoded.wav")
                page.click("#make")
                verify(page)
        print(code, "round trip OK", flush=True)
    page.goto(root+"grid/")
    im=Image.open(samples/"VoiceWood-WG3-4.png").convert("RGB")
    draw=ImageDraw.Draw(im)
    draw.rectangle((85,70,480,460),fill="white")
    draw.rectangle((660,100,665,260),fill="white")
    page.set_input_files("#photo",image_file(im.crop((0,0,1510,960))))
    wait_for(page, "document.querySelectorAll('.ok').length===5")
    page.set_input_files("#photo",image_file(im.crop((1370,0,2880,960))))
    verify(page)
    assert page.locator(".ok").count()==11
    print("Two crops, erased first tile and scratch recovered",flush=True)
    page.click("#reset")
    warped=im.transform(im.size,Image.Transform.PERSPECTIVE,(1.05,.014,-40,.005,1.05,-28,.000009,.000007),resample=Image.Resampling.BILINEAR,fillcolor="white")
    page.set_input_files("#photo",image_file(warped))
    verify(page)
    print("Perspective OK",flush=True)
    assert not errors,errors
    allowed={root+path for path in ["", "q/", "grid/", "q/maker.html", "index.html", "q/index.html", "grid/index.html","style.css","app.js","sw.js","favicon.ico"]}
    assert all(m=="GET" and u in allowed for m,u in traffic),traffic
    print("GET only",set(u for _,u in traffic),flush=True)
    wait_for(page, "navigator.serviceWorker.controller !== null")
    if "webkit" in sys.argv:
        # Playwright's WebKit offline emulation can abort before service worker dispatch.
        handler = partial(SimpleHTTPRequestHandler, directory="docs")
        with ThreadingHTTPServer(("127.0.0.1",0), handler) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            local=f"http://127.0.0.1:{server.server_port}/"
            page.goto(local+"grid/")
            wait_for(page, "navigator.serviceWorker.controller !== null")
            server.shutdown()
        page.goto(local)
        print("WebKit offline test used local files with server stopped")
    else:
        page.context.set_offline(True)
        page.goto(root)
    page.click("#demo")
    verify(page)
    print("Offline OK",flush=True)

with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
    browser = pw.webkit.launch() if "webkit" in sys.argv else pw.chromium.launch(executable_path=os.getenv("CHROME"))
    run(browser, Path(folder))
    browser.close()
