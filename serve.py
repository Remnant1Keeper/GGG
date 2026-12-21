from __future__ import annotations

import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class LessonHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), LessonHandler)
    server.daemon_threads = True
    address = f"http://127.0.0.1:{server.server_port}/index.html"
    print("\nFLOWCHART BUILDER — THEORY LESSON", flush=True)
    print(f"Урок открыт по адресу: {address}", flush=True)
    print("Сервер работает, пока открыто это окно. Для остановки нажми Ctrl+C.\n", flush=True)
    threading.Timer(0.7, lambda: webbrowser.open_new_tab(address)).start()
    try:
        server.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        print("\nЛокальный сервер остановлен.", flush=True)
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
