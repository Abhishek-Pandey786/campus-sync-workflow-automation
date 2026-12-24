"""
Rate limiting

Sliding-window counters held in memory. They are per process and reset on
restart, which suits a single instance. They are not a durable quota.
"""

import math
import threading
import time
from collections import deque
from typing import Deque, Dict, Optional, Tuple

from fastapi import HTTPException, Request, status

from core.config import settings

MINUTE, HOUR, DAY = 60, 3600, 86400
MAX_TRACKED_KEYS = 10_000


class SlidingWindowLimiter:
    def __init__(self, clock=time.monotonic):
        self._clock = clock
        self._lock = threading.Lock()
        self._hits: Dict[str, Tuple[int, Deque[float]]] = {}  # key -> (window, times)

    def hit(self, *rules: Tuple[str, int, int], cost: int = 1) -> Optional[int]:
        """
        Record `cost` uses against every (key, limit, window_seconds) rule.

        Returns None if all rules allow it. Otherwise records nothing and
        returns the number of seconds until it is worth retrying.
        """
        with self._lock:
            now = self._clock()
            if len(self._hits) > MAX_TRACKED_KEYS:
                self._prune(now)
            entries = []
            for key, limit, window in rules:
                times = self._hits.get(key, (window, deque()))[1]
                while times and times[0] <= now - window:
                    times.popleft()
                excess = len(times) + cost - limit
                if excess > 0:
                    wait = times[excess - 1] + window - now if excess <= len(times) else window
                    return max(1, math.ceil(wait))
                entries.append((key, window, times))
            for key, window, times in entries:
                times.extend([now] * cost)
                self._hits[key] = (window, times)
            return None

    def forget(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def _prune(self, now: float) -> None:
        expired = [k for k, (window, times) in self._hits.items() if not times or times[-1] <= now - window]
        for key in expired:
            del self._hits[key]


limiter = SlidingWindowLimiter()


def client_ip(request: Request) -> str:
    """
    The address to limit by.

    Proxies append to X-Forwarded-For, so only the last TRUSTED_PROXY_HOPS
    entries were written by our own infrastructure; anything to their left
    came from the client and can be forged. With 0 hops the header is ignored.
    """
    hops = settings.TRUSTED_PROXY_HOPS
    if hops:
        forwarded = ",".join(request.headers.getlist("x-forwarded-for"))
        entries = [entry.strip() for entry in forwarded.split(",") if entry.strip()]
        if len(entries) >= hops:
            return entries[-hops]
    return request.client.host if request.client else "unknown"


def enforce(*rules: Tuple[str, int, int], cost: int = 1) -> None:
    """Raise 429 if any rule is exhausted."""
    retry_after = limiter.hit(*rules, cost=cost)
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many requests. Try again in {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )


def allow_gemini_call(caller: Optional[str]) -> bool:
    """Count one Gemini API call against the per-caller and daily caps."""
    rules = [("gemini:all", settings.GEMINI_CALLS_PER_DAY, DAY)]
    if caller:
        rules.append((f"gemini:{caller}", settings.GEMINI_CALLS_PER_USER_PER_HOUR, HOUR))
    return limiter.hit(*rules) is None
