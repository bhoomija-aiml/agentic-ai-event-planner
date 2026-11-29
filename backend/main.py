
import os
import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import ping_db

from event_routes import router as event_router
from guest_routes import router as guest_router
from expense_routes import router as expense_router
from ai_routes import router as ai_router
from email_routes import router as email_router



load_dotenv()

logging.basicConfig(level=logging.INFO)

logger = logging.getLogger(__name__)


# Start and stop the application
@asynccontextmanager
async def lifespan(app: FastAPI):

    logger.info("Starting EventOrbit backend...")

    try:
        await ping_db()
        logger.info("MongoDB connection successful")

    except Exception:
        logger.exception("MongoDB connection failed")
        raise

    yield

    logger.info("EventOrbit backend stopped")


# Create FastAPI application
app = FastAPI(
    title="EventOrbit API",
    description="Agentic AI Event Planner and Coordinator",
    version="2.0.0",
    lifespan=lifespan
)


# Configure frontend access
origins = os.getenv(
    "FRONTEND_ORIGINS",
    "http://localhost:5500,http://127.0.0.1:5500"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Connect all API routes
app.include_router(event_router)
app.include_router(guest_router)
app.include_router(expense_router)
app.include_router(ai_router)
app.include_router(email_router)



# Health check
@app.get("/health")
async def health_check():

    return {
        "status": "running",
        "application": "EventOrbit",
        "version": "2.0.0"
    }


# Root endpoint
@app.get("/")
async def home():

    return {
        "message": "Welcome to EventOrbit API",
        "docs": "/docs"
    }
