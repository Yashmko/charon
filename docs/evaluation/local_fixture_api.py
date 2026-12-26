#!/usr/bin/env python3
"""A disposable, dependency-free local API fixture with labelled behaviour.

This server exists only for Charon's deterministic detection evaluation. It
uses the Python standard library so the evaluation needs no third-party
packages, binds to loopback only when started through
:func:`serve_on_loopback`, and returns byte-for-byte deterministic JSON.

Every route's intended authorization behaviour is documented in
``local_fixture_ground_truth.json``. The fixture is intentionally a mix of
vulnerable and correctly-enforced routes so detection precision and recall can
be measured against explicit positive and negative controls.
"""

from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

__all__ = [
    "FixtureUser",
    "FixtureObject",
    "FixtureResponse",
    "build_handler",
    "serve_on_loopback",
]

_FIXTURE_USERS: tuple[dict[str, Any], ...] = (
    {
        "id": 1,
        "username": "alice",
        "role": "user",
        "token": "alice-token",
        "password": "hash-alice",
        "email": "alice@example.test",
    },
    {
        "id": 2,
        "username": "bob",
        "role": "user",
        "token": "bob-token",
        "password": "hash-bob",
        "email": "bob@example.test",
    },
    {
        "id": 3,
        "username": "carol",
        "role": "moderator",
        "token": "carol-token",
        "password": "hash-carol",
        "email": "carol@example.test",
    },
    {
        "id": 4,
        "username": "dave",
        "role": "admin",
        "token": "dave-token",
        "password": "hash-dave",
        "email": "dave@example.test",
    },
)

_FIXTURE_OBJECTS: tuple[dict[str, Any], ...] = (
    {
        "id": 101,
        "owner_id": 1,
        "owner": "alice",
        "name": "alice-notebook",
    },
    {
        "id": 102,
        "owner_id": 2,
        "owner": "bob",
        "name": "bob-notebook",
    },
    {
        "id": 103,
        "owner_id": 3,
        "owner": "carol",
        "name": "carol-private-notebook",
    },
)

_TOKENS: dict[str, dict[str, Any]] = {
    user["token"]: user for user in _FIXTURE_USERS
}


class FixtureUser:
    """Authenticated identity resolved from a bearer token."""

    def __init__(self, record: dict[str, Any]) -> None:
        self.id: int = record["id"]
        self.username: str = record["username"]
        self.role: str = record["role"]


class FixtureObject:
    """A stored object with a single owner."""

    def __init__(self, record: dict[str, Any]) -> None:
        self.record: dict[str, Any] = record

    @property
    def id(self) -> int:
        return int(self.record["id"])

    @property
    def owner_id(self) -> int:
        return int(self.record["owner_id"])


class FixtureResponse:
    """A deterministic JSON response."""

    def __init__(self, status: int, payload: Any) -> None:
        self.status = status
        self.payload = payload

    def body(self) -> bytes:
        return json.dumps(
            self.payload, sort_keys=True, separators=(",", ":")
        ).encode("utf-8")


def _error(message: str) -> FixtureResponse:
    return FixtureResponse(400, {"error": message})


def _forbidden(message: str = "forbidden") -> FixtureResponse:
    return FixtureResponse(403, {"error": message})


def _unauthorized(message: str = "authentication required") -> FixtureResponse:
    return FixtureResponse(401, {"error": message})


def _resolve_user(token: str | None) -> FixtureUser | None:
    if token is None:
        return None
    record = _TOKENS.get(token)
    return FixtureUser(record) if record is not None else None


def _find_object(object_id: int) -> FixtureObject | None:
    for record in _FIXTURE_OBJECTS:
        if int(record["id"]) == object_id:
            return FixtureObject(record)
    return None


def _directory(redacted: bool) -> FixtureResponse:
    users = []
    for user in _FIXTURE_USERS:
        entry = {"username": user["username"], "email": user["email"]}
        if not redacted:
            entry["password"] = user["password"]
        users.append(entry)
    return FixtureResponse(200, {"users": users})


def handle_request(
    method: str,
    path: str,
    token: str | None,
    body: bytes | None,
) -> FixtureResponse:
    """Route one request and return a deterministic response.

    The routing table mirrors the labelled ground truth:

    * ``GET /objects/{id}`` -- any authenticated identity (broken object
      authorization).
    * ``GET /objects/{id}/private`` -- owner only (correct object
      authorization).
    * ``GET /directory`` -- no authentication, nested password exposure.
    * ``GET /directory/redacted`` -- no authentication, no sensitive field.
    * ``POST /admin/export`` -- moderators are forbidden but regular users
      succeed (broken function authorization).
    * ``POST /admin/purge`` -- admin only, answering ``401`` to non-admins.
    * ``POST /admin/purge403`` -- admin only, answering ``403`` to non-admins.
    * ``GET /public/status`` -- intentionally public, non-sensitive.
    """
    del body  # The fixture never reads a request body.
    segments = [segment for segment in path.split("/") if segment]

    if method == "GET" and path == "/public/status":
        return FixtureResponse(200, {"status": "ok", "version": "1.0"})

    if method == "GET" and path == "/directory":
        return _directory(redacted=False)

    if method == "GET" and path == "/directory/redacted":
        return _directory(redacted=True)

    if method == "GET" and len(segments) == 2 and segments[0] == "objects":
        user = _resolve_user(token)
        if user is None:
            return _unauthorized()
        try:
            object_id = int(segments[1])
        except ValueError:
            return _error("invalid object id")
        obj = _find_object(object_id)
        if obj is None:
            return FixtureResponse(404, {"error": "not found"})
        return FixtureResponse(200, dict(obj.record))

    if (
        method == "GET"
        and len(segments) == 3
        and segments[0] == "objects"
        and segments[2] == "private"
    ):
        user = _resolve_user(token)
        if user is None:
            return _unauthorized()
        try:
            object_id = int(segments[1])
        except ValueError:
            return _error("invalid object id")
        obj = _find_object(object_id)
        if obj is None:
            return FixtureResponse(404, {"error": "not found"})
        if obj.owner_id != user.id:
            return _forbidden("object is owned by another identity")
        return FixtureResponse(200, dict(obj.record))

    if method == "POST" and path == "/admin/export":
        user = _resolve_user(token)
        if user is None:
            return _unauthorized()
        if user.role == "moderator":
            return _forbidden("moderators may not export")
        return FixtureResponse(200, {"status": "ok", "records": 100})

    if method == "POST" and path == "/admin/purge":
        user = _resolve_user(token)
        if user is None:
            return _unauthorized()
        if user.role != "admin":
            return _unauthorized("only admins may purge")
        return FixtureResponse(200, {"status": "ok", "purged": True})

    if method == "POST" and path == "/admin/purge403":
        user = _resolve_user(token)
        if user is None:
            return _unauthorized()
        if user.role != "admin":
            return _forbidden("only admins may purge")
        return FixtureResponse(200, {"status": "ok", "purged": True})

    return FixtureResponse(404, {"error": "not found"})


def build_handler() -> type[BaseHTTPRequestHandler]:
    """Build a ``BaseHTTPRequestHandler`` subclass bound to :func:`handle_request`."""

    class FixtureHandler(BaseHTTPRequestHandler):
        server_version = "CharonFixture/1.0"

        def _dispatch(self, method: str) -> None:
            raw_token = self.headers.get("Authorization")
            token: str | None = None
            if raw_token is not None and raw_token.startswith("Bearer "):
                token = raw_token[len("Bearer ") :]
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                length = 0
            body = self.rfile.read(length) if length > 0 else None
            path = self.path.split("?", 1)[0]
            response = handle_request(method, path, token, body)
            payload = response.body()
            self.send_response(response.status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self) -> None:  # noqa: N802 - stdlib naming
            self._dispatch("GET")

        def do_POST(self) -> None:  # noqa: N802 - stdlib naming
            self._dispatch("POST")

        def log_message(self, format: str, *args: Any) -> None:
            del format, args

    return FixtureHandler


def serve_on_loopback() -> tuple[ThreadingHTTPServer, threading.Thread, str]:
    """Start the fixture on an ephemeral loopback port.

    Returns the server, its daemon thread, and the base URL. The caller owns
    :meth:`ThreadingHTTPServer.shutdown`.
    """
    server = ThreadingHTTPServer(("127.0.0.1", 0), build_handler())
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    port = server.server_address[1]
    return server, thread, f"http://127.0.0.1:{port}"
