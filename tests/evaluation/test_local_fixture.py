from __future__ import annotations

import json
import runpy
from pathlib import Path
from typing import Any, cast

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
EVAL_DIR = REPO_ROOT / "docs" / "evaluation"
RUNNER_PATH = EVAL_DIR / "run_local_fixture_eval.py"
GROUND_TRUTH_PATH = EVAL_DIR / "local_fixture_ground_truth.json"


@pytest.fixture
def fixture_module() -> dict[str, Any]:
    return runpy.run_path(str(EVAL_DIR / "local_fixture_api.py"))


@pytest.fixture
def ground_truth() -> dict[str, Any]:
    return cast(
        dict[str, Any],
        json.loads(GROUND_TRUTH_PATH.read_text(encoding="utf-8")),
    )


def test_fixture_route_behaviour(fixture_module: dict[str, Any]) -> None:
    handle = fixture_module["handle_request"]

    # Broken object authorization: any authenticated identity reads object 101.
    assert handle("GET", "/objects/101", "alice-token", None).status == 200
    assert handle("GET", "/objects/101", "bob-token", None).status == 200
    # Two non-owners can read Carol's object; the owner can read it too.
    assert handle("GET", "/objects/103", "alice-token", None).status == 200
    assert handle("GET", "/objects/103", "bob-token", None).status == 200
    assert handle("GET", "/objects/103", "carol-token", None).status == 200
    assert handle("GET", "/objects/103/private", "carol-token", None).status == 200
    assert handle("GET", "/objects/103/private", "bob-token", None).status == 403
    assert handle("GET", "/objects/103/private", "dave-token", None).status == 403

    # Owner-only route: a non-owner is forbidden.
    assert handle("GET", "/objects/101/private", "alice-token", None).status == 200
    assert handle("GET", "/objects/101/private", "bob-token", None).status == 403

    # Unauthenticated directory exposes nested password fields.
    directory = handle("GET", "/directory", None, None)
    assert directory.status == 200
    assert b"password" in directory.body()

    redacted = handle("GET", "/directory/redacted", None, None)
    assert redacted.status == 200
    assert b"password" not in redacted.body()

    # Broken function authorization: moderator forbidden, regular user allowed.
    assert handle("POST", "/admin/export", "carol-token", None).status == 403
    assert handle("POST", "/admin/export", "bob-token", None).status == 200

    # Legitimate admin-only routes.
    assert handle("POST", "/admin/purge", "carol-token", None).status == 401
    assert handle("POST", "/admin/purge", "dave-token", None).status == 200
    assert handle("POST", "/admin/purge403", "carol-token", None).status == 403
    assert handle("POST", "/admin/purge403", "dave-token", None).status == 200

    # Authentication boundary.
    assert handle("GET", "/objects/102/private", None, None).status == 401
    assert handle("GET", "/objects/102/private", "bob-token", None).status == 200


def test_ground_truth_labels_match_fixture(
    fixture_module: dict[str, Any], ground_truth: dict[str, Any]
) -> None:
    handle = fixture_module["handle_request"]
    tokens = {
        "alice": "alice-token",
        "carol": "carol-token",
        "anonymous": None,
    }
    keys: set[tuple[str, str]] = set()
    for case in ground_truth["cases"]:
        key = (case["method"], case["path"])
        assert key not in keys, f"duplicate case key {key}"
        keys.add(key)
        response = handle(
            case["method"], case["path"], tokens[case["baseline_identity"]], None
        )
        assert response.status == case["baseline_status_code"], case["id"]


def test_ground_truth_rule_ids_are_evaluation_classes(
    ground_truth: dict[str, Any],
) -> None:
    class_rule_ids = {item["rule_id"] for item in ground_truth["evaluation_classes"]}
    assert class_rule_ids == {
        "authz.bola.cross-account-object-exposure",
        "authz.bopla.excessive-data-exposure",
        "authz.bfla.privilege-transition",
        "authz.missing-authz.no-authorization-header",
    }


def test_summarize_counts_multilabel_positives_and_negatives() -> None:
    runner: dict[str, Any] = runpy.run_path(str(RUNNER_PATH))
    ground_truth = json.loads(GROUND_TRUTH_PATH.read_text(encoding="utf-8"))
    def finding(fid: str, rule_id: str, method: str, path: str) -> dict[str, Any]:
        return {
            "finding_id": fid,
            "rule_id": rule_id,
            "observed_facts": [
                {"name": "method", "value": method},
                {"name": "url", "value": f"http://127.0.0.1:1{path}"},
            ],
        }

    report = {
        "mode": "deterministic",
        "finding_count": 7,
        "findings": [
            finding(
                "f1",
                "authz.bola.cross-account-object-exposure",
                "GET",
                "/objects/101",
            ),
            finding(
                "f2",
                "authz.bola.cross-account-object-exposure",
                "GET",
                "/objects/102",
            ),
            finding(
                "f-third", "authz.bola.cross-account-object-exposure", "GET",
                "/objects/103",
            ),
            finding(
                "f3", "authz.bopla.excessive-data-exposure", "GET", "/directory"
            ),
            finding(
                "f4",
                "authz.missing-authz.no-authorization-header",
                "GET",
                "/directory",
            ),
            finding("f5", "authz.bfla.privilege-transition", "POST", "/admin/export"),
            finding(
                "f6", "authz.bfla.privilege-transition", "POST", "/admin/purge403"
            ),
        ],
    }
    summary = runner["_summarize"](ground_truth, report, policy_file=None)
    metrics = {item["classification"]: item for item in summary["metrics"]}
    assert metrics["API1"]["true_positives"] == 3
    assert metrics["API1"]["false_positives"] == 0
    assert metrics["API1"]["precision_exact"] == "1"
    assert metrics["API3"]["true_positives"] == 1
    # The 403 role boundary is a BFLA false positive without a policy.
    assert metrics["API5"]["false_positives"] == 1
    assert metrics["API5"]["recall_exact"] == "1"
    assert metrics["internal:missing-authorization"]["true_positives"] == 1


def test_summarize_rejects_unmapped_findings() -> None:
    runner: dict[str, Any] = runpy.run_path(str(RUNNER_PATH))
    ground_truth = json.loads(GROUND_TRUTH_PATH.read_text(encoding="utf-8"))
    report = {
        "mode": "deterministic",
        "finding_count": 1,
        "findings": [
            {
                "finding_id": "f1",
                "rule_id": "authz.bola.cross-account-object-exposure",
                "observed_facts": [
                    {"name": "method", "value": "GET"},
                    {"name": "url", "value": "http://127.0.0.1:1/unknown"},
                ],
            }
        ],
    }
    with pytest.raises(RuntimeError, match="could not be mapped"):
        runner["_summarize"](ground_truth, report, policy_file=None)


def test_runner_refuses_nonempty_output_dir(tmp_path: Path) -> None:
    runner: dict[str, Any] = runpy.run_path(str(RUNNER_PATH))
    output_dir = tmp_path / "raw"
    output_dir.mkdir()
    (output_dir / "keep.json").write_text("{}\n", encoding="utf-8")
    with pytest.raises(SystemExit, match="Refusing to overwrite"):
        runner["_prepare_output_dir"](output_dir)
    assert (output_dir / "keep.json").read_text(encoding="utf-8") == "{}\n"


def test_local_fixture_end_to_end(tmp_path: Path) -> None:
    # Exercise the real CLI path against the in-process fixture. The dirty-tree
    # guard is neutralised so the test does not depend on the caller's git
    # state; the production runner still enforces it.
    runner: dict[str, Any] = runpy.run_path(str(RUNNER_PATH))
    # ``runpy.run_path`` returns a copy of the module globals, so patch the
    # namespace the function actually resolves through.
    runner["main"].__globals__["_git_value"] = lambda *args: ""

    exit_code = runner["main"](["--output-dir", str(tmp_path)])
    assert exit_code == 0

    summary = json.loads(
        (tmp_path / "run-summary.json").read_text(encoding="utf-8")
    )
    metrics = {item["classification"]: item for item in summary["metrics"]}
    assert metrics["API1"]["precision_exact"] == "1"
    assert metrics["API1"]["recall_exact"] == "1"
    assert metrics["API1"]["true_positives"] == 3
    assert metrics["API1"]["false_positives"] == 0
    case_results = {case["case_id"]: case for case in summary["case_results"]}
    assert case_results["bola-third-party-object"]["observed_classes"] == ["API1"]
    assert case_results["bola-third-party-owner-only"]["observed_classes"] == []
    report = json.loads(
        (tmp_path / "charon-report.json").read_text(encoding="utf-8")
    )
    assert any(
        owner["owning_account"] == "carol" and owner["confidence"] == 0.85
        and owner["url"].endswith("/objects/103")
        for owner in report["ownership"]
    )
    third_party = [
        finding for finding in report["findings"]
        if any(
            fact["name"] == "url" and fact["value"].endswith("/objects/103")
            for fact in finding["observed_facts"]
        )
        and any(
            fact["name"] == "baseline_account" and fact["value"] == "alice"
            for fact in finding["observed_facts"]
        )
    ]
    assert third_party
    for finding in third_party:
        facts = {fact["name"]: fact["value"] for fact in finding["derived_facts"]}
        assert facts["inferred_owner"] == "carol"
        assert facts["ownership_relationship"] == "third-party-inferred-owner"
        assert finding["trace"]["replay_request_ids"]
    assert metrics["API3"]["precision_exact"] == "1"
    assert metrics["API3"]["recall_exact"] == "1"
    assert metrics["internal:missing-authorization"]["true_positives"] == 1

    policy_summary = json.loads(
        (tmp_path / "run-summary-with-policy.json").read_text(encoding="utf-8")
    )
    policy_metrics = {
        item["classification"]: item for item in policy_summary["metrics"]
    }
    assert policy_metrics["API5"]["false_positives"] == 0
    assert policy_metrics["API5"]["precision_exact"] == "1"
