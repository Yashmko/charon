"""Fail closed before any CLI replay, including with injected transports."""

import math
import re
from urllib.parse import urlsplit

from charon.model import CapturedExchange
from charon.replay import ReplayCredential

_BLOCKED = {
    "x-http-method-override",
    "x-method-override",
    "x-http-method",
    "proxy-authorization",
    "transfer-encoding",
}


def _origin(url: str, *, scope: bool = False) -> tuple[str, str, int]:
    if not url.isascii() or re.search(r"[\x00-\x20\x7f\\#]", url):
        raise ValueError
    parts = urlsplit(url)
    host = parts.hostname
    if not host or parts.username is not None or "%" in parts.netloc:
        raise ValueError
    if scope and (parts.path not in ("", "/") or "?" in url):
        raise ValueError
    if parts.scheme == "http":
        if host not in {"127.0.0.1", "::1"}:
            raise ValueError
    elif parts.scheme != "https":
        raise ValueError
    port = parts.port
    authority = f"[{host}]" if ":" in host else host
    if port is not None:
        authority += f":{port}"
    if parts.netloc.lower() != authority or port == 0:
        raise ValueError
    return parts.scheme, host, port or (443 if parts.scheme == "https" else 80)


def preflight(
    scope: str,
    exchanges: list[CapturedExchange],
    credentials: list[ReplayCredential],
    timeout: float,
    allow_writes: bool,
) -> None:
    expected = _origin(scope, scope=True)
    if not math.isfinite(timeout) or timeout <= 0:
        raise ValueError
    labels = set()
    for credential in credentials:
        if not credential.label.strip() or credential.label in labels:
            raise ValueError
        labels.add(credential.label)
        for key, val in credential.cookies:
            if not key.strip() or not val.strip() or ";" in key + val:
                raise ValueError
        headers = credential.auth_headers()
        if not headers:
            raise ValueError
        for name, value in headers:
            if name in _BLOCKED | {"host", "content-length", "connection"}:
                raise ValueError
            if not re.fullmatch(r"[a-z0-9_-]+", name) or not value.strip():
                raise ValueError
            if not value.isascii() or not value.isprintable():
                raise ValueError
        for secret in (credential.bearer_token, credential.api_key):
            if secret is not None and not secret.strip():
                raise ValueError
    methods = {"GET", "HEAD", "OPTIONS"}
    if allow_writes:
        methods.update({"POST", "PUT", "PATCH", "DELETE"})
    for exchange in exchanges:
        if _origin(exchange.url) != expected or exchange.method not in methods:
            raise ValueError
        for key, val in exchange.request.headers:
            if (
                key.lower() == "host"
                and val.lower() != urlsplit(exchange.url).netloc.lower()
            ):
                raise ValueError
            if key.lower() in _BLOCKED:
                raise ValueError
