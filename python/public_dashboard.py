"""Build the public GCPT dashboard (GlobalEnergyMonitor/GCPT-dashboard-v2) from the released units.

A port of the repo's data_wrangling/gcpt_dashboard_data_pipeline.ipynb. It produces the same five
JSON datasets, the same updates to chart-config.json, page-config.json and text-config.json, and
the download spreadsheets: one workbook for the repo (all tabs plus Headline Data) and one
single-sheet workbook per Flourish chart (the files the charts' download links point to).

The notebook read the first sheet of the internal dashboard workbook, whose Regions column listed
each unit's places. Here the caller passes each unit's places directly (see places_from_regions),
so the explorer's own geography list can feed it.
"""

from __future__ import annotations

import io
import json
import re

import numpy as np
import pandas as pd

# Places on the public dashboard besides countries/areas.
PUBLIC_GROUPS = ["Global", "BRICS", "G7", "G20", "OECD"]
# Places the notebook dropped from the internal dashboard's Regions column.
EXCLUDED_COUNTRIES_OR_REGIONS = {
    "SouthAsia", "non-EU Europe", "Latin America", "Oceania",
    "Africa", "SE_Asia", "EastAsia", "Eurasia", "Middle East",
    "World Minus C", "World Minus I&C", "E3G",
}
DATASETS = ["cumulative", "added_retired_net_change", "status_over_time", "age_type", "data_ticker"]
CHART_SUFFIXES = ["added_retired_net_change", "status_over_time", "cumulative", "age_type"]
STATUS_FIELDS = ["Retired", "Operating", "Construction", "Permitted", "Pre-permit", "Announced", "Shelved", "Cancelled"]
TECHNOLOGY_FIELDS = ["Ultra-supercritical", "Supercritical", "Subcritical", "IGCC", "Unknown"]
AGE_LABELS = ["0-9 years", "10-19 years", "20-29 years", "30-39 years", "40-49 years", "50+ years"]

TRACKER_URL = "https://globalenergymonitor.org/projects/global-coal-plant-tracker"
DOWNLOAD_URL = "https://globalenergymonitor.org/projects/global-coal-plant-tracker#download"
DOWNLOAD_SPECS = [
    {"suffix": "cumulative", "sheet": "Cumulative", "title": "Cumulative coal-fired power capacity by year",
     "subtitle": "Operating Coal Plants", "columns": ["Country", "Year", "Capacity"],
     "headers": ["Country/Region", "Year", "Capacity"]},
    {"suffix": "added_retired_net_change", "sheet": "Added and Retired",
     "title": "Coal-fired power capacity additions and retirements by year",
     "subtitle": "Operating and Retired Coal Plants", "columns": ["Country", "Year", "Added", "Retired", "Net change"],
     "headers": ["Country/Region", "Year", "Added", "Retired", "Net change"]},
    {"suffix": "status_over_time", "sheet": "Status over Time", "title": "Coal-fired power capacity by status and year",
     "subtitle": "Operating, Retired, and Proposed Coal Plants", "columns": ["Country", "Year", *STATUS_FIELDS],
     "headers": ["Country/Region", "Year", *STATUS_FIELDS]},
    {"suffix": "age_type", "sheet": "Age and Technology",
     "title": "Operating coal-fired power capacity by age and technology", "subtitle": "Operating Coal Plants",
     "columns": ["Country", "Age group", *TECHNOLOGY_FIELDS], "headers": ["Country/Region", "Age group", *TECHNOLOGY_FIELDS]},
]


def release_settings(period: str) -> dict:
    """'H1 2026' -> July 2026 release; 'H2 2026' -> January 2027 release."""
    m = re.fullmatch(r"(H[12]) (\d{4})", str(period).strip())
    if not m:
        raise ValueError(f"Release period must look like 'H1 2026', not {period!r}.")
    half, year = m.group(1), int(m.group(2))
    month, label_year = ("July", year) if half == "H1" else ("January", year + 1)
    return {
        "half": half, "year": year, "month": month,
        "slug": f"{half.lower()}_{year}",
        "latest_label": f"{half} {year}" if half == "H1" else str(year),
        # The notebook labelled the release with the data year ("January 2026" for H2 2026 data
        # would be wrong); GEM names H2 data after the following January.
        "release_label": f"{month} {label_year}",
    }


def places_from_regions(units: pd.DataFrame, column: str = "Regions", sep: str = ", ") -> pd.Series:
    """The notebook's rule for the internal dashboard sheet: every listed place except the excluded ones."""
    excluded = {"", "No", "ROTW"} | EXCLUDED_COUNTRIES_OR_REGIONS
    def parse(value):
        if not isinstance(value, str):
            return []
        names = [re.sub(r"\s+Country$", "", part.strip()) for part in value.split(sep)]
        return [name for name in names if name and name not in excluded]
    return units[column].map(parse)


def places_from_geographies(units: pd.DataFrame, column: str = "Regions", sep: str = " | ",
                            groups=PUBLIC_GROUPS) -> pd.Series:
    """The explorer's geographies: each unit's country/area plus the public dashboard's groups."""
    country = units["Country/Area"].astype(str).str.replace(r"\s+Country$", "", regex=True).str.strip()
    def parse(name, value):
        listed = set(part.strip() for part in value.split(sep)) if isinstance(value, str) else set()
        return [name] + [group for group in groups if group in listed]
    return pd.Series([parse(n, v) for n, v in zip(country, units[column])], index=units.index)


def _complete_grid(frame, countries, years, value_columns):
    grid = pd.MultiIndex.from_product([countries, years], names=["Country", "Year"]).to_frame(index=False)
    result = grid.merge(frame, on=["Country", "Year"], how="left")
    result[value_columns] = result[value_columns].fillna(0)
    return result


def _rounded_ticker_value(value):
    value = float(value)
    absolute = abs(value)
    decimals = 0 if absolute >= 10 else 1 if absolute >= 1 else 2
    return np.round(value, decimals)


def records_as_strings(frame):
    # Dashboard capacity values use GW rounded to three decimal places (1 MW).
    export_frame = frame.copy()
    numeric_columns = export_frame.select_dtypes(include="number").columns
    export_frame[numeric_columns] = export_frame[numeric_columns].round(3)
    return [{column: str(value) for column, value in row.items()} for row in export_frame.to_dict(orient="records")]


def dashboard_json(frame) -> str:
    return json.dumps(records_as_strings(frame), indent=4, ensure_ascii=False) + "\n"


def build_public_dashboard(units: pd.DataFrame, places: pd.Series, period: str) -> dict:
    """The five public datasets. `units` needs the internal dashboard columns (Country/Area,
    Capacity (MW), Status, Start year, Retired year, Combustion technology, Plant age (years) and the
    half-year status columns); `places` lists each unit's places (same index)."""
    settings = release_settings(period)
    year, half, latest_label = settings["year"], settings["half"], settings["latest_label"]

    data = units.rename(columns={"Capacity (MW)": "Capacity"}).copy()
    data["Places"] = places
    required = {"Country/Area", "Capacity", "Status", "Start year", "Retired year", "Combustion technology", "Plant age (years)"}
    missing = sorted(required - set(data.columns))
    if missing:
        raise ValueError(f"Units are missing required columns: {missing}")
    data["Capacity"] = pd.to_numeric(data["Capacity"], errors="coerce") / 1000
    for column in ["Start year", "Retired year", "Plant age (years)"]:
        data[column] = pd.to_numeric(data[column], errors="coerce")
    status_columns = [f"H2 {y}" for y in range(2015, year)] + [f"{half} {year}"]
    missing_status = sorted(set(status_columns) - set(data.columns))
    if missing_status:
        raise ValueError(f"Units are missing status-history columns: {missing_status}")
    text_columns = ["Status", "Combustion technology", *status_columns]
    data[text_columns] = data[text_columns].astype("object")
    # Treat mothballed capacity as operating in both current and historical status columns.
    data[text_columns] = data[text_columns].replace("mothballed", "operating")

    df = data.explode("Places").rename(columns={"Places": "Country"})
    df = df[df["Country"].notna() & df["Country"].astype(str).ne("")].copy()
    countries = sorted(pd.unique(df["Country"]), key=str.casefold)
    years = list(range(2000, year + 1))

    # Added, retired, and net change.
    added = (df[df["Status"].isin(["operating", "retired"])]
             .dropna(subset=["Start year"]).assign(Year=lambda x: x["Start year"].astype(int))
             .query("2000 <= Year <= @year").groupby(["Country", "Year"], as_index=False)["Capacity"].sum()
             .rename(columns={"Capacity": "Added"}))
    retired = (df[df["Status"].eq("retired")].dropna(subset=["Retired year"])
               .assign(Year=lambda x: x["Retired year"].astype(int))
               .query("2000 <= Year <= @year").groupby(["Country", "Year"], as_index=False)["Capacity"].sum()
               .assign(Capacity=lambda x: -x["Capacity"]).rename(columns={"Capacity": "Retired"}))
    added_retired = added.merge(retired, on=["Country", "Year"], how="outer").fillna(0)
    added_retired["Net change"] = added_retired["Added"] + added_retired["Retired"]
    added_retired = _complete_grid(added_retired, countries, years, ["Added", "Retired", "Net change"])

    # Capacity by status since 2015 (H2 snapshots plus the current release).
    status_long = df.melt(id_vars=["Country", "Capacity"], value_vars=status_columns, var_name="Year", value_name="Status history")
    status_long["Year"] = status_long["Year"].str.extract(r"(\d{4})", expand=False).astype(int)
    status_long["Status history"] = status_long["Status history"].str.capitalize()
    status = status_long.pivot_table(values="Capacity", index=["Country", "Year"], columns="Status history", aggfunc="sum", fill_value=0).reset_index()
    status.columns.name = None
    for column in STATUS_FIELDS:
        if column not in status.columns:
            status[column] = 0.0
    status["Retired"] *= -1
    status = _complete_grid(status[["Country", "Year", *STATUS_FIELDS]], countries, range(2015, year + 1), STATUS_FIELDS)

    # Operating capacity by age and combustion technology.
    operating = df[df["Status"].eq("operating")].copy()
    operating["Combustion technology"] = (operating["Combustion technology"].str.replace("/CCS", "", regex=False)
        .replace({"subcritical": "Subcritical", "supercritical": "Supercritical", "ultra-supercritical": "Ultra-supercritical", "unknown": "Unknown", "CFB": "Subcritical"}))
    operating["Age group"] = pd.cut(operating["Plant age (years)"], bins=[0, 10, 20, 30, 40, 50, np.inf], labels=AGE_LABELS, right=False)
    age_type = operating.pivot_table(values="Capacity", index=["Country", "Age group"], columns="Combustion technology", aggfunc="sum", fill_value=0, observed=False).reset_index()
    age_type.columns.name = None
    for column in TECHNOLOGY_FIELDS:
        if column not in age_type.columns:
            age_type[column] = 0.0
    age_grid = pd.MultiIndex.from_product([countries, AGE_LABELS], names=["Country", "Age group"]).to_frame(index=False)
    age_type["Age group"] = age_type["Age group"].astype(str)
    age_type = age_grid.merge(age_type[["Country", "Age group", *TECHNOLOGY_FIELDS]], on=["Country", "Age group"], how="left").fillna(0)
    age_rank = {label: rank for rank, label in enumerate(reversed(AGE_LABELS))}
    age_type["Age rank"] = age_type["Age group"].map(age_rank)
    age_type["Country sort"] = age_type["Country"].str.casefold()
    age_type = age_type.sort_values(["Country sort", "Age rank"], ascending=[False, True]).drop(columns=["Country sort", "Age rank"]).reset_index(drop=True)

    # Cumulative operating capacity: reconstructed for 2000-2014, status snapshots thereafter.
    df["Start year"] = df["Start year"].where(~(df["Status"].isin(["operating", "retired"]) & df["Start year"].isna()), 1999)
    pre_2001 = df[df["Status"].isin(["operating", "retired"]) & (df["Start year"] < 2001) & (df["Retired year"] != 2000)]
    base_2000 = pre_2001.groupby("Country")["Capacity"].sum().reindex(countries, fill_value=0)
    cumulative = added_retired[["Country", "Year", "Net change"]].copy()
    cumulative["Annual change"] = cumulative["Net change"]
    cumulative.loc[cumulative["Year"].eq(2000), "Annual change"] = cumulative.loc[cumulative["Year"].eq(2000), "Country"].map(base_2000)
    cumulative["Capacity"] = cumulative.groupby("Country")["Annual change"].cumsum()
    cumulative = cumulative[cumulative["Year"] < 2015][["Country", "Year", "Capacity"]]
    recent_cumulative = status[["Country", "Year", "Operating"]].rename(columns={"Operating": "Capacity"})
    cumulative = pd.concat([cumulative, recent_cumulative], ignore_index=True)
    cumulative["Country sort"] = cumulative["Country"].str.casefold()
    cumulative = cumulative.sort_values(["Country sort", "Year"]).drop(columns="Country sort").reset_index(drop=True)

    # Ticker values and display strings.
    operating_total = operating.groupby("Country")["Capacity"].sum()
    development_total = df[df["Status"].isin(["announced", "pre-permit", "permitted", "construction"])].groupby("Country")["Capacity"].sum()
    capacity_2015 = cumulative[cumulative["Year"].eq(2015)].set_index("Country")["Capacity"]
    ticker = pd.DataFrame({"Country": countries})
    ticker["operating"] = ticker["Country"].map(operating_total).fillna(0)
    ticker["under_development"] = ticker["Country"].map(development_total).fillna(0)
    ticker["change"] = ticker["operating"] - ticker["Country"].map(capacity_2015).fillna(0)
    ticker = ticker.sort_values("Country", key=lambda column: column.str.casefold()).reset_index(drop=True)
    ticker_rows, headline_rows = [], []
    for row in ticker.itertuples(index=False):
        operating_value = _rounded_ticker_value(row.operating)
        development_value = _rounded_ticker_value(row.under_development)
        change_value = _rounded_ticker_value(row.change)
        change_symbol = "+" if change_value > 0 else ""
        change_color = "#CA4A50" if change_value > 0 else "#099ED8" if change_value < 0 else "#4A57A8"
        ticker_rows.append({
            "Country": row.Country,
            "summary_1": f"<span>{{{{{operating_value}}}}} GW</span><br>operating coal<br>power capacity",
            "summary_1_color": "#7F142A",
            "summary_2": f"<span>{change_symbol}{{{{{change_value}}}}} GW</span><br>operating coal power <br>capacity from 2015",
            "summary_2_color": change_color,
            "summary_3": f"<span>{{{{{development_value}}}}} GW</span><br>coal power capacity<br> under development",
            "summary_3_color": "#FE4F2D",
        })
        headline_rows.append({"Country": row.Country, "Operating": float(operating_value),
                              "Change since 2015": float(change_value), "Under development": float(development_value)})
    ticker_output = pd.DataFrame(ticker_rows)

    # Use the release label expected by the dashboard for the latest year.
    for frame in [added_retired, status, cumulative]:
        frame["Year"] = frame["Year"].astype(str).replace(str(year), latest_label)

    frames = {
        "cumulative": cumulative,
        "added_retired_net_change": added_retired,
        "status_over_time": status,
        "age_type": age_type,
        "data_ticker": ticker_output,
    }
    return {
        "settings": settings,
        "countries": countries,
        "frames": frames,
        "headline": pd.DataFrame(headline_rows),
        "json": {suffix: dashboard_json(frame) for suffix, frame in frames.items()},
        "file_names": {suffix: f"public/assets/data/gcpt_{settings['slug']}_{suffix}.json" for suffix in frames},
    }


# Country summaries in text-config.json.
def _capacity_summary_subject(country):
    group_subjects = {
        "Global": "Global operating coal power capacity",
        "BRICS": "Operating coal power capacity in BRICS countries/areas",
        "G7": "Operating coal power capacity in the Group of Seven major industrial countries (G7)",
        "G20": "Operating coal power capacity in the Group of Twenty (G20)",
        "OECD": "Operating coal power capacity in countries in the Organisation for Economic Co-operation and Development (OECD)",
    }
    return group_subjects.get(country, f"Operating coal power capacity in {country}")


def _entity_summary_subject(country):
    subjects_with_articles = {
        "Netherlands": "The Netherlands", "Philippines": "The Philippines",
        "United Arab Emirates": "The United Arab Emirates", "United Kingdom": "The United Kingdom",
        "United States": "The United States",
    }
    return subjects_with_articles.get(country, country)


def operating_summary(country, capacity_2015, capacity_current):
    paris_phrase = "since the Paris Climate Agreement of 2015."
    had_capacity = not np.isclose(capacity_2015, 0)
    has_capacity = not np.isclose(capacity_current, 0)
    if not had_capacity and not has_capacity:
        return None
    if had_capacity and not has_capacity:
        return f"{_entity_summary_subject(country)} has phased out coal power {paris_phrase}"
    if not had_capacity and has_capacity:
        return f"{_entity_summary_subject(country)} has added operating coal power capacity {paris_phrase}"
    percent_change = ((capacity_current / capacity_2015) - 1) * 100
    rounded_percent = int(np.floor(abs(percent_change) + 0.5))
    subject = _capacity_summary_subject(country)
    if rounded_percent == 0:
        return f"{subject} has remained broadly unchanged {paris_phrase}"
    direction = "increased" if percent_change > 0 else "fallen"
    return f"{subject} has {direction} {rounded_percent}% {paris_phrase}"


def _menu_key(name):
    """Alphabetical order ignoring accents, so Réunion sits between Puerto Rico and Romania."""
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", str(name)) if not unicodedata.combining(c)).casefold()


def update_configs(result: dict, chart_config_text: str, page_config_text: str, text_config_text: str) -> dict:
    """The notebook's config updates, applied to the repo's current files. Returns the new texts and
    what changed, and lists dropdown problems instead of stopping (the PM reviews them)."""
    settings = result["settings"]
    slug = settings["slug"]
    chart_config = json.loads(chart_config_text)
    updated = set()
    for chart in chart_config.values():
        current_dataset = chart.get("dataset", "")
        for suffix in CHART_SUFFIXES:
            if current_dataset.endswith(f"_{suffix}"):
                chart["dataset"] = f"gcpt_{slug}_{suffix}"
                updated.add(suffix)
                break
    missing = set(CHART_SUFFIXES) - updated
    if missing:
        raise ValueError(f"Could not find chart config entries for: {sorted(missing)}")

    page_config = json.loads(page_config_text)
    if "ticker_data" not in page_config:
        raise ValueError("page-config.json has no ticker_data setting.")
    page_config["ticker_data"] = f"gcpt_{slug}_data_ticker"

    updated_source, replacements = re.subn(
        r"last updated in [A-Za-z]+ \d{4}", f"last updated in {settings['release_label']}",
        text_config_text, count=1, flags=re.IGNORECASE)
    if replacements != 1:
        raise ValueError("Could not find exactly one 'last updated in Month Year' phrase in text-config.json.")
    text_config = json.loads(updated_source)
    previous = {entry["Country"]: entry.get("overall_summary") for entry in json.loads(text_config_text)["dropdown"]}
    status = result["frames"]["status_over_time"]
    operating_lookup = status.set_index(["Country", "Year"])["Operating"]
    available = set(status["Country"])
    summaries, no_data = [], []
    # Every place with data belongs in the place menu. Add any that are missing (a new country/area,
    # or one that was never added by hand), keeping the menu's order: groups first, then
    # countries/areas A to Z. Their summaries are written below like everyone else's.
    listed = {entry["Country"] for entry in text_config["dropdown"]}
    added = sorted(set(result["countries"]) - listed, key=_menu_key)
    # Missing aggregate groups retain the standard group order at the top. Countries and areas
    # follow in accent-insensitive alphabetical order.
    added_groups = [name for name in PUBLIC_GROUPS if name in added]
    added_places = [name for name in added if name not in PUBLIC_GROUPS]
    for name in added_groups + added_places:
        entry = {"Country": name, "overall_summary": ""}
        menu = text_config["dropdown"]
        if name in PUBLIC_GROUPS:
            rank = PUBLIC_GROUPS.index(name)
            position = next((i for i, e in enumerate(menu)
                             if e["Country"] not in PUBLIC_GROUPS or PUBLIC_GROUPS.index(e["Country"]) > rank), len(menu))
        else:
            position = next((i for i, e in enumerate(menu)
                             if e["Country"] not in PUBLIC_GROUPS and _menu_key(e["Country"]) > _menu_key(name)), len(menu))
        menu.insert(position, entry)
    for entry in text_config["dropdown"]:
        country = entry["Country"]
        if country not in available:
            no_data.append(country)
            continue
        capacity_2015 = float(operating_lookup.get((country, "2015"), 0))
        capacity_current = float(operating_lookup.get((country, settings["latest_label"]), 0))
        summary = operating_summary(country, capacity_2015, capacity_current)
        if summary is not None:
            entry["overall_summary"] = summary
        summaries.append({"country": country, "before": previous.get(country) or "", "after": entry.get("overall_summary") or "",
                          "added": country in added,
                          "operating_2015": round(capacity_2015, 3), "operating_now": round(capacity_current, 3)})
    return {
        "files": {
            "public/assets/chart-config.json": json.dumps(chart_config, indent=4, ensure_ascii=False) + "\n",
            "public/assets/page-config.json": json.dumps(page_config, indent=4, ensure_ascii=False) + "\n",
            "public/assets/text-config.json": json.dumps(text_config, indent=2, ensure_ascii=False) + "\n",
        },
        "summaries": summaries,
        "dropdown_without_data": no_data,
        "added_to_dropdown": added,
    }


# Download spreadsheets (the notebook's export_gcpt_dashboard_spreadsheet.mjs, in openpyxl).
def _style_sheet(ws, title, subtitle, headers, rows, release_label, numeric, widths, headline=False):
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    font = "Plus Jakarta Sans"
    last = get_column_letter(len(headers))
    title_last = get_column_letter(max(len(headers), 7))
    for r in range(1, 8):
        ws.merge_cells(f"A{r}:{title_last}{r}")
    ws["A1"] = title
    ws["A1"].font = Font(name=font, bold=True, size=18, color="FF000000")
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.row_dimensions[1].height = 32
    ws["A2"] = subtitle
    ws["A2"].font = Font(name=font, bold=True, size=12, color="FF000000")
    ws["A2"].alignment = Alignment(horizontal="center", vertical="bottom")
    ws["A3"] = f"Global Coal Plant Tracker, Global Energy Monitor: {TRACKER_URL}"
    ws["A4"] = f"This data is based on the Global Coal Plant Tracker, updated {release_label}. Download: {DOWNLOAD_URL}"
    grey = Side(style="thin", color="FFD9D9D9")
    for ref in ("A3", "A4"):
        ws[ref].font = Font(name=font, size=12, color="FFFE4F2D")
        ws[ref].alignment = Alignment(horizontal="center", vertical="bottom", wrap_text=True)
    ws["A4"].fill = PatternFill("solid", fgColor="FFFFFFFF")
    for r in (3, 4):
        for c in range(1, max(len(headers), 7) + 1):
            cell = ws.cell(r, c)
            cell.border = Border(top=grey, bottom=grey, left=grey if c == 1 else None,
                                 right=grey if c == max(len(headers), 7) else None)
    ws.row_dimensions[4].height = 34
    ws["A6"] = "Unit of Measurement: Gigawatts (GW)"
    ws["A6"].font = Font(name=font, size=8, color="FF000000")
    ws["A6"].alignment = Alignment(horizontal="left", vertical="bottom")
    black = Side(style="thin", color="FF000000")
    for c, header in enumerate(headers, 1):
        cell = ws.cell(8, c, header)
        cell.font = Font(name=font, bold=True, size=8, color="FFF2F2EB")
        cell.fill = PatternFill("solid", fgColor="FF004A63")
        cell.alignment = Alignment(vertical="bottom", wrap_text=True)
        cell.border = Border(top=black, bottom=black, left=black, right=black)
    ws.row_dimensions[8].height = 28
    body = Font(name=font, size=8, color="FF000000")
    first_fill = PatternFill("solid", fgColor="FFF2F2EB")
    first_border = Border(top=grey, bottom=grey, left=grey, right=grey)
    for r, values in enumerate(rows, 9):
        for c, value in enumerate(values, 1):
            cell = ws.cell(r, c, value)
            cell.font = body
            if c == 1:
                cell.fill = first_fill
                cell.border = first_border
                if not headline:
                    cell.alignment = Alignment(wrap_text=True, vertical="bottom")
            elif numeric[c - 1]:
                cell.number_format = "#,##0.0##"
                if not headline:
                    cell.alignment = Alignment(horizontal="right", vertical="bottom")
    for c, width in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(c)].width = width
    ws.freeze_panes = "A9"


def _download_rows(frame, spec):
    text = {"Country", "Year", "Age group"}
    rows = []
    for record in records_as_strings(frame[spec["columns"]]):
        rows.append([record[c] if c in text else float(record[c]) for c in spec["columns"]])
    return rows


def _add_download_sheet(wb, result, spec, name, countries_a_to_z=False):
    ws = wb.create_sheet(name)
    numeric = [c not in {"Country", "Year", "Age group"} for c in spec["columns"]]
    widths = [24, 18 if spec["columns"][1] == "Age group" else 13] + [max(15, len(h) + 2) for h in spec["headers"][2:]]
    frame = result["frames"][spec["suffix"]]
    if countries_a_to_z and spec["suffix"] == "age_type":
        # The dashboard's age chart lists countries Z to A; the download file reads A to Z.
        frame = frame.assign(_c=frame["Country"].str.casefold(), _i=range(len(frame))).sort_values(["_c", "_i"]).drop(columns=["_c", "_i"])
    _style_sheet(ws, spec["title"], spec["subtitle"], spec["headers"], _download_rows(frame, spec),
                 result["settings"]["release_label"], numeric, widths)


def download_workbook(result: dict, suffix: str) -> bytes:
    """One chart's download file (a single sheet, as linked from the Flourish chart)."""
    from openpyxl import Workbook
    spec = next(s for s in DOWNLOAD_SPECS if s["suffix"] == suffix)
    wb = Workbook()
    wb.remove(wb.active)
    _add_download_sheet(wb, result, spec, spec["sheet"], countries_a_to_z=True)
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def repo_workbook(result: dict) -> bytes:
    """public/assets/data/gcpt_<slug>_dashboard_data.xlsx: every chart's tab plus Headline Data."""
    from openpyxl import Workbook
    wb = Workbook()
    wb.remove(wb.active)
    for spec in DOWNLOAD_SPECS:
        _add_download_sheet(wb, result, spec, spec["sheet"])
    ws = wb.create_sheet("Headline Data")
    headline = result["headline"]
    rows = [[r.Country, r.Operating, r._2, r._3] for r in headline.itertuples(index=False)]
    _style_sheet(ws, "Headline coal-fired power capacity data", "Operating and Proposed Coal Plants",
                 ["Country/Region", "Operating", "Change in operating capacity since 2015", "Under development"],
                 rows, result["settings"]["release_label"], [False, True, True, True], [24, 18, 42, 24], headline=True)
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def repo_files(result: dict, configs: dict) -> dict:
    """Every file the pull request writes (path -> text or bytes)."""
    files = {result["file_names"][suffix]: text for suffix, text in result["json"].items()}
    files.update(configs["files"])
    files[f"public/assets/data/gcpt_{result['settings']['slug']}_dashboard_data.xlsx"] = repo_workbook(result)
    return files


# Checks against the explorer (the internal dashboard built from the same units).
STATUS_TO_EXPLORER = {
    "Operating": "Operating + Mothballed", "Construction": "construction", "Permitted": "permitted",
    "Pre-permit": "pre-permit", "Announced": "announced", "Shelved": "shelved", "Cancelled": "cancelled",
    "Retired": "retired",
}
TOLERANCE_GW = 0.0005  # half a megawatt


def _compare(name, rows, note, expected_note=""):
    """rows: (place, year, column, public, explorer) in GW."""
    diffs = [{"place": p, "year": str(y), "column": c, "public": round(float(a), 3), "explorer": round(float(b), 3)}
             for p, y, c, a, b in rows if abs(float(a) - float(b)) > TOLERANCE_GW]
    diffs.sort(key=lambda d: -abs(d["public"] - d["explorer"]))
    status = "Matches" if not diffs else ("Expected differences" if expected_note else "Differs")
    return {"name": name, "compared": len(rows), "differing": len(diffs), "status": status,
            "note": note + (" " + expected_note if diffs and expected_note else ""),
            "places": len({d["place"] for d in diffs}), "diffs": diffs[:200]}


def check_against_explorer(result: dict, agg: pd.DataFrame, latest_period: str) -> list:
    settings = result["settings"]
    year, label = settings["year"], settings["latest_label"]
    a = agg[(agg["plant_type"].astype(str) == "All") & (agg["metric"].astype(str) == "capacity_mw")]
    a = a.assign(period=a["period"].astype(str), value=pd.to_numeric(a["value"], errors="coerce") / 1000)
    lookup = a.set_index(["analysis", "geography", "period", "category"])["value"]
    lookup = lookup[~lookup.index.duplicated()]
    get = lambda analysis, place, period, category: float(lookup.get((analysis, place, period, category), 0.0))
    places = result["countries"]
    checks = []

    status = result["frames"]["status_over_time"]
    rows = []
    for record in status.to_dict(orient="records"):
        period = latest_period if record["Year"] == label else f"H2 {record['Year']}"
        for column, category in STATUS_TO_EXPLORER.items():
            public = record[column]
            explorer = get("status", record["Country"], period, category)
            rows.append((record["Country"], record["Year"], column, -public if column == "Retired" else public, explorer))
    checks.append(_compare("Capacity by status, 2015 onward", rows,
                           "Status over time chart: each year's H2 status (the latest release for the current year) against Status over time in this dashboard. Operating includes mothballed."))

    added = result["frames"]["added_retired_net_change"]
    rows = []
    for record in added.to_dict(orient="records"):
        y = str(year) if record["Year"] == label else record["Year"]
        rows.append((record["Country"], record["Year"], "Added", record["Added"], get("year_event", record["Country"], y, "Start year")))
        rows.append((record["Country"], record["Year"], "Retired", -record["Retired"], get("year_event", record["Country"], y, "Retired year")))
    checks.append(_compare("Added and retired by year", rows,
                           "Added counts operating, mothballed and retired units by start year; retired counts units by retired year, against Additions and retirements in this dashboard.",
                           "This dashboard counts a retired year for any status, the public dashboard only for retired units."))

    cumulative = result["frames"]["cumulative"]
    rows = [(r["Country"], r["Year"], "Operating", r["Capacity"], get("running", r["Country"], str(r["Year"]), "Operating + Mothballed"))
            for r in cumulative.to_dict(orient="records") if str(r["Year"]).isdigit() and int(r["Year"]) < 2015]
    checks.append(_compare("Operating capacity, 2000–2014", rows,
                           "Cumulative chart before the status history, rebuilt from start and retired years, against Operating capacity in this dashboard.",
                           "The public notebook's 2000 starting point also counts units retired before 2000 (and units retiring in 2000 are dropped), so its early years can sit above this dashboard's."))

    exact = status[status["Year"] == label].set_index("Country")
    base = status[status["Year"] == "2015"].set_index("Country")
    rows = []
    for place in places:
        operating_now = get("status", place, latest_period, "Operating + Mothballed")
        rows.append((place, label, "Operating", exact.loc[place, "Operating"], operating_now))
        rows.append((place, label, "Under development",
                     sum(exact.loc[place, c] for c in ["Construction", "Permitted", "Pre-permit", "Announced"]),
                     get("status", place, latest_period, "Active pipeline")))
        rows.append((place, label, "Change since 2015", exact.loc[place, "Operating"] - base.loc[place, "Operating"],
                     operating_now - get("status", place, "H2 2015", "Operating + Mothballed")))
    checks.append(_compare("Headline numbers", rows,
                           "The three numbers above the charts (before rounding for display) against this dashboard's operating capacity and active pipeline."))

    age = result["frames"]["age_type"]
    totals = age.groupby("Country")[TECHNOLOGY_FIELDS].sum().sum(axis=1)
    rows = [(place, label, "Operating, all ages", totals.get(place, 0.0), get("status", place, latest_period, "Operating + Mothballed")) for place in places]
    checks.append(_compare("Age and technology total", rows,
                           "The age and technology chart adds up to operating capacity.",
                           "Operating units without a plant age are left out of this chart."))
    return checks


def compare_with_live(result: dict, live_status: list) -> dict:
    """What changes on the public dashboard: the release now online (its status-over-time data)
    against this build, for the headline numbers."""
    label = result["settings"]["latest_label"]
    new = result["frames"]["status_over_time"]
    if not live_status:
        return {"available": False}
    live = pd.DataFrame(live_status)
    years = list(dict.fromkeys(live["Year"]))
    live_label = years[-1] if years else ""
    numeric = STATUS_FIELDS
    live[numeric] = live[numeric].apply(pd.to_numeric, errors="coerce").fillna(0)

    def headline(frame, latest):
        now = frame[frame["Year"] == latest].set_index("Country")
        base = frame[frame["Year"] == "2015"].set_index("Country")
        out = pd.DataFrame({
            "operating": now["Operating"],
            "development": now[["Construction", "Permitted", "Pre-permit", "Announced"]].sum(axis=1),
        })
        out["change"] = out["operating"] - base["Operating"].reindex(out.index).fillna(0)
        return out

    before, after = headline(live, live_label), headline(new, label)
    places = sorted(set(before.index) | set(after.index), key=str.casefold)
    rows = []
    for place in places:
        b = before.loc[place] if place in before.index else None
        n = after.loc[place] if place in after.index else None
        row = {"place": place, "status": "new" if b is None else "removed" if n is None else ""}
        for key in ["operating", "development", "change"]:
            row[key + "_live"] = None if b is None else round(float(b[key]), 3)
            row[key + "_new"] = None if n is None else round(float(n[key]), 3)
        rows.append(row)
    return {"available": True, "live_label": live_label, "new_label": label, "live_years": years,
            "rows": rows, "added": [r["place"] for r in rows if r["status"] == "new"],
            "removed": [r["place"] for r in rows if r["status"] == "removed"]}


def bundle(result: dict, configs: dict | None) -> dict:
    """Everything step 4 hands over: the repo files (pull request) and the four download files."""
    downloads = {spec["suffix"]: download_workbook(result, spec["suffix"]) for spec in DOWNLOAD_SPECS}
    files = repo_files(result, configs) if configs else {}
    return {"files": files, "downloads": downloads}


def zip_bundle(result: dict, configs: dict | None) -> bytes:
    import zipfile
    b = bundle(result, configs)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for path, content in b["files"].items():
            z.writestr(f"GCPT-dashboard-v2/{path}", content)
        for suffix, content in b["downloads"].items():
            spec = next(s for s in DOWNLOAD_SPECS if s["suffix"] == suffix)
            z.writestr(f"download files/{spec['title']}.xlsx", content)
    return out.getvalue()
