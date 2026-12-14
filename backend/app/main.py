import os
from contextlib import asynccontextmanager
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database.db import init_db
from .routes.review_routes import router, service

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    service.seed_demo_if_empty()
    yield


app = FastAPI(
    title="AI-Powered Product Review Analysis API",
    description="Aspect-Based Sentiment Analysis (ABSA) and Fake Review Detection using NLP, Scikit-Learn, and Transformers.",
    version="1.0.0",
    lifespan=lifespan,
)

origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
