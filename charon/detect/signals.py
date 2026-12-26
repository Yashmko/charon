"""Shared deterministic signal extraction for detection rules.

Pure helpers over a :class:`~charon.detect.input.DetectionInput`: conservative
classification of the baseline's authentication headers, and bounded JSON
body field analysis (nested leaf enumeration, volatile-field filtering, and
sensitive-property detection).

This module contains **no rule logic**. It exists so every rule reads the
same observable signals in the same deterministic way; adding a rule never
means re-implementing body traversal or header checks.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from enum import Enum
from http.cookies import CookieError, SimpleCookie
from typing import Any

from charon.capture.config import REDACTED_PLACEHOLDER
from charon.detect.input import DetectionInput

__all__ = [
    "AUTH_HEADER_NAMES",
    "AuthSignal",
    "MAX_BODY_BYTES_FOR_FIELD_ANALYSIS",
    "MAX_FIELD_TRAVERSAL_DEPTH",
    "MAX_FIELD_TRAVERSAL_NODES",
    "SESSION_COOKIE_NAMES",
    "SENSITIVE_LEAF_NAMES",
    "VOLATILE_LEAF_NAMES",
    "authentication_signal",
    "count_data_fields",
    "has_auth_header",
    "iter_leaf_fields",
    "sensitive_field_names",
]

#: Standard credential-bearing request header names. An arbitrary header (or
#: every Cookie header) is NOT evidence of authentication by itself.
AUTH_HEADER_NAMES: frozenset[str] = frozenset(
    {"authorization", "proxy-authorization", "x-api-key", "x-auth-token"}
)

#: Recognizable session cookie names, not all cookie names. Operators can
#: explicitly designate a different cookie as authentication when configuring
#: their replay credentials or RuleConfig.
SESSION_COOKIE_NAMES: frozenset[str] = frozenset(
    {
        "session", "sessionid", "session_id", "sid", "connect.sid",
        "jsessionid", "phpsessid", "laravel_session",
        "__host-session", "__secure-session",
    }
)


class AuthSignal(Enum):
    """What captured headers actually establish about baseline authentication.

    A redacted Cookie header with no configured session method is UNKNOWN:
    its name was removed by capture redaction, so neither a BOLA claim nor an
    unauthenticated-access claim is justified from that header alone.
    """

    PRESENT = "present"
    ABSENT = "absent"
    UNKNOWN = "unknown"

#: JSON leaf-key names whose values are expected to vary run-to-run and carry
#: no access-control signal. Matched case-insensitively. Used only for the
#: ``body_field_count`` subject fact, never to suppress a finding.
VOLATILE_LEAF_NAMES: frozenset[str] = frozenset(
    {
        "id",
        "uuid",
        "guid",
        "count",
        "total",
        "page",
        "offset",
        "limit",
        "timestamp",
        "created_at",
        "updated_at",
        "deleted_at",
    }
)

#: JSON leaf-key names that denote a credential, financial, or identity
#: secret. Their presence in a cross-identity response is the observable
#: signal for excessive property exposure (BOPLA) and for unauthenticated
#: access to sensitive data (the internal missing-authorization heuristic).
#: This is a fixed, declarative set -- never a learned or heuristic score.
SENSITIVE_LEAF_NAMES: frozenset[str] = frozenset(
    {
        "password",
        "password_hash",
        "passwd",
        "pwd",
        "secret",
        "secret_key",
        "api_key",
        "apikey",
        "token",
        "access_token",
        "refresh_token",
        "id_token",
        "private_key",
        "ssn",
        "social_security",
        "credit_card",
        "card_number",
        "cvv",
        "pin",
        "salt",
    }
)


def authentication_signal(
    item: DetectionInput,
    *,
    auth_header_names: frozenset[str] = frozenset(),
) -> AuthSignal:
    """Classify *baseline* authentication from credential-bearing headers.

    Standard auth headers and explicitly configured custom headers count when
    nonempty. A Cookie counts only if its visible name is a known session name,
    or the operator explicitly designated Cookie as authentication. Capture
    redacts Cookie values including names by default, so an undeclared
    redacted Cookie is UNKNOWN, even if the replay credential has cookies.
    Neither an arbitrary cookie nor an arbitrary replay extra header counts.
    This checks credential *presence*, not whether the server validated it.
    """
    configured = frozenset(name.lower() for name in auth_header_names)
    configured |= frozenset(
        name.lower() for name in item.configured_auth_header_names
    )
    unknown_cookie = False
    for name, value in item.baseline_exchange.request.headers:
        name = name.lower()
        value = value.strip()
        if not value:
            continue
        if name == "cookie":
            if name in configured:
                return AuthSignal.PRESENT
            if value == REDACTED_PLACEHOLDER:
                unknown_cookie = True
                continue
            # Reject malformed or very large cookie strings without trying to
            # infer unauthenticated access from unreadable cookie material.
            if len(value) > 16_384:
                unknown_cookie = True
                continue
            cookies = SimpleCookie()
            try:
                cookies.load(value)
            except CookieError:
                unknown_cookie = True
                continue
            if any(
                cookie_name.lower() in SESSION_COOKIE_NAMES and morsel.value
                for cookie_name, morsel in cookies.items()
            ):
                return AuthSignal.PRESENT
            if not cookies:
                unknown_cookie = True
            continue
        if name in AUTH_HEADER_NAMES or name in configured:
            return AuthSignal.PRESENT
    return AuthSignal.UNKNOWN if unknown_cookie else AuthSignal.ABSENT


def has_auth_header(
    item: DetectionInput,
    *,
    auth_header_names: frozenset[str] = frozenset(),
) -> bool:
    """Whether baseline auth is supported by headers (not just possible)."""
    return (
        authentication_signal(item, auth_header_names=auth_header_names)
        is AuthSignal.PRESENT
    )


def _leaf_key(path: str) -> str:
    """Return the leaf key name of a flattened body path.

    Strips a trailing list index so ``body.items[2]`` -> ``items`` and
    ``body.user.id`` -> ``id``.
    """
    last = path.rsplit(".", 1)[-1]
    bracket = last.find("[")
    if bracket != -1:
        last = last[:bracket]
    return last


def _render_scalar(value: Any) -> str:
    """Render a scalar JSON value as a stable string."""
    if isinstance(value, str):
        return value
    if isinstance(value, bool):
        return "true" if value else "false"
    if value is None:
        return "null"
    return json.dumps(value, sort_keys=True, ensure_ascii=True)


#: Inclusive maximum nesting depth of JSON fields relative to the root. A
#: deeper subtree is skipped, rather than recursing until Python's stack
#: limit. This bound applies even to callers passing pre-parsed objects.
MAX_FIELD_TRAVERSAL_DEPTH = 128

#: Maximum nodes visited, including containers. Large containers are not
#: expanded when their immediate children exceed the remaining budget.
MAX_FIELD_TRAVERSAL_NODES = 100_000


def iter_leaf_fields(
    payload: Any, prefix: str
) -> Iterator[tuple[str, str, str]]:
    """Yield ``(path, leaf_key, rendered_value)`` within fixed work limits.

    Depth-first traversal is iterative, with sorted object keys and ascending
    list indices for deterministic results. Subtrees past the depth or node
    budget are omitted (never treated as scalar leaves); this can lead to
    missed fields, but cannot create a fabricated sensitive-property name.
    """
    stack: list[tuple[Any, str, int]] = [(payload, prefix, 0)]
    visited = 0
    while stack and visited < MAX_FIELD_TRAVERSAL_NODES:
        value, path, depth = stack.pop()
        visited += 1
        if isinstance(value, dict):
            if depth >= MAX_FIELD_TRAVERSAL_DEPTH:
                continue
            if len(value) > MAX_FIELD_TRAVERSAL_NODES - visited - len(stack):
                return
            for key in sorted(value, reverse=True):
                stack.append((value[key], f"{path}.{key}", depth + 1))
        elif isinstance(value, list):
            if depth >= MAX_FIELD_TRAVERSAL_DEPTH:
                continue
            if len(value) > MAX_FIELD_TRAVERSAL_NODES - visited - len(stack):
                return
            for index in range(len(value) - 1, -1, -1):
                stack.append((value[index], f"{path}[{index}]", depth + 1))
        else:
            yield path, _leaf_key(path), _render_scalar(value)


#: Bodies larger than this are not traversed for field analysis. This mirrors
#: the comparison engine's structured-diff limit so a pathological capture
#: cannot make detection unbounded.
MAX_BODY_BYTES_FOR_FIELD_ANALYSIS = 1_048_576


def _baseline_json(item: DetectionInput) -> Any | None:
    """Parse the baseline response body as JSON, or return ``None``.

    Returns ``None`` for missing, oversized, non-JSON, or pathologically
    nested bodies; callers treat that as "no analyzable fields".
    """
    body = item.baseline_exchange.response.body
    if body is None or len(body) > MAX_BODY_BYTES_FOR_FIELD_ANALYSIS:
        return None
    try:
        return json.loads(body.decode("utf-8"))
    except (ValueError, UnicodeDecodeError, RecursionError):
        return None


def count_data_fields(item: DetectionInput) -> int:
    """Count non-volatile leaf fields in the baseline response body.

    Fields are counted at every nesting depth, so a response that wraps its
    records under a single key (for example ``{"users": [{...}, ...]}``) is
    counted correctly instead of as one field.
    """
    payload = _baseline_json(item)
    if payload is None:
        return 0
    return sum(
        1
        for _path, key, _value in iter_leaf_fields(payload, "body")
        if key.lower() not in VOLATILE_LEAF_NAMES
    )


def sensitive_field_names(item: DetectionInput) -> tuple[str, ...]:
    """Return the sorted sensitive leaf-key names present in the body."""
    payload = _baseline_json(item)
    if payload is None:
        return ()
    names = {
        key.lower()
        for _path, key, _value in iter_leaf_fields(payload, "body")
        if key.lower() in SENSITIVE_LEAF_NAMES
    }
    return tuple(sorted(names))
