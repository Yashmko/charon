#!/usr/bin/env python3
"""Measure Charon CLI runtime and peak memory for a labelled capture.

This is a verification helper, not a benchmark suite. It starts the local
fixture, captures the labelled cases, optionally scales the capture by
repeating exchanges with distinct object ids, and runs the real
``charon analyze`` CLI as a subprocess. It reports wall-clock time and the
peak resident set size of the child process.

Usage::

    python docs/evaluation/measure_resources.py --scale 1
    python docs/evaluation/measure_resources.py --scale 50
"""

from __future__ import annotations

import argparse
import json
import resource
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))

from local_fixture_api import serve_on_loopback  # noqa: E402
from run_local_fixture_eval import (  # noqa: E402
    CASES,
    GROUND_TRUTH_PATH,
    OWNER_BASELINE_SEEDS,
    REPLAY_CREDENTIALS,
    _capture,
)


def _scaled(records: list[dict[str, Any]], scale: int) -> list[dict[str, Any]]:
    """Repeat each capture with a distinct object id so addresses differ."""
    if scale <= 1:
        return records
    scaled: list[dict[str, Any]] = []
    for copy_index in range(scale):
        for record in records:
            item = json.loads(json.dumps(record))
            item["url"] = item["url"] + f"?copy={copy_index}"
            scaled.append(item)
    return scaled


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--scale",
        type=int,
        default=1,
        help="Repeat each captured exchange this many times (default: 1).",
    )
    args = parser.parse_args()

    ground_truth = json.loads(GROUND_TRUTH_PATH.read_text(encoding="utf-8"))
    status_by_id = {
        case["id"]: case["baseline_status_code"] for case in ground_truth["cases"]
    }

    server, thread, base_url = serve_on_loopback()
    try:
        records = [
            _capture(
                base_url,
                case_id=case_id,
                method=method,
                path=path,
                token=token,
                account_label=account,
                expected_status=status_by_id[case_id],
                timeout=8.0,
            )
            for case_id, method, path, token, account in CASES + OWNER_BASELINE_SEEDS
        ]
        records = _scaled(records, args.scale)
        credentials = [
            {"label": label, "bearer_token": token}
            for label, token in REPLAY_CREDENTIALS
        ]

        with tempfile.TemporaryDirectory(prefix="charon-measure-") as tmp:
            tmp_path = Path(tmp)
            capture_path = tmp_path / "captures.json"
            credentials_path = tmp_path / "credentials.json"
            report_path = tmp_path / "report.json"
            capture_path.write_text(
                json.dumps(records, indent=2, sort_keys=True), encoding="utf-8"
            )
            credentials_path.write_text(
                json.dumps(credentials, indent=2), encoding="utf-8"
            )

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
            ]
            before = resource.getrusage(resource.RUSAGE_CHILDREN)
            started = time.monotonic()
            result = subprocess.run(command, cwd=REPO_ROOT, capture_output=True)
            elapsed = time.monotonic() - started
            after = resource.getrusage(resource.RUSAGE_CHILDREN)
            if result.returncode != 0:
                raise SystemExit(
                    f"charon analyze failed (exit {result.returncode}):\n"
                    f"{result.stderr.decode('utf-8', 'replace')}"
                )
            payload = json.loads(report_path.read_text(encoding="utf-8"))
        print(
            json.dumps(
                {
                    "scale": args.scale,
                    "exchanges": len(records),
                    "replay_requests": len(records) * len(REPLAY_CREDENTIALS),
                    "findings": payload["finding_count"],
                    "elapsed_seconds": round(elapsed, 3),
                    "child_peak_rss_kib": after.ru_maxrss,
                    "child_peak_rss_delta_kib": max(
                        0, after.ru_maxrss - before.ru_maxrss
                    ),
                },
                indent=2,
                sort_keys=True,
            )
        )
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
