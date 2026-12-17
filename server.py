"""
GestureFlow Server – Controls the REAL Windows mouse via hand gestures.
Runs an HTTP server (port 8080) for the web UI and a WebSocket server (port 8765)
to receive gesture commands from the browser and translate them to system mouse actions.
"""
import asyncio
import json
import os
import threading
from http.server import HTTPServer, SimpleHTTPRequestHandler
from functools import partial

import pyautogui
import websockets

# ── Config ──
pyautogui.FAILSAFE = True   # move mouse to top-left corner = emergency stop
pyautogui.PAUSE = 0         # no artificial delay

SCREEN_W, SCREEN_H = pyautogui.size()
tracking_active = False

# ── WebSocket handler ──
async def handle_client(ws):
    global tracking_active
    print("[+] Client connected")

    # Send screen dimensions so browser can map coordinates
    await ws.send(json.dumps({
        "type": "config",
        "screenWidth": SCREEN_W,
        "screenHeight": SCREEN_H
    }))

    try:
        async for raw in ws:
            data = json.loads(raw)
            action = data.get("action")

            if action == "start":
                tracking_active = True
                print("[ON] Tracking started")

            elif action == "stop":
                tracking_active = False
                print("[STOP] EMERGENCY STOP")

            elif not tracking_active:
                continue  # ignore actions while stopped

            elif action == "move":
                x = max(0, min(SCREEN_W - 1, int(data["x"] * SCREEN_W)))
                y = max(0, min(SCREEN_H - 1, int(data["y"] * SCREEN_H)))
                pyautogui.moveTo(x, y)

            elif action == "click":
                pyautogui.click()
                print(f"  [CLICK] @ {pyautogui.position()}")

            elif action == "doubleclick":
                pyautogui.doubleClick()
                print(f"  [DBLCLICK] @ {pyautogui.position()}")

            elif action == "rightclick":
                pyautogui.rightClick()
                print(f"  [RCLICK] @ {pyautogui.position()}")

            elif action == "scroll":
                pyautogui.scroll(int(data.get("delta", 0)))

    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        tracking_active = False
        print("[-] Client disconnected - tracking OFF")

# ── Main ──
async def main():
    # HTTP server (serves web files) in a background thread
    here = os.path.dirname(os.path.abspath(__file__))
    handler = partial(SimpleHTTPRequestHandler, directory=here)
    httpd = HTTPServer(("0.0.0.0", 8080), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    print("")
    print("=" * 44)
    print("  GESTUREFLOW - Virtual Mouse Control")
    print("=" * 44)
    print(f"  Screen : {SCREEN_W} x {SCREEN_H}")
    print(f"  Web UI : http://localhost:8080")
    print(f"  WS     : ws://localhost:8765")
    print("")
    print("  ESC = emergency stop (in browser)")
    print("  Mouse to top-left corner = failsafe")
    print("=" * 44)
    print("")

    async with websockets.serve(handle_client, "0.0.0.0", 8765):
        await asyncio.Future()  # run forever

if __name__ == "__main__":
    asyncio.run(main())
