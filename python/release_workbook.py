"""Write the public GCPT release workbook: About, Units, Status Changes, Planned Retirements.

The Units sheet follows the published column order. The two history sheets take each unit's
descriptive fields (names, location, capacity, status, years) from the final Units table, so
every sheet agrees, and keep only their history columns from the uploaded files. Anything that
does not line up is reported as a QA finding rather than published.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pandas as pd

ID = "GEM unit/phase ID"

# Published column order (July 2026 release), plus Permits and Emissions intensity.
UNIT_COLUMNS = [
    "GEM unit/phase ID", "GEM location ID", "Country/Area", "Country ISO 3", "Wiki URL",
    "Plant name", "Unit name", "Plant name (other)", "Plant name (local)", "Capacity (MW)",
    "Status", "Start year", "Retired year", "Planned retirement",
    "Coal phaseout commitment (country)", "Net-zero commitment (country)",
    "Combustion technology", "Coal type", "Coal source", "Coal source notes", "Minemouth",
    "Conversion to (fuel)", "Conversion to (GEM unit ID)", "Alternate Fuel", "Location",
    "Local area (taluk, county)", "Major area (prefecture, district)",
    "Subnational unit (province, state)", "Subregion", "Region", "Latitude", "Longitude",
    "Location accuracy", "Owner", "Owner GEM Entity ID", "Parent", "Parent GEM Entity ID",
    "SOE status", "% State Ownership", "Permits", "Permit Date", "Permit Parsed", "Captive",
    "Captive industry use", "Captive residential use", "CHP", "Capacity factor",
    "Plant age (years)", "Heat rate (Btu per kWh)", "Emission factor (kg of CO2 per TJ)",
    "Emissions intensity (t CO₂/MWh)", "Annual CO2 (million tonnes / annum)",
    "Remaining plant lifetime (years)", "Lifetime CO2 (million tonnes)",
]
# Working columns that never ship.
DROP = {"CCS", "Status (detail)", "Research Status", "Last Updated"}

STATUS_CHANGE_INFO = [
    "GEM unit/phase ID", "GEM location ID", "Country/Area", "Subnational unit (province, state)",
    "Plant name", "Unit name", "Wiki URL", "Capacity (MW)", "Start year", "Retired year", "Permit Parsed",
]
PLANNED_INFO = [
    "GEM unit/phase ID", "GEM location ID", "Country/Area", "Subnational unit (province, state)",
    "Plant name", "Unit name", "Wiki URL", "Capacity (MW)", "Status", "Start year", "Retired year",
]
PERIOD = re.compile(r"^H[12] \d{4}$")
PLANNED_COL = re.compile(r"^Planned retirement (?:(H[12]) )?(\d{4})$")  # "... 2026" or "... H1 2026"
FIRST_ANNOUNCED = "Year of first announcement for planned retirement"

# GEM style guide colours.
NAVY, TEAL, ORANGE, CREAM, INK = "#004A63", "#016B83", "#FE4F2D", "#F2F2EB", "#3A4A50"
FONT = "Arial"

FORMATS = {
    "Capacity (MW)": "#,##0.0", "Start year": "0", "Retired year": "0", "Planned retirement": "0",
    "Coal phaseout commitment (country)": "0", "Net-zero commitment (country)": "0",
    "Latitude": "0.000000", "Longitude": "0.000000", "% State Ownership": "0.0",
    "Capacity factor": "0.00", "Plant age (years)": "0", "Heat rate (Btu per kWh)": "#,##0.0",
    "Emission factor (kg of CO2 per TJ)": "#,##0", "Emissions intensity (t CO₂/MWh)": "0.000",
    "Annual CO2 (million tonnes / annum)": "0.000", "Remaining plant lifetime (years)": "0",
    "Lifetime CO2 (million tonnes)": "0.000", FIRST_ANNOUNCED: "0",
}


def read_any(path: str) -> pd.DataFrame:
    if Path(path).suffix.lower() == ".csv":
        return pd.read_csv(path, low_memory=False)
    return pd.read_excel(path)


# Field names in the About sheet that stand for longer column names.
FIELD_SHORT = {"Local area": "Local area (taluk, county)", "Major area": "Major area (prefecture, district)", "Subnational unit": "Subnational unit (province, state)"}
ABOUT_PATH = Path(__file__).resolve().parent.parent / "data" / "gcpt_about.json"


def described_fields(about: dict | None = None) -> set:
    """Columns the About sheet's field list describes."""
    if about is None:
        try:
            about = json.loads(ABOUT_PATH.read_text())
        except (OSError, ValueError):
            return set()
    return {FIELD_SHORT.get(a, a) for a, _ in about.get("fields", [])}


def order_units(df: pd.DataFrame, issues: list) -> pd.DataFrame:
    df = df.rename(columns={
        "Coal phaseout commitment": "Coal phaseout commitment (country)",
        "Net-zero commitment": "Net-zero commitment (country)",
    })
    df = df.loc[:, ~df.columns.str.contains("Imputed", case=False)]
    df = df.drop(columns=[c for c in DROP if c in df.columns])
    missing = [c for c in UNIT_COLUMNS if c not in df.columns]
    extra = [c for c in df.columns if c not in UNIT_COLUMNS]
    for c in missing:
        issues.append({"row": None, "unit_id": "", "issue": f"Release column missing from the source: {c}"})
    described = described_fields()
    for c in extra:
        if c in described:
            issues.append({"row": None, "unit_id": "", "issue": f"Source column not in the release layout, added at the end: {c}"})
        else:
            issues.append({"row": None, "unit_id": "", "severity": "High",
                           "issue": f"New column with no description, added at the end of Units and listed in About as 'Description needed': {c}. "
                                    "Add a description to the fields in data/gcpt_about.json before publishing."})
    df = df[[c for c in UNIT_COLUMNS if c in df.columns] + extra]
    return sort_units(df)


def sort_units(df: pd.DataFrame) -> pd.DataFrame:
    keys = [c for c in ["Country/Area", "Plant name", "Unit name"] if c in df.columns]
    return df.sort_values(keys, key=lambda s: s.astype(str).str.casefold(), kind="stable").reset_index(drop=True)


def period_key(p: str):
    return (int(p[3:]), p[:2])


def next_period(p: str) -> str:
    return f"H2 {p[3:]}" if p.startswith("H1") else f"H1 {int(p[3:]) + 1}"


def release_period(release: str):
    """January 2027 -> H2 2026 (data through the second half of 2026); July 2027 -> H1 2027."""
    m = re.match(r"^\s*(january|july)\s+(\d{4})\s*$", str(release), re.I)
    if not m:
        return None
    year = int(m.group(2))
    return f"H2 {year - 1}" if m.group(1).lower() == "january" else f"H1 {year}"


def norm_status(s: pd.Series) -> pd.Series:
    return s.fillna("").astype(str).str.strip().str.lower().str.replace(r"\s*-\s*inferred.*$", "", regex=True)


def load_history(path: str, label: str, is_history, issues: list):
    hist = read_any(path)
    if ID not in hist.columns:
        raise ValueError(f"The {label} file has no '{ID}' column.")
    cols = [c for c in hist.columns if is_history(str(c))]
    if not cols:
        raise ValueError(f"The {label} file has no history columns.")
    hist[ID] = hist[ID].astype(str).str.strip()
    dup = hist[ID].duplicated(keep="first")
    for uid in hist.loc[dup, ID]:
        issues.append({"row": None, "unit_id": uid, "issue": f"{label}: unit listed more than once; the first row is used"})
    return hist.loc[~dup], cols


def unit_details(units: pd.DataFrame, info: list) -> pd.DataFrame:
    base = units[[c for c in info if c in units.columns]].copy()
    base[ID] = base[ID].astype(str)
    return base


def retired_year_note(units, hist, label, issues):
    """History exports have carried planned retirement years in Retired year; the sheets use the GCPT's."""
    if "Retired year" not in hist.columns:
        return
    u = units[[ID, "Retired year"]].astype({ID: str}).merge(hist[[ID, "Retired year"]], on=ID, suffixes=("", "_h"))
    a, b = pd.to_numeric(u["Retired year"], errors="coerce"), pd.to_numeric(u["Retired year_h"], errors="coerce")
    n = int((~((a == b) | (a.isna() & b.isna()))).sum())
    if n:
        issues.append({"row": None, "unit_id": "", "issue": f"{label}: the uploaded file's Retired year differs from the GCPT for {n:,} units; the sheet uses the GCPT values"})


def status_changes_sheet(units: pd.DataFrame, path: str, period, issues: list):
    """Every GCPT unit with its half-year statuses. The release period always comes from the GCPT
    status, as in the dashboard build: if the file stops one half-year short it is added, and if
    the file already has it, differences are reported and the GCPT status is used."""
    label = "Status Changes"
    hist, cols = load_history(path, label, lambda c: bool(PERIOD.match(c)), issues)
    periods = sorted(cols, key=period_key)
    ids = set(units[ID].astype(str))
    for uid in sorted(set(hist[ID]) - ids):
        issues.append({"row": None, "unit_id": uid, "issue": f"{label}: unit is not in the GCPT and was left out of the sheet"})
    out = unit_details(units, STATUS_CHANGE_INFO).merge(hist[[ID] + cols], on=ID, how="left")
    latest = periods[-1]
    if not period:
        issues.append({"row": None, "unit_id": "", "issue": f"{label}: the release period could not be read from the release name, so the history was not checked against the GCPT"})
    elif latest == period:
        m = units[[ID, "Status"]].astype({ID: str}).merge(hist[[ID, latest]], on=ID, how="inner")
        for _, r in m[norm_status(m["Status"]) != norm_status(m[latest])].iterrows():
            issues.append({"row": None, "unit_id": r[ID], "issue": f"{label}: {latest} was '{r[latest]}' in the file but the GCPT status is '{r['Status']}'; the sheet uses the GCPT status"})
        # As in the dashboard build, the GCPT status is authoritative for the release period.
        status = units[[ID, "Status"]].astype({ID: str}).set_index(ID)["Status"]
        out[latest] = out[ID].map(status)
        for uid in sorted(ids - set(hist[ID])):
            issues.append({"row": None, "unit_id": uid, "issue": f"{label}: GCPT unit has no status history (row left blank)"})
    elif next_period(latest) == period:
        status = units[[ID, "Status"]].astype({ID: str}).set_index(ID)["Status"]
        out[period] = out[ID].map(status)
        cols = cols + [period]
        issues.append({"row": None, "unit_id": "", "issue": f"{label}: the file ends at {latest}; {period} was added from the GCPT status"})
    elif period_key(latest) > period_key(period):
        issues.append({"row": None, "unit_id": "", "issue": f"{label}: the file runs to {latest}, past the release period {period}; check the release name"})
    else:
        issues.append({"row": None, "unit_id": "", "issue": f"{label}: the file ends at {latest}, more than one half-year before {period}; the sheet was not extended"})
    retired_year_note(units, hist, label, issues)
    return out, cols, (periods[0], cols[-1] if PERIOD.match(cols[-1]) else latest)


def planned_retirements_sheet(units: pd.DataFrame, path: str, period, issues: list):
    """Units with any planned retirement history (the file may list only those). The release
    year's column is checked against the GCPT's Planned retirement field."""
    label = "Planned Retirements"
    hist, cols = load_history(path, label, lambda c: c == FIRST_ANNOUNCED or bool(PLANNED_COL.match(c)), issues)
    year_cols = [c for c in cols if PLANNED_COL.match(c)]
    has_history = hist[cols].notna().any(axis=1)
    hist = hist.loc[has_history]
    ids = set(units[ID].astype(str))
    for uid in sorted(set(hist[ID]) - ids):
        issues.append({"row": None, "unit_id": uid, "issue": f"{label}: unit is not in the GCPT and was left out of the sheet"})
    out = unit_details(units, PLANNED_INFO).merge(hist[[ID] + cols], on=ID, how="inner")
    # Planned retirement history is annual: the release year's column holds that year to date (through
    # H1 for a July release, the full year for a January one), so it should match the GCPT field.
    if year_cols and period:
        last = year_cols[-1]
        half, year = PLANNED_COL.match(last).groups()
        if int(year) < int(period[3:]):
            issues.append({"row": None, "unit_id": "", "issue": f"{label}: the file ends at '{last}' and has no column for {period[3:]}, the release year"})
        elif int(year) == int(period[3:]):
            m = units[[ID, "Planned retirement"]].astype({ID: str}).merge(hist[[ID, last]], on=ID, how="left")
            a, b = pd.to_numeric(m["Planned retirement"], errors="coerce"), pd.to_numeric(m[last], errors="coerce")
            for _, r in m[~((a == b) | (a.isna() & b.isna()))].iterrows():
                issues.append({"row": None, "unit_id": r[ID], "issue": f"{label}: '{last}' is {fmt_year(r[last])} but the GCPT Planned retirement is {fmt_year(r['Planned retirement'])}"})
    retired_year_note(units, hist, label, issues)
    span = (year_cols[0].replace("Planned retirement ", ""), year_cols[-1].replace("Planned retirement ", "")) if year_cols else ("", "")
    return out, cols, span


def fmt_year(v):
    v = pd.to_numeric(v, errors="coerce")
    return "blank" if pd.isna(v) else str(int(v))


def col_letter(i: int) -> str:
    s = ""
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def fill(text: str, ctx: dict, columns: list) -> str:
    def repl(m):
        key = m.group(1)
        if key.startswith("col:"):
            name = key[4:]
            return col_letter(columns.index(name)) if name in columns else "?"
        return str(ctx.get(key, m.group(0)))
    return re.sub(r"\{([^{}]+)\}", repl, text)


def write_release(units: pd.DataFrame, output: str, about_path: str, ctx: dict,
                  status_changes: tuple | None = None, planned: tuple | None = None):
    import xlsxwriter

    about = json.loads(Path(about_path).read_text())
    columns = list(units.columns)
    has = {"status_changes": status_changes is not None, "planned_retirements": planned is not None}
    wb = xlsxwriter.Workbook(output, {"nan_inf_to_errors": True, "strings_to_urls": False})
    f = lambda **k: wb.add_format({"font_name": FONT, "font_size": 10, "font_color": INK, **k})
    title = f(bold=True, font_size=16, font_color="#FFFFFF", bg_color=NAVY, valign="vcenter")
    release = f(bold=True, font_size=12, font_color="#FFFFFF", bg_color=NAVY, valign="vcenter")
    para = f(bg_color=CREAM, text_wrap=True, valign="top", font_size=10.5)
    section = f(bold=True, font_size=13, font_color=ORANGE, bg_color=CREAM, valign="bottom")
    term = f(bold=True, bg_color=CREAM, text_wrap=True, valign="top", font_size=10.5)
    blank = f(bg_color=CREAM)

    # ---- About ----
    ws = wb.add_worksheet("About")
    ws.hide_gridlines(2)
    ws.fit_to_pages(1, 0)
    ws.set_paper(9)
    ws.set_column(0, 0, 34)
    ws.set_column(1, 1, 110)
    ws.set_column(2, 20, 9, blank)
    row = 0

    def line(text, fmt, height=None, span=True):
        nonlocal row
        if span:
            ws.merge_range(row, 0, row, 1, text, fmt)
        else:
            ws.write(row, 0, text, fmt)
        ws.set_row(row, height or max(16, 14 * -(-len(text) // 170)))
        row += 1

    def pair(a, b):
        nonlocal row
        ws.write(row, 0, a, term)
        ws.write(row, 1, b, para)
        ws.set_row(row, max(16, 14 * -(-len(b) // 135)))
        row += 1

    def gap():
        nonlocal row
        ws.merge_range(row, 0, row, 1, "", blank)
        ws.set_row(row, 10)
        row += 1

    line(fill(about["title"], ctx, columns), title, 30)
    line(f"{ctx['release']} Release", release, 22)
    gap()
    for key in ["copyright", "citation", "contact"]:
        line(fill(about[key], ctx, columns), para)
    gap()
    line(about["about_heading"], section, 24)
    line(fill(about["about"], ctx, columns), para)
    gap()
    line(about["sheets_heading"], section, 24)
    shown = {"Units": True, "Status Changes": has["status_changes"], "Planned Retirements": has["planned_retirements"]}
    for name, text in about["sheets"].items():
        if shown.get(name):
            pair(name, fill(text, ctx, columns))
    gap()
    line("Notes", section, 24)
    k = 0
    for note in about["notes"]:
        if note.get("requires") and not has.get(note["requires"]):
            continue
        if note.get("unless") and has.get(note["unless"]):
            continue
        if "{col:" in note["text"] and any(m[4:] not in columns for m in re.findall(r"\{(col:[^{}]+)\}", note["text"])):
            continue
        k += 1
        line(f"{k}. " + fill(note["text"], ctx, columns), para)
    gap()
    line(about["status_heading"], section, 24)
    for a, b in about["statuses"]:
        pair(a, b)
    gap()
    line(about["fields_heading"], section, 24)
    for a, b in about["fields"]:
        if FIELD_SHORT.get(a, a) in columns:
            pair(a, fill(b, ctx, columns))
    # Columns new to the release, with no description yet: listed so the gap is visible (and flagged
    # High in the QA file) until a description is added to data/gcpt_about.json.
    described = described_fields(about)
    for c in columns:
        if c not in UNIT_COLUMNS and c not in described:
            pair(c, "Description needed")
    gap()
    line(about["co2_heading"], section, 24)
    for a, b in about["co2"]:
        pair(a, fill(b, ctx, columns))
    for _ in range(3):
        gap()

    # ---- Data sheets ----
    head = f(bold=True, font_color="#FFFFFF", bg_color=NAVY, text_wrap=True, valign="vcenter", border=1, border_color="#FFFFFF")
    head_hist = f(bold=True, font_color="#FFFFFF", bg_color=TEAL, text_wrap=True, valign="vcenter", border=1, border_color="#FFFFFF")
    cell_formats = {}

    def data_sheet(name, frame, history=()):
        sheet = wb.add_worksheet(name)
        cols = list(frame.columns)
        sheet.set_row(0, 42)
        for j, c in enumerate(cols):
            sheet.write(0, j, c, head_hist if c in history else head)
            fmt_key = FORMATS.get(c)
            if fmt_key and fmt_key not in cell_formats:
                cell_formats[fmt_key] = f(num_format=fmt_key)
            sample = frame[c].dropna().astype(str).head(300)
            width = max([len(c) * 0.55 + 2] + [min(len(v), 48) + 2 for v in sample.tolist()] or [10])
            width = 10 if c in history else min(max(width, 9), 50)
            sheet.set_column(j, j, width, cell_formats.get(fmt_key) if fmt_key else f())
        base = f()
        for i, rec in enumerate(frame.itertuples(index=False, name=None), start=1):
            for j, v in enumerate(rec):
                if v is None or (isinstance(v, float) and v != v):
                    continue
                if isinstance(v, str):
                    sheet.write_string(i, j, v)
                else:
                    sheet.write_number(i, j, float(v))
        sheet.freeze_panes(1, 2)
        sheet.autofilter(0, 0, len(frame), len(cols) - 1)
        return sheet

    data_sheet("Units", units)
    if status_changes is not None:
        frame, hist_cols = status_changes
        data_sheet("Status Changes", frame, set(hist_cols))
    if planned is not None:
        frame, hist_cols = planned
        data_sheet("Planned Retirements", frame, set(hist_cols))
    wb.close()


def finalize(units: pd.DataFrame, output: str, about_path: str, release: str, accessed: str,
             issues: list, status_changes_path: str = "", planned_path: str = "") -> pd.DataFrame:
    units = order_units(units, issues)
    ctx = {"release": release, "ember_accessed": accessed}
    period = release_period(release)
    sc = pr = None
    if status_changes_path:
        frame, cols, (ctx["sc_first"], ctx["sc_last"]) = status_changes_sheet(units, status_changes_path, period, issues)
        sc = (frame, cols)
    if planned_path:
        frame, cols, (ctx["pr_first"], ctx["pr_last"]) = planned_retirements_sheet(units, planned_path, period, issues)
        pr = (frame, cols)
    write_release(units, output, about_path, ctx, sc, pr)
    return units
