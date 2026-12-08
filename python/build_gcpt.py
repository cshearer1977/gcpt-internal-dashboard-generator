"""Build the enriched GCPT workbook used by the internal dashboard.

Network access stays outside this module. The browser supplies the raw GCPT export,
Ember's yearly-generation response, and the commitments table fetched by Apps Script.
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

import numpy as np
import pandas as pd


GLOBAL_AVERAGE = 0.55
AVERAGE_LIFETIME = 35
MISSING_AGE = 30

COUNTRY_ALIASES = {
    "Global": "WLD", "Bosnia and Herzegovina": "BIH", "Bolivia": "BOL",
    "Brunei": "BRN", "Czech Republic": "CZE", "Côte d'Ivoire": "CIV",
    "DR Congo": "COD", "Dominican Republic": "DOM", "EU27": "EUU",
    "Hong Kong": "HKG", "Iran": "IRN", "Laos": "LAO", "North Korea": "PRK",
    "Niger": "NER", "Philippines": "PHL", "Puerto Rico": "PRI", "Russia": "RUS",
    "Réunion": "REU", "Sudan": "SDN", "Syria": "SYR", "Tanzania": "TZA",
    "Taiwan": "TWN", "Türkiye": "TUR", "UK": "GBR", "United States": "USA",
    "Venezuela": "VEN", "Vietnam": "VNM",
}

EMISSION_FACTOR = {
    "lignite": 101000, "subbituminous": 96100, "bituminous": 94600,
    "anthracite": 98300, "waste coal": 94600, "unknown": 96100,
    "lignite with CCS": 10100, "subbituminous with CCS": 9610,
    "bituminous with CCS": 9460, "unknown with CCS": 9460,
    "subbituminous, bituminous": 95300, "bituminous, subbituminous": 95300,
}

HEAT_RATE = {
    "subcritical": 8702, "supercritical": 8409, "ultra-supercritical": 8272,
    "IGCC": 7528, "unknown": 8605, "IGCC/CCS": 10505,
    "ultra-supercritical/CCS": 12534, "supercritical/CCS": 12534,
    "subcritical/CCS": 13724, "unknown/CCS": 12534,
}


def read_table(path: str) -> pd.DataFrame:
    if Path(path).suffix.lower() == ".csv":
        return pd.read_csv(path)
    book = pd.ExcelFile(path)
    return pd.read_excel(path, sheet_name="Units" if "Units" in book.sheet_names else book.sheet_names[0])


def normalized(value):
    if pd.isna(value):
        return None
    value = unicodedata.normalize("NFKD", str(value)).encode("ascii", "ignore").decode("ascii")
    value = re.sub(r"\(.*?\)", " ", value)
    value = re.sub(r"[^a-z0-9]+", " ", value.lower().replace("&", " and "))
    return " ".join(value.split())


def build(source: str, ember_path: str, commitments_path: str, year: int, output: str, qa_path: str,
          release: str = "", accessed: str = "", status_changes_path: str = "", planned_path: str = ""):
    year = int(year)
    df = read_table(source)
    required = {"Country/Area", "Capacity (MW)", "Status", "Combustion technology", "Coal type"}
    missing = sorted(required - set(df.columns))
    if missing:
        raise ValueError("Raw GCPT is missing required columns: " + ", ".join(missing))

    ember_payload = json.loads(Path(ember_path).read_text())
    ember = pd.DataFrame(ember_payload.get("data", ember_payload) if isinstance(ember_payload, dict) else ember_payload)
    ember = ember.rename(columns={
        "entity": "Area", "entity_code": "ISO 3 code", "date": "Year",
        "series": "Variable", "generation_twh": "Value",
    })
    for column in ["Area", "ISO 3 code", "Year", "Variable", "Value"]:
        if column not in ember:
            raise ValueError(f"Ember response is missing {column}.")

    df = df.rename(columns={"Country/Area": "Country"})
    df["Status"] = df["Status"].replace({
        "cancelled - inferred 4 y": "cancelled",
        "shelved - inferred 2 y": "shelved", "shelved - inferred 4 y": "shelved",
    })
    df["Combustion technology"] = df["Combustion technology"].replace("CFB", "subcritical")

    exact = dict(zip(ember["Area"], ember["ISO 3 code"]))
    fuzzy = {normalized(a): code for a, code in exact.items()}
    alias = {normalized(a): code for a, code in COUNTRY_ALIASES.items()}
    df["Country ISO 3"] = df["Country"].map(exact)
    df["Country ISO 3"] = df["Country ISO 3"].fillna(df["Country"].map(lambda x: fuzzy.get(normalized(x))))
    df["Country ISO 3"] = df["Country ISO 3"].fillna(df["Country"].map(lambda x: alias.get(normalized(x))))
    unresolved = sorted(df.loc[df["Country ISO 3"].isna(), "Country"].dropna().astype(str).unique())
    if unresolved:
        raise ValueError("Missing ISO 3 codes for: " + ", ".join(unresolved))
    df["Country ISO 3"] = df["Country ISO 3"].astype(str).str.upper()
    iso = df.pop("Country ISO 3")
    df.insert(df.columns.get_loc("Country") + 1, "Country ISO 3", iso)

    # Capture source-data QA before filling safe calculation defaults. These findings are
    # informational: they are retained in the workbook without stopping the build.
    issues = []
    def flag(mask, label):
        for idx in df.index[pd.Series(mask, index=df.index).fillna(False)]:
            issues.append({
                "row": int(idx) + 2,
                "unit_id": str(df.at[idx, "GEM unit/phase ID"]),
                "issue": label,
            })
    for column in [
        "Country", "Country ISO 3", "Capacity (MW)", "Combustion technology",
        "Coal type", "Latitude", "Longitude", "Location accuracy",
    ]:
        if column in df:
            flag(df[column].isna(), f"Missing {column}")
    raw_capacity = pd.to_numeric(df["Capacity (MW)"], errors="coerce")
    raw_status = df["Status"].astype("string").str.strip().str.lower()
    raw_start = pd.to_numeric(df.get("Start year"), errors="coerce")
    raw_retired = pd.to_numeric(df.get("Retired year"), errors="coerce")
    flag(raw_capacity < 30, "Capacity below 30 MW")
    flag(raw_status.eq("pre-construction"), "Status is pre-construction")
    flag(raw_retired.notna() & ~raw_status.eq("retired"), "Retired year present but status is not retired")
    flag(
        raw_status.isin(["operating", "mothballed", "retired"]) & (raw_start > year),
        f"Start year later than {year} for operating, mothballed, or retired unit",
    )

    capacity = pd.to_numeric(df["Capacity (MW)"], errors="coerce")
    status = df["Status"].astype("string").str.strip().str.lower()
    running = status.isin(["operating", "mothballed"])
    captive = df.get("Captive", pd.Series(index=df.index, dtype=object)).fillna("").astype(str).str.strip().ne("")
    usable = running & ~((df["Country"] == "Indonesia") & captive)
    country_capacity = (df.loc[usable].assign(_capacity=capacity[usable])
                        .groupby(["Country", "Country ISO 3"], as_index=False)["_capacity"].sum())
    ember["Year"] = pd.to_numeric(ember["Year"], errors="coerce")
    coal = ember[ember["Variable"].astype(str).str.casefold().eq("coal")]
    generation = coal.sort_values("Year").groupby("Area", as_index=False).tail(1)
    cf = country_capacity.merge(
        generation[["ISO 3 code", "Value"]],
        left_on="Country ISO 3", right_on="ISO 3 code", how="left",
    )
    cf["Value"] = pd.to_numeric(cf["Value"], errors="coerce")
    maximum = cf["_capacity"] * 8760 / 1e6
    cf["Capacity factor"] = (cf["Value"] / maximum).round(2)
    cf.loc[(cf["_capacity"] > 0) & (cf["Value"].fillna(0) == 0), "Capacity factor"] = GLOBAL_AVERAGE
    cf.loc[cf["Capacity factor"] > 0.72, "Capacity factor"] = GLOBAL_AVERAGE
    cf["Capacity factor"] = cf["Capacity factor"].fillna(0).clip(0, 1)
    proposed_statuses = ["announced", "pre-permit", "permitted", "construction", "shelved"]
    countries_with_proposed = set(df.loc[status.isin(proposed_statuses), "Country"])
    countries_with_running = set(df.loc[status.isin(["operating", "mothballed"]), "Country"])
    countries_with_retired = set(df.loc[status.eq("retired"), "Country"])
    proposed_only = countries_with_proposed - countries_with_running - countries_with_retired
    proposed_rows = df.loc[df["Country"].isin(proposed_only), ["Country", "Country ISO 3"]].drop_duplicates()
    proposed_rows["Capacity factor"] = GLOBAL_AVERAGE
    cf_lookup = pd.concat([
        cf[["Country", "Country ISO 3", "Capacity factor"]], proposed_rows,
    ], ignore_index=True).drop_duplicates(["Country", "Country ISO 3"], keep="first")
    df = df.merge(cf_lookup, on=["Country", "Country ISO 3"], how="left")
    df["Capacity factor"] = df["Capacity factor"].fillna(0)

    tech = df["Combustion technology"].astype("string").str.replace(r"\s*\[.*?\]", "", regex=True).fillna("unknown")
    coal_type = df["Coal type"].astype("string").str.replace(r"\s*\[.*?\]", "", regex=True).fillna("unknown")
    ccs = df.get("CCS", pd.Series(index=df.index, dtype=object)).astype(str).str.casefold().eq("yes")
    tech = tech.mask(ccs, tech + "/CCS")
    coal_type = coal_type.mask(ccs, coal_type + " with CCS")
    unknown_tech = sorted(set(tech.dropna()) - set(HEAT_RATE))
    unknown_coal = sorted(set(coal_type.dropna()) - set(EMISSION_FACTOR))
    if unknown_tech or unknown_coal:
        parts = []
        if unknown_tech: parts.append("combustion technologies: " + ", ".join(unknown_tech))
        if unknown_coal: parts.append("coal types: " + ", ".join(unknown_coal))
        raise ValueError("Unrecognized " + "; ".join(parts))
    df["Combustion technology"], df["Coal type"] = tech, coal_type

    start = pd.to_numeric(df.get("Start year"), errors="coerce")
    retired = pd.to_numeric(df.get("Retired year"), errors="coerce")
    age = pd.Series(0.0, index=df.index)
    age.loc[status.isin(["operating", "mothballed"])] = (year - start).fillna(MISSING_AGE)
    age.loc[status.eq("retired")] = (retired - start).fillna(MISSING_AGE)
    df["Plant age (years)"] = age
    penalty = np.where(capacity < 300, .1, 0) + np.where(capacity < 450, .1, 0)
    penalty += np.where(age > 29, .05, 0) + np.where(age > 19, .1, 0) + np.where(age > 9, 1.1, 1)
    df["Heat rate (Btu per kWh)"] = tech.map(HEAT_RATE) * penalty
    df["Emission factor (kg of CO2 per TJ)"] = coal_type.map(EMISSION_FACTOR)
    df["Emissions intensity (t CO₂/MWh)"] = df["Heat rate (Btu per kWh)"] * df["Emission factor (kg of CO2 per TJ)"] * 1.055056e-9
    df["Annual CO2 (million tonnes / annum)"] = capacity * df["Heat rate (Btu per kWh)"] * df["Emission factor (kg of CO2 per TJ)"] * df["Capacity factor"] * 9.2427e-12
    planned = pd.to_numeric(df.get("Planned retirement"), errors="coerce")
    remaining = pd.Series(np.where(age < AVERAGE_LIFETIME, AVERAGE_LIFETIME - age, 5), index=df.index)
    remaining = remaining.mask(planned > year, planned - year).mask(planned == year, 1).mask(planned < year, 5)
    remaining = remaining.mask(status.eq("retired"), 0)
    df["Remaining plant lifetime (years)"] = remaining
    df["Lifetime CO2 (million tonnes)"] = df["Annual CO2 (million tonnes / annum)"] * remaining
    zero = status.isin(["retired", "cancelled"])
    df.loc[zero, ["Annual CO2 (million tonnes / annum)", "Lifetime CO2 (million tonnes)", "Remaining plant lifetime (years)", "Capacity factor"]] = 0

    df = df.rename(columns={"Country": "Country/Area"})
    commitments = pd.read_csv(commitments_path)[["Country/Area", "Coal phaseout year", "Net zero year"]]
    commitments["Country/Area"] = commitments["Country/Area"].astype(str).str.strip()
    df["Country/Area"] = df["Country/Area"].astype(str).str.strip()
    for column in ["Coal phaseout year", "Net zero year"]:
        commitments[column] = pd.to_numeric(commitments[column], errors="coerce")
    df = df.merge(commitments, on="Country/Area", how="left").rename(columns={
        "Coal phaseout year": "Coal phaseout commitment", "Net zero year": "Net-zero commitment",
    })
    df = df.loc[:, ~df.columns.str.contains("Imputed", case=False)]
    df = df.drop(columns=["Status (detail)", "Research Status", "Last Updated"], errors="ignore")

    # Step 3: the public release workbook (About, Units, Status Changes, Planned Retirements).
    # QA findings go to a separate file and never into the release.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from release_workbook import finalize
    from datetime import date
    about = Path(__file__).resolve().parent.parent / "data" / "gcpt_about.json"
    today = date.today()
    release = release or (f"January {year + 1}" if today.year > year or today.month >= 10 else f"July {year}")
    accessed = accessed or f"{today.day} {today:%B %Y}"
    df = finalize(df, output, str(about), release, accessed, issues, status_changes_path, planned_path)
    Path(qa_path).write_text(json.dumps({"rows": len(df), "release": release, "issues": issues}, ensure_ascii=False, default=str))


if __name__ == "__main__":
    build(*sys.argv[1:])
