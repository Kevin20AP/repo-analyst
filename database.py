"""database.py — Postgres persistence for analysis jobs (via SQLAlchemy)."""
import os
import json
from datetime import datetime
from urllib.parse import quote_plus

from sqlalchemy import create_engine, Column, String, Integer, Text, DateTime
from sqlalchemy.orm import declarative_base, sessionmaker


def _database_url() -> str:
    """In AWS, Copilot injects DB_SECRET (JSON from Secrets Manager) holding the
    Aurora credentials. Locally, fall back to DATABASE_URL / localhost."""
    secret = os.environ.get("DB_SECRET")
    if secret:
        s = json.loads(secret)
        pw = quote_plus(s["password"])
        host, port = s["host"], s.get("port", 5432)
        dbname = s.get("dbname", "repoanalyst")
        return f"postgresql+psycopg://{s['username']}:{pw}@{host}:{port}/{dbname}"
    return os.environ.get(
        "DATABASE_URL",
        "postgresql+psycopg://postgres:postgres@localhost:5432/repoanalyst",
    )


DATABASE_URL = _database_url()

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()                   # base class for our table models


class Job(Base):
    """One analysis job = one row in the 'jobs' table."""
    __tablename__ = "jobs"
    id = Column(String, primary_key=True)
    repo_url = Column(String, nullable=False)
    status = Column(String, default="queued")
    report = Column(Text, nullable=True)
    steps = Column(Integer, nullable=True)
    tool_calls = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


def init_db():
    """Create the table if it doesn't exist."""
    Base.metadata.create_all(engine)


def create_job(job_id, repo_url):
    with SessionLocal() as s:
        s.add(Job(id=job_id, repo_url=repo_url, status="queued"))
        s.commit()


def update_job(job_id, **fields):
    with SessionLocal() as s:
        job = s.get(Job, job_id)
        for key, value in fields.items():
            setattr(job, key, value)
        s.commit()


def get_job(job_id):
    with SessionLocal() as s:
        job = s.get(Job, job_id)
        if not job:
            return None
        return {"id": job.id, "repo_url": job.repo_url, "status": job.status,
                "report": job.report, "steps": job.steps,
                "tool_calls": job.tool_calls,
                "created_at": job.created_at.isoformat() if job.created_at else None} # type: ignore