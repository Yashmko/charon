from __future__ import annotations

import json

import pytest
from charon.capture import CaptureConfig, HeaderAction
from charon.detect import BolaRule, RuleConfig
from charon.detect.rules_missing_authz import MissingAuthzRule
from charon.detect.signals import (
    MAX_FIELD_TRAVERSAL_DEPTH,
    SENSITIVE_LEAF_NAMES,
    AuthSignal,
    authentication_signal,
    count_data_fields,
    has_auth_header,
    iter_leaf_fields,
    sensitive_field_names,
)

from tests.detect.conftest import make_input


def test_iter_leaf_fields_descends_into_nested_structures() -> None:
    payload = {
        "id": 1,
        "users": [
            {"username": "a", "password": "h1"},
            {"username": "b", "nested": {"ssn": "111"}},
        ],
    }
    fields = dict(
        (path, (key, value)) for path, key, value in iter_leaf_fields(payload, "body")
    )
    assert fields["body.users[0].password"] == ("password", "h1")
    assert fields["body.users[1].nested.ssn"] == ("ssn", "111")
    assert fields["body.id"] == ("id", "1")


def test_count_data_fields_counts_nested_leaves() -> None:
    body = (
        b'{"id": 1, "users": [{"username": "a", "password": "h1"},'
        b' {"username": "b", "password": "h2"}]}'
    )
    item = make_input(
        baseline_include_auth=False, baseline_body=body, replay_body=body
    )
    # Four non-volatile leaves: two usernames and two passwords.
    assert count_data_fields(item) == 4


def test_count_data_fields_ignores_non_json_bodies() -> None:
    item = make_input(baseline_include_auth=False, baseline_body=b"not json")
    assert count_data_fields(item) == 0


def test_count_data_fields_ignores_oversized_bodies() -> None:
    from charon.detect.signals import MAX_BODY_BYTES_FOR_FIELD_ANALYSIS

    body = (
        b'{"id": 1, "pad": "' + b"x" * MAX_BODY_BYTES_FOR_FIELD_ANALYSIS + b'"}'
    )
    item = make_input(baseline_include_auth=False, baseline_body=body)
    assert count_data_fields(item) == 0


def test_sensitive_field_names_are_nested_and_deduplicated() -> None:
    body = (
        b'{"users": [{"username": "a", "password": "h1"},'
        b' {"username": "b", "password": "h2", "ssn": "111"}]}'
    )
    item = make_input(
        baseline_include_auth=False, baseline_body=body, replay_body=body
    )
    assert sensitive_field_names(item) == ("password", "ssn")


def test_sensitive_field_names_excludes_general_pii() -> None:
    body = b'{"id": 1, "email": "a@example.test", "username": "a"}'
    item = make_input(
        baseline_include_auth=False, baseline_body=body, replay_body=body
    )
    assert sensitive_field_names(item) == ()


def test_sensitive_leaf_names_include_credential_and_financial_terms() -> None:
    assert {"password", "access_token", "ssn", "credit_card"} <= SENSITIVE_LEAF_NAMES


def test_has_auth_header_is_case_insensitive() -> None:
    item = make_input()
    assert has_auth_header(item) is True
    unauthenticated = make_input(baseline_include_auth=False)
    assert has_auth_header(unauthenticated) is False
    assert authentication_signal(unauthenticated) is AuthSignal.ABSENT


@pytest.mark.parametrize(
    "name", ["Authorization", "Proxy-Authorization", "X-API-Key", "x-AUTH-token"]
)
def test_standard_auth_methods_are_recognized(name: str) -> None:
    body = b'{"password":"synthetic","owner":"userA"}'
    item = make_input(
        baseline_request_headers=((name, "<redacted>"),),
        baseline_body=body, replay_body=body,
    )
    assert has_auth_header(item)
    assert authentication_signal(item) is AuthSignal.PRESENT
    assert BolaRule().evaluate(item) is not None
    assert MissingAuthzRule().evaluate(item) is None


def test_empty_auth_header_does_not_prove_authentication() -> None:
    # Capture redaction hides the original value, so test with visible bytes.
    item = make_input(
        baseline_request_headers=(("X-API-Key", "  "),),
        capture_config=CaptureConfig(sensitive_header_action=HeaderAction.KEEP),
    )
    assert authentication_signal(item) is AuthSignal.ABSENT


def test_session_cookie_and_tracking_cookie_are_distinguished() -> None:
    # KEEP is only used here to test the visible-name branch with fake values;
    # the real capture default redacts the entire Cookie header value.
    keep = CaptureConfig(sensitive_header_action=HeaderAction.KEEP)
    session = make_input(
        baseline_request_headers=(("Cookie", "theme=dark; sessionid=fake"),),
        capture_config=keep,
    )
    tracking = make_input(
        baseline_request_headers=(("Cookie", "theme=dark; analytics=1"),),
        capture_config=keep,
    )
    assert authentication_signal(session) is AuthSignal.PRESENT
    assert authentication_signal(tracking) is AuthSignal.ABSENT
    assert not has_auth_header(tracking)


def test_redacted_cookie_needs_explicit_auth_declaration() -> None:
    header = (("Cookie", "sessionid=not-a-real-token"),)
    ambiguous = make_input(baseline_request_headers=header)
    assert ambiguous.baseline_exchange.request.headers == (("cookie", "<redacted>"),)
    assert authentication_signal(ambiguous) is AuthSignal.UNKNOWN
    assert not has_auth_header(ambiguous)
    # The redacted capture looks the same for a tracking-only cookie. Even a
    # replay with a known session cookie cannot prove the baseline had one.
    tracking = make_input(
        baseline_request_headers=(("Cookie", "analytics=1"),),
    )
    assert authentication_signal(tracking) is AuthSignal.UNKNOWN
    authenticated = make_input(
        baseline_request_headers=header,
        configured_auth_header_names=frozenset({"COOKIE"}),
    )
    assert authentication_signal(authenticated) is AuthSignal.PRESENT
    assert has_auth_header(authenticated)
    # The missing-authz rule must not claim "no auth" when cookie names were
    # redacted and the captured cookie's purpose cannot be determined.
    sensitive = make_input(
        baseline_request_headers=header,
        baseline_body=b'{"password":"synthetic","name":"a"}',
        replay_body=b'{"password":"synthetic","name":"a"}',
    )
    assert MissingAuthzRule().evaluate(sensitive) is None


def test_custom_auth_must_be_explicit_not_any_extra_header() -> None:
    item = make_input(baseline_request_headers=(("X-Login-Session", "opaque"),))
    assert authentication_signal(item) is AuthSignal.ABSENT
    assert has_auth_header(
        item, auth_header_names=frozenset({"X-Login-Session"})
    )
    assert has_auth_header(
        make_input(
            baseline_request_headers=(("X-Login-Session", "opaque"),),
            configured_auth_header_names=frozenset({"X-Login-Session"}),
        )
    )
    # A configured custom session Cookie is an explicit operator declaration;
    # the raw cookie name cannot be recovered from a redacted capture.
    cookie = make_input(baseline_request_headers=(("Cookie", "my_session=fake"),))
    assert has_auth_header(cookie, auth_header_names=frozenset({"COOKIE"}))
    config = RuleConfig(auth_header_names=frozenset({"X-Login-Session"}))
    assert BolaRule(config).evaluate(item) is not None
    assert BolaRule().evaluate(item) is None


def test_deep_json_is_bounded_without_recursive_generator() -> None:
    parsed = json.loads("[" * 900 + '{"password":"x"}' + "]" * 900)
    assert list(iter_leaf_fields(parsed, "body")) == []
    body = b"[" * 600 + b'{"password":"x"}' + b"]" * 600
    item = make_input(baseline_body=body, replay_body=body)
    assert count_data_fields(item) == 0
    assert sensitive_field_names(item) == ()


def test_leaf_depth_limit_is_inclusive() -> None:
    at_limit: object = "visible"
    for _ in range(MAX_FIELD_TRAVERSAL_DEPTH):
        at_limit = [at_limit]
    fields = list(iter_leaf_fields(at_limit, "body"))
    assert fields == [
        ("body" + "[0]" * MAX_FIELD_TRAVERSAL_DEPTH, "body", "visible")
    ]
    assert list(iter_leaf_fields([at_limit], "body")) == []


def test_leaf_node_budget_is_bounded(monkeypatch: pytest.MonkeyPatch) -> None:
    import charon.detect.signals as signals

    monkeypatch.setattr(signals, "MAX_FIELD_TRAVERSAL_NODES", 6)
    assert len(list(iter_leaf_fields([0] * 5, "body"))) == 5
    assert list(iter_leaf_fields([0] * 6, "body")) == []
