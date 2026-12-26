"""Command-line interface for Charon.

Usage::

    charon analyze <input> --scope ORIGIN [options]

    positional arguments:
      input                   Capture file (.har or .json)

    options:
      --credentials FILE      Credentials JSON file
      --endpoint-policy FILE  Optional public/role-restricted endpoint policies
      --credential SPEC       Inline credential (e.g. "label=bearer:token")
      --output FILE           Output file (default: stdout)
      --format FORMAT         Output format: json, markdown, both (default: json)
      --mode MODE             Report mode: deterministic (default)
      --timeout SECONDS       Per-request timeout (default: 30)
      --verbose, -v           Verbose output
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from charon.capture import (
    CaptureConfig,
    CaptureRecorder,
    HarCaptureBackend,
    RawDictCaptureBackend,
)
from charon.capture.config import DEFAULT_SENSITIVE_HEADERS
from charon.capture.errors import CaptureError
from charon.cli.safety import preflight
from charon.model import CapturedExchange
from charon.model.exceptions import ModelError
from charon.pipeline import Pipeline, PipelineConfig
from charon.pipeline.engine import PipelineResult
from charon.policy import EndpointAccess, EndpointPolicy, EndpointPolicyConfig
from charon.replay import ReplayCredential
from charon.replay import Transport as TransportProtocol
from charon.report import ReportMode, render_json, render_markdown

__all__ = ["build_arg_parser", "main"]


def build_arg_parser() -> argparse.ArgumentParser:
    """Build the argument parser for the ``charon`` CLI.

    Exposed separately so tests can validate argument parsing without
    triggering any pipeline execution.
    """
    parser = argparse.ArgumentParser(
        prog="charon",
        description="Deterministic, evidence-driven authorization analysis.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    # ``charon analyze`` - run the full pipeline
    analyze = subparsers.add_parser(
        "analyze",
        help="Analyze captured traffic for authorization issues.",
        description=(
            "Run the full Charon pipeline: capture, replay, compare, detect, "
            "endpoint policy, report. "
            "Requires a capture file (HAR or JSON) and at least one replay credential."
        ),
    )
    analyze.add_argument(
        "input",
        type=str,
        help="Capture file (.har for HTTP Archive, .json for array of exchange dicts).",
    )
    analyze.add_argument(
        "--credentials",
        type=str,
        metavar="FILE",
        help=(
            "Path to a JSON file containing an array of credential objects. "
            "Each object has a 'label' and one of: 'bearer_token', 'api_key', "
            "'cookies' (array of {name, value} objects), 'extra_headers' "
            "(array of {name, value} objects). Optional 'auth_header_names' "
            "explicitly marks custom headers or Cookie as authentication. "
            "[Recommended for production use; avoids secret exposure via "
            "shell history or process listings.]"
        ),
    )
    analyze.add_argument(
        "--endpoint-policy",
        type=str,
        metavar="FILE",
        help=(
            "Optional JSON file declaring intentionally public or "
            "role-restricted endpoints. Matching findings are reported as "
            "policy-declared instead of findings."
        ),
    )
    analyze.add_argument(
        "--credential",
        type=str,
        action="append",
        metavar="SPEC",
        dest="inline_credentials",
        help=(
            "Inline credential specification. Repeatable. "
            "Formats: 'label=bearer:TOKEN', 'label=apikey:HEADER_NAME:VALUE'. "
            "[Intended for local/testing use only. Inline secrets may be "
            "exposed through shell history or process listings. Prefer "
            "--credentials FILE for production use.]"
        ),
    )
    analyze.add_argument(
        "--output",
        "-o",
        type=str,
        metavar="FILE",
        help="Write report to FILE instead of stdout.",
    )
    analyze.add_argument(
        "--format",
        "-f",
        type=str,
        choices=["json", "markdown", "both"],
        default="json",
        help="Output format (default: json).",
    )
    analyze.add_argument(
        "--mode",
        type=str,
        choices=["deterministic", "enriched"],
        default="deterministic",
        help="Report mode (default: deterministic).",
    )
    analyze.add_argument(
        "--timeout",
        type=float,
        default=30.0,
        metavar="SECONDS",
        help="Per-request timeout in seconds (default: 30.0).",
    )
    analyze.add_argument(
        "--verbose",
        "-v",
        action="store_true",
        help="Print progress information to stderr.",
    )

    analyze.allow_abbrev = False
    analyze.add_argument("--scope", metavar="ORIGIN", default="",
                         help="Required exact HTTPS origin or HTTP loopback origin.")
    analyze.add_argument("--allow-writes", action="store_true",
                         help="Permit POST, PUT, PATCH and DELETE in this scope.")

    # ``charon version`` - print version
    subparsers.add_parser("version", help="Print version and exit.")

    return parser


def _parse_inline_credential(spec: str) -> ReplayCredential:
    """Parse an inline credential spec into a ``ReplayCredential``.

    Supported formats:

    * ``label=bearer:TOKEN``
    * ``label=apikey:HEADER_NAME:VALUE``
    """
    _MISSING_EQUAL = ValueError(
        "Invalid credential spec: missing '=' separator. "
        "Use format 'label=bearer:TOKEN' or 'label=apikey:HEADER_NAME:VALUE'."
    )
    _EMPTY_LABEL = ValueError(
        "Invalid credential spec: label is empty. "
        "Use format 'label=bearer:TOKEN' or 'label=apikey:HEADER_NAME:VALUE'."
    )

    if "=" not in spec:
        raise _MISSING_EQUAL
    label, rest = spec.split("=", 1)
    if not label:
        raise _EMPTY_LABEL

    if rest.startswith("bearer:"):
        token = rest[len("bearer:"):]
        return ReplayCredential(label=label, bearer_token=token)

    if rest.startswith("apikey:"):
        parts = rest[len("apikey:"):].split(":", 1)
        if len(parts) != 2:
            raise ValueError(
                "Invalid api-key credential spec: must be "
                "'label=apikey:HEADER_NAME:VALUE'."
            )
        return ReplayCredential(
            label=label,
            api_key=parts[1],
            api_key_header=parts[0],
        )

    raise ValueError(
        "Unknown credential type. Use 'bearer:TOKEN' or "
        "'apikey:HEADER_NAME:VALUE'."
    )


def _load_credentials(args: argparse.Namespace) -> list[ReplayCredential]:
    """Load credentials from ``--credentials`` file and/or ``--credential`` specs.

    Returns a list of ``ReplayCredential`` objects, preserving the order
    they were specified.
    """
    credentials: list[ReplayCredential] = []

    if args.credentials:
        path = Path(args.credentials)
        if not path.exists():
            raise FileNotFoundError(f"Credentials file not found: {path}")
        raw: list[dict[str, Any]] = json.loads(path.read_text("utf-8"))
        for entry in raw:
            label = entry.get("label", "")
            if not label:
                raise ValueError("Each credential entry must have a 'label'.")
            credentials.append(
                ReplayCredential(
                    label=label,
                    bearer_token=entry.get("bearer_token"),
                    cookies=tuple(
                        (c["name"], c["value"])
                        for c in entry.get("cookies", [])
                    ),
                    api_key=entry.get("api_key"),
                    api_key_header=entry.get("api_key_header", "X-API-Key"),
                    extra_headers=tuple(
                        (h["name"], h["value"])
                        for h in entry.get("extra_headers", [])
                    ),
                    auth_header_names=frozenset(
                        entry.get("auth_header_names", [])
                    ),
                )
            )

    if args.inline_credentials:
        for spec in args.inline_credentials:
            credentials.append(_parse_inline_credential(spec))

    return credentials


def _load_endpoint_policy_config(
    policy_path: str | None,
) -> EndpointPolicyConfig:
    """Load optional endpoint declarations from a JSON config file."""
    if policy_path is None:
        return EndpointPolicyConfig()

    path = Path(policy_path)
    if not path.exists():
        raise FileNotFoundError(f"Endpoint policy file not found: {path}")
    payload = json.loads(path.read_text("utf-8"))
    if not isinstance(payload, dict) or set(payload) != {"endpoints"}:
        raise ValueError(
            "Endpoint policy file must be a JSON object with only an "
            "'endpoints' array."
        )
    entries = payload["endpoints"]
    if not isinstance(entries, list):
        raise ValueError("Endpoint policy 'endpoints' must be an array.")

    allowed_keys = {
        "method",
        "path",
        "access",
        "allowed_roles",
        "description",
    }
    policies: list[EndpointPolicy] = []
    for index, entry in enumerate(entries):
        if not isinstance(entry, dict):
            raise ValueError(f"Endpoint policy entry {index} must be an object.")
        unknown_keys = set(entry) - allowed_keys
        missing_keys = {"method", "path", "access"} - set(entry)
        if unknown_keys:
            raise ValueError(
                f"Endpoint policy entry {index} has unknown keys: "
                f"{', '.join(sorted(unknown_keys))}."
            )
        if missing_keys:
            raise ValueError(
                f"Endpoint policy entry {index} is missing required keys: "
                f"{', '.join(sorted(missing_keys))}."
            )
        if any(not isinstance(entry[key], str) for key in ("method", "path", "access")):
            raise ValueError(
                f"Endpoint policy entry {index} method, path, and access "
                "must be strings."
            )
        roles = entry.get("allowed_roles", [])
        if not isinstance(roles, list) or any(
            not isinstance(role, str) for role in roles
        ):
            raise ValueError(
                f"Endpoint policy entry {index} allowed_roles must be an "
                "array of strings."
            )
        description = entry.get("description", "")
        if not isinstance(description, str):
            raise ValueError(
                f"Endpoint policy entry {index} description must be a string."
            )
        try:
            policies.append(
                EndpointPolicy(
                    method=entry["method"],
                    path=entry["path"],
                    access=EndpointAccess(entry["access"]),
                    allowed_roles=tuple(roles),
                    description=description,
                )
            )
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Invalid endpoint policy entry {index}: {exc}") from exc

    try:
        return EndpointPolicyConfig(tuple(policies))
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Invalid endpoint policy configuration: {exc}") from exc


def _load_captures(input_path: str) -> list[dict[str, Any]]:
    """Load capture data from a file.

    Detects format by extension: ``.har`` for HAR archives, ``.json`` for
    an array of exchange dictionaries.
    """
    path = Path(input_path)
    if not path.exists():
        raise FileNotFoundError(f"Capture file not found: {path}")
    raw_text = path.read_text("utf-8")

    if path.suffix.lower() == ".har":
        har: dict[str, Any] = json.loads(raw_text)
        return [har]  # Pass the full HAR dict to the backend

    parsed: list[dict[str, Any]] = json.loads(raw_text)
    return parsed


def main(
    argv: list[str] | None = None,
    transport: TransportProtocol | None = None,
) -> int:
    """Main entry point for the Charon CLI.

    :param argv: Command-line arguments (defaults to ``sys.argv[1:]``).
    :param transport: Optional transport for replay. When omitted, resolves
        ``HttpxTransport`` if ``httpx`` is available, or raises at pipeline
        time. Tests pass a stub transport here to avoid real network calls.
    :returns: Exit code (0 for success, 1 for errors).
    """
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    if args.command == "version":
        import charon

        print(f"charon {charon.__version__}")
        return 0

    if args.command != "analyze":
        parser.print_help()
        return 1

    try:
        return _analyze(args, transport)
    except (CaptureError, ModelError, ValueError, KeyError, TypeError,
            AttributeError, IndexError, OverflowError, RecursionError):
        print("Invalid capture, policy or credentials.", file=sys.stderr)
    except OSError:
        print("Cannot read input or write report.", file=sys.stderr)
    return 1


def _analyze(args: argparse.Namespace, transport: TransportProtocol | None) -> int:
    raw_captures = _load_captures(args.input)
    credentials = _load_credentials(args)
    if not credentials:
        print(
            "No credentials provided. Use --credentials or --credential.",
            file=sys.stderr,
        )
        return 1

    # The explicitly configured custom auth header and API-key names are
    # sensitive in baseline captures too, not only in replay artifacts.
    sensitive_names = set(DEFAULT_SENSITIVE_HEADERS)
    for credential in credentials:
        sensitive_names.update(credential.auth_header_names)
        if credential.api_key is not None:
            sensitive_names.add(credential.api_key_header.lower())
    recorder = CaptureRecorder(
        CaptureConfig(sensitive_headers=frozenset(sensitive_names))
    )
    # -- Parse captures into CapturedExchanges --
    input_path = Path(args.input)
    if input_path.suffix.lower() == ".har":
        exchanges: list[CapturedExchange] = []
        for har_data in raw_captures:
            backend = HarCaptureBackend(har_data, account_label="captured")
            exchanges.extend(recorder.record_all(backend.exchanges()))
    else:
        exchanges = list(
            recorder.record_all(
                RawDictCaptureBackend(raw_captures).exchanges()
            )
        )

    if not exchanges:
        print("No exchanges loaded from capture file.", file=sys.stderr)
        return 1

    if args.verbose:
        print(
            f"Loaded {len(exchanges)} exchange(s).",
            file=sys.stderr,
        )

    try:
        preflight(args.scope, exchanges, credentials, args.timeout, args.allow_writes)
    except ValueError:
        print("Check --scope, method permissions, headers, credentials and timeout.",
              file=sys.stderr)
        return 1
    endpoint_policy = _load_endpoint_policy_config(args.endpoint_policy)

    # -- Configure and run the pipeline --
    mode = (
        ReportMode.DETERMINISTIC
        if args.mode == "deterministic"
        else ReportMode.ENRICHED
    )

    cfg = PipelineConfig(
        report_mode=mode,
        transport_timeout_seconds=args.timeout,
        endpoint_policy=endpoint_policy,
    )

    if args.verbose:
        print("Running pipeline...", file=sys.stderr)

    managed = None
    if transport is None:
        from charon.replay.httpx_transport import HttpxTransport

        try:
            import httpx  # noqa: F401
        except ImportError:
            print("Install the replay extra for HTTP support.", file=sys.stderr)
            return 1
        managed = HttpxTransport()
        transport = managed
    try:
        result = Pipeline(transport=transport, config=cfg).run(
            exchanges=exchanges, credentials=credentials
        )
    except Exception:
        print("Pipeline failed. No report generated.", file=sys.stderr)
        return 1
    finally:
        if managed is not None:
            managed.close()

    if any(item.execution.result is None for item in result.artifacts):
        print("Incomplete replay. No report generated.", file=sys.stderr)
        return 1

    if args.verbose:
        print(f"Found {result.finding_count} finding(s).", file=sys.stderr)

    # -- Render and output --
    try:
        output = _render_output(result, args.format)
    except Exception:
        print("Report rendering failed.", file=sys.stderr)
        return 1

    if args.output:
        from tempfile import NamedTemporaryFile

        target = Path(args.output)
        with NamedTemporaryFile(dir=target.parent, delete=False) as stream:
            temporary = Path(stream.name)
            try:
                stream.write(output.encode("utf-8"))
                stream.close()
                temporary.replace(target)
            finally:
                temporary.unlink(missing_ok=True)
        if args.verbose:
            print(f"Report written to {args.output}", file=sys.stderr)
    else:
        print(output)

    return 0


def _render_output(
    result: PipelineResult,
    fmt: str,
) -> str:
    """Render the pipeline result in the requested format(s).

    For ``both`` format, returns JSON followed by Markdown separated by
    a horizontal rule.
    """
    if fmt == "json":
        return render_json(result.report) + "\n"

    if fmt == "markdown":
        return render_markdown(result.report)

    # both
    json_out = render_json(result.report)
    md_out = render_markdown(result.report)
    separator = f"\n{'=' * 72}\n"
    return json_out + separator + md_out


if __name__ == "__main__":
    sys.exit(main())
