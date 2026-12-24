"""
A real uvicorn server, started as on the host: FORWARDED_ALLOW_IPS=* (Render's
default) with --no-proxy-headers. The test client skips uvicorn's own proxy
handling, which would otherwise take the client's forged address.
"""

import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx

BACKEND = Path(__file__).resolve().parents[1]


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_forged_header_does_not_bypass_a_real_server(tmp_path):
    port = _free_port()
    env = {
        **os.environ,
        "DATABASE_URL": "sqlite:///" + (tmp_path / "server.db").as_posix(),
        "FORWARDED_ALLOW_IPS": "*",
        "TRUSTED_PROXY_HOPS": "0",
        "RATE_LIMIT_LOGIN_PER_MINUTE": "3",
    }
    server = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--port", str(port), "--no-proxy-headers"],
        cwd=BACKEND, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        url = f"http://127.0.0.1:{port}"
        for _ in range(150):
            try:
                httpx.get(url + "/", timeout=1)
                break
            except httpx.TransportError:
                time.sleep(0.2)
        statuses = [
            httpx.post(
                url + "/auth/login",
                data={"username": f"user{i}@university.edu", "password": "WrongPassword1"},
                headers={"X-Forwarded-For": f"203.0.113.{i}"},
                timeout=10,
            ).status_code
            for i in range(4)
        ]
    finally:
        server.terminate()
        server.wait(timeout=10)

    assert statuses == [401, 401, 401, 429]
