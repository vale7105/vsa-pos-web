from __future__ import annotations

from datetime import date, datetime, timezone
from hmac import compare_digest
import os
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, Header, HTTPException
import pandas as pd
from prophet import Prophet
from pydantic import BaseModel, Field, model_validator

BUSINESS_ZONE = ZoneInfo("America/Bogota")

app = FastAPI(
    title="Microservicio de analítica VSA",
    description="Genera proyecciones de demanda descriptivas para apoyar la decisión humana.",
    version="1.0.0",
)


def require_analytics_api_key(
    x_analytics_api_key: str | None = Header(default=None, alias="X-Analytics-API-Key"),
) -> None:
    expected_api_key = os.environ.get("ANALYTICS_API_KEY")
    if not expected_api_key:
        raise HTTPException(status_code=503, detail="El servicio de analítica no está configurado.")
    if x_analytics_api_key is None or not compare_digest(x_analytics_api_key, expected_api_key):
        raise HTTPException(status_code=401, detail="Credenciales de servicio inválidas.")


class Observation(BaseModel):
    date: date
    quantity: float = Field(ge=0, le=1_000_000)


class ForecastRequest(BaseModel):
    product_id: UUID
    horizon_days: int = Field(ge=1, le=90)
    history: list[Observation] = Field(min_length=7, max_length=366)

    @model_validator(mode="after")
    def validate_history(self) -> "ForecastRequest":
        dates = [item.date for item in self.history]
        if dates != sorted(dates) or len(set(dates)) != len(dates):
            raise ValueError("El historial debe tener fechas únicas y ordenadas.")
        if dates[-1] > datetime.now(BUSINESS_ZONE).date():
            raise ValueError("El historial no puede contener fechas futuras.")
        return self


class ForecastPoint(BaseModel):
    date: date
    predicted_quantity: float = Field(ge=0)
    lower_bound: float = Field(ge=0)
    upper_bound: float = Field(ge=0)


class ForecastResponse(BaseModel):
    product_id: UUID
    model_name: Literal["prophet"]
    generated_at: str
    forecasts: list[ForecastPoint]


def _forecast(history: list[Observation], horizon_days: int) -> pd.DataFrame:
    training_data = pd.DataFrame(
        {
            "ds": [observation.date for observation in history],
            "y": [observation.quantity for observation in history],
        }
    )
    model = Prophet(
        daily_seasonality=False,
        weekly_seasonality=len(training_data) >= 14,
        yearly_seasonality=len(training_data) >= 365,
        interval_width=0.95,
    )
    model.fit(training_data)
    future = model.make_future_dataframe(periods=horizon_days, freq="D")
    return model.predict(future).tail(horizon_days)


@app.get("/health")
def health() -> dict[str, str]:
    return {"estado": "saludable"}


@app.post(
    "/v1/pronosticos",
    response_model=ForecastResponse,
    dependencies=[Depends(require_analytics_api_key)],
)
def create_forecast(request: ForecastRequest) -> ForecastResponse:
    if len(request.history) < 7:
        raise HTTPException(status_code=422, detail="Se requieren al menos 7 días de historial.")

    predicted = _forecast(request.history, request.horizon_days)
    points = [
        ForecastPoint(
            date=row.ds.date(),
            predicted_quantity=round(max(0.0, row.yhat), 3),
            lower_bound=round(max(0.0, row.yhat_lower), 3),
            upper_bound=round(max(row.yhat, row.yhat_upper, 0.0), 3),
        )
        for row in predicted.itertuples(index=False)
    ]
    return ForecastResponse(
        product_id=request.product_id,
        model_name="prophet",
        generated_at=datetime.now(timezone.utc).isoformat(),
        forecasts=points,
    )
