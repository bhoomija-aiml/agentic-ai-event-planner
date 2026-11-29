
import os

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv()

MONGO_URI = os.getenv("MONGODB_URI") or os.getenv("MONGO_URI")
DATABASE_NAME = os.getenv("DATABASE_NAME", "eventorbit")

if not MONGO_URI:
    raise ValueError("MongoDB connection URI is missing from .env")

client = AsyncIOMotorClient(
    MONGO_URI,
    serverSelectionTimeoutMS=10000
)

db = client[DATABASE_NAME]

# Database collections
events_col = db["events"]
guests_col = db["guests"]
expenses_col = db["expenses"]
ai_plans_col = db["ai_plans"]


async def ping_db():
    await client.admin.command("ping")
    return True


async def close_db():
    client.close()
