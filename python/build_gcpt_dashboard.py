#!/usr/bin/env python3
"""Build canonical GCPT dashboard data from history plus the latest GCPT release.

The legacy InternalDashboard notebook is not read or modified. The two authoritative
inputs are:
  1. a historical status workbook with GEM unit IDs and H1/H2 status columns; and
  2. the latest GCPT workbook, whose Units.Status becomes the new reporting period.
"""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd


PERIOD_PATTERN = re.compile(r"^(H1|H2)\s+(\d{4})$")

# Membership definitions are intentionally visible and auditable. G20 follows the
# dashboard's established convention of including EU27 countries for the EU seat.
G7 = {"Canada", "France", "Germany", "Italy", "Japan", "United Kingdom", "United States"}
EU27 = {
    "Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czech Republic",
    "Denmark", "Estonia", "Finland", "France", "Germany", "Greece", "Hungary",
    "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta",
    "Netherlands", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia",
    "Spain", "Sweden",
}
G20_DIRECT = {
    "Argentina", "Australia", "Brazil", "Canada", "China", "France", "Germany",
    "India", "Indonesia", "Italy", "Japan", "Mexico", "Russia", "Saudi Arabia",
    "South Africa", "South Korea", "Türkiye", "United Kingdom", "United States",
}
G20 = G20_DIRECT | EU27
OECD = {
    "Australia", "Austria", "Belgium", "Canada", "Chile", "Colombia",
    "Costa Rica", "Czech Republic", "Denmark", "Estonia", "Finland", "France",
    "Germany", "Greece", "Hungary", "Iceland", "Ireland", "Israel", "Italy",
    "Japan", "Latvia", "Lithuania", "Luxembourg", "Mexico", "Netherlands",
    "New Zealand", "Norway", "Poland", "Portugal", "Slovakia", "Slovenia",
    "South Korea", "Spain", "Sweden", "Switzerland", "Türkiye",
    "United Kingdom", "United States",
}
# This preserves the dashboard's requested/legacy BRICS definition, excluding the
# former "BRICS + 6" grouping.
BRICS = {"Brazil", "China", "India", "Russia", "South Africa"}
EU27_OECD = OECD | EU27

GROUPS = {
    "G7": G7,
    "G20": G20,
    "EU27": EU27,
    "OECD": OECD,
    "BRICS": BRICS,
    "EU27 + OECD": EU27_OECD,
}

LATEST_COLUMNS = [
    "GEM unit/phase ID", "GEM location ID", "Country/Area",
    "Subnational unit (province, state)", "Plant name", "Unit name", "Wiki URL",
    "Capacity (MW)", "Status", "Start year", "Retired year", "Planned retirement",
    "Combustion technology", "Permit Parsed", "Captive", "Plant age (years)",
    "Coal phaseout commitment", "Net-zero commitment", "Region", "Subregion",
]
OPTIONAL_LATEST_COLUMNS = {"Coal phaseout commitment", "Net-zero commitment", "Region", "Subregion"}

STATUS_DERIVED = {
    "Operating + Mothballed": {"operating", "mothballed"},
    "Pre-construction": {"announced", "pre-permit", "permitted"},
    "Active pipeline": {"announced", "pre-permit", "permitted", "construction"},
    "Shelved + Cancelled": {"shelved", "cancelled"},
}
CHANGE_DERIVED = {
    "Proposed (new or revived)": {"Newly proposed", "Re-proposed"},
    "Construction (started or resumed)": {"Started construction", "Resumed construction"},
    "Shelved + Cancelled": {"Shelved", "Cancelled"},
}

# Database exports sometimes include inferred-status annotations. For dashboard
# calculations, these are the same canonical statuses as their unannotated forms.
STATUS_ALIASES = {
    "cancelled - inferred 4 y": "cancelled",
    "shelved - inferred 2 y": "shelved",
    "shelved - inferred 4 y": "shelved",
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", required=True, help="Workbook containing historical H1/H2 status columns.")
    parser.add_argument("--gcpt", required=True, help="Latest GCPT .xlsx workbook containing a Units sheet.")
    parser.add_argument("--latest-period", required=True, help='New period label, for example "H2 2026".')
    parser.add_argument("--history-sheet", default=0, help="Historical input sheet name or zero-based index (default: first sheet).")
    parser.add_argument("--status-key", default="data/status changes key.csv", help="Internal old/new-status mapping table.")
    parser.add_argument("--output-dir", default=None, help="Output folder; defaults to outputs/gcpt_dashboard_<period>.")
    parser.add_argument("--skip-workbook", action="store_true", help="Generate data outputs only, without the import-ready XLSX.")
    parser.add_argument("--ember", default=None, help="Ember coal generation and emissions (JSON from the GCPT build) for the Utilisation page.")
    return parser.parse_args()


def read_history_input(path: Path, sheet: str | int) -> pd.DataFrame:
    if path.suffix.lower() == ".csv":
        return pd.read_csv(path)
    return pd.read_excel(path, sheet_name=sheet)


# Published releases label the commitment columns "(country)"; the dashboard uses the short names.
RELEASE_COLUMN_NAMES = {
    "Coal phaseout commitment (country)": "Coal phaseout commitment",
    "Net-zero commitment (country)": "Net-zero commitment",
}


def read_latest_gcpt(path: Path) -> pd.DataFrame:
    return _read_latest_gcpt(path).rename(columns=RELEASE_COLUMN_NAMES)


# Finding the units in a GCPT workbook. A public release opens with an About sheet and may also
# carry Status Changes and Planned Retirements sheets, which have the unit ID column too, so the ID
# alone can't identify the units sheet.
UNIT_ATTRIBUTE_COLUMNS = {
    "Combustion technology", "Coal type", "Latitude", "Longitude", "Owner", "Parent",
    "Planned retirement", "Location accuracy", "Coal source",
}
HISTORY_COLUMN = re.compile(r"^(?:H[12] \d{4}|Planned retirement (?:H[12] )?\d{4})$")


def units_sheet_name(workbook: pd.ExcelFile, label: str = "GCPT workbook") -> str:
    """The units sheet: the only sheet; else one named Units; else the sheet with unit IDs, no
    half-year or yearly history columns and the most unit attributes. Stops rather than guess."""
    names = workbook.sheet_names
    if len(names) == 1:
        return names[0]
    for name in names:
        if re.sub(r"\s+", "", str(name)).casefold() == "units":
            return name
    scored = []
    for name in names:
        columns = {str(c).strip() for c in pd.read_excel(workbook, sheet_name=name, nrows=0).columns}
        if "GEM unit/phase ID" not in columns or any(HISTORY_COLUMN.match(c) for c in columns):
            continue
        scored.append((len(columns & UNIT_ATTRIBUTE_COLUMNS), name))
    scored.sort(key=lambda item: -item[0])
    if scored and scored[0][0] > 0 and (len(scored) == 1 or scored[0][0] > scored[1][0]):
        return scored[0][1]
    raise ValueError(
        f"Couldn't tell which sheet holds the units in the {label} (sheets: {', '.join(map(str, names))}). "
        "Rename it 'Units' and upload again."
    )


def read_units_workbook(path, label: str = "GCPT workbook") -> pd.DataFrame:
    """A GCPT export or release as a table of units: a CSV, or the workbook's units sheet."""
    path = Path(path)
    if path.suffix.lower() == ".csv":
        # Excel saves CSVs as UTF-8 with a byte-order mark, or in the Windows character set.
        for encoding in ("utf-8-sig", "cp1252"):
            try:
                return pd.read_csv(path, low_memory=False, encoding=encoding)
            except UnicodeDecodeError:
                continue
        return pd.read_csv(path, low_memory=False, encoding="latin-1")
    workbook = pd.ExcelFile(path)
    return pd.read_excel(workbook, sheet_name=units_sheet_name(workbook, label))


def _read_latest_gcpt(path: Path) -> pd.DataFrame:
    return read_units_workbook(path, "latest GCPT workbook")


def period_key(label: str) -> tuple[int, int]:
    match = PERIOD_PATTERN.match(str(label))
    if not match:
        raise ValueError(f"Unsupported half-year label: {label}")
    half, year = match.groups()
    return int(year), 1 if half == "H1" else 2


def require_unique_ids(frame: pd.DataFrame, label: str) -> None:
    key = "GEM unit/phase ID"
    if key not in frame.columns:
        raise ValueError(f"{label} is missing {key}")
    duplicates = frame.loc[frame[key].duplicated(keep=False), key].dropna().astype(str).unique()
    if len(duplicates):
        raise ValueError(f"{label} contains duplicate GEM unit IDs: {duplicates[:10].tolist()}")


def normalize_historical_statuses(
    frame: pd.DataFrame, columns: list[str]
) -> tuple[pd.DataFrame, int, int]:
    """Normalize missing values and database-export aliases in status history."""
    normalized = frame.copy()
    replacement_count = 0
    alias_count = 0
    missing_tokens = {"", "nan", "<na>", "none", "null"}
    for column in columns:
        values = normalized[column].astype("string").str.strip()
        missing = values.isna() | values.str.casefold().isin(missing_tokens)
        replacement_count += int(missing.sum())
        values = values.mask(missing, "XXX")
        aliases = values.str.casefold().map(STATUS_ALIASES)
        alias_count += int(aliases.notna().sum())
        normalized[column] = values.mask(aliases.notna(), aliases)
    return normalized, replacement_count, alias_count


def normalize_status_aliases(values: pd.Series) -> tuple[pd.Series, int]:
    """Replace annotated database statuses with their dashboard categories."""
    normalized = values.astype("string").str.strip()
    aliases = normalized.str.casefold().map(STATUS_ALIASES)
    alias_count = int(aliases.notna().sum())
    return normalized.mask(aliases.notna(), aliases), alias_count


def count_missing_statuses(frame: pd.DataFrame, columns: list[str]) -> int:
    missing_tokens = {"", "nan", "<na>", "none", "null"}
    return int(sum(
        (
            frame[column].astype("string").str.strip().isna()
            | frame[column].astype("string").str.strip().str.casefold().isin(missing_tokens)
        ).sum()
        for column in columns
    ))


def geography_labels(country: str, subnational: object, region: object = None, subregion: object = None) -> list[str]:
    labels = ["Global"]
    # GEM's world regions and subregions (Region and Subregion columns), when the GCPT has them.
    for area in (region, subregion):
        if pd.notna(area) and str(area).strip() and str(area).strip() != country:
            labels.append(str(area).strip())
    if country != "China":
        labels.append("Global minus China")
    if country not in {"China", "India"}:
        labels.append("Global minus China and India")
    labels.extend(group for group, members in GROUPS.items() if country in members)
    labels.append(country)
    if (
        country in {"China", "India", "United States"}
        and pd.notna(subnational)
        and str(subnational).strip()
    ):
        labels.append(f"{country} — {str(subnational).strip()}")
    return labels


def add_derived(frame: pd.DataFrame, category_col: str, derived: dict[str, set[str]]) -> pd.DataFrame:
    frames = [frame]
    for label, members in derived.items():
        selected = frame[frame[category_col].isin(members)].copy()
        selected[category_col] = label
        frames.append(selected)
    return pd.concat(frames, ignore_index=True)


def aggregate(
    base: pd.DataFrame,
    memberships: pd.DataFrame,
    category_col: str,
    period_col: str,
    analysis: str,
    derived: dict[str, set[str]],
) -> pd.DataFrame:
    cols = [
        "GEM unit/phase ID", "GEM location ID", "Capacity (MW)",
        "Plant type", period_col, category_col,
    ]
    expanded = base[cols].merge(memberships, on="GEM unit/phase ID", how="inner")
    expanded = expanded.dropna(subset=[category_col, "geography"])
    all_plants = expanded.copy()
    all_plants["Plant type"] = "All"
    expanded = pd.concat([all_plants, expanded], ignore_index=True)
    expanded = add_derived(expanded, category_col, derived)
    grouped = (
        expanded.groupby([period_col, "geography", category_col, "Plant type"], dropna=False)
        .agg(
            capacity_mw=("Capacity (MW)", "sum"),
            units=("GEM unit/phase ID", "size"),
            power_stations=("GEM location ID", "nunique"),
        )
        .reset_index()
        .rename(columns={period_col: "period", category_col: "category"})
    )
    result = grouped.melt(
        id_vars=["period", "geography", "category", "Plant type"],
        value_vars=["capacity_mw", "units", "power_stations"],
        var_name="metric",
        value_name="value",
    )
    result.insert(0, "analysis", analysis)
    result = result.rename(columns={"Plant type": "plant_type"})
    result = result[[
        "analysis", "period", "geography", "category", "metric", "value", "plant_type"
    ]]
    if analysis in {"change", "annual_change"}:
        result.loc[result["category"].eq("Retired"), "value"] *= -1
    return result


def transition_frame(
    units: pd.DataFrame,
    old_period: str,
    new_period: str,
    period_label: str,
    transition_order: int,
    change_map: dict[str, str],
) -> pd.DataFrame:
    change = units[
        LATEST_COLUMNS[:8] + ["Regions", "Plant type", old_period, new_period]
    ].copy()
    change = change.rename(columns={old_period: "from_status", new_period: "to_status"})
    change["from_period"] = old_period
    change["to_period"] = period_label
    change["source_to_period"] = new_period
    change["transition_order"] = transition_order
    transition = change["from_status"].fillna("").astype(str) + change["to_status"].fillna("").astype(str)
    change["change_category"] = transition.map(change_map)
    change["mapping_status"] = np.where(change["change_category"].isna(), "unmapped", "mapped")
    change["transition_key"] = transition
    change["change_category"] = change["change_category"].fillna("[check]")
    return change


# Status-history QA, run when the release is created (step 1) so the history is checked before the
# dashboard is built. Year fields cannot identify a half, so either H1 or H2 of the matching year is
# accepted. Units new to the GCPT are listed separately (added/removed units), so a unit whose
# history starts at the latest period is not flagged here; one missing from the file still is.
STATUS_QA_COLUMNS = [
    "severity", "issue", "GEM unit/phase ID", "GEM location ID",
    "Plant name", "Unit name", "Country/Area", "latest_status",
    "Start year", "Retired year", "expected_period", "observed_period",
    "previous_period", "previous_status",
]


def status_history_checks(history: pd.DataFrame, latest: pd.DataFrame, latest_period: str) -> pd.DataFrame:
    key = "GEM unit/phase ID"
    history = history.copy()
    latest = latest.rename(columns=RELEASE_COLUMN_NAMES).copy()
    history[key] = history[key].astype(str).str.strip()
    latest[key] = latest[key].astype(str).str.strip()
    history = history.drop_duplicates(key)
    periods = sorted([str(c) for c in history.columns if PERIOD_PATTERN.match(str(c))], key=period_key)
    if not periods:
        raise ValueError("The status changes file has no H1/H2 status columns")
    if period_key(latest_period) == period_key(periods[-1]):
        periods = periods[:-1]  # the GCPT status is authoritative for the release period
    if not periods:
        return pd.DataFrame(columns=STATUS_QA_COLUMNS)
    history, _, _ = normalize_historical_statuses(history, periods)
    status, _ = normalize_status_aliases(latest["Status"])
    cols = [c for c in ["GEM unit/phase ID", "GEM location ID", "Plant name", "Unit name", "Country/Area", "Start year", "Retired year"] if c in latest.columns]
    units = latest[cols].assign(Status=status.values).merge(history[[key] + periods], on=key, how="left")
    units[periods] = units[periods].fillna("XXX")
    units[latest_period] = units["Status"]
    all_periods = periods + [latest_period]
    new_ids = set(units[key]) - set(history[key])

    rows = []
    previous_period = periods[-1]
    first_change_year = period_key(all_periods[0])[0] + 1
    latest_release_year = period_key(latest_period)[0]

    def expected_halves(value: object) -> str:
        year_value = pd.to_numeric(pd.Series([value]), errors="coerce").iloc[0]
        return "" if pd.isna(year_value) else f"H1 {int(year_value)} or H2 {int(year_value)}"

    def add(row: pd.Series, issue: str, expected: str, observed: str, severity: str = "Review") -> None:
        rows.append({
            "severity": severity, "issue": issue, "GEM unit/phase ID": row[key],
            "GEM location ID": row.get("GEM location ID"), "Plant name": row.get("Plant name"),
            "Unit name": row.get("Unit name"), "Country/Area": row.get("Country/Area"),
            "latest_status": row["Status"], "Start year": row.get("Start year"),
            "Retired year": row.get("Retired year"), "expected_period": expected,
            "observed_period": observed, "previous_period": previous_period,
            "previous_status": row[previous_period],
        })

    retirement_periods, operating_periods = {}, {}
    initial_operating_from = {"xxx", "announced", "pre-permit", "permitted", "construction", "shelved", "cancelled"}
    for old, new in zip(all_periods[:-1], all_periods[1:]):
        f = units[old].astype("string").str.strip().str.casefold()
        t = units[new].astype("string").str.strip().str.casefold()
        for uid in units.loc[t.eq("retired") & ~f.eq("retired"), key]:
            retirement_periods.setdefault(uid, []).append(new)
        for uid in units.loc[t.eq("operating") & f.isin(initial_operating_from), key]:
            operating_periods.setdefault(uid, []).append(new)

    for _, row in units.iterrows():
        unit_id = row[key]
        retired_year = pd.to_numeric(pd.Series([row.get("Retired year")]), errors="coerce").iloc[0]
        start_year = pd.to_numeric(pd.Series([row.get("Start year")]), errors="coerce").iloc[0]
        retired_observed = retirement_periods.get(unit_id, [])
        operating_observed = operating_periods.get(unit_id, [])
        retired_years = {period_key(period)[0] for period in retired_observed}
        operating_years = {period_key(period)[0] for period in operating_observed}
        status_now = str(row["Status"]).strip().casefold()

        if unit_id in new_ids:
            event_years = [int(v) for v in [start_year, retired_year] if not pd.isna(v)]
            severity = "High" if event_years and min(event_years) < latest_release_year else "Review"
            add(row, "GCPT unit is absent from the status changes file", f"History through {previous_period}", "None", severity)
            continue

        # A recorded change to retired (or, below, to operating) should agree with the GCPT's status
        # and have a year: a blank year or a different status today is flagged too.
        if retired_observed and status_now != "retired":
            add(row, "Status change to retired, but GCPT status is not retired", "Status retired", f"{', '.join(retired_observed)}; status now {row['Status']}")
        if retired_observed and status_now == "retired" and pd.isna(retired_year):
            add(row, "Status change to retired, but no Retired year", ", ".join(sorted({f'H1 {y} or H2 {y}' for y in retired_years})), ", ".join(retired_observed))
        elif retired_observed and not pd.isna(retired_year) and int(retired_year) not in retired_years:
            add(row, "Retirement status change does not match Retired year", expected_halves(retired_year), ", ".join(retired_observed))
        elif status_now == "retired" and not pd.isna(retired_year) and first_change_year <= int(retired_year) <= latest_release_year and not retired_observed:
            add(row, "No recorded status change to retired", expected_halves(retired_year), "None")

        if operating_observed and status_now not in {"operating", "mothballed", "retired"}:
            add(row, "Status change to operating, but GCPT status is not operating, mothballed or retired", "Status operating", f"{', '.join(operating_observed)}; status now {row['Status']}")
        if operating_observed and pd.isna(start_year):
            add(row, "Status change to operating, but no Start year", ", ".join(sorted({f'H1 {y} or H2 {y}' for y in operating_years})), ", ".join(operating_observed))
        elif operating_observed and not pd.isna(start_year) and int(start_year) not in operating_years:
            add(row, "Operating status change does not match Start year", expected_halves(start_year), ", ".join(operating_observed))
        elif status_now in {"operating", "mothballed", "retired"} and not pd.isna(start_year) and first_change_year <= int(start_year) <= latest_release_year and not operating_observed:
            add(row, "No recorded initial status change to operating", expected_halves(start_year), "None")

    qa = pd.DataFrame(rows, columns=STATUS_QA_COLUMNS)
    if len(qa):
        qa["_severity"] = qa["severity"].map({"High": 0, "Review": 1}).fillna(2)
        qa = qa.sort_values(["_severity", "Country/Area", "Plant name", "GEM unit/phase ID", "issue"], na_position="last").drop(columns="_severity")
    return qa



# Capacity factor and emissions by place and year (Utilisation page). Ember's yearly coal
# generation and power-sector coal emissions come from the GCPT build (step 1); capacity is the
# Operating capacity page's series: rebuilt from start and retirement years before 2015, then
# operating + mothballed at each H2 in the status history.
CF_FIRST_YEAR = 2000
CF_STATUS_FROM = 2015          # first year whose year-end capacity comes from the status history
CF_MISSING_AGE = 30            # heat-rate age when a unit has no start year (as in the GCPT build)
CF_DEFAULT_EMISSION_FACTOR = 96100
CF_CHECK_HIGH, CF_CHECK_LOW = 90, 10  # above 90%: not shown, as in the GCPT build's capacity factors
CF_COLUMNS = [
    "geography", "year", "capacity_avg_mw", "capacity_end_mw", "generation_twh", "capacity_factor",
    "emissions_mt", "intensity_t_mwh", "ember_emissions_mt", "coverage", "missing", "assumed_share",
    "check", "ember_accessed", "provisional", "held_share", "held", "basis",
]
# Provisional current year: Ember's annual series ends a year or more behind, so the year after its
# latest annual figure is estimated from Ember's monthly data. Each country's last annual generation
# is scaled by the change over the months reported in both years (e.g. Jan–Oct 2026 against Jan–Oct
# 2025). A place is shown only when countries with monthly data hold at least CF_PROVISIONAL_COVERAGE
# of its capacity; the annual figure replaces the estimate once Ember publishes it.
CF_PROVISIONAL_MIN_MONTHS = 3
CF_PROVISIONAL_COVERAGE = 0.9
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _ember_monthly(payload) -> pd.DataFrame:
    """Ember's monthly API rows as iso3 | year | month | value, coal only (empty when absent)."""
    rows = payload.get("data", payload) if isinstance(payload, dict) else payload
    frame = pd.DataFrame(rows or [])
    if frame.empty or not {"entity_code", "date", "series", "generation_twh"} <= set(frame.columns):
        return pd.DataFrame(columns=["iso3", "year", "month", "value"])
    frame = frame[frame["series"].astype(str).str.casefold().eq("coal")]
    date = pd.to_datetime(frame["date"].astype(str), errors="coerce")
    out = pd.DataFrame({"iso3": frame["entity_code"].astype("string").str.upper().str.strip(), "year": date.dt.year,
                        "month": date.dt.month, "value": pd.to_numeric(frame["generation_twh"], errors="coerce")})
    out = out.dropna(subset=["iso3", "year", "month", "value"])
    out[["year", "month"]] = out[["year", "month"]].astype(int)
    return out.drop_duplicates(["iso3", "year", "month"], keep="last")


def _provisional_generation(monthly: pd.DataFrame, gen: pd.Series, year: int) -> dict:
    """iso3 -> (estimated generation in `year`, last common month) from the months both years report."""
    out = {}
    for iso, m in monthly.groupby("iso3"):
        now = m[m["year"] == year].set_index("month")["value"]
        before = m[m["year"] == year - 1].set_index("month")["value"]
        common = sorted(set(now.index) & set(before.index))
        # Months must run from January without gaps, so every country's window is a true year-to-date.
        common = [c for i, c in enumerate(common, 1) if c == i]
        annual = gen.get((iso, year - 1), np.nan)
        if len(common) < CF_PROVISIONAL_MIN_MONTHS or not np.isfinite(annual):
            continue
        base = float(before.loc[common].sum())
        if base <= 0:
            continue
        out[iso] = (float(annual) * float(now.loc[common].sum()) / base, common[-1])
    return out


def _ember_frame(payload, value_hint: str) -> pd.DataFrame:
    """Ember API rows (or the yearly CSV's columns) as iso3 | year | value, coal only."""
    rows = payload.get("data", payload) if isinstance(payload, dict) else payload
    frame = pd.DataFrame(rows or [])
    if frame.empty:
        return pd.DataFrame(columns=["iso3", "year", "value"])
    pick = lambda *names: next((c for c in names if c in frame.columns), None)
    iso, year, series = pick("entity_code", "ISO 3 code"), pick("date", "Year"), pick("series", "Electricity source", "Variable")
    value = next((c for c in frame.columns if c.lower().startswith(value_hint)), None)
    if not all([iso, year, series, value]):
        raise ValueError(f"Ember {value_hint} data is missing expected fields; found {list(frame.columns)[:12]}.")
    frame = frame[frame[series].astype(str).str.casefold().eq("coal")]
    out = pd.DataFrame({
        "iso3": frame[iso].astype("string").str.upper().str.strip(),
        "year": pd.to_numeric(frame[year].astype(str).str[:4], errors="coerce"),
        "value": pd.to_numeric(frame[value], errors="coerce"),
    }).dropna(subset=["iso3", "year"])
    out["year"] = out["year"].astype(int)
    return out.drop_duplicates(["iso3", "year"], keep="last")


def _heat_rate_penalty(capacity, age):
    return (np.where(capacity < 300, .1, 0) + np.where(capacity < 450, .1, 0)
            + np.where(age > 29, .05, 0) + np.where(age > 19, .1, 0) + np.where(age > 9, 1.1, 1))


def capacity_factor_history(latest: pd.DataFrame, units: pd.DataFrame, memberships: pd.DataFrame,
                            all_periods: list[str], ember_path: str | None) -> tuple[pd.DataFrame, dict]:
    info = {"available": False}
    if not ember_path or not Path(ember_path).exists():
        return pd.DataFrame(columns=CF_COLUMNS), info
    payload = json.loads(Path(ember_path).read_text())
    generation = _ember_frame(payload.get("generation"), "generation")
    try:  # a cross-check only: the page works without it
        emissions = _ember_frame(payload.get("emissions"), "emissions") if payload.get("emissions") else None
    except ValueError:
        emissions = None
    if generation.empty:
        return pd.DataFrame(columns=CF_COLUMNS), info
    info.update(available=True, accessed=payload.get("accessed") or "", ember_latest_year=int(generation["year"].max()))
    monthly = _ember_monthly(payload.get("monthly")) if payload.get("monthly") else _ember_monthly(None)

    u = units[["GEM unit/phase ID", "Country/Area", "Capacity (MW)", "Status", "Start year", "Retired year", *all_periods]].copy()
    extra = [c for c in ["Country ISO 3", "Heat rate (Btu per kWh)", "Emission factor (kg of CO2 per TJ)",
                         "Plant age (years)", "Combustion technology"] if c in latest.columns]
    u = u.merge(latest[["GEM unit/phase ID", *[c for c in extra if c not in u.columns]]], on="GEM unit/phase ID", how="left")
    cap = pd.to_numeric(u["Capacity (MW)"], errors="coerce").fillna(0).to_numpy()
    status = u["Status"].astype("string").str.strip().str.lower()
    start = pd.to_numeric(u["Start year"], errors="coerce")
    retired = pd.to_numeric(u["Retired year"], errors="coerce")
    ran = status.isin(["operating", "mothballed", "retired"]).to_numpy()

    # Years: from 2000 to the last year with both a year-end status (H2) and Ember generation.
    h2_years = sorted(int(p[3:]) for p in all_periods if p.startswith("H2 "))
    last_year = min(max([CF_STATUS_FROM - 1] + h2_years), info["ember_latest_year"])
    # The provisional year needs monthly data for it and a status at its end (H2) or, on a mid-year
    # release, its middle (H1, so its capacity is the mean of last year-end and mid-year).
    prov_year = info["ember_latest_year"] + 1
    if (not monthly.empty and (monthly["year"] == prov_year).any() and prov_year > last_year
            and (f"H2 {prov_year}" in all_periods or f"H1 {prov_year}" in all_periods) and f"H2 {prov_year - 1}" in all_periods):
        info["provisional_year"] = prov_year
        last_year = prov_year
    else:
        prov_year = None
    years = list(range(CF_FIRST_YEAR - 1, last_year + 1))
    running, assumed = {}, {}
    start_f = start.fillna(CF_FIRST_YEAR - 1).to_numpy()
    no_start = (ran & start.isna().to_numpy())
    no_retire = (status.eq("retired") & retired.isna()).to_numpy()
    for y in years:
        end_period = f"H2 {y}" if f"H2 {y}" in all_periods else f"H1 {y}" if y == prov_year else None
        if y >= CF_STATUS_FROM and end_period:
            s = u[end_period].astype("string").str.strip().str.lower()
            running[y] = s.isin(["operating", "mothballed"]).to_numpy()
            assumed[y] = np.zeros(len(u), dtype=bool)
        else:
            running[y] = ran & (start_f <= y) & (retired.isna().to_numpy() | (retired.to_numpy() > y))
            assumed[y] = running[y] & (no_start | no_retire)

    # Unit emissions intensity in each year: the GCPT build's heat rate (technology, size and age
    # penalties) at the unit's age that year, times its coal's emission factor.
    hr_now = pd.to_numeric(u.get("Heat rate (Btu per kWh)"), errors="coerce")
    age_now = pd.to_numeric(u.get("Plant age (years)"), errors="coerce")
    base = hr_now / _heat_rate_penalty(cap, age_now.fillna(CF_MISSING_AGE).to_numpy())
    if "Combustion technology" in u.columns:
        base = base.fillna(base.groupby(u["Combustion technology"].astype(str)).transform("median"))
    base = base.fillna(base.median()).to_numpy()
    ef = pd.to_numeric(u.get("Emission factor (kg of CO2 per TJ)"), errors="coerce").fillna(CF_DEFAULT_EMISSION_FACTOR).to_numpy()
    start_n = start.to_numpy()

    # Country ISO 3: the GCPT's own column, else Ember's name for the country.
    iso = u["Country ISO 3"].astype("string").str.upper().str.strip() if "Country ISO 3" in u.columns else pd.Series(pd.NA, index=u.index, dtype="string")
    country = u["Country/Area"].astype(str).str.strip()
    country_iso = iso.groupby(country).agg(lambda s: s.dropna().mode().iloc[0] if s.notna().any() else pd.NA)

    gen = generation.set_index(["iso3", "year"])["value"]
    em = emissions.set_index(["iso3", "year"])["value"] if emissions is not None and not emissions.empty else None
    rows = []
    codes = country.to_numpy()
    for y in years[1:]:
        r0, r1 = running[y - 1], running[y]
        w = cap * (r0.astype(float) + r1.astype(float)) / 2
        age = np.where(np.isnan(start_n), CF_MISSING_AGE, y - start_n)
        intensity = base * _heat_rate_penalty(cap, age) * ef * 1.055056e-9
        frame = pd.DataFrame({"country": codes, "w": w, "wi": w * np.nan_to_num(intensity),
                              "end": cap * r1, "assumed": cap * (assumed[y - 1].astype(float) + assumed[y].astype(float)) / 2})
        c = frame.groupby("country").sum()
        c["year"] = y
        rows.append(c)
    by_country = pd.concat(rows).reset_index().rename(columns={"w": "capacity_avg_mw", "end": "capacity_end_mw"})
    by_country["iso3"] = by_country["country"].map(country_iso)
    keys = list(zip(by_country["iso3"], by_country["year"]))
    by_country["generation_twh"] = [gen.get(k, np.nan) if isinstance(k[0], str) else np.nan for k in keys]
    by_country["prov_month"] = np.nan
    by_country["held"] = False
    if prov_year:
        prov = _provisional_generation(monthly, gen, prov_year)
        at = by_country["year"] == prov_year
        by_country.loc[at, "generation_twh"] = by_country.loc[at, "iso3"].map(lambda c: prov.get(c, (np.nan, np.nan))[0] if isinstance(c, str) else np.nan)
        by_country.loc[at, "prov_month"] = by_country.loc[at, "iso3"].map(lambda c: prov.get(c, (np.nan, np.nan))[1] if isinstance(c, str) else np.nan)
        # A country without usable monthly data keeps its last annual generation in group totals
        # (no change assumed), so a country that stops reporting can't show up as a fall in a
        # region's generation or CO2. Capacity factors and the coverage threshold use monthly data only.
        held = at & by_country["generation_twh"].isna() & by_country["iso3"].map(lambda c: isinstance(c, str) and np.isfinite(gen.get((c, prov_year - 1), np.nan)))
        by_country.loc[held, "generation_twh"] = by_country.loc[held, "iso3"].map(lambda c: gen.get((c, prov_year - 1)))
        by_country.loc[held, "held"] = True
        info["provisional_countries"] = len(prov)
    by_country["ember_emissions_mt"] = [em.get(k, np.nan) if em is not None and isinstance(k[0], str) else np.nan for k in keys]
    by_country["intensity"] = np.where(by_country["capacity_avg_mw"] > 0, by_country["wi"] / by_country["capacity_avg_mw"].where(by_country["capacity_avg_mw"] > 0), np.nan)
    by_country["emissions_mt"] = by_country["generation_twh"] * by_country["intensity"]
    has_cap = by_country["capacity_avg_mw"] > 0
    by_country["covered"] = has_cap & by_country["generation_twh"].notna()
    info["unmatched_countries"] = sorted(by_country.loc[has_cap & by_country["iso3"].isna(), "country"].unique().tolist())

    # Each place: its countries with tracked capacity that year; only those with Ember generation
    # count, and coverage is their share of the place's average capacity.
    place_countries = (memberships[~memberships["geography"].astype(str).str.contains(" — ", regex=False)]
                       .merge(units[["GEM unit/phase ID", "Country/Area"]], on="GEM unit/phase ID")
                       [["geography", "Country/Area"]].drop_duplicates())
    place_countries["Country/Area"] = place_countries["Country/Area"].astype(str).str.strip()
    data = place_countries.merge(by_country, left_on="Country/Area", right_on="country")
    data = data[data["capacity_avg_mw"] > 0]
    cov = data[data["covered"]]
    g = data.groupby(["geography", "year"]).agg(capacity_avg_mw=("capacity_avg_mw", "sum"), capacity_end_mw=("capacity_end_mw", "sum"),
                                               assumed=("assumed", "sum"))
    cov = cov.assign(mon_cap=cov["capacity_avg_mw"].where(~cov["held"], 0), mon_gen=cov["generation_twh"].where(~cov["held"], 0),
                     held_cap=cov["capacity_avg_mw"].where(cov["held"], 0))
    held_names = (cov[cov["held"]].sort_values("capacity_avg_mw", ascending=False).groupby(["geography", "year"])["Country/Area"].agg(lambda s: ", ".join(s)))
    gc = cov.groupby(["geography", "year"]).agg(cov_cap=("capacity_avg_mw", "sum"), generation_twh=("generation_twh", "sum"),
                                                mon_cap=("mon_cap", "sum"), mon_gen=("mon_gen", "sum"), held_cap=("held_cap", "sum"),
                                                emissions_mt=("emissions_mt", "sum"),
                                                ember_emissions_mt=("ember_emissions_mt", lambda s: s.sum() if s.notna().all() else np.nan),
                                                prov_lo=("prov_month", "min"), prov_hi=("prov_month", "max"))
    missing = (data[~data["covered"]].sort_values("capacity_avg_mw", ascending=False)
               .groupby(["geography", "year"])["Country/Area"].agg(lambda s: ", ".join(s)))
    out = g.join(gc).join(missing.rename("missing")).join(held_names.rename("held")).reset_index()
    # Capacity at the end of a year counts units even when none ran on average (e.g. a first unit
    # commissioned that year), so keep every place-year with capacity at either end.
    out["coverage"] = (out["cov_cap"].fillna(0) / out["capacity_avg_mw"]).round(4)
    out["capacity_factor"] = out["generation_twh"] * 1e6 / (out["cov_cap"] * 8760) * 100
    out.loc[out["cov_cap"].fillna(0) <= 0, ["capacity_factor", "generation_twh", "emissions_mt", "ember_emissions_mt"]] = np.nan
    # The provisional year: shown only where countries with monthly data hold enough of the capacity,
    # labelled with the months it rests on ("Jan–Oct", or "Jan–Sep to Jan–Nov" when countries differ).
    # Its capacity factor and coverage count only countries with monthly data; generation and CO2
    # also count countries held at last year's annual figure (held_share of capacity, named in held).
    out["provisional"] = ""
    out["held_share"] = 0.0
    out["basis"] = np.where(out["generation_twh"].notna(), "Yearly", "No Ember data")
    if prov_year:
        at = out["year"] == prov_year
        mon_cap = out["mon_cap"].fillna(0)
        out.loc[at, "coverage"] = (mon_cap / out["capacity_avg_mw"]).round(4)[at]
        out.loc[at, "capacity_factor"] = (out["mon_gen"] * 1e6 / (mon_cap.where(mon_cap > 0) * 8760) * 100)[at]
        out.loc[at, "held_share"] = (out["held_cap"].fillna(0) / out["capacity_avg_mw"]).round(4)[at]
        label = lambda lo, hi: "" if pd.isna(hi) else f"Jan–{MONTHS[int(hi) - 1]}" if lo == hi else f"Jan–{MONTHS[int(lo) - 1]} to Jan–{MONTHS[int(hi) - 1]}"
        out.loc[at, "provisional"] = [label(lo, hi) for lo, hi in zip(out.loc[at, "prov_lo"], out.loc[at, "prov_hi"])]
        none = at & out["prov_hi"].isna()
        low = at & out["prov_hi"].notna() & (out["coverage"] < CF_PROVISIONAL_COVERAGE)
        out.loc[none | low, ["capacity_factor", "generation_twh", "emissions_mt", "ember_emissions_mt"]] = np.nan
        out.loc[none, "basis"] = "No monthly estimate"
        out.loc[low, "basis"] = f"Below {CF_PROVISIONAL_COVERAGE:.0%} monthly coverage"
        ok = at & ~none & ~low
        out.loc[ok, "basis"] = [f"Monthly, {p} (provisional)" + (f"; {h:.0%} of capacity held at {prov_year - 1}" if h >= 0.005 else "")
                                for p, h in zip(out.loc[ok, "provisional"], out.loc[ok, "held_share"])]
        out.loc[none | low, "provisional"] = ""
    out["intensity_t_mwh"] = out["emissions_mt"] / out["generation_twh"]
    out["assumed_share"] = (out["assumed"] / out["capacity_avg_mw"]).round(4)
    out["check"] = np.where(out["capacity_factor"] > CF_CHECK_HIGH, "High", np.where(out["capacity_factor"] < CF_CHECK_LOW, "Low", ""))
    out["missing"] = out["missing"].fillna("")
    out["held"] = out["held"].fillna("")
    for col, digits in [("capacity_avg_mw", 1), ("capacity_end_mw", 1), ("generation_twh", 3), ("capacity_factor", 2),
                        ("emissions_mt", 3), ("intensity_t_mwh", 4), ("ember_emissions_mt", 3)]:
        out[col] = out[col].round(digits)
    out["ember_accessed"] = info["accessed"]
    info["years"] = [years[1], last_year]
    return out[CF_COLUMNS].sort_values(["geography", "year"]).reset_index(drop=True), info


def main() -> None:
    args = parse_args()
    if not PERIOD_PATTERN.match(args.latest_period):
        raise ValueError("--latest-period must look like H1 2026 or H2 2026")

    history_path = Path(args.history).resolve()
    gcpt_path = Path(args.gcpt).resolve()
    output_dir = Path(
        args.output_dir
        or f"outputs/gcpt_dashboard_{args.latest_period.lower().replace(' ', '_')}"
    ).resolve()
    output_dir.mkdir(parents=True, exist_ok=True)

    history_sheet: str | int = args.history_sheet
    if isinstance(history_sheet, str) and history_sheet.isdigit():
        history_sheet = int(history_sheet)
    history = read_history_input(history_path, history_sheet)
    latest = read_latest_gcpt(gcpt_path)
    require_unique_ids(history, "Historical input")
    require_unique_ids(latest, "Latest GCPT")

    missing_latest_cols = [
        col for col in LATEST_COLUMNS
        if col not in latest.columns and col not in OPTIONAL_LATEST_COLUMNS
    ]
    if missing_latest_cols:
        raise ValueError(f"Latest GCPT is missing required columns: {missing_latest_cols}")
    for col in OPTIONAL_LATEST_COLUMNS:
        if col not in latest.columns:
            latest[col] = pd.NA

    periods = sorted(
        [str(col) for col in history.columns if PERIOD_PATTERN.match(str(col))],
        key=period_key,
    )
    if not periods:
        raise ValueError("Historical input has no H1/H2 status columns")
    if period_key(args.latest_period) < period_key(periods[-1]):
        raise ValueError(
            f"Latest period {args.latest_period} cannot be before historical period {periods[-1]}"
        )
    latest_period_replaced = period_key(args.latest_period) == period_key(periods[-1])
    if latest_period_replaced:
        # Database status exports can already contain the current reporting period.
        # The latest GCPT Status is authoritative, so replace rather than duplicate it.
        periods = periods[:-1]

    history, normalized_status_count, historical_alias_count = normalize_historical_statuses(
        history, periods
    )
    latest["Status"], latest_alias_count = normalize_status_aliases(latest["Status"])
    normalized_alias_count = historical_alias_count + latest_alias_count

    hist_ids = set(history["GEM unit/phase ID"].dropna().astype(str))
    latest_ids = set(latest["GEM unit/phase ID"].dropna().astype(str))
    new_ids = sorted(latest_ids - hist_ids)
    missing_ids = sorted(hist_ids - latest_ids)

    units = latest[LATEST_COLUMNS].copy()
    units = units.merge(
        history[["GEM unit/phase ID"] + periods],
        on="GEM unit/phase ID",
        how="left",
        validate="one_to_one",
    )
    units[periods] = units[periods].fillna("XXX")
    units[args.latest_period] = units["Status"]
    captive_populated = units["Captive"].notna() & units["Captive"].astype(str).str.strip().ne("")
    units["Plant type"] = np.where(captive_populated, "Captive", "Grid")
    all_periods = periods + [args.latest_period]

    memberships = units[
        ["GEM unit/phase ID", "Country/Area", "Subnational unit (province, state)", "Region", "Subregion"]
    ].copy()
    memberships["geography"] = memberships.apply(
        lambda row: geography_labels(
            str(row["Country/Area"]), row["Subnational unit (province, state)"],
            row["Region"], row["Subregion"],
        ),
        axis=1,
    )
    memberships = memberships[["GEM unit/phase ID", "geography"]].explode("geography")
    memberships = memberships.drop_duplicates().sort_values(["geography", "GEM unit/phase ID"])
    geography_list = sorted(memberships["geography"].dropna().unique())
    units["Regions"] = units["GEM unit/phase ID"].map(
        memberships.groupby("GEM unit/phase ID")["geography"].apply(lambda x: " | ".join(x))
    )
    commitments = (
        units[[
            "GEM unit/phase ID", "Country/Area",
            "Coal phaseout commitment", "Net-zero commitment",
        ]]
        .merge(memberships, on="GEM unit/phase ID", how="inner")
        .melt(
            id_vars=["geography", "Country/Area"],
            value_vars=["Coal phaseout commitment", "Net-zero commitment"],
            var_name="commitment", value_name="year",
        )
    )
    commitments["year"] = pd.to_numeric(commitments["year"], errors="coerce")
    commitments = commitments.dropna(subset=["year"])
    commitments["year"] = commitments["year"].astype(int)
    commitments = commitments.drop_duplicates().sort_values(
        ["geography", "commitment", "year", "Country/Area"]
    )

    status_key = pd.read_csv(Path(args.status_key).resolve())
    change_map = dict(zip(status_key["Status"], status_key["Key"]))
    change_frames = []
    for transition_order, (old_period, new_period) in enumerate(
        zip(all_periods[:-1], all_periods[1:]), start=1
    ):
        change_frames.append(transition_frame(
            units, old_period, new_period, new_period, transition_order, change_map
        ))
    changes = pd.concat(change_frames, ignore_index=True)

    available_periods = set(all_periods)
    latest_half, latest_year = PERIOD_PATTERN.match(args.latest_period).groups()
    annual_pairs = []
    first_year = period_key(all_periods[0])[0] + 1
    for year in range(first_year, int(latest_year) + 1):
        source = f"H2 {year - 1}"
        target = f"H2 {year}"
        if target not in available_periods and year == int(latest_year) and latest_half == "H1":
            target = f"H1 {year}"
        if source in available_periods and target in available_periods:
            annual_pairs.append((source, target, str(year)))
    annual_changes = pd.concat([
        transition_frame(units, source, target, label, order, change_map)
        for order, (source, target, label) in enumerate(annual_pairs, start=1)
    ], ignore_index=True)

    history_long = units[
        LATEST_COLUMNS[:8] + ["Regions", "Plant type"] + all_periods
    ].melt(
        id_vars=LATEST_COLUMNS[:8] + ["Regions", "Plant type"],
        value_vars=all_periods,
        var_name="period",
        value_name="status",
    )
    history_long["period_order"] = history_long["period"].map(
        {period: i + 1 for i, period in enumerate(all_periods)}
    )

    status_base = history_long.rename(columns={"status": "category"})
    change_base = changes.rename(columns={"to_period": "period", "change_category": "category"})
    annual_change_base = annual_changes.rename(columns={"to_period": "period", "change_category": "category"})

    # Status today page: each status change, split by the unit's status in the latest GCPT
    # ("Newly proposed | cancelled"), plus a "| Total" row per change so power stations are
    # counted once in the total even when a plant's units now sit in different statuses.
    status_today = units.set_index("GEM unit/phase ID")["Status"].astype("string").str.strip().str.lower()

    def outcome_base(base: pd.DataFrame) -> pd.DataFrame:
        frame = base[~base["category"].isin(["XXX", "No change", "[check]"])]
        frame = add_derived(frame, "category", CHANGE_DERIVED)
        frame["status_today"] = frame["GEM unit/phase ID"].map(status_today).fillna("unknown")
        total = frame.copy()
        total["status_today"] = "Total"
        frame = pd.concat([frame, total], ignore_index=True)
        frame["category"] = frame["category"].astype(str) + " | " + frame["status_today"].astype(str)
        return frame
    permit_base = units[[
        "GEM unit/phase ID", "GEM location ID", "Capacity (MW)",
        "Plant type", "Permit Parsed",
    ]].copy()
    permit_base["period"] = (
        permit_base["Permit Parsed"].astype("string")
        .str.extract(r"Year:\s*(\d{4})", expand=False)
    )
    permit_base = permit_base[permit_base["period"].isin([label for _, _, label in annual_pairs])]
    permit_base["category"] = "Permitted"
    year_event_frames = []
    for source_column in ["Start year", "Retired year", "Planned retirement"]:
        event_columns = [
            "GEM unit/phase ID", "GEM location ID", "Capacity (MW)",
            "Plant type", source_column,
        ]
        # A GCPT planned retirement is always a plant's own announced plan, never a date filled in
        # from a country pledge, so it counts even when it falls in the phaseout year.
        event = units[event_columns].copy()
        event["period"] = pd.to_numeric(event[source_column], errors="coerce")
        upper_year = 2100 if source_column == "Planned retirement" else int(latest_year)
        event = event[event["period"].between(2000, upper_year, inclusive="both")]
        if source_column == "Start year":
            eligible_ids = units.loc[
                units["Status"].astype("string").str.lower().isin(
                    ["operating", "mothballed", "retired"]
                ),
                "GEM unit/phase ID",
            ]
            event = event[event["GEM unit/phase ID"].isin(eligible_ids)]
        event["period"] = event["period"].astype(int).astype(str)
        event["category"] = source_column
        year_event_frames.append(event)
    year_event_base = pd.concat(year_event_frames, ignore_index=True)

    # Operating capacity page: what was running at the end of each year since 2000, rebuilt from
    # start and retirement years (operating, mothballed and retired units; no start year means
    # before 2000). Mothballing isn't recorded before the status history, so this is operating +
    # mothballed; the dashboard uses it for the years before 2015 and the status history after.
    running_status = units["Status"].astype("string").str.strip().str.lower()
    ever_ran = units[running_status.isin(["operating", "mothballed", "retired"])].copy()
    ever_ran["start"] = pd.to_numeric(ever_ran["Start year"], errors="coerce").fillna(1999)
    ever_ran["retired"] = pd.to_numeric(ever_ran["Retired year"], errors="coerce")
    running_frames = []
    for year in range(2000, int(latest_year) + 1):
        alive = ever_ran[(ever_ran["start"] <= year) & (ever_ran["retired"].isna() | (ever_ran["retired"] > year))].copy()
        alive["period"] = str(year)
        alive["category"] = "Operating + Mothballed"
        running_frames.append(alive)
    running_base = pd.concat(running_frames, ignore_index=True)
    status_aggregates = aggregate(status_base, memberships, "category", "period", "status", STATUS_DERIVED)
    permit_aggregates = aggregate(
        permit_base, memberships, "category", "period", "permit", {}
    )
    year_event_aggregates = aggregate(
        year_event_base, memberships, "category", "period", "year_event", {}
    )
    aggregates = pd.concat([
        status_aggregates,
        aggregate(change_base, memberships, "category", "period", "change", CHANGE_DERIVED),
        aggregate(annual_change_base, memberships, "category", "period", "annual_change", CHANGE_DERIVED),
        permit_aggregates,
        year_event_aggregates,
        aggregate(outcome_base(change_base), memberships, "category", "period", "change_outcome", {}),
        aggregate(running_base, memberships, "category", "period", "running", {}),
        aggregate(outcome_base(annual_change_base), memberships, "category", "period", "annual_change_outcome", {}),
    ], ignore_index=True)

    plant_type_check = aggregates.loc[
        aggregates["metric"].isin(["capacity_mw", "units"])
    ].pivot_table(
        index=["analysis", "period", "geography", "category", "metric"],
        columns="plant_type", values="value", aggfunc="sum", fill_value=0,
    ).reindex(columns=["All", "Grid", "Captive"], fill_value=0)
    plant_type_max_difference = float(
        (plant_type_check["All"] - plant_type_check["Grid"] - plant_type_check["Captive"])
        .abs()
        .max()
    )

    countries = sorted(units["Country/Area"].dropna().astype(str).unique())
    rank_labels = {
        "retired": "Retired", "mothballed": "Mothballed", "operating": "Operating",
        "Operating + Mothballed": "Operating + Mothballed",
        "announced": "Announced", "pre-permit": "Pre-permit", "permitted": "Permitted",
        "construction": "Construction", "shelved": "Shelved", "cancelled": "Cancelled",
        "Pre-construction": "Pre-construction", "Active pipeline": "Active pipeline",
        "Shelved + Cancelled": "Shelved + Cancelled",
    }
    rank_base = status_aggregates[
        status_aggregates["geography"].isin(countries)
        & status_aggregates["plant_type"].eq("All")
        & status_aggregates["metric"].eq("capacity_mw")
        & status_aggregates["category"].isin(rank_labels)
    ].copy()
    rank_base["status"] = rank_base["category"].map(rank_labels)
    full_rank = pd.MultiIndex.from_product(
        [rank_labels.values(), all_periods, countries], names=["status", "period", "country"]
    ).to_frame(index=False)
    full_rank = full_rank.merge(
        rank_base[["status", "period", "geography", "value"]].rename(
            columns={"geography": "country", "value": "capacity_mw"}
        ), on=["status", "period", "country"], how="left"
    )
    full_rank["capacity_mw"] = full_rank["capacity_mw"].fillna(0)
    full_rank = full_rank.sort_values(
        ["status", "period", "capacity_mw", "country"], ascending=[True, True, False, True]
    )
    full_rank["rank"] = full_rank.groupby(["status", "period"]).cumcount() + 1
    totals = full_rank.groupby(["status", "period"])["capacity_mw"].transform("sum")
    full_rank["percent_global"] = np.where(totals.ne(0), full_rank["capacity_mw"] / totals, 0)
    full_rank["cumulative_percent"] = full_rank.groupby(["status", "period"])["percent_global"].cumsum()
    full_rank["lookup_key"] = full_rank["status"] + "|" + full_rank["period"] + "|" + full_rank["rank"].astype(str)
    status_rank_data = full_rank[[
        "lookup_key", "status", "period", "rank", "country", "capacity_mw",
        "percent_global", "cumulative_percent",
    ]]

    activity_categories = [
        "Newly proposed", "Re-proposed", "Started construction",
        "Resumed construction", "Started operating", "Retired", "Cancelled",
    ]
    activity_base = aggregates[
        aggregates["analysis"].eq("annual_change")
        & aggregates["plant_type"].eq("All")
        & aggregates["geography"].isin(countries)
        & aggregates["category"].isin(activity_categories)
    ].copy()
    activity_base.loc[activity_base["category"].eq("Retired"), "value"] = (
        activity_base.loc[activity_base["category"].eq("Retired"), "value"].abs()
    )
    activity = (
        activity_base.pivot_table(
            index=["period", "metric", "geography"], columns="category",
            values="value", aggfunc="sum", fill_value=0,
        )
        .reindex(columns=activity_categories, fill_value=0)
        .reset_index()
        .rename(columns={"period": "year", "geography": "country"})
    )
    full_activity = pd.MultiIndex.from_product(
        [[label for _, _, label in annual_pairs], ["capacity_mw", "units", "power_stations"], countries],
        names=["year", "metric", "country"],
    ).to_frame(index=False)
    activity = full_activity.merge(activity, on=["year", "metric", "country"], how="left")
    activity[activity_categories] = activity[activity_categories].fillna(0)
    activity["Total activity"] = activity[activity_categories].sum(axis=1)
    activity = activity.sort_values(
        ["year", "metric", "Total activity", "country"],
        ascending=[True, True, False, True],
    )
    activity["rank"] = activity.groupby(["year", "metric"]).cumcount() + 1
    activity["activity_count"] = activity.groupby(["year", "metric"])["Total activity"].transform(
        lambda values: int(values.gt(0).sum())
    )
    activity["lookup_key"] = (
        activity["year"].astype(str) + "|" + activity["metric"] + "|" + activity["rank"].astype(str)
    )
    activity_by_year_data = activity[[
        "lookup_key", "year", "metric", "rank", "country", *activity_categories,
        "Total activity", "activity_count",
    ]]

    all_change_checks = pd.concat([changes, annual_changes], ignore_index=True)
    unmapped = (
        all_change_checks.loc[all_change_checks["mapping_status"].eq("unmapped"), [
            "transition_key", "from_status", "to_status"
        ]]
        .value_counts()
        .rename("row_count")
        .reset_index()
    )

    missing_status_count = count_missing_statuses(units, periods)
    remaining_status_aliases = int(sum(
        units[column].astype("string").str.strip().str.casefold().isin(STATUS_ALIASES).sum()
        for column in all_periods
    ))
    qa = [
        {"test": "Latest GCPT unique IDs", "actual": int(latest["GEM unit/phase ID"].nunique()), "expected": len(latest), "status": "PASS"},
        {"test": "Historical unique IDs", "actual": int(history["GEM unit/phase ID"].nunique()), "expected": len(history), "status": "PASS"},
        {"test": "New IDs in latest GCPT", "actual": len(new_ids), "expected": 0, "status": "INFO" if new_ids else "PASS"},
        {"test": "Historical IDs missing from latest GCPT", "actual": len(missing_ids), "expected": 0, "status": "INFO" if missing_ids else "PASS"},
        {
            "test": "Historical status cells still missing",
            "actual": missing_status_count,
            "expected": 0,
            "status": "PASS" if missing_status_count == 0 else "FAIL",
        },
        {
            "test": "Inferred status aliases still present",
            "actual": remaining_status_aliases,
            "expected": 0,
            "status": "PASS" if remaining_status_aliases == 0 else "FAIL",
        },
        {"test": "Unmapped status transitions", "actual": len(unmapped), "expected": 0, "status": "FAIL" if len(unmapped) else "PASS"},
        {"test": "Generated geographies", "actual": len(geography_list), "expected": "> 0", "status": "PASS" if geography_list else "FAIL"},
        {
            "test": "All equals Grid plus Captive",
            "actual": round(plant_type_max_difference, 8),
            "expected": 0,
            "status": "PASS" if plant_type_max_difference < 1e-6 else "FAIL",
        },
    ]
    publish_ready = not any(row["status"] == "FAIL" for row in qa)

    units.to_csv(output_dir / "units_dashboard.csv", index=False)
    memberships.to_csv(output_dir / "geography_membership.csv", index=False)
    pd.DataFrame({"geography": geography_list}).to_csv(output_dir / "geography_list.csv", index=False)
    history_long.to_csv(output_dir / "status_history.csv", index=False)
    changes.to_csv(output_dir / "status_changes.csv", index=False)
    annual_changes.to_csv(output_dir / "annual_status_changes.csv", index=False)
    aggregates.to_csv(output_dir / "dashboard_aggregates.csv", index=False)
    aggregates.loc[aggregates["plant_type"].ne("All")].to_csv(
        output_dir / "plant_type_aggregates.csv", index=False
    )
    permit_aggregates.to_csv(output_dir / "permit_aggregates.csv", index=False)
    year_event_aggregates.to_csv(output_dir / "year_event_aggregates.csv", index=False)
    commitments.to_csv(output_dir / "commitments.csv", index=False)
    status_rank_data.to_csv(output_dir / "status_rank_data.csv", index=False)
    activity_by_year_data.to_csv(output_dir / "activity_by_year_data.csv", index=False)
    unmapped.to_csv(output_dir / "unmapped_transitions.csv", index=False)
    utilisation, utilisation_info = capacity_factor_history(latest, units, memberships, all_periods, args.ember)
    utilisation.to_csv(output_dir / "capacity_factor_history.csv", index=False)

    summary = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "history_source": str(history_path),
        "gcpt_source": str(gcpt_path),
        "latest_period": args.latest_period,
        "latest_period_replaced": latest_period_replaced,
        "historical_periods": periods,
        "annual_periods": [label for _, _, label in annual_pairs],
        "latest_rows": len(latest),
        "new_ids": len(new_ids),
        "missing_ids": len(missing_ids),
        "historical_status_cells_normalized_to_xxx": normalized_status_count,
        "inferred_status_aliases_normalized": normalized_alias_count,
        "geography_count": len(geography_list),
        "subnational_geography_count": int(sum(" — " in x for x in geography_list)),
        "grid_unit_count": int(units["Plant type"].eq("Grid").sum()),
        "captive_unit_count": int(units["Plant type"].eq("Captive").sum()),
        "publish_ready": publish_ready,
        "utilisation": utilisation_info,
        "qa": qa,
        "new_id_sample": new_ids[:25],
        "missing_id_sample": missing_ids[:25],
    }
    with (output_dir / "run_summary.json").open("w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2, ensure_ascii=False)
    if not publish_ready:
        raise SystemExit("Dashboard build stopped by QA. Review run_summary.json and unmapped_transitions.csv.")

    workbook_path = None
    if not args.skip_workbook:
        from render_gcpt_dashboard_workbook import render_dashboard

        workbook_path = output_dir / f'GCPT_Dashboard_{args.latest_period.replace(" ", "_")}.xlsx'
        render_dashboard(output_dir, workbook_path)

    print(json.dumps({
        "output_dir": str(output_dir),
        "workbook": str(workbook_path) if workbook_path else None,
        **summary,
    }, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()

