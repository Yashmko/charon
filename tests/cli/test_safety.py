import json
from pathlib import Path
from unittest.mock import Mock

import pytest
from charon.cli.main import main
from charon.replay import ReplayCredential
from charon.replay.errors import ReplayTimeoutError

ORIGIN = "https://example.test"


def arguments(tmp_path: Path, url: str, method: str) -> list[str]:
    capture = tmp_path / "input.json"
    first = dict(
        account_label="a",
        method="GET",
        url=ORIGIN,
        status_code=200,
        request={},
        response={},
    )
    capture.write_text(json.dumps([first, dict(first, method=method, url=url)]))
    return ["analyze", str(capture), "--credential", "b=bearer:secret"]


@pytest.mark.parametrize(
    ("url", "method", "flags"),
    [
        (ORIGIN, "GET", []),
        (ORIGIN + ".invalid", "GET", ["--scope", ORIGIN]),
        (ORIGIN + ":8443", "GET", ["--scope", ORIGIN]),
        ("https://user@example.test", "GET", ["--scope", ORIGIN]),
        ("http://example.test", "GET", ["--scope", ORIGIN]),
        (ORIGIN, "DELETE", ["--scope", ORIGIN]),
        (ORIGIN, "GET", ["--scope", ORIGIN, "--timeout", "nan"]),
    ],
)
def test_whole_capture_checked_first(
    tmp_path: Path, url: str, method: str, flags: list[str]
) -> None:
    transport = Mock()
    assert main(arguments(tmp_path, url, method) + flags, transport) == 1
    transport.send.assert_not_called()


def test_failed_run(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    transport = Mock()
    transport.send.side_effect = ReplayTimeoutError("secret")
    args = arguments(tmp_path, ORIGIN + "/two", "GET")
    assert main(args + ["--scope", ORIGIN, "-v"], transport) == 1
    assert transport.send.called
    result = capsys.readouterr()
    assert not result.out
    assert "Incomplete" in result.err
    assert "secret" not in result.err


def test_credential_repr() -> None:
    cred = ReplayCredential(
        "a",
        bearer_token="secret",
        api_key="secret",
        cookies=(("id", "secret"),),
        extra_headers=(("custom", "secret"),),
    )
    assert "secret" not in repr(cred)


def test_override_in_credentials(tmp_path: Path) -> None:
    transport = Mock()
    args = arguments(tmp_path, ORIGIN, "GET")[:2]
    credentials = tmp_path / "credentials.json"
    header = {"name": "X-HTTP-Method-Override", "value": "DELETE"}
    credentials.write_text(json.dumps([{"label": "b", "extra_headers": [header]}]))
    args.extend(["--credentials", str(credentials), "--scope", ORIGIN])
    assert main(args, transport) == 1
    transport.send.assert_not_called()
