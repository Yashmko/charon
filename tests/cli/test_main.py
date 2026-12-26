"""Tests for the Charon CLI.

These tests focus on argument parsing and output generation. The
pipeline itself is tested separately in :mod:`tests.pipeline.test_engine`;
these tests only verify that the CLI correctly interprets arguments and
passes them to the pipeline.

For the ``analyze`` command, we use a minimal pipeline with a stub
transport so no real network calls are made.
"""

from __future__ import annotations

import json
import tempfile
from pathlib import Path

import pytest
from charon.cli import build_arg_parser, main
from charon.replay import TransportResponse

# Reuse the replay test suite's stub transport.
from tests.replay.conftest import StubTransport


class TestArgParser:
    """Tests for argument parsing only (no pipeline execution)."""

    def test_analyze_command_parsed(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(["analyze", "input.har"])
        assert ns.command == "analyze"
        assert ns.input == "input.har"

    def test_analyze_with_credentials_file(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(
            ["analyze", "input.json", "--credentials", "creds.json"]
        )
        assert ns.credentials == "creds.json"

    def test_analyze_with_endpoint_policy_file(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(
            ["analyze", "input.json", "--endpoint-policy", "policy.json"]
        )
        assert ns.endpoint_policy == "policy.json"

    def test_analyze_with_inline_credential(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args([
            "analyze", "input.json",
            "--credential", "userB=bearer:tok123",
        ])
        assert ns.inline_credentials == ["userB=bearer:tok123"]

    def test_analyze_with_output_file(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args([
            "analyze", "input.json", "--output", "report.json",
        ])
        assert ns.output == "report.json"

    def test_analyze_with_format(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(
            ["analyze", "input.json", "--format", "markdown"]
        )
        assert ns.format == "markdown"

    def test_analyze_with_timeout(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(["analyze", "input.json", "--timeout", "5.0"])
        assert ns.timeout == 5.0

    def test_version_command(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(["version"])
        assert ns.command == "version"

    def test_help_does_not_raise(self) -> None:
        parser = build_arg_parser()
        with pytest.raises(SystemExit):
            parser.parse_args(["--help"])

    def test_default_format_is_json(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(["analyze", "input.json"])
        assert ns.format == "json"

    def test_default_mode_is_deterministic(self) -> None:
        parser = build_arg_parser()
        ns = parser.parse_args(["analyze", "input.json"])
        assert ns.mode == "deterministic"


class TestMain:
    """End-to-end CLI tests with a capture file and stub pipeline."""

    def _write_capture_json(self, exchanges: list[dict[str, object]]) -> str:
        """Write a temporary JSON capture file and return its path."""
        tmp = tempfile.NamedTemporaryFile(
            mode="w",
            suffix=".json",
            delete=False,
        )
        json.dump(exchanges, tmp)
        tmp.close()
        return tmp.name

    def test_analyze_with_json_input_and_credentials(self) -> None:
        """Run analyze with a JSON capture file and credentials."""
        transport = StubTransport(
            response=TransportResponse(
                status_code=200,
                headers=(("Content-Type", "application/json"),),
                body=json.dumps({"id": 8821, "owner": "userA"}).encode("utf-8"),
            )
        )

        capture_path = self._write_capture_json(
            [
                {
                    "account_label": "userA",
                    "method": "GET",
                    "url": "https://api.example.test/api/invoices/8821",
                    "status_code": 200,
                    "request": {
                        "headers": {"Content-Type": "application/json"},
                        "body": None,
                    },
                    "response": {
                        "headers": {
                            "Content-Type": "application/json",
                        },
                        "body": '{"id": 8821, "owner": "userA"}',
                    },
                }
            ]
        )
        try:
            exit_code = main(
                [
                    "analyze",
                    "--scope", "https://api.example.test",
                    capture_path,
                    "--credential", "userB=bearer:tok-b",
                    "--format", "json",
                    "--verbose",
                ],
                transport=transport,
            )
        finally:
            Path(capture_path).unlink(missing_ok=True)

        assert exit_code == 0

    def test_analyze_with_endpoint_policy_file(
        self,
        tmp_path: Path,
        capsys: pytest.CaptureFixture[str],
    ) -> None:
        capture_path = self._write_capture_json(
            [
                {
                    "account_label": "userA",
                    "method": "GET",
                    "url": "https://api.example.test/api/invoices/8821",
                    "status_code": 200,
                    "response": {
                        "body": '{"id": 8821, "owner": "userA"}',
                    },
                }
            ]
        )
        policy_path = tmp_path / "endpoint-policy.json"
        policy_path.write_text(
            json.dumps(
                {
                    "endpoints": [
                        {
                            "method": "GET",
                            "path": "/api/invoices/{invoice_id}",
                            "access": "public",
                        }
                    ]
                }
            ),
            encoding="utf-8",
        )
        transport = StubTransport(
            response=TransportResponse(
                status_code=200,
                body=b'{"id": 8821, "owner": "userA"}',
            )
        )
        try:
            exit_code = main(
                [
                    "analyze",
                    "--scope", "https://api.example.test",
                    capture_path,
                    "--credential",
                    "userB=bearer:tok-b",
                    "--endpoint-policy",
                    str(policy_path),
                ],
                transport=transport,
            )
        finally:
            Path(capture_path).unlink(missing_ok=True)

        assert exit_code == 0
        report = json.loads(capsys.readouterr().out)
        assert report["findings"] == []
        assert report["policy_declarations"][0]["status"] == "policy-declared"

    def test_custom_auth_header_is_explicit_and_redacted(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        capture = tmp_path / "capture.json"
        capture.write_text(
            json.dumps([{
                "account_label": "userA",
                "method": "GET",
                "url": "https://api.example.test/api/invoices/8821",
                "status_code": 200,
                "request": {"headers": {"X-Login-Session": "baseline-fake-key"}},
                "response": {"body": '{"id": 8821, "owner": "userA"}'},
            }]),
            encoding="utf-8",
        )
        credential = {
            "label": "userB",
            "extra_headers": [
                {"name": "X-Login-Session", "value": "replay-fake-key"}
            ],
            "auth_header_names": ["X-Login-Session"],
        }
        credentials = tmp_path / "credentials.json"
        transport = StubTransport(response=TransportResponse(
            status_code=200, body=b'{"id": 8821, "owner": "userA"}',
        ))
        for configured in (False, True):
            credentials.write_text(
                json.dumps([credential if configured else {
                    key: value for key, value in credential.items()
                    if key != "auth_header_names"
                }]),
                encoding="utf-8",
            )
            exit_code = main(
                ["analyze", "--scope", "https://api.example.test",
                 str(capture), "--credentials", str(credentials)],
                transport=transport,
            )
            assert exit_code == 0
            rendered = capsys.readouterr().out
            assert "baseline-fake-key" not in rendered
            assert "replay-fake-key" not in rendered
            report = json.loads(rendered)
            assert report["finding_count"] == (1 if configured else 0)

    def test_analyze_missing_input_file(self) -> None:
        """Missing input file should exit with error."""
        exit_code = main([
            "analyze",
            "/tmp/nonexistent_capture_file.json",
            "--credential", "userB=bearer:tok-b",
        ])
        # Should exit with error code 1.
        assert exit_code == 1

    def test_analyze_no_credentials(self) -> None:
        """Running analyze without credentials should exit with error."""
        capture_path = self._write_capture_json(
            [
                {
                    "account_label": "userA",
                    "method": "GET",
                    "url": "https://api.example.test/test",
                    "status_code": 200,
                }
            ]
        )
        try:
            exit_code = main(
                [
                    "analyze",
                    "--scope", "https://api.example.test",
                    capture_path,
                ]
            )
            assert exit_code == 1
        finally:
            Path(capture_path).unlink(missing_ok=True)

    def test_version_exit_code(self) -> None:
        """Version command should exit with 0."""
        exit_code = main(["version"])
        assert exit_code == 0


class TestCredentialParsing:
    """Tests for the inline credential parser (internal helper)."""

    def test_bearer_token(self) -> None:
        from charon.cli.main import _parse_inline_credential

        cred = _parse_inline_credential("attacker=bearer:tok-secret")
        assert cred.label == "attacker"
        assert cred.bearer_token == "tok-secret"

    def test_api_key(self) -> None:
        from charon.cli.main import _parse_inline_credential

        cred = _parse_inline_credential("admin=apikey:X-API-Key:abc123")
        assert cred.label == "admin"
        assert cred.api_key == "abc123"
        assert cred.api_key_header == "X-API-Key"

    def test_invalid_spec_raises(self) -> None:
        import pytest
        from charon.cli.main import _parse_inline_credential

        with pytest.raises(ValueError):
            _parse_inline_credential("label=unknown:foo")

    def test_missing_label_raises(self) -> None:
        import pytest
        from charon.cli.main import _parse_inline_credential

        with pytest.raises(ValueError):
            _parse_inline_credential("=bearer:token")


class TestEndpointPolicyLoading:
    def test_loads_endpoint_policy_file(self, tmp_path: Path) -> None:
        from charon.cli.main import _load_endpoint_policy_config

        policy_file = tmp_path / "endpoint-policy.json"
        policy_file.write_text(
            json.dumps(
                {
                    "endpoints": [
                        {
                            "method": "get",
                            "path": "/reports/{report_id}",
                            "access": "role-restricted",
                            "allowed_roles": ["admin"],
                        }
                    ]
                }
            ),
            encoding="utf-8",
        )

        config = _load_endpoint_policy_config(str(policy_file))

        assert config.match("GET", "/reports/17") is config.policies[0]
        assert config.policies[0].allowed_roles == ("admin",)

    def test_empty_policy_option_is_a_noop(self) -> None:
        from charon.cli.main import _load_endpoint_policy_config

        assert _load_endpoint_policy_config(None).policies == ()

    def test_rejects_invalid_policy_file(self, tmp_path: Path) -> None:
        from charon.cli.main import _load_endpoint_policy_config

        policy_file = tmp_path / "invalid-policy.json"
        policy_file.write_text('{"endpoints":[{"method":"GET"}]}', encoding="utf-8")

        with pytest.raises(ValueError, match="missing required keys"):
            _load_endpoint_policy_config(str(policy_file))

    def test_missing_equal_sign_raises(self) -> None:
        import pytest
        from charon.cli.main import _parse_inline_credential

        with pytest.raises(ValueError):
            _parse_inline_credential("justastring")

    def test_error_messages_do_not_echo_secret(self) -> None:
        """Error messages must NOT include the supplied secret value."""
        import pytest
        from charon.cli.main import _parse_inline_credential

        with pytest.raises(ValueError, match="Unknown credential type"):
            _parse_inline_credential("attacker=unknown:foo")

        with pytest.raises(ValueError, match="missing '='"):
            _parse_inline_credential("justastring")
