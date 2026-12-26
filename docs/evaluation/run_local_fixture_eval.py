#!/usr/bin/env python3
"""Run Charon against the labelled, disposable local authorization fixture.

The fixture (``local_fixture_api.py``) is started in-process on an ephemeral
loopback port. This runner captures each labelled baseline plus an owner
baseline for the third-party object case (to establish direct owner evidence),
replays every capture under each replay identity with the normal Charon CLI,
and writes exact precision/recall metrics derived from
``local_fixture_ground_truth.json``.

It runs twice: once with no endpoint policy and once with the optional
``local_fixture_policy.json`` (which declares the admin-only route that
answers 403 role-restricted). Existing output directories are refused, and
tracked Charon implementation files must be unmodified.
"""

from __future__ import annotations

import argparse
import json
import platform
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "docs" / "evaluation"))

from local_fixture_api import serve_on_loopback  # noqa: E402

GROUND_TRUTH_PATH = Path(__file__).with_name("local_fixture_ground_truth.json")
POLICY_PATH = Path(__file__).with_name("local_fixture_policy.json")

ALICE = "alice"
CAROL = "carol"
ANONYMOUS = "anonymous"

# case_id -> (method, path, baseline token, baseline account)
CASES: tuple[tuple[str, str, str, str | None, str], ...] = (
    ("bola-object-read", "GET", "/objects/101", "alice-token", ALICE),
    ("bola-foreign-object", "GET", "/objects/102", "alice-token", ALICE),
    ("bola-third-party-object", "GET", "/objects/103", "alice-token", ALICE),
    (
        "bola-third-party-owner-only", "GET", "/objects/103/private",
        "carol-token", CAROL,
    ),
    ("bola-owner-only", "GET", "/objects/101/private", "alice-token", ALICE),
    ("bopla-nested-exposure", "GET", "/directory", None, ANONYMOUS),
    ("bopla-redacted", "GET", "/directory/redacted", None, ANONYMOUS),
    ("bfla-privilege-gap", "POST", "/admin/export", "carol-token", CAROL),
    ("bfla-role-boundary-401", "POST", "/admin/purge", "carol-token", CAROL),
    (
        "bfla-role-boundary-403",
        "POST",
        "/admin/purge403",
        "carol-token",
        CAROL,
    ),
    ("public-status", "GET", "/public/status", None, ANONYMOUS),
    ("authn-required", "GET", "/objects/102/private", None, ANONYMOUS),
)

# An additional owner baseline for the *same* object URL gives the ownership
# engine direct evidence that Carol owns it. It is labelled with the same
# positive case; case/class metrics count unique cases, not replay pairs.
OWNER_BASELINE_SEEDS: tuple[tuple[str, str, str, str, str], ...] = (
    ("bola-third-party-object", "GET", "/objects/103", "carol-token", CAROL),
)

REPLAY_CREDENTIALS: tuple[tuple[str, str], ...] = (
    ("bob", "bob-token"),
    ("dave", "dave-token"),
)


def _request(
    base_url: str,
    method: str,
    path: str,
    *,
    token: str | None,
    timeout: float,
) -> tuple[int, bytes]:
    headers = {"Accept": "application/json"}
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    request = Request(f"{base_url}{path}", headers=headers, method=method)
    try:
        with build_opener().open(request, timeout=timeout) as response:
            return response.status, response.read()
    except HTTPError as error:
        return error.code, error.read()
    except (URLError, TimeoutError) as error:
        raise RuntimeError(
            f"Local fixture request failed for {method} {path}: {error}"
        ) from error


def _capture(
    base_url: str,
    *,
    case_id: str,
    method: str,
    path: str,
    token: str | None,
    account_label: str,
    expected_status: int,
    timeout: float,
) -> dict[str, Any]:
    status, body = _request(
        base_url, method, path, token=token, timeout=timeout
    )
    if status != expected_status:
        raise RuntimeError(
            f"Baseline {case_id}: expected HTTP {expected_status}, got "
            f"HTTP {status}."
        )
    request_headers = {"Accept": "application/json"}
    if token is not None:
        request_headers["Authorization"] = "<redacted>"
    return {
        "case_id": case_id,
        "account_label": account_label,
        "method": method,
        "url": f"{base_url}{path}",
        "status_code": status,
        "request": {"headers": request_headers, "body": None},
        "response": {
            "headers": {"Content-Type": "application/json"},
            "body": body.decode("utf-8") if body else None,
        },
    }


def _prepare_output_dir(output_dir: Path) -> Path:
    try:
        if output_dir.exists():
            if not output_dir.is_dir():
                raise SystemExit(f"Output path is not a directory: {output_dir}.")
            if next(output_dir.iterdir(), None) is not None:
                raise SystemExit(
                    f"Output directory is not empty: {output_dir}. Refusing to "
                    "overwrite evaluation results; choose a new empty directory "
                    "with --output-dir."
                )
        output_dir.mkdir(parents=True, exist_ok=True)
    except OSError as error:
        raise SystemExit(
            f"Cannot prepare output directory {output_dir}: {error}"
        ) from error
    return output_dir


def _git_value(repository: Path, *arguments: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(repository), *arguments],
        check=True,
        capture_output=True,
        text=True,
    )
    return result.stdout.strip()


def _exact_ratio(numerator: int, denominator: int) -> str | None:
    if denominator == 0:
        return None
    return str(Fraction(numerator, denominator))


def _summarize(
    ground_truth: dict[str, Any],
    report: dict[str, Any],
    *,
    policy_file: str | None,
) -> dict[str, Any]:
    classes = {
        item["classification"]: item
        for item in ground_truth["evaluation_classes"]
    }
    rules_by_id = {
        item["rule_id"]: item for item in ground_truth["evaluation_classes"]
    }
    cases = {case["id"]: case for case in ground_truth["cases"]}
    case_by_key = {(case["method"], case["path"]): case for case in cases.values()}
    predictions: dict[str, set[str]] = {case_id: set() for case_id in cases}
    observed: list[dict[str, Any]] = []
    unmapped: list[str] = []

    for finding in report.get("findings", []):
        facts = {
            item["name"]: item["value"]
            for item in finding.get("observed_facts", [])
        }
        method = facts.get("method", "")
        path = urlsplit(facts.get("url", "")).path
        case = case_by_key.get((method, path))
        if case is None:
            unmapped.append(str(finding.get("finding_id", "<missing-id>")))
            continue
        meta = rules_by_id.get(str(finding.get("rule_id", "")))
        if meta is None:
            unmapped.append(str(finding.get("finding_id", "<missing-id>")))
            continue
        predictions[case["id"]].add(meta["classification"])
        observed.append(
            {
                "case_id": case["id"],
                "finding_id": finding.get("finding_id"),
                "rule_id": finding.get("rule_id"),
                "classification": meta["classification"],
                "classification_scope": meta["classification_scope"],
                "replay_identity": facts.get("replay_identity"),
            }
        )

    if unmapped:
        raise RuntimeError(
            "Charon emitted findings that could not be mapped to a labelled "
            f"case: {', '.join(unmapped)}."
        )

    policy_declared: set[str] = set()
    for declaration in report.get("policy_declarations", []):
        case = case_by_key.get(
            (str(declaration.get("method", "")), str(declaration.get("path", "")))
        )
        if case is not None:
            policy_declared.add(case["id"])

    case_results: list[dict[str, Any]] = []
    for case_id in sorted(cases):
        case = cases[case_id]
        case_results.append(
            {
                "case_id": case_id,
                "method": case["method"],
                "path": case["path"],
                "expected_result": case["expected_result"],
                "expected_classes": case["expected_classes"],
                "observed_classes": sorted(predictions[case_id]),
                "policy_status": (
                    "policy-declared" if case_id in policy_declared else None
                ),
            }
        )

    metrics: list[dict[str, Any]] = []
    for code in sorted(classes):
        meta = classes[code]
        positives = {
            case_id
            for case_id, case in cases.items()
            if code in case["expected_classes"]
        }
        negatives = set(cases) - positives
        predicted = {
            case_id for case_id, seen in predictions.items() if code in seen
        }
        tp = len(positives & predicted)
        fp = len(negatives & predicted)
        fn = len(positives - predicted)
        tn = len(negatives - predicted)
        metrics.append(
            {
                "classification": code,
                "classification_scope": meta["classification_scope"],
                "name": meta["name"],
                "rule_id": meta["rule_id"],
                "test_cases": len(cases),
                "positive_cases": len(positives),
                "negative_cases": len(negatives),
                "true_positives": tp,
                "false_positives": fp,
                "false_negatives": fn,
                "true_negatives": tn,
                "precision_exact": _exact_ratio(tp, tp + fp),
                "recall_exact": _exact_ratio(tp, tp + fn),
            }
        )

    return {
        "schema_version": 1,
        "mode": report.get("mode"),
        "finding_count": report.get("finding_count"),
        "case_count": len(cases),
        "policy_file": policy_file,
        "case_results": case_results,
        "observed_findings": sorted(
            observed, key=lambda item: (item["case_id"], item["finding_id"] or "")
        ),
        "metrics": metrics,
    }


def _run_charon(
    *,
    base_url: str,
    capture_path: Path,
    credentials_path: Path,
    report_path: Path,
    stderr_path: Path,
    stdout_path: Path,
    policy_path: Path | None,
    timeout: float,
) -> None:
    command = [
        sys.executable,
        "-m",
        "charon",
        "analyze",
        str(capture_path),
        "--scope",
        base_url,
        "--allow-writes",
        "--credentials",
        str(credentials_path),
        "--format",
        "json",
        "--mode",
        "deterministic",
        "--output",
        str(report_path),
        "--verbose",
    ]
    if policy_path is not None:
        command.extend(["--endpoint-policy", str(policy_path)])
    result = subprocess.run(
        command, cwd=REPO_ROOT, capture_output=True, text=True
    )
    stderr_path.write_text(result.stderr, encoding="utf-8")
    stdout_path.write_text(result.stdout, encoding="utf-8")
    if result.returncode != 0:
        raise RuntimeError(
            f"Charon analyze failed (exit {result.returncode}); see "
            f"{stderr_path}."
        )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help="New empty output directory; a fresh temporary directory is used "
        "when omitted.",
    )
    parser.add_argument("--timeout", type=float, default=8.0)
    args = parser.parse_args(argv)

    changed = _git_value(REPO_ROOT, "status", "--short", "--", "charon")
    if changed:
        raise SystemExit(
            "Refusing to run because tracked Charon files are modified. "
            "Commit the implementation before evaluating it."
        )

    ground_truth = json.loads(GROUND_TRUTH_PATH.read_text(encoding="utf-8"))
    labelled = {case["id"] for case in ground_truth["cases"]}
    if {case[0] for case in CASES} != labelled:
        raise SystemExit(
            "The runner case list and local_fixture_ground_truth.json do not "
            "match; update them together."
        )
    expected_by_id = {case["id"]: case for case in ground_truth["cases"]}

    output_dir = args.output_dir
    if output_dir is None:
        output_dir = Path(tempfile.mkdtemp(prefix="charon-eval-local-fixture-"))
    elif not output_dir.is_absolute():
        output_dir = REPO_ROOT / output_dir
    output_dir = _prepare_output_dir(output_dir.resolve())

    server, thread, base_url = serve_on_loopback()
    try:
        records: list[dict[str, Any]] = []
        for case_id, method, path, token, account in CASES:
            case = expected_by_id[case_id]
            if case["method"] != method or case["path"] != path:
                raise SystemExit(
                    f"Runner case {case_id} does not match its ground-truth "
                    "label."
                )
            records.append(
                _capture(
                    base_url,
                    case_id=case_id,
                    method=method,
                    path=path,
                    token=token,
                    account_label=account,
                    expected_status=case["baseline_status_code"],
                    timeout=args.timeout,
                )
            )

        for case_id, method, path, token, account in OWNER_BASELINE_SEEDS:
            case = expected_by_id[case_id]
            if case["method"] != method or case["path"] != path:
                raise SystemExit(
                    f"Owner baseline {case_id} does not match its labelled case."
                )
            records.append(
                _capture(
                    base_url,
                    case_id=case_id,
                    method=method,
                    path=path,
                    token=token,
                    account_label=account,
                    expected_status=case["baseline_status_code"],
                    timeout=args.timeout,
                )
            )

        credentials = [
            {"label": label, "bearer_token": token}
            for label, token in REPLAY_CREDENTIALS
        ]

        with tempfile.TemporaryDirectory(prefix="charon-local-fixture-") as tmp:
            tmp_path = Path(tmp)
            capture_path = tmp_path / "captures.json"
            credentials_path = tmp_path / "credentials.json"
            capture_path.write_text(
                json.dumps(records, indent=2, sort_keys=True), encoding="utf-8"
            )
            credentials_path.write_text(
                json.dumps(credentials, indent=2), encoding="utf-8"
            )

            variants = (
                (None, "charon-report.json", "run-summary.json"),
                (
                    POLICY_PATH,
                    "charon-report-with-policy.json",
                    "run-summary-with-policy.json",
                ),
            )
            for policy_path, report_name, summary_name in variants:
                report_path = output_dir / report_name
                stderr_path = output_dir / f"{report_name}.stderr.log"
                stdout_path = output_dir / f"{report_name}.stdout.log"
                _run_charon(
                    base_url=base_url,
                    capture_path=capture_path,
                    credentials_path=credentials_path,
                    report_path=report_path,
                    stderr_path=stderr_path,
                    stdout_path=stdout_path,
                    policy_path=policy_path,
                    timeout=args.timeout,
                )
                report = json.loads(report_path.read_text(encoding="utf-8"))
                summary = _summarize(
                    ground_truth,
                    report,
                    policy_file=(
                        policy_path.name if policy_path is not None else None
                    ),
                )
                summary.update(
                    {
                        "charon_version": _git_value(
                            REPO_ROOT, "describe", "--tags", "--always"
                        ),
                        "charon_commit_hash": _git_value(
                            REPO_ROOT, "rev-parse", "HEAD"
                        ),
                        "target_base_url": base_url,
                        "python_version": platform.python_version(),
                        "mode": "deterministic",
                    }
                )
                (output_dir / summary_name).write_text(
                    json.dumps(summary, indent=2, sort_keys=True) + "\n",
                    encoding="utf-8",
                )
                print(f"=== {summary_name} ===")
                print(json.dumps(summary["metrics"], indent=2, sort_keys=True))
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)

    print(f"Output directory: {output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
