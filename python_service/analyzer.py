
import math
import re
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd


# ---------------------------------------------------------
# 1. FORMATTING HELPERS
# ---------------------------------------------------------

def _prefix_for(col_name: str) -> str:
    lower = col_name.lower()

    if any(k in lower for k in [
        "revenue", "sales", "profit", "price",
        "cost", "mrr", "arr", "spend"
    ]):
        return "$"

    return ""


def _suffix_for(col_name: str) -> str:
    lower = col_name.lower()

    if any(k in lower for k in [
        "rate", "margin", "pct", "percent"
    ]):
        return "%"

    return ""


def _fmt(
    val: float,
    prefix: str = "",
    suffix: str = ""
) -> str:
    if not math.isfinite(val):
        return "N/A"

    if float(val).is_integer():
        return f"{prefix}{int(val):,}{suffix}"

    if abs(val) >= 100:
        return f"{prefix}{val:,.1f}{suffix}"

    return f"{prefix}{val:,.2f}{suffix}"


# ---------------------------------------------------------
# 2. COLUMN DETECTION HELPERS
# ---------------------------------------------------------


# ---------------------------------------------------------
# 2. COLUMN DETECTION HELPERS
# ---------------------------------------------------------

def _normalize_column_name(value: str) -> str:
    """Normalize column names and question text for matching."""
    value = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", str(value))
    value = re.sub(r"[^a-zA-Z0-9]+", " ", value)
    return " ".join(value.lower().split())


def _col_mentioned(
    col_name: str,
    q_lower: str
) -> bool:
    normalized_col = _normalize_column_name(col_name)
    normalized_question = _normalize_column_name(q_lower)

    if not normalized_col:
        return False

    pattern = (
        r"(?<![a-z0-9])"
        + re.escape(normalized_col)
        + r"(?![a-z0-9])"
    )

    if re.search(pattern, normalized_question):
        return True

    # Basic plural matching.
    if normalized_col.endswith("y"):
        plural = normalized_col[:-1] + "ies"
    else:
        plural = normalized_col + "s"

    plural_pattern = (
        r"(?<![a-z0-9])"
        + re.escape(plural)
        + r"(?![a-z0-9])"
    )

    return bool(
        re.search(plural_pattern, normalized_question)
    )


def _pick_column(
    df: pd.DataFrame,
    candidates: List[str],
    q_lower: str,
    keywords: List[str]
) -> Optional[str]:

    # First preference: explicitly mentioned column.
    for col in candidates:
        if _col_mentioned(str(col), q_lower):
            return col

    # Second preference: semantic keyword matching.
    for col in candidates:
        normalized_col = _normalize_column_name(str(col))

        if any(
            _normalize_column_name(keyword) in normalized_col
            for keyword in keywords
        ):
            return col

    return candidates[0] if candidates else None


def _find_count_column(
    df: pd.DataFrame,
    q_lower: str
) -> Optional[str]:

    for col in df.columns:
        if _col_mentioned(str(col), q_lower):
            return col

    return None


def _explicit_numeric_columns(
    df: pd.DataFrame,
    q_lower: str
) -> List[str]:

    return [
        col
        for col in df.columns
        if (
            pd.api.types.is_numeric_dtype(df[col])
            and _col_mentioned(str(col), q_lower)
        )
    ]



# ---------------------------------------------------------
# 3. MAIN DATAFRAME ANALYZER
# ---------------------------------------------------------

def analyze_dataframe(
    df: pd.DataFrame,
    dataset_name: str,
    question: str
) -> Dict[str, Any]:

    q_lower = question.strip().lower()

    numeric_cols = [
        col for col in df.columns
        if pd.api.types.is_numeric_dtype(df[col])
    ]

    string_cols = [
        col for col in df.columns
        if not pd.api.types.is_numeric_dtype(df[col])
    ]

    date_cols = [
        col for col in df.columns
        if any(
            keyword in str(col).lower()
            for keyword in [
                "date", "month", "quarter",
                "week", "year"
            ]
        )
    ]

    # -----------------------------------------------------
    # 0. TOTAL RECORD COUNT
    # -----------------------------------------------------

    record_count_phrases = [
        "how many records",
        "number of records",
        "total records",
        "record count",
        "how many rows",
        "number of rows",
        "total rows",
        "how many entries",
        "total entries",
        "dataset size",
        "size of dataset",
        "how many observations"
    ]

    if (
    any(
        phrase in q_lower
        for phrase in record_count_phrases
    )
    and not any(
        phrase in q_lower
        for phrase in [
            "in each",
            "for each",
            "each ",
            "in every",
            "for every",
            "every ",
            "per ",
            "group by"
        ]
    )
):

        total_records = len(df)
        total_columns = len(df.columns)

        return {
            "operationSummary": (
                "Pandas total dataset record count"
            ),

            "answerSummary": (
                f"The dataset {dataset_name} contains "
                f"{total_records:,} records across "
                f"{total_columns:,} columns."
            ),

            "facts": [
                {
                    "label": "Total Records",
                    "value": f"{total_records:,}"
                },
                {
                    "label": "Total Columns",
                    "value": f"{total_columns:,}"
                },
                {
                    "label": "Dataset Name",
                    "value": dataset_name
                }
            ],

            "chart": {
                "type": "bar",
                "title": "Dataset Record Count",
                "subtitle": (
                    f"{total_records:,} total records"
                ),
                "xKey": "label",
                "yKey": "value",
                "xLabel": "Dataset",
                "yLabel": "Records",
                "data": [
                    {
                        "label": "Total Records",
                        "value": total_records
                    }
                ]
            }
        }

    # -----------------------------------------------------
    # 1. DISTINCT / UNIQUE VALUE COUNT
    # -----------------------------------------------------

    distinct_phrases = [
        "distinct values",
        "unique values",
        "distinct count",
        "unique count",
        "number of unique",
        "how many unique",
        "how many distinct",
        "different values",
        "number of distinct"
    ]

    if any(
        phrase in q_lower
        for phrase in distinct_phrases
    ):

        target_col = _find_count_column(df, q_lower)

        if target_col is not None:

            unique_count = int(
                df[target_col].nunique(dropna=True)
            )

            return {
                "operationSummary": (
                    f"Pandas distinct value count for {target_col}"
                ),

                "answerSummary": (
                    f"The column {target_col} contains "
                    f"{unique_count:,} distinct non-null values."
                ),

                "facts": [
                    {
                        "label": "Column",
                        "value": str(target_col)
                    },
                    {
                        "label": "Distinct Values",
                        "value": f"{unique_count:,}"
                    },
                    {
                        "label": "Total Records",
                        "value": f"{len(df):,}"
                    },
                    {
                        "label": "Missing Values",
                        "value": (
                            f"{int(df[target_col].isna().sum()):,}"
                        )
                    }
                ],

                "chart": {
                    "type": "bar",
                    "title": f"Distinct Values in {target_col}",
                    "subtitle": (
                        f"{unique_count:,} unique values"
                    ),
                    "xKey": "label",
                    "yKey": "value",
                    "xLabel": "Metric",
                    "yLabel": "Count",
                    "data": [
                        {
                            "label": "Distinct Values",
                            "value": unique_count
                        }
                    ]
                }
            }

        # No column was identified.
        # Report distinct counts for all columns.

        distinct_data = [
            {
                "label": str(col),
                "value": int(df[col].nunique(dropna=True))
            }
            for col in df.columns
        ]

        return {
            "operationSummary": (
                "Pandas distinct value count across all columns"
            ),

            "answerSummary": (
                "Distinct non-null value counts have been "
                "calculated for every dataset column."
            ),

            "facts": [
                {
                    "label": "Total Columns",
                    "value": f"{len(df.columns):,}"
                },
                {
                    "label": "Total Records",
                    "value": f"{len(df):,}"
                }
            ],

            "chart": {
                "type": "horizontal_bar",
                "title": "Distinct Values by Column",
                "subtitle": (
                    "Unique non-null values in each column"
                ),
                "xKey": "label",
                "yKey": "value",
                "xLabel": "Column",
                "yLabel": "Distinct Values",
                "data": distinct_data
            }
        }

    # -----------------------------------------------------
    # 2. MISSING VALUES AND DUPLICATE AUDIT
    # -----------------------------------------------------

    if any(
    keyword in q_lower
    for keyword in [
        "missing",
        "null",
        "quality",
        "data quality"
    ]
) and not any(
    keyword in q_lower
    for keyword in [
        "duplicate",
        "duplicated",
        "repeated records",
        "repeated rows"
    ]
):

        total_cells = len(df) * len(df.columns)

        missing_total = int(
            df.isna().sum().sum()
        )

        duplicates = int(
            df.duplicated().sum()
        )

        completeness = (
            (total_cells - missing_total)
            / max(total_cells, 1)
        ) * 100

        chart_data = [
            {
                "column": str(col),
                "missing": int(df[col].isna().sum())
            }
            for col in df.columns
        ]

        sorted_cols = sorted(
            chart_data,
            key=lambda item: item["missing"],
            reverse=True
        )

        worst = (
            sorted_cols[0]
            if sorted_cols
            else {"column": "None", "missing": 0}
        )

        return {
            "operationSummary": (
                "Pandas column-level null and duplicate row audit"
            ),

            "answerSummary": (
                f"{dataset_name} has {missing_total:,} "
                f"missing cells and {duplicates:,} duplicate rows "
                f"({completeness:.1f}% cell completeness)."
            ),

            "facts": [
                {
                    "label": "Total Missing Cells",
                    "value": f"{missing_total:,}"
                },
                {
                    "label": "Duplicate Rows",
                    "value": f"{duplicates:,}"
                },
                {
                    "label": "Dataset Completeness",
                    "value": f"{completeness:.1f}%"
                },
                {
                    "label": "Most Incomplete Column",
                    "value": (
                        "No missing values found"
                        if worst["missing"] == 0
                        else f"{worst['column']} ({worst['missing']})"
                    )
                }
            ],

            "chart": {
                "type": "horizontal_bar",
                "title": (
                    f"Missing Values by Column — {dataset_name}"
                ),
                "subtitle": (
                    f"{len(df):,} rows audited across "
                    f"{len(df.columns)} columns"
                ),
                "xKey": "column",
                "yKey": "missing",
                "xLabel": "Column",
                "yLabel": "Missing Cells",
                "data": chart_data
            }
        }

    # -----------------------------------------------------
    # 3(New). DUPLICATE RECORD ANALYSIS
    # -----------------------------------------------------

    if any(
        keyword in q_lower
        for keyword in [
            "duplicate",
            "duplicated",
            "repeated records",
            "repeated rows",
            "duplicate entries"
        ]
    ):

        total_records = len(df)

        duplicate_mask = df.duplicated(
            keep="first"
        )

        duplicate_count = int(
            duplicate_mask.sum()
        )

        unique_records = (
            total_records - duplicate_count
        )

        duplicate_percentage = (
            duplicate_count / max(total_records, 1)
        ) * 100

        if duplicate_count == 0:
            answer = (
                f"The dataset {dataset_name} contains "
                f"no duplicate rows across "
                f"{total_records:,} records."
            )
        else:
            answer = (
                f"The dataset {dataset_name} contains "
                f"{duplicate_count:,} duplicate rows "
                f"out of {total_records:,} records "
                f"({duplicate_percentage:.1f}%)."
            )

        return {
            "operationSummary": (
                "Pandas exact duplicate row analysis"
            ),

            "answerSummary": answer,

            "facts": [
                {
                    "label": "Total Records Examined",
                    "value": f"{total_records:,}"
                },
                {
                    "label": "Duplicate Rows",
                    "value": f"{duplicate_count:,}"
                },
                {
                    "label": "Unique Rows",
                    "value": f"{unique_records:,}"
                },
                {
                    "label": "Duplicate Percentage",
                    "value": f"{duplicate_percentage:.1f}%"
                }
            ],

            "chart": {
                "type": "bar",
                "title": (
                    f"Duplicate Record Analysis — {dataset_name}"
                ),
                "subtitle": (
                    f"{total_records:,} records examined"
                ),
                "xKey": "label",
                "yKey": "value",
                "xLabel": "Record Category",
                "yLabel": "Number of Records",
                "data": [
                    {
                        "label": "Unique Rows",
                        "value": unique_records
                    },
                    {
                        "label": "Duplicate Rows",
                        "value": duplicate_count
                    }
                ]
            }
        }

    # -----------------------------------------------------
    # 3(New-2). DESCRIPTIVE STATISTICS
    # -----------------------------------------------------

    is_grouped_request = (
        " by " in f" {q_lower} "
        or "groupby " in q_lower
    )

    is_statistics = (
        not is_grouped_request
        and any(
            keyword in q_lower
            for keyword in [
                "minimun",
                "maximum",
                "average",
                "mean",
                "median",
                "min",
                "max",
                "standard deviation",
                "variance",
                "descriptive statistics",
                "statistical summary",
            ]
        )
    )

    if is_statistics:

        metric_col = _pick_column(
            df,
            numeric_cols,
            q_lower,
            ["mrr", "revenue", "sales", "profit"]
        )

        if metric_col is not None:

            series = pd.to_numeric(
                df[metric_col],
                errors="coerce"
            ).dropna()

            if len(series) > 0:

                min_value = float(series.min())
                max_value = float(series.max())
                mean_value = float(series.mean())
                median_value = float(series.median())
                std_value = float(series.std())
                variance_value = float(series.var())

                prefix = _prefix_for(str(metric_col))
                suffix = _suffix_for(str(metric_col))

                return {
                    "operationSummary": (
                        f"Pandas descriptive statistics "
                        f"for {metric_col}"
                    ),

                    "answerSummary": (
    f"For {metric_col}, the minimum is "
    f"{_fmt(min_value, prefix, suffix)}, "
    f"the maximum is "
    f"{_fmt(max_value, prefix, suffix)}, "
    f"the average is "
    f"{_fmt(mean_value, prefix, suffix)}, "
    f"the median is "
    f"{_fmt(median_value, prefix, suffix)}, "
    f"the sample standard deviation is "
    f"{_fmt(std_value, prefix, suffix)}, "
    f"and the sample variance is "
    f"{_fmt(variance_value, prefix, suffix)}."
),

                    "facts": [
                        {
                            "label": "Minimum",
                            "value": _fmt(
                                min_value, prefix, suffix
                            )
                        },
                        {
                            "label": "Maximum",
                            "value": _fmt(
                                max_value, prefix, suffix
                            )
                        },
                        {
                            "label": "Average",
                            "value": _fmt(
                                mean_value, prefix, suffix
                            )
                        },
                        {
                            "label": "Median",
                            "value": _fmt(
                                median_value, prefix, suffix
                            )
                        },
                        {
    "label": "Sample Standard Deviation",
    "value": _fmt(
        std_value, prefix, suffix
    )
},
{
    "label": "Sample Variance",
    "value": _fmt(
        variance_value, prefix, suffix
    )
},
                        {
                            "label": "Valid Observations",
                            "value": f"{len(series):,}"
                        }
                    ],

                    "chart": {
                        "type": "bar",
                        "title": (
                            f"Descriptive Statistics — {metric_col}"
                        ),
                        "subtitle": (
                            f"{len(series):,} valid observations"
                        ),
                        "xKey": "label",
                        "yKey": "value",
                        "xLabel": "Statistical Measure",
                        "yLabel": str(metric_col),
                        "valuePrefix": prefix,
                        "valueSuffix": suffix,
                        "data": [
    {
        "label": "Minimum",
        "value": min_value
    },
    {
        "label": "Maximum",
        "value": max_value
    },
    {
        "label": "Average",
        "value": mean_value
    },
    {
        "label": "Median",
        "value": median_value
    },
    {
        "label": "Std. Deviation",
        "value": std_value
    },
    {
    "label": "Variance",
    "value": variance_value
    }
]
                    }
                }

    # -----------------------------------------------------
    # 3. CORRELATION / RELATIONSHIP
    # -----------------------------------------------------

        # ---------------------------------------------------------
    # 3. CORRELATION / RELATIONSHIP
    # ---------------------------------------------------------

    matched = _explicit_numeric_columns(df, q_lower)

    has_cat_mention = any(
        _col_mentioned(str(col), q_lower)
        for col in string_cols
    )

    is_corr = (
        any(
            keyword in q_lower
            for keyword in [
                "relationship",
                "correlation",
                "correlate",
                "scatter"
            ]
        )
        or (
            "between" in q_lower
            and (
                len(matched) >= 2
                or not has_cat_mention
            )
        )
    )

    if is_corr:

        # Never silently substitute an unrelated numeric column.
        if len(matched) != 2:
            return {
                "operationSummary": (
                    "Correlation analysis requires two "
                    "explicitly named numeric columns"
                ),

                "answerSummary": (
                    "Please specify exactly two numeric "
                    "columns for the correlation calculation. "
                    "For example: Calculate the Pearson "
                    "correlation between MRR and Churn_Rate."
                ),

                "facts": [
                    {
                        "label": "Numeric Columns Identified",
                        "value": str(len(matched))
                    },
                    {
                        "label": "Required Columns",
                        "value": "2"
                    }
                ]
            }

        x_col = matched[0]
        y_col = matched[1]

        paired = df[[x_col, y_col]].dropna()

        if len(paired) < 2:
            return {
                "operationSummary": (
                    f"Insufficient paired observations "
                    f"for {x_col} and {y_col}"
                ),

                "answerSummary": (
                    f"At least two valid paired observations "
                    f"are required to calculate the correlation "
                    f"between {x_col} and {y_col}."
                ),

                "facts": [
                    {
                        "label": "Paired Observations",
                        "value": str(len(paired))
                    }
                ]
            }

        r_val = float(
            paired[x_col].corr(paired[y_col])
        )

        if not math.isfinite(r_val):
            return {
                "operationSummary": (
                    f"Correlation unavailable for "
                    f"{x_col} and {y_col}"
                ),

                "answerSummary": (
                    "The correlation could not be calculated. "
                    "One or both columns may contain constant "
                    "values with no variation."
                ),

                "facts": [
                    {
                        "label": "Column 1",
                        "value": str(x_col)
                    },
                    {
                        "label": "Column 2",
                        "value": str(y_col)
                    },
                    {
                        "label": "Paired Observations",
                        "value": f"{len(paired):,}"
                    }
                ]
            }

        strength = (
            "Strong"
            if abs(r_val) >= 0.7
            else "Moderate"
            if abs(r_val) >= 0.4
            else "Weak"
        )

        direction = (
            "positive" if r_val >= 0
            else "negative"
        )

        prefix_y = _prefix_for(str(y_col))

        label_col = (
            string_cols[0]
            if string_cols
            else None
        )

        points = []

        for idx, row in paired.head(150).iterrows():

            points.append({
                "name": (
                    str(df.loc[idx, label_col])
                    if label_col
                    else f"Row {idx}"
                ),
                "x": float(row[x_col]),
                "y": float(row[y_col])
            })

        peak_y = float(paired[y_col].max())

        return {
            "operationSummary": (
                f"Pandas Pearson correlation between "
                f"{x_col} and {y_col}"
            ),

            "answerSummary": (
                f"{x_col} and {y_col} exhibit a "
                f"{strength.lower()} {direction} correlation "
                f"(r = {r_val:.3f}) across "
                f"{len(paired)} paired observations."
            ),

            "facts": [
                {
                    "label": "Pearson r",
                    "value": f"{r_val:.3f}"
                },
                {
                    "label": "Relationship Strength",
                    "value": f"{strength} {direction}"
                },
                {
                    "label": "Paired Observations",
                    "value": f"{len(paired):,}"
                },
                {
                    "label": f"Peak {y_col}",
                    "value": _fmt(peak_y, prefix_y)
                }
            ],

            "chart": {
                "type": "scatter",
                "title": f"{y_col} vs. {x_col}",
                "subtitle": (
                    f"Pearson r = {r_val:.3f} "
                    f"({strength} {direction})"
                ),
                "xKey": "x",
                "yKey": "y",
                "xLabel": str(x_col),
                "yLabel": str(y_col),
                "valuePrefix": prefix_y,
                "data": points
            }
        }
    # -----------------------------------------------------
    # 4. OUTLIERS / ANOMALIES
    # -----------------------------------------------------

    if any(
        keyword in q_lower
        for keyword in [
            "outlier", "anomal", "unusual"
        ]
    ) and numeric_cols:

        metric_col = _pick_column(
            df,
            numeric_cols,
            q_lower,
            [
                "revenue", "sales", "profit",
                "amount", "delay", "churn"
            ]
        )

        if metric_col is not None:

            series = (
                df[metric_col]
                .dropna()
                .astype(float)
            )

            q1 = (
                float(series.quantile(0.25))
                if len(series)
                else 0.0
            )

            q3 = (
                float(series.quantile(0.75))
                if len(series)
                else 0.0
            )

            iqr = q3 - q1

            lower_fence = q1 - 1.5 * iqr
            upper_fence = q3 + 1.5 * iqr

            outliers = series[
                (series < lower_fence)
                | (series > upper_fence)
            ]

            prefix = _prefix_for(str(metric_col))

            bin_count = min(
                8,
                max(
                    4,
                    int(
                        math.ceil(
                            math.sqrt(max(len(series), 1))
                        )
                    )
                )
            )

            if len(series):
                counts, edges = np.histogram(
                    series,
                    bins=bin_count
                )
            else:
                counts, edges = [], [0, 1]

            hist_data = [
                {
                    "range": (
                        f"{_fmt(float(edges[i]), prefix)}–"
                        f"{_fmt(float(edges[i + 1]), prefix)}"
                    ),
                    "count": int(counts[i])
                }
                for i in range(len(counts))
            ]

            return {
                "operationSummary": (
                    f"Pandas 1.5×IQR outlier detection "
                    f"on {metric_col}"
                ),

                "answerSummary": (
                    f"Detected {len(outliers):,} statistical "
                    f"outlier(s) in {metric_col} outside "
                    f"[{_fmt(lower_fence, prefix)}, "
                    f"{_fmt(upper_fence, prefix)}]."
                ),

                "facts": [
                    {
                        "label": "Outliers Detected",
                        "value": f"{len(outliers):,}"
                    },
                    {
                        "label": "Q1 / Q3 Bounds",
                        "value": (
                            f"{_fmt(q1, prefix)} – "
                            f"{_fmt(q3, prefix)}"
                        )
                    },
                    {
                        "label": "Upper Fence (1.5×IQR)",
                        "value": _fmt(upper_fence, prefix)
                    },
                    {
                        "label": "Observed Maximum",
                        "value": _fmt(
                            float(series.max())
                            if len(series)
                            else 0.0,
                            prefix
                        )
                    }
                ],

                "chart": {
                    "type": "histogram",
                    "title": (
                        f"Distribution & Outlier Range — "
                        f"{metric_col}"
                    ),
                    "subtitle": (
                        f"IQR bounds: "
                        f"{_fmt(lower_fence, prefix)} to "
                        f"{_fmt(upper_fence, prefix)}"
                    ),
                    "xKey": "range",
                    "yKey": "count",
                    "xLabel": f"{metric_col} Bucket",
                    "yLabel": "Record Count",
                    "data": hist_data
                }
            }



    # -----------------------------------------------------
    # 4. TOP / BOTTOM INDIVIDUAL RECORDS
    # -----------------------------------------------------

        # ---------------------------------------------------------
    # TOP / BOTTOM INDIVIDUAL RECORDS
    # ---------------------------------------------------------

    record_rank_match = re.search(
        r"\b(top|bottom)\s+(\d+|five|three|ten)\b",
        q_lower
    )

    record_phrases = [
        "records",
        "rows",
        "entries",
        "transactions",
        "individual"
    ]

    is_record_ranking = (
        record_rank_match is not None
        and any(
            phrase in q_lower
            for phrase in record_phrases
        )
    )

    if is_record_ranking:

        token = record_rank_match.group(2)

        word_map = {
            "three": 3,
            "five": 5,
            "ten": 10
        }

        top_n = word_map.get(
            token,
            int(token) if token.isdigit() else 5
        )

        top_n = max(1, min(top_n, 50))

        # Prefer an explicitly mentioned numeric column.
                # Only use a column explicitly mentioned by the user.
        explicitly_mentioned = [
            col
            for col in numeric_cols
            if _col_mentioned(str(col), q_lower)
        ]

        if explicitly_mentioned:
            metric_col = explicitly_mentioned[0]
        else:
            requested_columns = re.findall(
                r"\bby\s+([a-zA-Z][a-zA-Z0-9_]*)",
                q_lower
            )

            requested_column = (
                requested_columns[-1]
                if requested_columns
                else "requested column"
            )

            available_columns = ", ".join(
                str(col) for col in numeric_cols
            )

            return {
                "operationSummary": (
                    f"Requested ranking column "
                    f"'{requested_column}' is unavailable"
                ),

                "answerSummary": (
                    f"The requested column '{requested_column}' "
                    f"does not exist as a numeric column in this "
                    f"dataset. Available numeric columns are: "
                    f"{available_columns}."
                ),

                "facts": [
                    {
                        "label": "Requested Column",
                        "value": requested_column
                    },
                    {
                        "label": "Available Numeric Columns",
                        "value": available_columns
                    }
                ]
            }

        if metric_col is not None:

            ranked_df = df.copy()

            ranked_df[metric_col] = pd.to_numeric(
                ranked_df[metric_col],
                errors="coerce"
            )

            ranked_df = ranked_df.dropna(
                subset=[metric_col]
            )

            ascending = (
                record_rank_match.group(1) == "bottom"
            )

            ranked_df = ranked_df.sort_values(
                by=metric_col,
                ascending=ascending
            ).head(top_n)

            records = ranked_df.astype(
                object
            ).where(
                pd.notna(ranked_df),
                None
            ).to_dict(orient="records")

            prefix = _prefix_for(str(metric_col))
            suffix = _suffix_for(str(metric_col))

            if ranked_df.empty:
                return {
                    "operationSummary": (
                        f"No valid records available for "
                        f"ranking by {metric_col}"
                    ),
                    "answerSummary": (
                        f"No valid numeric values were found "
                        f"in {metric_col}."
                    ),
                    "facts": [],
                    "table": {
                        "columns": list(df.columns),
                        "rows": []
                    }
                }

            first_value = float(
                ranked_df[metric_col].iloc[0]
            )

            last_value = float(
                ranked_df[metric_col].iloc[-1]
            )

            rank_type = record_rank_match.group(1)

            rank_label = (
                "Highest" if rank_type == "top"
                else "Lowest"
            )

            return {
                "operationSummary": (
                    f"Pandas individual record ranking "
                    f"by {metric_col}"
                ),

                "answerSummary": (
                    f"Showing {len(records)} individual "
                    f"records ranked by {metric_col} "
                    f"from {'highest' if rank_type == 'top' else 'lowest'} "
                    f"to {'lowest' if rank_type == 'top' else 'highest'}."
                ),

                "facts": [
                    {
                        "label": "Records Returned",
                        "value": f"{len(records):,}"
                    },
                    {
                        "label": "Ranking Column",
                        "value": str(metric_col)
                    },
                    {
                        "label": f"{rank_label} {metric_col}",
                        "value": _fmt(
                            first_value,
                            prefix,
                            suffix
                        )
                    },
                    {
                        "label": "Last Ranked Value",
                        "value": _fmt(
                            last_value,
                            prefix,
                            suffix
                        )
                    }
                ],

                "table": {
                    "columns": list(ranked_df.columns),
                    "rows": records
                }
            }

    # -----------------------------------------------------
    # 5. TIME-SERIES TREND
    # -----------------------------------------------------

    if (
        any(
            keyword in q_lower
            for keyword in [
                "month", "trend", "over time",
                "quarter", "growth"
            ]
        )
        and date_cols
        and numeric_cols
    ):

        time_col = date_cols[0]

        metric_col = _pick_column(
            df,
            numeric_cols,
            q_lower,
            [
                "revenue", "sales", "profit",
                "mrr", "cost", "units"
            ]
        )

        if metric_col is not None:

            prefix = _prefix_for(str(metric_col))
            suffix = _suffix_for(str(metric_col))

            grouped = (
                df.groupby(time_col, dropna=False)[metric_col]
                .sum()
                .reset_index()
            )

            grouped = grouped.sort_values(
                by=time_col,
                na_position="last"
            )

            data = [
                {
                    "period": str(row[time_col]),
                    "value": round(
                        float(row[metric_col]), 2
                    )
                }
                for _, row in grouped.iterrows()
            ]

            sorted_vals = sorted(
                data,
                key=lambda item: item["value"],
                reverse=True
            )

            total = sum(
                item["value"] for item in data
            )

            avg = total / max(len(data), 1)

            peak = (
                sorted_vals[0]
                if sorted_vals
                else {"period": "N/A", "value": 0.0}
            )

            low = (
                sorted_vals[-1]
                if sorted_vals
                else {"period": "N/A", "value": 0.0}
            )

            return {
                "operationSummary": (
                    f"Pandas time-series sum of {metric_col} "
                    f"grouped by {time_col}"
                ),

                "answerSummary": (
                    f"{peak['period']} recorded the highest "
                    f"{metric_col} at "
                    f"{_fmt(peak['value'], prefix, suffix)}, "
                    f"with a period average of "
                    f"{_fmt(avg, prefix, suffix)}."
                ),

                "facts": [
                    {
                        "label": f"Peak {time_col}",
                        "value": (
                            f"{peak['period']} "
                            f"({ _fmt(peak['value'], prefix, suffix) })"
                        )
                    },
                    {
                        "label": f"Lowest {time_col}",
                        "value": (
                            f"{low['period']} "
                            f"({ _fmt(low['value'], prefix, suffix) })"
                        )
                    },
                    {
                        "label": f"Total {metric_col}",
                        "value": _fmt(total, prefix, suffix)
                    },
                    {
                        "label": "Period Average",
                        "value": _fmt(avg, prefix, suffix)
                    }
                ],

                "chart": {
                    "type": "area",
                    "title": f"{metric_col} Over {time_col}",
                    "subtitle": (
                        f"Aggregated across {len(data)} "
                        f"time periods"
                    ),
                    "xKey": "period",
                    "yKey": "value",
                    "xLabel": str(time_col),
                    "yLabel": str(metric_col),
                    "valuePrefix": prefix,
                    "valueSuffix": suffix,
                    "data": data
                }
            }

    # -----------------------------------------------------
    # 6. GROUP-BY CATEGORICAL AGGREGATION
    # -----------------------------------------------------

    group_col = _pick_column(
        df,
        string_cols if string_cols else list(df.columns),
        q_lower,
        [
            "product", "category", "city",
            "region", "segment", "carrier", "channel"
        ]
    )

    metric_col = _pick_column(
        df,
        numeric_cols,
        q_lower,
        [
            "revenue", "sales", "profit",
            "mrr", "cost", "quantity", "units"
        ]
    )

    use_avg = any(
        keyword in q_lower
        for keyword in [
            "average", "avg", "mean"
        ]
    )

    use_count = any(
        keyword in q_lower
        for keyword in [
            "count", "number of", "how many"
        ]
    )

    if use_count:
        if metric_col and _col_mentioned(
            str(metric_col), q_lower
        ):
            agg_series = (
                df.groupby(group_col, dropna=False)[metric_col]
                .count()
            )
        else:
            agg_series = (
                df.groupby(group_col, dropna=False)
                .size()
            )

        metric_label = "Record Count"

    elif metric_col is not None:

        if use_avg:
            agg_series = (
                df.groupby(group_col, dropna=False)[metric_col]
                .mean()
            )
        else:
            agg_series = (
                df.groupby(group_col, dropna=False)[metric_col]
                .sum()
            )

        metric_label = str(metric_col)

    else:
        agg_series = (
            df.groupby(group_col, dropna=False)
            .size()
        )

        metric_label = "Record Count"

    agg_series = agg_series.sort_values(
        ascending=False
    )

    top_match = re.search(
        r"top\s+(\d+|five|three|ten)",
        q_lower
    )

    word_map = {
        "three": 3,
        "five": 5,
        "ten": 10
    }

    top_n = 10

    if top_match:
        token = top_match.group(1)

        top_n = word_map.get(
            token,
            int(token) if token.isdigit() else 10
        )

    sliced = agg_series.head(
        max(3, min(top_n, 12))
    )

    prefix = (
        _prefix_for(metric_label)
        if not use_count
        else ""
    )

    suffix = _suffix_for(metric_label)

    data = [
        {
            "label": str(idx),
            "value": round(float(val), 2)
        }
        for idx, val in sliced.items()
    ]


    # Calculate actual combined metric from original dataset rows.
    # Never add group averages and call the result total revenue.
    if use_avg:
        total_sum = (
            float(df[metric_col].sum())
            if metric_col is not None
            else 0.0
        )
    else:
        total_sum = (
            float(agg_series.sum())
            if len(agg_series)
            else 0.0
        )

    leader_label = (
        str(agg_series.index[0])
        if len(agg_series)
        else "N/A"
    )

    leader_val = (
        float(agg_series.iloc[0])
        if len(agg_series)
        else 0.0
    )

    trailer_label = (
        str(agg_series.index[-1])
        if len(agg_series)
        else "N/A"
    )

    trailer_val = (
        float(agg_series.iloc[-1])
        if len(agg_series)
        else 0.0
    )

    # Revenue share is meaningful for SUM, not AVG.
    leader_share = (
        leader_val / total_sum * 100
        if not use_avg and total_sum > 0
        else 0.0
    )

    leader_label = (
        str(agg_series.index[0])
        if len(agg_series)
        else "N/A"
    )

    leader_val = (
        float(agg_series.iloc[0])
        if len(agg_series)
        else 0.0
    )

    trailer_label = (
        str(agg_series.index[-1])
        if len(agg_series)
        else "N/A"
    )

    trailer_val = (
        float(agg_series.iloc[-1])
        if len(agg_series)
        else 0.0
    )

    leader_share = (
        leader_val / total_sum * 100
        if total_sum > 0
        else 0.0
    )

    chart_type = (
        "donut"
        if any(
            keyword in q_lower
            for keyword in [
                "share", "mix", "breakdown"
            ]
        )
        else (
            "horizontal_bar"
            if len(data) >= 5
            and any(
                len(item["label"]) > 10
                for item in data
            )
            else "bar"
        )
    )

    return {
        "operationSummary": (
            f"Pandas group-by {group_col} computing "
            f"{'count' if use_count else 'mean' if use_avg else 'sum'} "
            f"of {metric_label}"
        ),


        "answerSummary": (
            (
                f"{leader_label} has the highest average "
                f"{metric_label} at "
                f"{_fmt(leader_val, prefix, suffix)} "
                f"across {len(agg_series)} groups."
            )
            if use_avg
            else (
                f"{leader_label} leads {group_col} in "
                f"{metric_label} at "
                f"{_fmt(leader_val, prefix, suffix)} "
                f"({leader_share:.1f}% of total across "
                f"{len(agg_series)} groups)."
            )
        ),

        "facts": [
            {
                "label": f"Top {group_col}",
                "value": (
                    f"{leader_label} "
                    f"({_fmt(leader_val, prefix, suffix)})"
                )
            },
            {
                "label": f"Lowest {group_col}",
                "value": (
                    f"{trailer_label} "
                    f"({_fmt(trailer_val, prefix, suffix)})"
                )
            },
            {
                "label": f"Combined {metric_label}",
                "value": _fmt(
                    total_sum,
                    prefix,
                    suffix
                )
            },
            {
                "label": "Groups Evaluated",
                "value": f"{len(agg_series):,}"
            }
        ],

        "chart": {
            "type": chart_type,
            "title": (
                f"{'Average' if use_avg else 'Total'} "
                f"{metric_label} by {group_col}"
            ),
            "subtitle": (
                f"Showing top {len(data)} of "
                f"{len(agg_series)} distinct "
                f"{group_col} groups"
            ),
            "xKey": "label",
            "yKey": "value",
            "xLabel": str(group_col),
            "yLabel": (
                f"{'Avg ' if use_avg else ''}"
                f"{metric_label}"
            ),
            "valuePrefix": prefix,
            "valueSuffix": suffix,
            "data": data
        }
    }
