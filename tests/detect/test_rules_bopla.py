from __future__ import annotations

from charon.detect import BoplaRule, RuleConfig
from charon.model import OwaspClass, Severity

from tests.detect.conftest import make_input

_NESTED_SENSITIVE = (
    b'{"users": [{"username": "userB", "password": "hash-b",'
    b' "email": "b@x.test"}]}'
)


def test_bopla_fires_on_nested_sensitive_exposure() -> None:
    # Unauthenticated baseline: BOLA is suppressed, so the property-level
    # exposure is reported instead. The sensitive field is nested one level
    # down, which the old top-level-only counter missed.
    item = make_input(
        baseline_include_auth=False,
        baseline_body=_NESTED_SENSITIVE,
        replay_body=_NESTED_SENSITIVE,
    )
    match = BoplaRule().evaluate(item)
    assert match is not None
    assert match.owasp_class is OwaspClass.API3_BOPLA
    assert match.subject["body_field_count"].value == "3"
    assert match.subject["sensitive_field_count"].value == "1"
    assert match.subject["sensitive_fields"].value == "password"
    assert match.subject["baseline_account"].value == "userA"
    assert match.subject["replay_identity"].value == "userB"


def test_bopla_counts_fields_at_every_depth() -> None:
    body = (
        b'{"id": 1, "owner": "userA", "nested": {"secret": "s",'
        b' "tags": ["a", "b"]}, "items": [{"sku": "x", "qty": 2}]}'
    )
    item = make_input(
        baseline_include_auth=False,
        baseline_body=body,
        replay_body=body,
    )
    match = BoplaRule().evaluate(item)
    assert match is not None
    # Non-volatile leaves: owner, nested.secret, nested.tags[0], nested.tags[1],
    # items[0].sku, items[0].qty == 6.
    assert match.subject["body_field_count"].value == "6"


def test_bopla_does_not_fire_same_identity() -> None:
    item = make_input(
        baseline_account="userA",
        replay_identity="userA",
        baseline_include_auth=False,
        baseline_body=_NESTED_SENSITIVE,
        replay_body=_NESTED_SENSITIVE,
    )
    assert BoplaRule().evaluate(item) is None


def test_bopla_does_not_fire_when_replay_denied() -> None:
    item = make_input(
        baseline_include_auth=False,
        baseline_body=_NESTED_SENSITIVE,
        replay_status=403,
        replay_body=b'{"error": "forbidden"}',
    )
    assert BoplaRule().evaluate(item) is None


def test_bopla_does_not_fire_when_body_differs() -> None:
    # Redacted replay response -> no clean property exposure.
    item = make_input(
        baseline_include_auth=False,
        baseline_body=_NESTED_SENSITIVE,
        replay_body=b'{"users": [{"username": "userB"}]}',
    )
    assert BoplaRule().evaluate(item) is None


def test_bopla_does_not_fire_without_sensitive_field() -> None:
    body = b'{"id": 8821, "owner": "userA", "email": "a@x.test"}'
    item = make_input(
        baseline_include_auth=False,
        baseline_body=body,
        replay_body=body,
    )
    assert BoplaRule().evaluate(item) is None


def test_bopla_does_not_fire_on_identifier_only_body() -> None:
    item = make_input(
        baseline_include_auth=False,
        baseline_body=b'{"id": 8821, "owner": "userA"}',
        replay_body=b'{"id": 8821, "owner": "userA"}',
    )
    assert BoplaRule().evaluate(item) is None


def test_bopla_does_not_fire_on_body_below_threshold() -> None:
    # One sensitive field but only one non-volatile data field.
    body = b'{"id": 8821, "password": "hash-a"}'
    item = make_input(
        baseline_include_auth=False,
        baseline_body=body,
        replay_body=body,
    )
    assert BoplaRule().evaluate(item) is None


def test_bopla_does_not_fire_when_bola_already_explains() -> None:
    # Authenticated baseline + cross-account identical body -> BOLA is the
    # primary finding; BOPLA must not double-report the same bytes.
    body = b'{"id": 8821, "owner": "userA", "password": "hash-a"}'
    item = make_input(baseline_body=body, replay_body=body)
    assert BoplaRule().evaluate(item) is None


def test_bopla_respects_disable_flag() -> None:
    item = make_input(
        baseline_include_auth=False,
        baseline_body=_NESTED_SENSITIVE,
        replay_body=_NESTED_SENSITIVE,
    )
    rule = BoplaRule(RuleConfig(enable_bopla=False))
    assert rule.evaluate(item) is None


def test_bopla_severity_is_configurable() -> None:
    item = make_input(
        baseline_include_auth=False,
        baseline_body=_NESTED_SENSITIVE,
        replay_body=_NESTED_SENSITIVE,
    )
    rule = BoplaRule(RuleConfig(bopla_severity=Severity.CRITICAL))
    match = rule.evaluate(item)
    assert match is not None
    assert match.severity is Severity.CRITICAL


def test_bopla_configurable_min_data_fields() -> None:
    body = b'{"id": 8821, "owner": "userA", "password": "hash-a"}'
    item = make_input(
        baseline_include_auth=False,
        baseline_body=body,
        replay_body=body,
    )
    rule = BoplaRule(RuleConfig(bopla_min_data_fields=1))
    match = rule.evaluate(item)
    assert match is not None
    assert match.subject["body_field_count"].value == "2"


def test_bopla_does_not_fire_on_empty_body() -> None:
    item = make_input(
        baseline_include_auth=False,
        baseline_body=None,
        replay_body=None,
    )
    assert BoplaRule().evaluate(item) is None
