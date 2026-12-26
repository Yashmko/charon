from __future__ import annotations

from dataclasses import dataclass, field

from charon.detect.input import DetectionInput
from charon.detect.rules import RuleConfig, RuleMatch, _subject
from charon.detect.signals import (
    AuthSignal,
    authentication_signal,
    sensitive_field_names,
)
from charon.model import AccessDecision, OwaspClass

__all__ = ["MissingAuthzRule"]


@dataclass(frozen=True, slots=True)
class MissingAuthzRule:
    """Internal missing-authorization signal (not an OWASP category).

    Fires only when **all** hold:

    * the replay ran under a *different* identity than the baseline account;
    * the replay access decision is ``GRANTED``;
    * the baseline request has no recognizable or ambiguous authentication
      header (a redacted Cookie of unknown purpose is not proof of absence);
    * the baseline response body contains at least one sensitive property
      field.

    The sensitive-field requirement keeps this heuristic from flagging every
    intentionally public route. It is an internal signal, not an official
    OWASP API Security Top 10 category (API7:2023 is Server Side Request
    Forgery), and it is reported as such.
    """

    config: RuleConfig = field(default_factory=RuleConfig)

    @property
    def rule_id(self) -> str:
        return "authz.missing-authz.no-authorization-header"

    def evaluate(self, item: DetectionInput) -> RuleMatch | None:
        if not self.config.enable_missing_authz:
            return None
        if not item.is_cross_identity:
            return None
        if item.comparison.other.access_decision is not AccessDecision.GRANTED:
            return None
        if sensitive_field_names(item) == ():
            return None
        if authentication_signal(
            item, auth_header_names=self.config.auth_header_names
        ) is not AuthSignal.ABSENT:
            return None
        return RuleMatch(
            rule_id=self.rule_id,
            owasp_class=OwaspClass.INTERNAL_MISSING_AUTHZ,
            severity=self.config.missing_authz_severity,
            subject=_subject(item),
        )
