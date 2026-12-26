"""Tests for the individual deterministic rules."""

from __future__ import annotations

from charon.detect import BflaRule, BolaRule, DetectionInput, RuleConfig
from charon.model import ContentAddress, OwaspClass, Severity
from charon.ownership import OwnershipInference, OwnershipMap

from tests.detect.conftest import make_input


def test_bola_fires_on_cross_account_identical_grant(
    bola_input: DetectionInput,
) -> None:
    match = BolaRule().evaluate(bola_input)
    assert match is not None
    assert match.owasp_class is OwaspClass.API1_BOLA
    assert match.subject["baseline_account"].value == "userA"
    assert match.subject["replay_identity"].value == "userB"


def test_bola_does_not_fire_same_identity() -> None:
    item = make_input(baseline_account="userA", replay_identity="userA")
    assert BolaRule().evaluate(item) is None


def test_bola_does_not_fire_when_body_redacted() -> None:
    # Cross-account response differs -> redaction -> no clean exposure.
    item = make_input(
        baseline_body=b'{"id": 8821, "owner": "userA", "email": "a@x.test"}',
        replay_body=b'{"id": 8821, "owner": "userA"}',
    )
    assert BolaRule().evaluate(item) is None


def test_bola_does_not_fire_when_replay_denied() -> None:
    item = make_input(replay_status=403, replay_body=b'{"error": "no"}')
    assert BolaRule().evaluate(item) is None


def test_bola_respects_disable_flag(bola_input: DetectionInput) -> None:
    rule = BolaRule(RuleConfig(enable_bola=False))
    assert rule.evaluate(bola_input) is None


def test_bola_severity_is_configurable(bola_input: DetectionInput) -> None:
    rule = BolaRule(RuleConfig(bola_severity=Severity.CRITICAL))
    match = rule.evaluate(bola_input)
    assert match is not None
    assert match.severity is Severity.CRITICAL


def test_bfla_fires_on_denied_to_granted(bfla_input: DetectionInput) -> None:
    match = BflaRule().evaluate(bfla_input)
    assert match is not None
    assert match.owasp_class is OwaspClass.API5_BFLA


def test_bfla_does_not_fire_when_baseline_granted(
    bola_input: DetectionInput,
) -> None:
    # baseline granted -> not a denied->granted transition.
    assert BflaRule().evaluate(bola_input) is None


def test_bfla_does_not_fire_same_identity() -> None:
    item = make_input(
        baseline_account="userA",
        replay_identity="userA",
        baseline_status=403,
        baseline_body=b'{"error": "forbidden"}',
        replay_status=200,
        replay_body=b'{"ok": true}',
    )
    assert BflaRule().evaluate(item) is None


def test_bfla_does_not_fire_denied_stays_denied() -> None:
    item = make_input(
        baseline_status=403,
        baseline_body=b'{"error": "forbidden"}',
        replay_status=403,
        replay_body=b'{"error": "forbidden"}',
    )
    assert BflaRule().evaluate(item) is None


def test_bola_does_not_fire_when_baseline_unauthenticated() -> None:
    # BOLA compares access between accounts; an unauthenticated baseline has
    # no account context, so this is a missing-authentication signal instead.
    item = make_input(baseline_include_auth=False)
    assert BolaRule().evaluate(item) is None


def test_bola_requires_authentication_can_be_disabled() -> None:
    item = make_input(baseline_include_auth=False)
    rule = BolaRule(RuleConfig(bola_require_authenticated_baseline=False))
    assert rule.evaluate(item) is not None


def _ownership(owner: str, *, confidence: float = 0.85) -> OwnershipMap:
    return OwnershipMap(
        inferences=(
            OwnershipInference(
                url="https://api.example.test/api/invoices/8821",
                owning_account=owner,
                source_field="body.owner",
                source_exchange_id=ContentAddress("sha256:test"),
                confidence=confidence,
            ),
        )
    )


def test_bola_preserves_third_party_owner_exposure() -> None:
    # Both baseline and replay identities read a third user's object. The
    # inferred owner is context, not a reason to discard these observed grants.
    item = make_input(
        baseline_body=b'{"id":8821,"owner":"userC","name":"private"}',
        replay_body=b'{"id":8821,"owner":"userC","name":"private"}',
        ownership=_ownership("userC"),
    )
    match = BolaRule().evaluate(item)
    assert match is not None
    assert match.subject["ownership_confirmed"].value == "false"
    assert match.subject["inferred_owner"].value == "userC"
    assert match.subject["owner_inference_confidence"].value == "0.85"
    assert match.subject["ownership_relationship"].value == (
        "third-party-inferred-owner"
    )


def test_bola_does_not_flag_protected_third_party_object_when_replay_denied() -> None:
    item = make_input(
        baseline_body=b'{"id":8821,"owner":"userC","name":"private"}',
        replay_status=403,
        replay_body=b'{"error":"not your object"}',
        ownership=_ownership("userC"),
    )
    assert BolaRule().evaluate(item) is None


def test_bola_fires_when_owner_is_the_replay_identity() -> None:
    # Baseline reads an object owned by the replay identity: still a
    # cross-account object exposure.
    item = make_input(ownership=_ownership("userB"))
    assert BolaRule().evaluate(item) is not None


def test_bola_ignores_low_confidence_ownership_inference() -> None:
    # Weak account-label matches must not suppress a defensible finding.
    item = make_input(ownership=_ownership("userC", confidence=0.6))
    match = BolaRule().evaluate(item)
    assert match is not None
    assert match.subject["ownership_relationship"].value == "uncertain"


def test_bfla_does_not_fire_on_401_baseline() -> None:
    # 401 is an authentication boundary, not a function-level authorization
    # denial; legitimate admin-only routes often answer 401.
    item = make_input(
        baseline_status=401,
        baseline_body=b'{"error": "unauthorized"}',
        replay_status=200,
        replay_body=b'{"ok": true}',
    )
    assert BflaRule().evaluate(item) is None


def test_bfla_does_not_fire_on_404_baseline() -> None:
    item = make_input(
        baseline_status=404,
        baseline_body=b'{"error": "not found"}',
        replay_status=200,
        replay_body=b'{"ok": true}',
    )
    assert BflaRule().evaluate(item) is None


def test_bfla_denied_statuses_are_configurable() -> None:
    item = make_input(
        baseline_status=401,
        baseline_body=b'{"error": "unauthorized"}',
        replay_status=200,
        replay_body=b'{"ok": true}',
    )
    rule = BflaRule(RuleConfig(bfla_denied_statuses=frozenset({401, 403})))
    assert rule.evaluate(item) is not None
