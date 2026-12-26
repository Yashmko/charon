from __future__ import annotations

from dataclasses import dataclass, field

from charon.detect.input import DetectionInput
from charon.detect.rules import (
    BolaRule,
    RuleConfig,
    RuleMatch,
    _has_meaningful_body_diff,
    _subject,
)
from charon.detect.signals import count_data_fields, sensitive_field_names
from charon.model import AccessDecision, OwaspClass, Provenanced

__all__ = ["BoplaRule"]


@dataclass(frozen=True, slots=True)
class BoplaRule:
    """Broken Object Property Level Authorization (OWASP API3) detector.

    Fires only when **all** hold:

    * the replay ran under a *different* identity than the baseline account;
    * both the baseline and replay access decisions are ``GRANTED``;
    * the cross-account response body is materially equivalent to the
      baseline (no remaining body field-diffs after volatile stripping), so
      the sensitive properties were not redacted or filtered for the other
      identity;
    * the response body contains at least one sensitive property field
      (credential / financial / identity-secret name) at any nesting depth;
    * the body has at least ``bopla_min_data_fields`` non-volatile fields;
    * the BOLA rule does not already explain the same cross-identity access.

    The last condition is deliberate: when a cross-identity response is
    already a confirmed object-level exposure, BOLA is the primary, more
    specific finding. BOPLA is reserved for property-level exposure that is
    *not* explained by object access -- typically an unauthenticated or
    intentionally public route that still returns wrapped sensitive records
    (the classic excessive-data-exposure shape, e.g. ``{"users": [...]}``).

    Nested traversal is essential: counting only top-level fields misses
    exactly the wrapped records real APIs use, which is how the historical
    debug-endpoint false negative arose.
    """

    config: RuleConfig = field(default_factory=RuleConfig)

    @property
    def rule_id(self) -> str:
        return "authz.bopla.excessive-data-exposure"

    def evaluate(self, item: DetectionInput) -> RuleMatch | None:
        if not self.config.enable_bopla:
            return None
        if not item.is_cross_identity:
            return None
        if item.comparison.baseline.access_decision is not AccessDecision.GRANTED:
            return None
        if item.comparison.other.access_decision is not AccessDecision.GRANTED:
            return None
        if _has_meaningful_body_diff(item, self.config.bola_body_diff_prefixes):
            return None
        # Object-level exposure already explains this access; do not also
        # report a property-level finding for the same bytes.
        if BolaRule(self.config).evaluate(item) is not None:
            return None

        sensitive = sensitive_field_names(item)
        if not sensitive:
            return None

        field_count = count_data_fields(item)
        if field_count < self.config.bopla_min_data_fields:
            return None

        subject = _subject(item)
        subject["body_field_count"] = Provenanced.derived(str(field_count))
        subject["sensitive_field_count"] = Provenanced.derived(
            str(len(sensitive))
        )
        subject["sensitive_fields"] = Provenanced.derived(",".join(sensitive))
        return RuleMatch(
            rule_id=self.rule_id,
            owasp_class=OwaspClass.API3_BOPLA,
            severity=self.config.bopla_severity,
            subject=subject,
        )
