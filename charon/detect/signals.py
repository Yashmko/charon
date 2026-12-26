"""Shared deterministic signal extraction for detection rules.

Pure helpers over a :class:`~charon.detect.input.DetectionInput`: presence of
an authentication header on the baseline request, and JSON body field
analysis (nested leaf enumeration, volatile-field filtering, and
sensitive-property detection).

This module contains **no rule logic**. It exists so every rule reads the
same observable signals in the same deterministic way; adding a rule never
means re-implementing body traversal or header checks.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from typing import Any

from charon.detect.input import DetectionInput

__all__ = [
    "AUTH_HEADER_NAMES",
    "MAX_BODY_BYTES_FOR_FIELD_ANALYSIS",
    "SENSITIVE_LEAF_NAMES",
    "VOLATILE_LEAF_NAMES",
    "count_data_fields",
    "has_auth_header",
    "iter_leaf_fields",
    "sensitive_field_names",
]

#: Request header names that carry an authentication credential. Matched
#: case-insensitively.
AUTH_HEADER_NAMES: frozenset[str] = frozenset(
    {
        "authorization",
        "proxy-authorization",
    }
)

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


def has_auth_header(item: DetectionInput) -> bool:
    """Return ``True`` if the baseline request carried an auth header."""
    return any(
        name.lower() in AUTH_HEADER_NAMES
        for name, _ in item.baseline_exchange.request.headers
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


def iter_leaf_fields(
    payload: Any, prefix: str
) -> Iterator[tuple[str, str, str]]:
    """Yield ``(path, leaf_key, rendered_value)`` for every scalar leaf.

    Object keys are visited in sorted order and list items by index, so the
    traversal is deterministic. Nested objects and arrays are descended into;
    a rule that only inspected top-level fields would miss exactly the
    wrapped records that real excessive-exposure responses use.
    """
    if isinstance(payload, dict):
        for key in sorted(payload):
            yield from iter_leaf_fields(payload[key], f"{prefix}.{key}")
    elif isinstance(payload, list):
        for index, value in enumerate(payload):
            yield from iter_leaf_fields(value, f"{prefix}[{index}]")
    else:
        yield prefix, _leaf_key(prefix), _render_scalar(payload)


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
