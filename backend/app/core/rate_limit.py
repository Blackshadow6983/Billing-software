from collections import defaultdict, deque
from threading import Lock
import time


class LoginRateLimiter:
    """Thread-safe sliding-window rate limiter for login attempts."""

    def __init__(
        self,
        *,
        max_per_account: int = 5,
        max_per_ip: int = 15,
        window_seconds: int = 60,
    ) -> None:
        self.max_per_account = max_per_account
        self.max_per_ip = max_per_ip
        self.window_seconds = window_seconds
        self._account_attempts: dict[str, deque[float]] = defaultdict(deque)
        self._ip_attempts: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def _prune(self, bucket: deque[float], now: float) -> None:
        cutoff = now - self.window_seconds
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

    def is_blocked(self, *, username: str, ip_address: str | None) -> tuple[bool, int]:
        """Return (blocked, retry_after_seconds)."""
        now = time.monotonic()
        with self._lock:
            acct_key = username.lower()
            acct_bucket = self._account_attempts[acct_key]
            self._prune(acct_bucket, now)
            if len(acct_bucket) >= self.max_per_account:
                retry_after = max(1, int(self.window_seconds - (now - acct_bucket[0])))
                return True, retry_after

            if ip_address:
                ip_bucket = self._ip_attempts[ip_address]
                self._prune(ip_bucket, now)
                if len(ip_bucket) >= self.max_per_ip:
                    retry_after = max(1, int(self.window_seconds - (now - ip_bucket[0])))
                    return True, retry_after

        return False, 0

    def record_failure(self, *, username: str, ip_address: str | None) -> None:
        now = time.monotonic()
        with self._lock:
            acct_key = username.lower()
            self._prune(self._account_attempts[acct_key], now)
            self._account_attempts[acct_key].append(now)
            if ip_address:
                self._prune(self._ip_attempts[ip_address], now)
                self._ip_attempts[ip_address].append(now)

    def reset(self, *, username: str, ip_address: str | None) -> None:
        with self._lock:
            self._account_attempts.pop(username.lower(), None)
            if ip_address:
                self._ip_attempts.pop(ip_address, None)


login_rate_limiter = LoginRateLimiter()
