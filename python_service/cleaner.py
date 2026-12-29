import io
from typing import Any, Dict, List, Tuple
import numpy as np
import pandas as pd


def load_dataframe_from_bytes(file_bytes: bytes, filename: str) -> pd.DataFrame:
    lower = filename.lower()
    buffer = io.BytesIO(file_bytes)
    if lower.endswith(".csv"):
        return pd.read_csv(buffer)
    if lower.endswith(".xlsx"):
        return pd.read_excel(buffer, engine="openpyxl")
    if lower.endswith(".xls"):
        return pd.read_excel(buffer, engine="xlrd")
    raise ValueError("Unsupported file format. Only CSV, XLS, and XLSX are accepted.")


def infer_column_type(series: pd.Series) -> str:
    if pd.api.types.is_bool_dtype(series):
        return "boolean"
    if pd.api.types.is_numeric_dtype(series):
        return "number"
    if pd.api.types.is_datetime64_any_dtype(series):
        return "date"
    non_null = series.dropna().astype(str)
    if len(non_null) == 0:
        return "string"
    try:
        parsed = pd.to_datetime(non_null, errors="coerce", format="mixed")
        if parsed.notna().mean() >= 0.85:
            return "date"
    except Exception:
        pass
    return "string"


def serialize_cell(val: Any) -> Any:
    if pd.isna(val):
        return None
    if isinstance(val, (np.integer,)):
        return int(val)
    if isinstance(val, (np.floating,)):
        num = float(val)
        return None if not np.isfinite(num) else round(num, 4)
    if isinstance(val, (np.bool_, bool)):
        return bool(val)
    if isinstance(val, pd.Timestamp):
        return val.isoformat()[:10]
    return str(val)


def inspect_dataframe(df: pd.DataFrame) -> Dict[str, Any]:
    duplicate_rows = int(df.duplicated().sum())
    missing_cells = int(df.isna().sum().sum())

    columns_meta: List[Dict[str, Any]] = []
    for col in df.columns:
        series = df[col]
        col_type = infer_column_type(series)
        non_null = series.dropna()
        samples = [serialize_cell(v) for v in non_null.head(3).tolist()]
        columns_meta.append(
            {
                "name": str(col),
                "type": col_type,
                "missingCount": int(series.isna().sum()),
                "uniqueCount": int(non_null.nunique()),
                "sampleValues": samples,
            }
        )

    rows = [
        {str(col): serialize_cell(row[col]) for col in df.columns}
        for _, row in df.head(500).iterrows()
    ]

    return {
        "rowCount": int(len(df)),
        "columnCount": int(len(df.columns)),
        "duplicateRows": duplicate_rows,
        "missingCells": missing_cells,
        "cleanedAvailable": bool(missing_cells > 0 or duplicate_rows > 0),
        "columns": columns_meta,
        "rows": rows,
    }


def clean_dataframe(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, int]]:
    original_rows = len(df)
    cleaned = df.drop_duplicates().copy()
    removed_duplicates = original_rows - len(cleaned)
    filled_cells = 0

    for col in cleaned.columns:
        na_count = int(cleaned[col].isna().sum())
        if na_count == 0:
            continue
        if pd.api.types.is_numeric_dtype(cleaned[col]):
            median_val = cleaned[col].median()
            fill_val = 0 if pd.isna(median_val) else float(median_val)
            cleaned[col] = cleaned[col].fillna(round(fill_val, 2))
        else:
            cleaned[col] = cleaned[col].fillna("Unknown")
        filled_cells += na_count

    return cleaned, {
        "removedDuplicates": int(removed_duplicates),
        "filledMissingCells": int(filled_cells),
    }
