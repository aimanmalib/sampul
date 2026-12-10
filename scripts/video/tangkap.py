"""Captures the LIVE site into work/aset/ for the demo video (scripts/video/README.md).
GET only: every non-GET request is aborted, so the capture cannot make, open or relay a packet. No wallet is connected.
Desktop = Chromium 1280x800 at 2x; phone = WebKit iPhone 13 at 3x (phone complaints are WebKit).
  python3 scripts/video/tangkap.py        (through ~/ops/autopilot/bin/ujian-pelayar.sh on this host)
Writes: d-home.png, d-buat.png (form filled in the browser, not sent), m-packet.png, d-stats.png, art-<id>.svg,
blockscout.png (when the explorer renders), kotak.json (element boxes in CSS px), data.json + live.js (numbers on screen)."""
import json
import re
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ASET = Path(__file__).parent / "work" / "aset"
ASET.mkdir(parents=True, exist_ok=True)
APP = json.loads((ROOT / "config/app.json").read_text())
CHAIN = json.loads((ROOT / "config/sepolia.json").read_text())
WALLETS = json.loads((ROOT / "config/project-wallets.json").read_text())["wallets"]
ASAS = APP["url"]
RPC = "https://sepolia.base.org"
EXPLORER = "https://base-sepolia.blockscout.com"
DEMO_ID = str(APP.get("home", {}).get("showcasePacketId") or 1)
# The /buat form is filled with these values in the browser; nothing is signed or sent.
BORANG = {"amount": "1", "slots": "5", "seal": "2027-03-20T08:00",
          "message": "Selamat Hari Raya. Open it with us after Raya prayers."}
kotak = {}
UA = "Mozilla/5.0 (sampul demo video capture)"


def get_json(url):
    req = urllib.request.Request(url, headers={"user-agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def rpc(method, params):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    req = urllib.request.Request(RPC, data=body, headers={"content-type": "application/json", "user-agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["result"]


def builder_suffix(code):
    """ERC-8021 schema 0 suffix, same as apps/api/src/builder.ts: codes, one length byte, 0x00, the 16-byte marker."""
    codes = code.encode().hex()
    return "0x" + codes + format(len(code), "02x") + "00" + "8021" * 8


def box(pg, sel):
    b = pg.locator(sel).first.bounding_box()
    return {"x": b["x"], "y": b["y"], "w": b["width"], "h": b["height"]}


def gate(ctx):
    ctx.route("**/*", lambda r: r.continue_() if r.request.method in ("GET", "HEAD") else r.abort())


def settle(pg, sel):
    pg.wait_for_selector(sel, timeout=30000)
    pg.wait_for_timeout(1500)


def differs_table():
    """The "How Sampul differs" table from README.md, so the video card says exactly what the README says."""
    md = (ROOT / "README.md").read_text()
    sec = md.split("## How Sampul differs", 1)[1].split("\n## ", 1)[0]
    rows = [[c.strip() for c in ln.strip().strip("|").split("|")] for ln in sec.splitlines() if ln.startswith("|")]
    head = [re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", c) for c in rows[0]]
    intro = sec.strip().split("\n\n")[0]
    after = [para for para in sec.split("\n\n") if para.startswith("Stockings is ahead")]
    return {"intro": intro, "head": head, "rows": rows[2:], "note": after[0].split(". ")[0] + "." if after else ""}


data = {"readAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}
data["differs"] = differs_table()
data["stats"] = get_json(ASAS + "/api/stats")
packet = get_json(f"{ASAS}/api/packet/{DEMO_ID}")
assert packet["demo"] is True, "the video shows only a demo packet from a project wallet"
assert packet["creator"].lower() in {w["address"].lower() for w in WALLETS}, "demo packet must come from a listed project wallet"
data["packet"] = packet
tx = rpc("eth_getTransactionByHash", [packet["createdTx"]])
suffix = builder_suffix(APP["builderCode"])
assert tx["input"].lower().endswith(suffix[2:].lower()), "demo tx must carry the builder-code suffix"
assert tx["to"].lower() == CHAIN["packet"].lower(), "demo tx must go to the packet contract"
data["tx"] = {"hash": tx["hash"], "block": int(tx["blockNumber"], 16), "from": tx["from"], "to": tx["to"],
              "input": tx["input"], "suffix": suffix, "builderCode": APP["builderCode"]}
art = urllib.request.urlopen(urllib.request.Request(f"{ASAS}/art/{DEMO_ID}.svg", headers={"user-agent": UA}), timeout=30).read()
(ASET / f"art-{DEMO_ID}.svg").write_bytes(art)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2, locale="en-GB")
    gate(ctx)
    pg = ctx.new_page()
    pg.goto(ASAS + "/?lang=en", wait_until="networkidle")
    settle(pg, "h1")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=ASET / "d-home.png")

    pg.goto(ASAS + "/buat?lang=en", wait_until="networkidle")
    settle(pg, "form.form")
    pg.locator(".designs label").first.click()
    pg.locator("form .pair input").nth(0).fill(BORANG["amount"])
    pg.locator("form .pair input").nth(1).fill(BORANG["slots"])
    pg.locator(".seal-choice input[type=radio]").first.check()
    pg.locator(".seal-choice input[type=datetime-local]").fill(BORANG["seal"])
    pg.locator("form textarea").fill(BORANG["message"])
    pg.evaluate("document.activeElement && document.activeElement.blur()")
    pg.wait_for_timeout(800)
    pg.screenshot(path=ASET / "d-buat.png", full_page=True)
    kotak["d-buat"] = {k: box(pg, s) for k, s in {
        "design": ".designs label", "stock": "form select", "amount": "form .pair input",
        "slots": "form .pair label:nth-child(2) input", "seal": ".seal-choice input[type=datetime-local]",
        "message": "form textarea", "submit": "form .submit button", "preview": "aside.preview",
        "page": "body"}.items()}

    pg.goto(ASAS + "/stats?lang=en", wait_until="networkidle")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=ASET / "d-stats.png")
    ctx.close()

    ctx = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1.5, locale="en-GB")
    pg = ctx.new_page()
    try:
        pg.goto(f"{EXPLORER}/tx/{tx['hash']}", wait_until="domcontentloaded", timeout=60000)
        pg.wait_for_selector(f"text={tx['hash'][:12]}", timeout=45000)
        pg.wait_for_timeout(5000)
        pg.screenshot(path=ASET / "blockscout.png")
        data["blockscout"] = True
    except Exception as e:  # the stage falls back to the RPC panel; the transaction itself was read above
        data["blockscout"] = False
        print("blockscout capture skipped:", type(e).__name__)
    ctx.close()
    b.close()

    b = p.webkit.launch()
    ctx = b.new_context(**p.devices["iPhone 13"], color_scheme="dark", locale="en-GB")
    gate(ctx)
    pg = ctx.new_page()
    pg.goto(f"{ASAS}/p/{DEMO_ID}?lang=en", wait_until="networkidle")
    settle(pg, ".greeting")
    pg.screenshot(path=ASET / "m-packet.png", full_page=True)
    kotak["m-packet"] = {"greeting": box(pg, ".greeting"), "page": box(pg, "body")}
    ctx.close()
    b.close()

(ASET / "kotak.json").write_text(json.dumps(kotak, indent=1))
(ASET / "data.json").write_text(json.dumps(data, indent=1))
(ASET / "live.js").write_text("const LIVE = " + json.dumps(data) + ";\n")
print("captured", data["readAt"], "stats", {k: data["stats"][k] for k in ("senders", "recipients", "packets", "openings")},
      "blockscout", data["blockscout"], "at", time.strftime("%H:%M:%S"))
