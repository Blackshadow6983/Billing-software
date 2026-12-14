from sqlalchemy.exc import OperationalError

from app.db.session import get_db
from app.main import app


class _HealthySession:
    def execute(self, _stmt):
        return 1


class _UnavailableSession:
    def execute(self, _stmt):
        raise OperationalError("SELECT 1", {}, Exception("connection refused"))


def test_health_reports_connected_when_db_succeeds(client) -> None:
    app.dependency_overrides[get_db] = lambda: _HealthySession()

    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["app_name"] == "QT ERP"


def test_health_reports_degraded_when_db_unavailable(client) -> None:
    app.dependency_overrides[get_db] = lambda: _UnavailableSession()

    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "degraded"
    assert body["database"] == "unavailable"
