"""Deterministic detection rules.

Each rule inspects a :class:`~charon.detect.input.DetectionInput` and returns
at most one :class:`RuleMatch`. Rules are pure and deterministic: identical
input yields an identical match (or no match). No rule performs semantic
interpretation or consults an LLM.

The two built-in rules are intentionally conservative -- each requires a
cross-identity replay *and* a clear, observable access signal before it will
match, to keep false positives low (see the module philosophy).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol, runtime_checkable

from charon.detect.input import DetectionInput
from charon.detect.signals import has_auth_header
from charon.model import AccessDecision, OwaspClass, Provenanced, Severity

__all__ = [
    "RuleMatch",
    "RuleConfig",
    "Rule",
    "BolaRule",
    "BflaRule",
    "default_rules",
]


@dataclass(frozen=True, slots=True)
class RuleMatch:
    """A single rule's deterministic verdict that a finding is warranted.

    :param rule_id: Stable identifier of the rule that matched.
    :param owasp_class: Official OWASP class or explicitly scoped internal
        classification for the finding.
    :param severity: Severity assigned by the rule (fixed per rule; never
        inflated by the engine).
    :param subject: Deterministic, provenance-tagged identifiers describing
        what the finding concerns. All values are non-LLM (Observed /
        Replayed / Derived).
    """

    rule_id: str
    owasp_class: OwaspClass
    severity: Severity
    subject: dict[str, Provenanced[str]]


@dataclass(frozen=True, slots=True)
class RuleConfig:
    """Declarative, deterministic configuration for the built-in rules.

    Severities and enablement are configurable so detection is rule-driven
    rather than relying on hard-coded magic at the call site.
    """

    enable_bola: bool = True
    enable_bfla: bool = True
    enable_bopla: bool = True
    enable_missing_authz: bool = True
    enable_matrix: bool = True
    bola_severity: Severity = Severity.HIGH
    bfla_severity: Severity = Severity.HIGH
    bopla_severity: Severity = Severity.HIGH
    missing_authz_severity: Severity = Severity.CRITICAL
    #: Minimum number of distinct baseline accounts a single identity must access
    #: before the widespread privilege escalation finding is emitted.
    widespread_bola_threshold: int = 3
    widespread_bola_severity: Severity = Severity.HIGH
    mutual_access_severity: Severity = Severity.CRITICAL
    confidence_mutual_access_baseline: float = 0.9
    confidence_widespread_bola_baseline: float = 0.8
    confidence_multirule_bonus: float = 0.2
    confidence_widespread_bonus: float = 0.15
    #: Minimum number of non-identifier body fields required for BOPLA to fire.
    bopla_min_data_fields: int = 2
    #: Field-diff locations that, if present, indicate the cross-account
    #: response was *redacted/changed* and therefore is NOT a clean object
    #: exposure. Their presence suppresses the BOLA rule.
    bola_body_diff_prefixes: tuple[str, ...] = ("body",)
    #: Require the baseline request to carry an authentication header before
    #: BOLA can fire. BOLA compares access between *accounts*; an
    #: unauthenticated baseline provides no account context, so a matching
    #: cross-identity body on such an endpoint is a missing-authentication
    #: signal (or an intentionally public route), not an object-owner
    #: exposure.
    bola_require_authenticated_baseline: bool = True
    #: Custom baseline auth headers explicitly designated by the operator;
    #: "cookie" can be declared for a custom session method when capture has
    #: redacted its name. Arbitrary extra headers are not auth by default.
    auth_header_names: frozenset[str] = frozenset()
    #: Minimum confidence for labelling the inferred owner relationship in
    #: BOLA evidence. A third-party owner never suppresses an observed grant.
    bola_owner_confidence_threshold: float = 0.8
    #: Baseline status codes that constitute a function-level *authorization*
    #: denial for BFLA. Restricted to ``403 Forbidden`` by default: ``401`` is
    #: an authentication boundary (who are you), and ``404`` is ambiguous
    #: (not found), so neither is a defensible privilege-transition signal.
    bfla_denied_statuses: frozenset[int] = frozenset({403})


@runtime_checkable
class Rule(Protocol):
    """Protocol every detection rule implements."""

    @property
    def rule_id(self) -> str:
        """Stable identifier for this rule."""
        ...

    def evaluate(self, item: DetectionInput) -> RuleMatch | None:
        """Return a :class:`RuleMatch` if the rule fires, else ``None``."""
        ...


def _subject(item: DetectionInput) -> dict[str, Provenanced[str]]:
    """Build the deterministic subject common to authorization findings."""
    result = {
        "method": Provenanced.observed(item.baseline_exchange.method),
        "url": Provenanced.observed(item.baseline_exchange.url),
        "baseline_account": Provenanced.observed(
            item.baseline_exchange.account_label
        ),
        "replay_identity": Provenanced.replayed(
            item.replay_request.identity.label
        ),
        "baseline_decision": Provenanced.derived(
            item.comparison.baseline.access_decision.value
        ),
        "replay_decision": Provenanced.derived(
            item.comparison.other.access_decision.value
        ),
    }
    owner = item.ownership.owner_of(item.baseline_exchange.url)
    if owner is not None:
        result["ownership_confirmed"] = Provenanced.derived(
            "true" if owner == item.baseline_exchange.account_label else "false"
        )
    return result


def _has_meaningful_body_diff(
    item: DetectionInput, prefixes: tuple[str, ...]
) -> bool:
    """Return ``True`` if any body-level field diff is present.

    Volatile fields were already stripped by ``compare``, so any remaining
    body diff means the cross-account response genuinely differed (e.g. was
    redacted). That makes an object-exposure claim indefensible, so the
    BOLA rule must not fire.
    """
    for diff in item.comparison.field_diffs:
        if any(
            diff.location == p or diff.location.startswith(f"{p}.")
            or diff.location.startswith(f"{p}[")
            for p in prefixes
        ):
            return True
    return False


@dataclass(frozen=True, slots=True)
class BolaRule:
    """Broken Object Level Authorization (OWASP API1) detector.

    Fires only when **all** hold:

    * the replay ran under a *different* identity than the baseline account;
    * both the baseline and replay access decisions are ``GRANTED``;
    * the cross-account response body is materially equivalent to the
      baseline (no remaining body field-diffs after volatile stripping);
    * the baseline request carried a recognizable authentication credential
      (configured by :attr:`RuleConfig.bola_require_authenticated_baseline`).

    The body-equivalence requirement is the key false-positive guard: if the
    other account received a redacted/different body, access was effectively
    constrained and no defensible exposure finding exists. Confidently inferred
    *third-party* ownership is recorded, never used to suppress two non-owners
    reading the same protected object. Ownership is an inference, not proof of
    the endpoint's policy; intentionally public routes need an endpoint policy.
    """

    config: RuleConfig = field(default_factory=RuleConfig)

    @property
    def rule_id(self) -> str:
        return "authz.bola.cross-account-object-exposure"

    def evaluate(self, item: DetectionInput) -> RuleMatch | None:
        if not self.config.enable_bola:
            return None
        if not item.is_cross_identity:
            return None
        if item.comparison.baseline.access_decision is not AccessDecision.GRANTED:
            return None
        if item.comparison.other.access_decision is not AccessDecision.GRANTED:
            return None
        if _has_meaningful_body_diff(item, self.config.bola_body_diff_prefixes):
            return None
        if (
            self.config.bola_require_authenticated_baseline
            and not has_auth_header(
                item, auth_header_names=self.config.auth_header_names
            )
        ):
            return None
        subject = _subject(item)
        owner_info = item.ownership.owner_with_confidence(
            item.baseline_exchange.url
        )
        if owner_info is not None:
            owner, confidence = owner_info
            subject["inferred_owner"] = Provenanced.derived(owner)
            subject["owner_inference_confidence"] = Provenanced.derived(
                str(confidence)
            )
            if confidence < self.config.bola_owner_confidence_threshold:
                relationship = "uncertain"
            elif owner == item.baseline_exchange.account_label:
                relationship = "baseline-inferred-owner"
            elif owner == item.replay_request.identity.label:
                relationship = "replay-inferred-owner"
            else:
                relationship = "third-party-inferred-owner"
            subject["ownership_relationship"] = Provenanced.derived(
                relationship
            )
        return RuleMatch(
            rule_id=self.rule_id,
            owasp_class=OwaspClass.API1_BOLA,
            severity=self.config.bola_severity,
            subject=subject,
        )


@dataclass(frozen=True, slots=True)
class BflaRule:
    """Broken Function Level Authorization (OWASP API5) detector.

    Fires only when **all** hold:

    * the replay ran under a *different* identity than the baseline account;
    * the baseline access decision is ``DENIED`` with a status code in
      :attr:`RuleConfig.bfla_denied_statuses` (``403 Forbidden`` by default);
    * the replay access decision is ``GRANTED``.

    A ``403 -> GRANTED`` transition under a different identity is a clear,
    observable privilege exposure: a function an authenticated identity was
    *forbidden* from invoking succeeded for another. Restricting the baseline
    to ``403`` avoids reporting authentication boundaries (``401``) and
    ambiguous ``404`` responses as privilege escalation.

    Legitimate role-restricted transitions (for example an admin invoking an
    admin-only function that a non-admin is forbidden from calling) are
    expected behavior. They are not distinguishable from a real gap by status
    codes alone; declare such routes with ``--endpoint-policy`` so they are
    reported as ``policy-declared`` instead of findings.
    """

    config: RuleConfig = field(default_factory=RuleConfig)

    @property
    def rule_id(self) -> str:
        return "authz.bfla.privilege-transition"

    def evaluate(self, item: DetectionInput) -> RuleMatch | None:
        if not self.config.enable_bfla:
            return None
        if not item.is_cross_identity:
            return None
        if item.comparison.baseline.access_decision is not AccessDecision.DENIED:
            return None
        if (
            item.baseline_exchange.status_code
            not in self.config.bfla_denied_statuses
        ):
            return None
        if item.comparison.other.access_decision is not AccessDecision.GRANTED:
            return None
        return RuleMatch(
            rule_id=self.rule_id,
            owasp_class=OwaspClass.API5_BFLA,
            severity=self.config.bfla_severity,
            subject=_subject(item),
        )


def default_rules(config: RuleConfig | None = None) -> tuple[Rule, ...]:
    """Return the built-in rule set, configured by ``config``."""
    from charon.detect.rules_bopla import BoplaRule
    from charon.detect.rules_missing_authz import MissingAuthzRule

    cfg = config if config is not None else RuleConfig()
    return (BolaRule(cfg), BflaRule(cfg), BoplaRule(cfg), MissingAuthzRule(cfg))
