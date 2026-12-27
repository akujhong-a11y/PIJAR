import httpx
import pytest

from app.services.drive_google import DriveFault, GoogleDrive, Reference, parse_link


@pytest.mark.parametrize(("link", "identifier"), [
    ("https://drive.google.com/file/d/Test_78/view?usp=sharing", "Test_78"),
    ("https://drive.google.com/drive/u/1/folders/a-b_2?resourcekey=0-share", "a-b_2"),
    ("https://drive.google.com/open?id=folder827", "folder827"),
])
def test_accept_known_drive_link_shapes(link, identifier):
    assert parse_link(link).id == identifier


@pytest.mark.parametrize("link", [
    "http://drive.google.com/open?id=abc",
    "https://drive.google.com.evil.test/open?id=abc",
    "https://drive.google.com@evil.test/open?id=abc",
    "https://drive.google.com/open?id=abc&id=other",
    "https://drive.google.com/open?id=abc%2Fprivate",
    "https://drive.google.com/open?id=abc&resourcekey=one&resourceKey=two",
    "https://drive.google.com:8443/open?id=abc",
    "https://169.254.169.254/open?id=abc",
])
def test_reject_untrusted_link_shapes(link):
    with pytest.raises(DriveFault, match="drive_invalid_link"):
        parse_link(link)


def test_google_client_has_pinned_egress_and_rejects_redirects():
    class Settings:
        google_drive_api_key = type("ApiKey", (), {"get_secret_value": lambda _: "fixture"})()

    def redirects(request):
        assert request.url.host == "www.googleapis.com"
        assert request.headers["X-Goog-Drive-Resource-Keys"] == "fixture/0-key"
        assert request.headers.get("Authorization") is None
        return httpx.Response(302, headers={"Location": "http://127.0.0.1/private"})

    drive = GoogleDrive(Settings(), httpx.MockTransport(redirects))
    try:
        with pytest.raises(DriveFault, match="drive_source_denied"):
            drive.preview([Reference("fixture", "0-key")], None)
    finally:
        drive.close()
