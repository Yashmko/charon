from __future__ import annotations

from charon.detect.signals import (
    SENSITIVE_LEAF_NAMES,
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
