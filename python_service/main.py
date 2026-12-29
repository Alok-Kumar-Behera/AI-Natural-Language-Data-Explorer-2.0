import os
import hmac
from typing import Any, Dict, List
import pandas as pd
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from pydantic import BaseModel

from analyzer import analyze_dataframe
from cleaner import clean_dataframe, inspect_dataframe, load_dataframe_from_bytes, serialize_cell

app = FastAPI(title="Data Explorer 2.0 Pandas Analytics Engine", version="2.0.0")


def verify_service_secret(x_service_secret: str | None) -> None:
    expected = os.getenv("PYTHON_SERVICE_SECRET", "").strip()
    if expected and not hmac.compare_digest(x_service_secret or "", expected):
        raise HTTPException(status_code=401, detail="Unauthorized service call.")


class AnalyzePayload(BaseModel):
    datasetName: str
    question: str
    rows: List[Dict[str, Any]]


class RowsPayload(BaseModel):
    rows: List[Dict[str, Any]]


@app.get("/health")
def health():
    return {"status": "ok", "engine": "python-pandas"}


@app.post("/inspect")
async def inspect_file(
    file: UploadFile = File(...),
    x_service_secret: str | None = Header(default=None),
):
    verify_service_secret(x_service_secret)
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 10 MB limit.")
    try:
        df = load_dataframe_from_bytes(content, file.filename or "dataset.csv")
        return inspect_dataframe(df)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))
    except Exception as err:
        raise HTTPException(status_code=500, detail=f"Failed to process file: {err}")


@app.post("/clean")
def clean_rows(
    payload: RowsPayload,
    x_service_secret: str | None = Header(default=None),
):
    verify_service_secret(x_service_secret)
    df = pd.DataFrame(payload.rows)
    cleaned_df, summary = clean_dataframe(df)
    cleaned_rows = [
        {str(col): serialize_cell(row[col]) for col in cleaned_df.columns}
        for _, row in cleaned_df.iterrows()
    ]
    return {"rows": cleaned_rows, "summary": summary}


@app.post("/analyze")
def analyze(
    payload: AnalyzePayload,
    x_service_secret: str | None = Header(default=None),
):
    verify_service_secret(x_service_secret)
    df = pd.DataFrame(payload.rows)
    if df.empty:
        raise HTTPException(status_code=400, detail="Dataset contains no rows.")
    return analyze_dataframe(df, payload.datasetName, payload.question)
