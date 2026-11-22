from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _forecast_payload():
    start = date.today() - timedelta(days=35)
    history = [
        {"date": (start + timedelta(days=offset)).isoformat(), "quantity": float(offset % 7 + 1)}
        for offset in range(35)
    ]
    return {"product_id": str(uuid4()), "horizon_days": 7, "history": history}


def test_forecast_requires_service_api_key(monkeypatch):
    api_key = "test-analytics-key"
    monkeypatch.setenv("ANALYTICS_API_KEY", api_key)

    response = client.post("/v1/pronosticos", json=_forecast_payload())

    assert response.status_code == 401
    response = client.post(
        "/v1/pronosticos",
        json=_forecast_payload(),
        headers={"X-Analytics-API-Key": "wrong-key"},
    )
    assert response.status_code == 401


def test_forecast_returns_service_unavailable_when_key_is_unconfigured(monkeypatch):
    monkeypatch.delenv("ANALYTICS_API_KEY", raising=False)

    response = client.post(
        "/v1/pronosticos",
        json=_forecast_payload(),
        headers={"X-Analytics-API-Key": "any-value"},
    )

    assert response.status_code == 503


def test_forecast_uses_prophet_and_returns_requested_horizon(monkeypatch):
    api_key = "test-analytics-key"
    monkeypatch.setenv("ANALYTICS_API_KEY", api_key)

    response = client.post(
        "/v1/pronosticos",
        json=_forecast_payload(),
        headers={"X-Analytics-API-Key": api_key},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["model_name"] == "prophet"
    assert len(body["forecasts"]) == 7
    assert all(point["lower_bound"] <= point["predicted_quantity"] <= point["upper_bound"]
               for point in body["forecasts"])


def test_forecast_rejects_unsorted_or_duplicate_history_dates(monkeypatch):
    api_key = "test-analytics-key"
    monkeypatch.setenv("ANALYTICS_API_KEY", api_key)
    today = date.today()
    history = [
        {"date": today.isoformat(), "quantity": 1},
        {"date": (today - timedelta(days=1)).isoformat(), "quantity": 1},
        *[
            {"date": (today - timedelta(days=offset + 2)).isoformat(), "quantity": 1}
            for offset in range(5)
        ],
    ]

    response = client.post(
        "/v1/pronosticos",
        json={"product_id": str(uuid4()), "horizon_days": 1, "history": history},
        headers={"X-Analytics-API-Key": api_key},
    )

    assert response.status_code == 422
