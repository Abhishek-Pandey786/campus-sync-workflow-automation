"""
Main FastAPI Application Entry Point
Intelligent Workflow Automation and Delay Prediction System
"""

from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from core.config import settings
from db.database import engine, Base, get_db

# Import API routers
from api import auth, requests, workflows, predictions, alerts
# from api import analytics  # Week 8

# uvicorn's logger, so INFO lines are emitted by the running server
logger = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan events"""
    # Startup
    logger.info("Starting Workflow Automation System")
    logger.info("Environment: %s", settings.ENVIRONMENT)
    logger.info("Database: %s", settings.DATABASE_URL.split('@')[-1])  # Hide credentials
    
    # Create database tables
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables created/verified")
    
    yield
    
    # Shutdown
    logger.info("Shutting down application")


# Initialize FastAPI app
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Academic Service Request Workflow Automation with ML-based Delay Prediction",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Retry-After"],  # the web app words the wait from it
)


# Health check endpoint
@app.get("/", tags=["Health"])
async def root():
    """Root endpoint - API health check"""
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT
    }


@app.get("/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)):
    """Detailed health check endpoint; 503 if the database does not answer"""
    import os
    ml_model_loaded = os.path.exists("ml/models/best_model.pkl")
    try:
        db.execute(text("SELECT 1"))
        database = "connected"
    except Exception as exc:
        # The message can contain the connection string, so log the type only
        logger.error("Health check: database unreachable (%s)", type(exc).__name__)
        database = "unreachable"

    body = {
        "status": "healthy" if database == "connected" else "unhealthy",
        "database": database,
        "api": "operational",
        "ml_model": "loaded" if ml_model_loaded else "not_loaded",
    }
    return JSONResponse(body, status_code=200 if database == "connected" else 503)


# API Routes
app.include_router(auth.router, prefix="/auth", tags=["Authentication"])
app.include_router(requests.router, prefix="/requests", tags=["Service Requests"])
app.include_router(workflows.router, prefix="/workflows", tags=["Workflows"])
app.include_router(predictions.router, prefix="/predict", tags=["ML Predictions"])
app.include_router(alerts.router, prefix="/alerts", tags=["Alerts"])


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
