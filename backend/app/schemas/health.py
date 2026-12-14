from datetime import datetime
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    app_name: str
    version: str
    environment: str
    database: str
    database_detail: str
    timestamp: datetime
