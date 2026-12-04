"""service.py — FastAPI web service for the Repo Analyst agent."""
import uuid
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

from tasks import run_analysis
import database

database.init_db()          # create the jobs table on startup

app = FastAPI(title="Repo Analyst API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],   # the frontend's origin
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    repo_url: str


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    job_id = str(uuid.uuid4())                 # our own job id
    database.create_job(job_id, req.repo_url)  # save a "queued" row
    run_analysis.delay(job_id, req.repo_url)   # type: ignore # queue the background job
    return {"job_id": job_id, "status": "queued"}


@app.get("/api/status/{job_id}")
def status(job_id: str):
    job = database.get_job(job_id)
    if not job:
        return {"error": "job not found"}
    return {"job_id": job_id, "status": job["status"]}


@app.get("/api/report/{job_id}")
def report(job_id: str):
    job = database.get_job(job_id)
    if not job:
        return {"error": "job not found"}
    return job