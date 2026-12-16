"""GCPT summary tables (step 3), ported from gcpt_summary_data_v8.ipynb.

build_summary_tables() runs the notebook's table code, cell by cell and unchanged except where
noted, on the final GCPT release's Units sheet. Instead of writing to Google Sheets, each table
the notebook would write is returned with its title, spreadsheet URL and tab, so the explorer can
check, preview and download them first; Apps Script then writes them (see apps-script/Code.gs).

Changes from the notebook: cells 95-96 (a superseded India attempt) are left out; file exports are
skipped; the captive tables cast to float before splitting shared captive categories (newer pandas
refuses to put fractions in integer columns, which stopped the China/India/Indonesia tables); the
region tables fill missing subregions by assignment (newer pandas ignores the in-place fillna).
"""
import os
import re
import warnings

import numpy as np
import pandas as pd


def prepare_table(df):
    """The table exactly as update_sheet_strict writes it: Country -> Country/Area, TOTAL in
    capitals in the first column, headers as text without a trailing .0."""
    if "Country" in df.columns:
        df = df.rename(columns={"Country": "Country/Area"})
    df = df.copy()
    first = df.columns[0]
    df[first] = df[first].astype(object)
    total = df[first].astype(str).str.strip().str.casefold().eq("total")
    df.loc[total, first] = "TOTAL"
    headers = [str(c).replace(".0", "") for c in df.columns]
    rows = df.astype(object).where(df.notna(), "").values.tolist()
    return headers, rows


def build_summary_tables(units, tracker_release, current_year, start_planned_retire, end_planned_retire=2040):
    """Returns a list of {title, sheet_url, worksheet_name, worksheet_index, frame}."""
    warnings.filterwarnings("ignore")
    df = units.copy()
    df.rename(columns={"Country/Area": "Country"}, inplace=True)
    tables = []

    def _out(title, sheet_url, frame, release, title_=None, worksheet_index=0, worksheet_name=None):
        tables.append({"title": title, "sheet_url": sheet_url, "worksheet_name": worksheet_name,
                       "worksheet_index": worksheet_index, "frame": frame.copy()})

    # ---- notebook cell 4: Newly Operating Coal Plant Capacity by Country and Year, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Country and Year, 2000-current year (MW)'
    #filter and pivot
    df_oper = df[(df["Status"].isin(["operating", "mothballed", "retired"]) & (df["Start year"] >= 2000))]
    df_oper['Start year'] = df_oper['Start year'].astype(int)
    df1 = pd.pivot_table(
        df_oper, 
        values='Capacity (MW)', 
        index='Country', 
        columns='Start year',
        aggfunc='sum', fill_value=0
    )
    df1.columns = df1.columns.get_level_values(0).rename(None)
    df1.reset_index(inplace=True)

    # ---- notebook cell 5: Newly Operating Coal Plant Capacity by Country and Year, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Country and Year, 2000-current year (MW)'
    #get max start year for operating plants
    #max = df_oper['Start year'].max()
    #max

    #add missing countries/regions

    # From original df, get the unique country/regions.
    all_countries_and_regions = list(df["Country"].unique())

    # From df1, get the country/regions that are in it.
    existing_countries_and_regions = list(df1["Country"].unique())

    # Get the country/regions that are in original but not in df1.
    v2 = list(set(all_countries_and_regions) - set(existing_countries_and_regions))
    missing_countries_and_regions = [country_in_region for country_in_region in all_countries_and_regions if country_in_region not in existing_countries_and_regions]

    # Set min and max years
    min_year = 2000
    max_year = current_year + 1

    years_to_add = list(range(min_year, max_year))

    for country in missing_countries_and_regions:
        idx = df1.shape[0]
        df1.loc[idx, "Country"] = country
        for year in years_to_add: 
            df1.loc[idx, year] = 0

    df1 = df1.sort_values(["Country"])
    df1.reset_index(inplace=True, drop=True)

    #add totals

    total = ["Total"] + list(df1.sum(numeric_only=True))
    china_and_india = ["China and India"] + list(df1[df1["Country"].isin(["China", "India"])].sum(numeric_only=True))
    outside_china_and_india = ["Outside China and India"] + list(df1[~df1["Country"].isin(["China", "India"])].sum(numeric_only=True))
    outside_china = ["Outside China"] + list(df1[df1["Country"] != "China"].sum(numeric_only=True))

    df1.loc[df1.shape[0]] = total
    df1.loc[df1.shape[0]] = china_and_india
    df1.loc[df1.shape[0]] = outside_china_and_india
    df1.loc[df1.shape[0]] = outside_china

    df1['Total'] = df1.sum(numeric_only=True, axis=1)

    # create the output folder if it does not exist
    #os.makedirs("data/output", exist_ok=True)

    # export
    #df1.to_excel('data/output/New by year.xlsx', index=False)

    # ---- notebook cell 6: Newly Operating Coal Plant Capacity by Country and Year, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Country and Year, 2000-current year (MW)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1j35F0WrRJ9dbIJhtRkm8fvPw0Vsf-JV6G95u7gT-DDw/edit?gid=647531100#gid=647531100"

    # be sure to put the correct df
    _out(_title, sheet_url, df1, tracker_release)

    # ---- notebook cell 8: Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)
    _title = 'Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)'
    retired_df = df[df["Status"].isin(["retired"])]
    #retired_df['Retired year'] = retired_df['Retired year'].astype(int)
    retired_df2 = pd.pivot_table(
        retired_df, 
        values='Capacity (MW)', 
        index='Country', 
        columns='Retired year',
        aggfunc='sum', fill_value=0
    )
    retired_df2.columns = retired_df2.columns.get_level_values(0).rename(None)
    retired_df2.reset_index(inplace=True)

    # ---- notebook cell 9: Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)
    _title = 'Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)'
    #add undated

    retired_df['Retired year'] = retired_df['Retired year'].fillna('Undated')
    unknown = retired_df[retired_df["Retired year"] == 'Undated']
    unknown_df = unknown.groupby('Country')['Capacity (MW)'].sum()
    unknown_df.to_frame().reset_index()

    #merge
    df2 = pd.merge(retired_df2, unknown_df, how="left", left_on="Country", right_on="Country").fillna(0)
    df2 = df2.rename(columns={'Capacity (MW)': 'Undated'})
    df2['Undated'] = df2['Undated'].astype(int)

    # ---- notebook cell 10: Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)
    _title = 'Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)'
    # add missing countries

    # From original df, get the unique country/regions.
    all_countries_and_regions = list(df["Country"].unique())

    # From df2, get the country/regions that are in it.
    existing_countries_and_regions = list(df2["Country"].unique())

    # Get the country/regions that are in original but not in df1.
    v2 = list(set(all_countries_and_regions) - set(existing_countries_and_regions))
    missing_countries_and_regions = [country_in_region for country_in_region in all_countries_and_regions if country_in_region not in existing_countries_and_regions]

    # Set min and max years
    min_year = 2000
    max_year = current_year + 1

    years_to_add = list(range(min_year, max_year))

    for country in missing_countries_and_regions:
        idx = df2.shape[0]
        df2.loc[idx, "Country"] = country
        df2.loc[idx, "Undated"] = 0
        for year in years_to_add: 
            df2.loc[idx, year] = 0

    df2 = df2.sort_values(["Country"])
    df2.reset_index(inplace=True, drop=True)


    # add total

    total = ["Total"] + list(df2.sum(numeric_only=True))

    df2.loc[df2.shape[0]] = total

    df2['Total'] = df2.sum(numeric_only=True, axis=1)

    # drop Undated if there aren't any missing values
    if "Undated" in df2.columns and df2["Undated"].sum() == 0:
        df2 = df2.drop(columns=["Undated"])

    #df2.to_excel('data/output/Retired by year.xlsx', index=False)

    # ---- notebook cell 11: Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)
    _title = 'Retired Coal Plant Capacity by Country and Year, 2000-current year (MW)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1t3gO35bzcVI8ekq9318jBUq6nd7UADcut4gY3vjHZMM/edit#gid=1751753356"

    # be sure to put the correct df
    _out(_title, sheet_url, df2, tracker_release)

    # ---- notebook cell 13: Retired Coal Units by Country and Year, 2000-current year
    _title = 'Retired Coal Units by Country and Year, 2000-current year'
    df3 = pd.pivot_table(
        retired_df, 
        values='Capacity (MW)', 
        index='Country', 
        columns='Retired year',
        aggfunc='count', fill_value=0
    )
    df3.columns = df3.columns.get_level_values(0).rename(None)
    df3.reset_index(inplace=True)
    df3.head()

    # ---- notebook cell 14: Retired Coal Units by Country and Year, 2000-current year
    _title = 'Retired Coal Units by Country and Year, 2000-current year'
    # add missing countries

    # From original df, get the unique country/regions.
    all_countries_and_regions = list(df["Country"].unique())

    # From df3, get the country/regions that are in it.
    existing_countries_and_regions = list(df3["Country"].unique())

    # Get the country/regions that are in original but not in df1.
    v2 = list(set(all_countries_and_regions) - set(existing_countries_and_regions))
    missing_countries_and_regions = [country_in_region for country_in_region in all_countries_and_regions if country_in_region not in existing_countries_and_regions]

    # Set min and max years
    min_year = 2000
    max_year = current_year + 1

    years_to_add = list(range(min_year, max_year))

    for country in missing_countries_and_regions:
        idx = df3.shape[0]
        df3.loc[idx, "Country"] = country
        df3.loc[idx, "Undated"] = 0
        for year in years_to_add: 
            df3.loc[idx, year] = 0

    df3 = df3.sort_values(["Country"])
    df3.reset_index(inplace=True, drop=True)
    df3['Undated'] = df3['Undated'].fillna(0)

    # add total

    total = ["Total"] + list(df3.sum(numeric_only=True))

    df3.loc[df3.shape[0]] = total


    df3['Total'] = df3.sum(numeric_only=True, axis=1)

    # drop Undated if there aren't any missing values
    if "Undated" in df3.columns and df3["Undated"].sum() == 0:
        df3 = df3.drop(columns=["Undated"])

    #df3.to_excel('data/output/Retired units by year.xlsx', index=False)

    # ---- notebook cell 15: Retired Coal Units by Country and Year, 2000-current year
    _title = 'Retired Coal Units by Country and Year, 2000-current year'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1j_ZgGsk_YyGzZkMicLn0bi79E7WgPiKe2FDR9C3uzLc/edit#gid=369578541"

    # be sure to put the correct df
    _out(_title, sheet_url, df3, tracker_release)

    # ---- notebook cell 17: Planned Coal Plant Retirement Capacity by Country and Year, current year-2040 (MW)
    _title = 'Planned Coal Plant Retirement Capacity by Country and Year, current year-2040 (MW)'
    #need to fix this so it only goes to 2040
    #filter the data set
    planned_df = df[((df["Planned retirement"] >= start_planned_retire) & (df["Planned retirement"] <= end_planned_retire))]

    #set pivot
    df4 = pd.pivot_table(
        planned_df, 
        values='Capacity (MW)', 
        index='Country', 
        columns='Planned retirement',
        aggfunc='sum', fill_value=0
    )
    df4.columns = df4.columns.get_level_values(0).rename(None)
    df4.reset_index(inplace=True)

    # ---- notebook cell 18: Planned Coal Plant Retirement Capacity by Country and Year, current year-2040 (MW)
    _title = 'Planned Coal Plant Retirement Capacity by Country and Year, current year-2040 (MW)'
    # add missing countries

    # From original df, get the unique country/regions.
    all_countries_and_regions = list(df["Country"].unique())

    # From df4, get the country/regions that are in it.
    existing_countries_and_regions = list(df4["Country"].unique())

    # Get the country/regions that are in original but not in df1.
    v2 = list(set(all_countries_and_regions) - set(existing_countries_and_regions))
    missing_countries_and_regions = [country_in_region for country_in_region in all_countries_and_regions if country_in_region not in existing_countries_and_regions]

    # Set min and max years
    min_year = start_planned_retire 
    max_year = end_planned_retire + 1

    years_to_add = list(range(min_year, max_year))

    for country in missing_countries_and_regions:
        idx = df4.shape[0]
        df4.loc[idx, "Country"] = country
        for year in years_to_add: 
            df4.loc[idx, year] = 0

    df4 = df4.sort_values(["Country"])
    df4.reset_index(inplace=True, drop=True)

    #add totals
    total = ["Total"] + list(df4.sum(numeric_only=True))

    df4.loc[df4.shape[0]] = total

    df4['Total'] = df4.sum(numeric_only=True, axis=1)
    df4.tail()
    #df4.to_excel('data/output/Planned retire capacity by year.xlsx', index=False)

    # ---- notebook cell 19: Planned Coal Plant Retirement Capacity by Country and Year, current year-2040 (MW)
    _title = 'Planned Coal Plant Retirement Capacity by Country and Year, current year-2040 (MW)'
    # write to google sheets - may have to go in and delete last column, or extend to 2050 

    sheet_url = "https://docs.google.com/spreadsheets/d/1E82_2I7n4__oFzDTWVuZwPstfr1tk4jn1kFw4E_gf5w/edit#gid=780397480"

    # be sure to put the correct df
    _out(_title, sheet_url, df4, tracker_release)

    # ---- notebook cell 21: Planned Coal Plant Retirement Units by Country and Year, current year-2040
    _title = 'Planned Coal Plant Retirement Units by Country and Year, current year-2040'
    #fix so it only goes to 2040
    #set pivot
    df5 = pd.pivot_table(
        planned_df, 
        values='Capacity (MW)', 
        index='Country', 
        columns='Planned retirement',
        aggfunc='count', fill_value=0
    )
    df5.columns = df5.columns.get_level_values(0).rename(None)
    df5.reset_index(inplace=True)

    # ---- notebook cell 22: Planned Coal Plant Retirement Units by Country and Year, current year-2040
    _title = 'Planned Coal Plant Retirement Units by Country and Year, current year-2040'
    # add missing countries

    # From original df, get the unique country/regions.
    all_countries_and_regions = list(df["Country"].unique())

    # From df5, get the country/regions that are in it.
    existing_countries_and_regions = list(df5["Country"].unique())

    # Get the country/regions that are in original but not in df1.
    v2 = list(set(all_countries_and_regions) - set(existing_countries_and_regions))
    missing_countries_and_regions = [country_in_region for country_in_region in all_countries_and_regions if country_in_region not in existing_countries_and_regions]

    # Set min and max years
    min_year = start_planned_retire 
    max_year = end_planned_retire + 1

    years_to_add = list(range(min_year, max_year))

    for country in missing_countries_and_regions:
        idx = df5.shape[0]
        df5.loc[idx, "Country"] = country
        for year in years_to_add: 
            df5.loc[idx, year] = 0

    df5 = df5.sort_values(["Country"])
    df5.reset_index(inplace=True, drop=True)

    #add totals
    total = ["Total"] + list(df5.sum(numeric_only=True))

    df5.loc[df5.shape[0]] = total

    df5['Total'] = df5.sum(numeric_only=True, axis=1)
    df5.tail()
    pass  # df5.to_excel('data/output/Planned retire units by year.xlsx', index=False)

    # ---- notebook cell 23: Planned Coal Plant Retirement Units by Country and Year, current year-2040
    _title = 'Planned Coal Plant Retirement Units by Country and Year, current year-2040'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/17IB278ckQIRpA8pLfH4872Vu5hASo4dH_oqPvwvB6bM/edit#gid=1745486277"

    # be sure to put the correct df
    _out(_title, sheet_url, df5, tracker_release)

    # ---- notebook cell 25: Coal Plants by Country (MW)
    _title = 'Coal Plants by Country (MW)'
    #this is OK
    status_dict = {
        'announced':'Announced',
        'pre-permit': 'Pre-permit',
        'permitted': 'Permitted',
        "Announced + Pre-permit + Permitted": "Announced + Pre-permit + Permitted",
        'construction': 'Construction',
        'shelved': 'Shelved',
        'cancelled': 'Cancelled (since 2010)',
        'operating': 'Operating', 
        'mothballed': 'Mothballed',
        'retired': 'Retired (since 2000)',
    }

    # ---- notebook cell 26: Coal Plants by Country (MW)
    _title = 'Coal Plants by Country (MW)'
    #this is done

    df6 = df.pivot_table(
        values='Capacity (MW)', 
        index='Country', 
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()
    df6.columns.name = None
    df6["Announced + Pre-permit + Permitted"] = df6["announced"] + df6["permitted"] + df6["pre-permit"]

    total  = df6.sum(numeric_only=True)

    china_percentage = df6[df6["Country"] == "China"].sum(numeric_only=True) / total * 100

    df6.loc[df6.shape[0]] = ["Total"] + list(total)
    df6.loc[df6.shape[0]] = ["Percent China"] + [f"{i}%" for i in china_percentage.round(0).astype(int)]

    df6 = df6.rename(
        columns = status_dict
    )

    column_order = ["Country"] + list(status_dict.values())

    df6 = df6[column_order]
    #df6.to_excel('data/output/Coal plants by country.xlsx', index=False)

    # ---- notebook cell 27: Coal Plants by Country (MW)
    _title = 'Coal Plants by Country (MW)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1_6AkrRZOn3ZXhSV9O6tZnX-m7aJsfG9HiQ_iEqBkbW8/edit#gid=1228809590"

    # be sure to put the correct df
    _out(_title, sheet_url, df6, tracker_release)

    # ---- notebook cell 29: Captive Coal Plants (MW)
    _title = 'Captive Coal Plants (MW)'
    #To do:
    #Percentage captive is of total
    #Some captive categories are missing (low priority for now since pasted in already, but FYI when adding)

    column_order = ["Captive"] + list(status_dict.values())

    countries = ["China", "India", "Indonesia"]

    captive_dictionary = {}

    for country in countries:
        df_captive = df[df["Country"] == country]
        captive = pd.pivot_table(df_captive, values='Capacity (MW)', index='Captive', columns=['Country', 'Status'],
                            aggfunc='sum', fill_value=0)
        captive = captive.rename(columns=status_dict)

        captive.columns = captive.columns.get_level_values(1).rename(None)

        captive.reset_index(inplace=True)

        # if you don't need to add missing columns:
        # captive = captive[[col for col in column_order if col in list(captive.columns)]]  

        # Iterate through all of column_order and add any missing columns/variables
        for column in column_order:
            if column not in list(captive.columns):
                captive[column] = 0

        captive["Announced + Pre-permit + Permitted"] = captive["Announced"] + captive["Pre-permit"] + captive["Permitted"]
    
        captive = captive[column_order]
    
        # Split captive categories
        captive['Captive'] = captive['Captive'].str.split(', ')

        # Get the length of each value of 'captive', which is a list 
        captive["captive_len"] = captive["Captive"].apply(len) 
    
        # Divide all columns (excluding the 0th and last column) by the captive_len
        captive[captive.columns[1:-1]] = captive[captive.columns[1:-1]].astype(float)  # newer pandas won't put fractions in int columns
        captive.iloc[:, 1:-1] = captive.iloc[:, 1:-1].div(captive['captive_len'], axis=0)

        #Explode and sum captive categories
        captive = captive.explode('Captive')
        captive = captive.groupby("Captive").agg("sum").reset_index()
    
        #sort and title
        captive = captive.sort_values(by=["Captive"])
        captive["Captive"] = captive["Captive"].str.title()
        captive = captive.iloc[:,:-1]
        captive.reset_index(inplace=True, drop=True)    
    
        #get total at bottom
        captive.loc[captive.shape[0]] = ["Total"] + list(captive.sum(numeric_only=True))
    
        captive_dictionary[country] = captive
        
    china_captive = captive_dictionary["China"]
    india_captive = captive_dictionary["India"]
    indonesia_captive = captive_dictionary["Indonesia"]

    # create the captive folder if it does not exist
    pass  # os.makedirs("data/output/captive", exist_ok=True)

    #export
    #china_captive.to_excel("data/output/captive/China captive.xlsx", index = False)
    #india_captive.to_excel("data/output/captive/India captive.xlsx", index=False)
    #indonesia_captive.to_excel("data/output/captive/Indonesia captive.xlsx", index=False)

    # ---- notebook cell 30: Captive Coal Plants (MW)
    _title = 'Captive Coal Plants (MW)'
    # Global
    captive = pd.pivot_table(df, values='Capacity (MW)', index='Captive', columns='Status',
                        aggfunc='sum', fill_value=0)
    captive = captive.rename(columns=status_dict)

    captive.columns = captive.columns.get_level_values(0).rename(None)

    captive.reset_index(inplace=True)

    # if you don't need to add any missing columns:
    # captive = captive[[col for col in column_order if col in list(captive.columns)]] 

    # Iterate through all of column_order and add any missing columns/variables
    for column in column_order:
        if column not in list(captive.columns):
            captive[column] = 0

    captive["Announced + Pre-permit + Permitted"] = captive["Announced"] + captive["Pre-permit"] + captive["Permitted"]

    captive = captive[column_order]

    #split and sum captive categories
    captive['Captive'] = captive['Captive'].str.split(', ')

    # Get the length of each value of 'captive', which is a list 
    captive["captive_len"] = captive["Captive"].apply(len) 
    
    # Divide all columns (excluding the 0th and last column) by the captive_len
    captive[captive.columns[1:-1]] = captive[captive.columns[1:-1]].astype(float)  # newer pandas won't put fractions in int columns
    captive.iloc[:, 1:-1] = captive.iloc[:, 1:-1].div(captive['captive_len'], axis=0)

    # explode and sum
    captive = captive.explode('Captive')
    captive = captive.groupby("Captive").agg("sum").reset_index()

    #sort and title captive categories
    captive = captive.sort_values(by=["Captive"])
    captive["Captive"] = captive["Captive"].str.title()
    captive = captive.iloc[:,:-1]
    captive.reset_index(inplace=True, drop=True)    

    captive.loc[captive.shape[0]] = ["Total"] + list(captive.sum(numeric_only=True))
    captive
    #captive.to_excel("data/output/captive/Global captive.xlsx", index=False)

    # ---- notebook cell 31: Captive Coal Plants (MW)
    _title = 'Captive Coal Plants (MW)'
    # write global captive to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1xnFBS4W6MRF0qmTnn3SyacvTaYlkUKIXTJdGhX0lZpo/edit#gid=91326490"

    # be sure to put the correct df
    _out(_title, sheet_url, captive, tracker_release, worksheet_name="Captive Coal-fired Power Capacity - Global")

    # ---- notebook cell 32: Captive Coal Plants (MW)
    _title = 'Captive Coal Plants (MW)'
    # write china captive to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1xnFBS4W6MRF0qmTnn3SyacvTaYlkUKIXTJdGhX0lZpo/edit#gid=91326490"

    # be sure to put the correct df
    _out(_title, sheet_url, china_captive, tracker_release, worksheet_name="Captive Coal-fired Power Capacity - China")

    # ---- notebook cell 33: Captive Coal Plants (MW)
    _title = 'Captive Coal Plants (MW)'
    # write india captive to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1xnFBS4W6MRF0qmTnn3SyacvTaYlkUKIXTJdGhX0lZpo/edit#gid=91326490"

    # be sure to put the correct df
    _out(_title, sheet_url, india_captive, tracker_release, worksheet_name="Captive Coal-fired Power Capacity - India")

    # ---- notebook cell 34: Captive Coal Plants (MW)
    _title = 'Captive Coal Plants (MW)'
    # write indonesia captive to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1xnFBS4W6MRF0qmTnn3SyacvTaYlkUKIXTJdGhX0lZpo/edit#gid=91326490"

    # be sure to put the correct df
    _out(_title, sheet_url, indonesia_captive, tracker_release, worksheet_name="Captive Coal-fired Power Capacity - Indonesia")

    # ---- notebook cell 36: Coal Plants by Combustion Technology (MW)
    _title = 'Coal Plants by Combustion Technology (MW)'
    df_combust = df.copy()
    df_combust["Combustion technology"] = df_combust["Combustion technology"].str.replace("/CCS", "").replace(
        {
            "subcritical": "Subcritical",
            "unknown": "Unknown",
            "supercritical": "Supercritical",
            "ultra-supercritical": "Ultra-supercritical"
        }
    )

    df_combust["Combustion technology"].value_counts()

    global_result = pd.pivot_table(
        df_combust[df_combust["Combustion technology"] != "CFB"], 
        values="Capacity (MW)", 
        index="Combustion technology", 
        columns="Status",
        aggfunc="sum", 
        fill_value=0
    ).reset_index()

    # remove the "columns" name (so it doesn't print on top of headers)
    global_result.columns.name = None

    # create combined column
    global_result["Announced + Pre-permit + Permitted"] = (
        global_result.get("announced", 0)
        + global_result.get("permitted", 0)
        + global_result.get("pre-permit", 0)
    )

    # rename status columns
    global_result = global_result.rename(columns=status_dict)

    # re-order so "Combustion technology" comes first, then all statuses
    column_order = ["Combustion technology"] + list(status_dict.values())
    global_result = global_result[column_order]

    tech_order = [
        "Subcritical",
        "Supercritical",
        "Ultra-supercritical",
        "Unknown",
        "IGCC"   # IGCC always last
    ]

    global_result["Combustion technology"] = pd.Categorical(
        global_result["Combustion technology"],
        categories=tech_order,
        ordered=True
    )

    global_result = global_result.sort_values("Combustion technology").reset_index(drop=True)

    column_order = ["Combustion technology"] + list(status_dict.values())

    tech_order = [
        "Subcritical",
        "Supercritical",
        "Ultra-supercritical",
        "Unknown",
        "IGCC"
    ]

    countries = ["China", "India"]
    combustion_dictionary = {}

    for country in countries:
        df_combustion = df_combust[
            (df_combust["Country"] == country) & (df_combust["Combustion technology"] != "CFB")
        ]

        result = pd.pivot_table(
            df_combustion, 
            values="Capacity (MW)",
            index="Combustion technology",
            columns="Status",   # no need for 'Country', since you filter it already
            aggfunc="sum", 
            fill_value=0
        )

        result = result.rename(columns=status_dict)
        result.reset_index(inplace=True)

        result["Announced + Pre-permit + Permitted"] = (
            result.get("Announced", 0) + result.get("Pre-permit", 0) + result.get("Permitted", 0)
        )

        # ---- ADD THIS BLOCK ----
        for pretty in status_dict.values():
            if pretty not in result.columns:
                result[pretty] = 0
            
        result = result[column_order]

       # enforce custom order
        result["Combustion technology"] = pd.Categorical(
            result["Combustion technology"],
            categories=tech_order,
            ordered=True
        )
        result = result.sort_values("Combustion technology").reset_index(drop=True)

        combustion_dictionary[country] = result

    china_result = combustion_dictionary["China"]
    india_result = combustion_dictionary["India"]

    global_result.set_index('Combustion technology', inplace=True)
    china_result.set_index('Combustion technology', inplace=True)

    outside_china = global_result - china_result
    outside_china.reset_index(inplace=True)

    # ---- notebook cell 37: Coal Plants by Combustion Technology (MW)
    _title = 'Coal Plants by Combustion Technology (MW)'
    # write global to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1d0NyUPGzXMqxR7OczQXcaHzen381AbMjQ3YEDmCAgj0/edit?gid=996352020#gid=996352020"

    _out(_title, 
        sheet_url,
        global_result.reset_index(),   # <- make index a column
        tracker_release,
        worksheet_name="Coal Power Capacity by Combustion Tech - Global"
    )

    # ---- notebook cell 38: Coal Plants by Combustion Technology (MW)
    _title = 'Coal Plants by Combustion Technology (MW)'
    # write china to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1d0NyUPGzXMqxR7OczQXcaHzen381AbMjQ3YEDmCAgj0/edit?gid=996352020#gid=996352020"

    _out(_title, 
        sheet_url,
        china_result.reset_index(),   # <- make index a column
        tracker_release,
        worksheet_name="Coal Power Capacity by Combustion Tech - China"
    )

    # ---- notebook cell 39: Coal Plants by Combustion Technology (MW)
    _title = 'Coal Plants by Combustion Technology (MW)'
    # write india to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1d0NyUPGzXMqxR7OczQXcaHzen381AbMjQ3YEDmCAgj0/edit?gid=996352020#gid=996352020"

    # be sure to put the correct df
    _out(_title, 
        sheet_url,
        india_result,   # <- make index a column
        tracker_release,
        worksheet_name="Coal Power Capacity by Combustion Tech - India"
    )

    # ---- notebook cell 40: Coal Plants by Combustion Technology (MW)
    _title = 'Coal Plants by Combustion Technology (MW)'
    # write outside_china to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1d0NyUPGzXMqxR7OczQXcaHzen381AbMjQ3YEDmCAgj0/edit?gid=996352020#gid=996352020"

    # be sure to put the correct df
    _out(_title, sheet_url, outside_china, tracker_release, worksheet_name="Outside China")

    # ---- notebook cell 42: Coal Plants by Region (MW)
    _title = 'Coal Plants by Region (MW)'
    #This is done

    result = df.pivot_table(
        values='Capacity (MW)', 
        index=['Region', 'Subregion'],
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()

    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + [""] + list(total)

    result = result.rename(
        columns = status_dict
    )

    column_order = ["Region"] + ["Subregion"] + list(status_dict.values())

    result = result[column_order]
    result

    # ---- notebook cell 43: Coal Plants by Region (MW)
    _title = 'Coal Plants by Region (MW)'
    #Format region

    # For each region, get the sum.
    region_summation = result.groupby("Region").agg("sum").reset_index().drop("Subregion", axis=1)

    # Drop the fifth row, which is total
    region_summation = region_summation[region_summation["Region"] != "Total"]

    # Concat both dataframes together.
    combined = pd.concat([result, region_summation])

    # Instead of NaN's, fill with "AAA" so region in subregion column will sort to the top, above subregions
    combined["Subregion"] = combined["Subregion"].fillna("AAA")  # was an in-place fillna, which newer pandas ignores

    #sort
    combined = combined.sort_values(["Region", "Subregion"], ascending=True)

    # Iterate through each row within combined.
    #       Get the region and subregion
    #       If the subregion === AAA, change the subregion to the region (i.e. Africa)

    combined.reset_index(inplace=True, drop=True)

    for idx, row in combined.iterrows():
        region = row["Region"]
        subregion = row["Subregion"]
    
        if subregion == "AAA":
            combined.loc[idx, "Subregion"] = region
        
        elif region == "Total":
            combined.loc[idx, "Subregion"] = "Total"
        
    # Delete the region column
    combined.drop("Region", axis=1, inplace=True)

    # Rename "Subregion" to "Region/Subregion"
    combined.rename({"Subregion": "Region/Subregion"}, axis=1, inplace=True)

    # Add " - " in front of subregions
    combined["Region/Subregion"] = combined["Region/Subregion"].apply(
        lambda x: f" - {x}" if x in result["Subregion"].values else x
    )

    combined
    #combined.to_excel("data/output/Coal capacity by region.xlsx", index=False)

    # ---- notebook cell 44: Coal Plants by Region (MW)
    _title = 'Coal Plants by Region (MW)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1syW5vTgJhSpAh_z-QvlMf33oViVEk1cjJqOAHO5iYSs/edit#gid=1448094952"

    # be sure to put the correct df
    _out(_title, sheet_url, combined, tracker_release)

    # ---- notebook cell 46: Coal-fired power stations by country
    _title = 'Coal-fired power stations by country'
    #rename status

    df_stations = df.copy()
    df_stations["Status"] = df_stations["Status"].replace(
        {
            "announced": "Pre-construction",
            "pre-permit": "Pre-construction",
            "permitted": "Pre-construction",
            "mothballed": "operating",
        }
    )

    df_stations["Status"].value_counts()

    # ---- notebook cell 47: Coal-fired power stations by country
    _title = 'Coal-fired power stations by country'
    #define columns

    station_dict = {
        'Pre-construction' : 'Pre-construction',
        'construction': 'Construction',
        'shelved': 'Shelved',
        'cancelled': 'Cancelled (since 2010)',
        'operating': 'Operating', 
        'retired': 'Retired (since 2000)',
    }

    # ---- notebook cell 48: Coal-fired power stations by country
    _title = 'Coal-fired power stations by country'
    #this is done

    result = df_stations.pivot_table(
        values='GEM location ID', 
        index='Country', 
        columns='Status',
        aggfunc='nunique', fill_value=0
    ).reset_index()
    result.columns.name = None

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = station_dict
    )

    station_column_order = ["Country"] + list(station_dict.values())

    result = result[station_column_order]
    result
    #result.to_excel("data/output/Coal power stations by country.xlsx", index=False)

    # ---- notebook cell 49: Coal-fired power stations by country
    _title = 'Coal-fired power stations by country'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1kZ1SLNx-JvouHP-0AHF0yo5TIqCJ2g18pQYuaw30uiw/edit#gid=667329553"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 51: Coal-fired power stations by region
    _title = 'Coal-fired power stations by region'
    #this is done

    result = df_stations.pivot_table(
        values='GEM location ID', 
        index=['Region', 'Subregion'], 
        columns='Status',
        aggfunc='nunique', fill_value=0
    ).reset_index()
    result.columns.name = None

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + [""] + list(total)

    result = result.rename(
        columns = station_dict
    )

    station_column_order = ["Region"] + ['Subregion'] + list(station_dict.values())

    result = result[station_column_order]
    result

    # ---- notebook cell 52: Coal-fired power stations by region
    _title = 'Coal-fired power stations by region'
    #Format region

    # For each region, get the sum.
    region_summation = result.groupby("Region").agg("sum").reset_index().drop("Subregion", axis=1)

    # Drop the fifth row, which is total
    region_summation = region_summation[region_summation["Region"] != "Total"]

    # Concat both dataframes together.
    combined = pd.concat([result, region_summation])

    # Instead of NaN's, fill with "AAA" so region in subregion column will sort to the top, above subregions
    combined["Subregion"] = combined["Subregion"].fillna("AAA")  # was an in-place fillna, which newer pandas ignores

    #sort
    combined = combined.sort_values(["Region", "Subregion"], ascending=True)

    # Iterate through each row within combined.
    #       Get the region and subregion
    #       If the subregion === AAA, change the subregion to the region (i.e. Africa)

    combined.reset_index(inplace=True, drop=True)

    for idx, row in combined.iterrows():
        region = row["Region"]
        subregion = row["Subregion"]
    
        if subregion == "AAA":
            combined.loc[idx, "Subregion"] = region
        
        elif region == "Total":
            combined.loc[idx, "Subregion"] = "Total"
        
    # Delete the region column
    combined.drop("Region", axis=1, inplace=True)

    # Rename "Subregion" to "Region/Subregion"
    combined.rename({"Subregion": "Region/Subregion"}, axis=1, inplace=True)

    # Add " - " in front of subregions
    combined["Region/Subregion"] = combined["Region/Subregion"].apply(
        lambda x: f" - {x}" if x in result["Subregion"].values else x
    )

    combined
    #combined.to_excel("data/output/Coal power stations by region.xlsx", index=False)

    # ---- notebook cell 53: Coal-fired power stations by region
    _title = 'Coal-fired power stations by region'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1-l7AsYk7-FR7Z9Alq2-WOJltXdJWYKzJizn3LEJREzA/edit#gid=297077232"

    # be sure to put the correct df
    _out(_title, sheet_url, combined, tracker_release)

    # ---- notebook cell 55: Coal Plants by Country (Units)
    _title = 'Coal Plants by Country (Units)'
    #this is done

    result = df.pivot_table(
        values='Capacity (MW)', # Need to count something so decided with capacity
        index='Country', 
        columns='Status',
        aggfunc='count', fill_value=0
    ).reset_index()
    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    china_percentage = result[result["Country"] == "China"].sum(numeric_only=True) / total * 100

    result.loc[result.shape[0]] = ["Total"] + list(total)
    result.loc[result.shape[0]] = ["Percent China"] + [f"{i}%" for i in china_percentage.round(0).astype(int)]

    result = result.rename(
        columns = status_dict
    )

    column_order = ["Country"] + list(status_dict.values())

    result = result[column_order]
    result
    #result.to_excel("data/output/Coal units by country.xlsx", index=False)

    # ---- notebook cell 56: Coal Plants by Country (Units)
    _title = 'Coal Plants by Country (Units)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1a4biyQQ92xn1R0ptwXtmp3GKQtm6HnBr7P2vXptXA9k/edit#gid=1077637314"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 58: Coal Plants by Region (Units)
    _title = 'Coal Plants by Region (Units)'
    #This is done

    result = df.pivot_table(
        values='Capacity (MW)', # Need to count something so decided with capacity
        index=['Region', 'Subregion'],
        columns='Status',
        aggfunc='count', fill_value=0
    ).reset_index()

    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + [""] + list(total)

    result = result.rename(
        columns = status_dict
    )

    column_order = ["Region"] + ["Subregion"] + list(status_dict.values())

    result = result[column_order]
    result

    # ---- notebook cell 59: Coal Plants by Region (Units)
    _title = 'Coal Plants by Region (Units)'
    #Format region

    # For each region, get the sum.
    region_summation = result.groupby("Region").agg("sum").reset_index().drop("Subregion", axis=1)

    # Drop the fifth row, which is total
    region_summation = region_summation[region_summation["Region"] != "Total"]

    # Concat both dataframes together.
    combined = pd.concat([result, region_summation])

    # Instead of NaN's, fill with "AAA" so region in subregion column will sort to the top, above subregions
    combined["Subregion"] = combined["Subregion"].fillna("AAA")  # was an in-place fillna, which newer pandas ignores

    #sort
    combined = combined.sort_values(["Region", "Subregion"], ascending=True)

    # Iterate through each row within combined.
    #       Get the region and subregion
    #       If the subregion === AAA, change the subregion to the region (i.e. Africa)

    combined.reset_index(inplace=True, drop=True)

    for idx, row in combined.iterrows():
        region = row["Region"]
        subregion = row["Subregion"]
    
        if subregion == "AAA":
            combined.loc[idx, "Subregion"] = region
        
        elif region == "Total":
            combined.loc[idx, "Subregion"] = "Total"
        
    # Delete the region column
    combined.drop("Region", axis=1, inplace=True)

    # Rename "Subregion" to "Region/Subregion"
    combined.rename({"Subregion": "Region/Subregion"}, axis=1, inplace=True)

    # Add " - " in front of subregions
    combined["Region/Subregion"] = combined["Region/Subregion"].apply(
        lambda x: f" - {x}" if x in result["Subregion"].values else x
    )

    combined
    #combined.to_excel("data/output/Coal units by region.xlsx", index=False)

    # ---- notebook cell 60: Coal Plants by Region (Units)
    _title = 'Coal Plants by Region (Units)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1TUUR_91yQJ8uTa6oxFwckGvSnzykSEjk6QFQRTexMxQ/edit#gid=228601080"

    # be sure to put the correct df
    _out(_title, sheet_url, combined, tracker_release)

    # ---- notebook cell 62: Annual CO2 emissions by country
    _title = 'Annual CO2 emissions by country'
    #issue: no longer computing CO2 for cancelled capacity, but cancelled still included in the code

    co2status_dict = {
        'announced':'Announced',
        'pre-permit': 'Pre-permit',
        'permitted': 'Permitted',
        "Announced + Pre-permit + Permitted": "Announced + Pre-permit + Permitted",
        'construction': 'Construction',
        'shelved': 'Shelved',
        'cancelled': 'Cancelled (since 2010)',
        'operating': 'Operating',
    }

    # ---- notebook cell 63: Annual CO2 emissions by country
    _title = 'Annual CO2 emissions by country'
    #take out cancelled or add because interesting?

    result = df.pivot_table(
        values='Annual CO2 (million tonnes / annum)',
        index='Country', 
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()

    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = co2status_dict
    )

    co2_column_order = ["Country"] + list(co2status_dict.values())

    result = result[co2_column_order]
    result = np.round(result, 1)
    result
    #result.to_excel("data/output/Annual CO2 emissions by country.xlsx", index=False)

    # ---- notebook cell 64: Annual CO2 emissions by country
    _title = 'Annual CO2 emissions by country'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/15FAZLez9EJks4_d_n6K3Iqm2dm_F6DL5Eqwe-kOzBVk/edit#gid=1142092547"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 66: Annual CO2 emissions by region
    _title = 'Annual CO2 emissions by region'
    #This is done

    result = df.pivot_table(
        values='Annual CO2 (million tonnes / annum)', 
        index=['Region', 'Subregion'],
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()

    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + [""] + list(total)

    result = result.rename(
        columns = co2status_dict
    )

    co2_column_order = ["Region"] + ['Subregion'] + list(co2status_dict.values())

    result = result[co2_column_order]
    result = np.round(result, 1)
    result.tail()

    # ---- notebook cell 67: Annual CO2 emissions by region
    _title = 'Annual CO2 emissions by region'
    #Format region

    # For each region, get the sum.
    region_summation = result.groupby("Region").agg("sum").reset_index().drop("Subregion", axis=1)

    # Drop the fifth row, which is total
    region_summation = region_summation[region_summation["Region"] != "Total"]

    # Concat both dataframes together.
    combined = pd.concat([result, region_summation])

    # Instead of NaN's, fill with "AAA" so region in subregion column will sort to the top, above subregions
    combined["Subregion"] = combined["Subregion"].fillna("AAA")  # was an in-place fillna, which newer pandas ignores

    #sort
    combined = combined.sort_values(["Region", "Subregion"], ascending=True)

    # Iterate through each row within combined.
    #       Get the region and subregion
    #       If the subregion === AAA, change the subregion to the region (i.e. Africa)

    combined.reset_index(inplace=True, drop=True)

    for idx, row in combined.iterrows():
        region = row["Region"]
        subregion = row["Subregion"]
    
        if subregion == "AAA":
            combined.loc[idx, "Subregion"] = region
        
        elif region == "Total":
            combined.loc[idx, "Subregion"] = "Total"
        
    # Delete the region column
    combined.drop("Region", axis=1, inplace=True)

    # Rename "Subregion" to "Region/Subregion"
    combined.rename({"Subregion": "Region/Subregion"}, axis=1, inplace=True)

    # Add " - " in front of subregions
    combined["Region/Subregion"] = combined["Region/Subregion"].apply(
        lambda x: f" - {x}" if x in result["Subregion"].values else x
    )

    combined
    #combined.to_excel("data/output/Annual CO2 emissions by region.xlsx", index=False)

    # ---- notebook cell 68: Annual CO2 emissions by region
    _title = 'Annual CO2 emissions by region'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1YxLHNNlyg0NFv5aU5nSuJdwld3NojhC4Rcc57vqaIHc/edit#gid=708557188"

    # be sure to put the correct df
    _out(_title, sheet_url, combined, tracker_release)

    # ---- notebook cell 70: Lifetime CO2 emissions by country
    _title = 'Lifetime CO2 emissions by country'
    #This is done

    result = df.pivot_table(
        values='Lifetime CO2 (million tonnes)', 
        index='Country',
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()

    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = co2status_dict
    )

    column_order = ["Country"] + list(co2status_dict.values())

    result = result[column_order]
    result = np.round(result, 1)
    result
    #result.to_excel("data/output/Lifetime CO2 emissions by country.xlsx", index=False)

    # ---- notebook cell 71: Lifetime CO2 emissions by country
    _title = 'Lifetime CO2 emissions by country'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1MGf1ROZ5r63vLKQD0aU6LxCMGnURrDKYppgczSAW-g8/edit#gid=1502257792"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 73: Lifetime CO2 emissions by region
    _title = 'Lifetime CO2 emissions by region'
    #This is done

    result = df.pivot_table(
        values='Lifetime CO2 (million tonnes)', 
        index=['Region', 'Subregion'],
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()

    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + [""] + list(total)

    result = result.rename(
        columns = co2status_dict
    )

    column_order = ["Region"] + ["Subregion"] + list(co2status_dict.values())

    result = result[column_order]
    result = np.round(result, 1)
    result

    # ---- notebook cell 74: Lifetime CO2 emissions by region
    _title = 'Lifetime CO2 emissions by region'
    #Format region

    # For each region, get the sum.
    region_summation = result.groupby("Region").agg("sum").reset_index().drop("Subregion", axis=1)

    # Drop the fifth row, which is total
    region_summation = region_summation[region_summation["Region"] != "Total"]

    # Concat both dataframes together.
    combined = pd.concat([result, region_summation])

    # Instead of NaN's, fill with "AAA" so region in subregion column will sort to the top, above subregions
    combined["Subregion"] = combined["Subregion"].fillna("AAA")  # was an in-place fillna, which newer pandas ignores

    #sort
    combined = combined.sort_values(["Region", "Subregion"], ascending=True)

    # Iterate through each row within combined.
    #       Get the region and subregion
    #       If the subregion === AAA, change the subregion to the region (i.e. Africa)

    combined.reset_index(inplace=True, drop=True)

    for idx, row in combined.iterrows():
        region = row["Region"]
        subregion = row["Subregion"]
    
        if subregion == "AAA":
            combined.loc[idx, "Subregion"] = region
        
        elif region == "Total":
            combined.loc[idx, "Subregion"] = "Total"
        
    # Delete the region column
    combined.drop("Region", axis=1, inplace=True)

    # Rename "Subregion" to "Region/Subregion"
    combined.rename({"Subregion": "Region/Subregion"}, axis=1, inplace=True)

    # Add " - " in front of subregions
    combined["Region/Subregion"] = combined["Region/Subregion"].apply(
        lambda x: f" - {x}" if x in result["Subregion"].values else x
    )

    combined
    #combined.to_excel("data/output/Lifetime CO2 emissions by region.xlsx", index=False)

    # ---- notebook cell 75: Lifetime CO2 emissions by region
    _title = 'Lifetime CO2 emissions by region'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/103njsY6TQDApPih1M2pkwh5E-3esPyOzm7wc7OPZqVw/edit#gid=44201558"

    # be sure to put the correct df
    _out(_title, sheet_url, combined, tracker_release)

    # ---- notebook cell 77: Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)'
    #done

    china_oper = df[(df["Status"].isin(["operating", "mothballed", "retired"]) & (df["Start year"] >= 2000) & (df["Country"] == "China"))]
    china = pd.pivot_table(
        china_oper, 
        values='Capacity (MW)', 
        index='Subnational unit (province, state)', 
        columns='Start year',
        aggfunc='sum', fill_value=0
    )
    china.columns = china.columns.get_level_values(0).rename(None)
    china.reset_index(inplace=True)

    # ---- notebook cell 78: Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)'
    #add missing provinces

    #filter for china
    china_all = df[df["Country"] == "China"]

    # From original df, get the unique country/regions.
    all_provinces_and_states = list(china_all["Subnational unit (province, state)"].unique())

    # From china, get the country/regions that are in it.
    existing_provinces_and_states = list(china_oper["Subnational unit (province, state)"].unique())

    # Get the country/regions that are in original but not in china.
    v2 = list(set(all_provinces_and_states) - set(existing_provinces_and_states))
    missing_provinces_and_states = [province_state for province_state in all_provinces_and_states if province_state not in existing_provinces_and_states]

    # Set min and max years
    min_year = 2000
    max_year = current_year + 1

    years_to_add = list(range(min_year, max_year))

    for x in missing_provinces_and_states:
        idx = china.shape[0]
        china.loc[idx, "Subnational unit (province, state)"] = x
        for year in years_to_add: 
            china.loc[idx, year] = 0

    china = china.sort_values(["Subnational unit (province, state)"])
    china.rename(columns={"Subnational unit (province, state)": 'Province/Region'}, inplace=True)
    china.reset_index(inplace=True, drop=True)

    # ---- notebook cell 79: Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)'
    total = ["Total"] + list(china.sum(numeric_only=True))

    china.loc[china.shape[0]] = total

    china['Total'] = china.sum(numeric_only=True, axis=1)
    china.tail()
    #china.to_excel('data/output/China new by year.xlsx', index=False)

    # ---- notebook cell 80: Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in China, 2000-current year (MW)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1GQqVqcnuo3EHTIllxOIgbY8JbBxTwFa6T8wqeIOkG_Y/edit#gid=1868367552"

    # be sure to put the correct df
    _out(_title, sheet_url, china, tracker_release)

    # ---- notebook cell 82: Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)'
    #done

    india_oper = df[(df["Status"].isin(["operating", "mothballed", "retired"]) & (df["Start year"] >= 2000) & (df["Country"] == "India"))]
    india = pd.pivot_table(
        india_oper, 
        values='Capacity (MW)', 
        index='Subnational unit (province, state)', 
        columns='Start year',
        aggfunc='sum', fill_value=0
    )
    india.columns = india.columns.get_level_values(0).rename(None)
    india.reset_index(inplace=True)

    # ---- notebook cell 83: Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)'
    #add missing states

    #filter for india
    india_all = df[df["Country"] == "India"]

    # From original df, get the unique country/regions.
    all_provinces_and_states = list(india_all["Subnational unit (province, state)"].unique())

    # From india, get the country/regions that are in it.
    existing_provinces_and_states = list(india_oper["Subnational unit (province, state)"].unique())

    # Get the country/regions that are in original but not in india.
    v2 = list(set(all_provinces_and_states) - set(existing_provinces_and_states))
    missing_provinces_and_states = [province_state for province_state in all_provinces_and_states if province_state not in existing_provinces_and_states]

    # Set min and max years
    min_year = 2000
    max_year = current_year + 1

    years_to_add = list(range(min_year, max_year))

    for x in missing_provinces_and_states:
        idx = india.shape[0]
        india.loc[idx, "Subnational unit (province, state)"] = x
        for year in years_to_add: 
            india.loc[idx, year] = 0

    india = india.sort_values(["Subnational unit (province, state)"])
    india.rename(columns={"Subnational unit (province, state)": 'State'}, inplace=True)
    india.reset_index(inplace=True, drop=True)

    # ---- notebook cell 84: Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)'

    total = ["Total"] + list(india.sum(numeric_only=True))

    india.loc[india.shape[0]] = total

    india['Total'] = india.sum(numeric_only=True, axis=1)
    india.tail()
    #india.to_excel('data/output/India new by year.xlsx', index=False)

    # ---- notebook cell 85: Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in India, 2000-current year (MW)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1hbnTKLn1NJxVFsbyfvpzkbYKwvbxY-EbLvc-b5N0kiM/edit?gid=557672932#gid=557672932"

    # be sure to put the correct df
    _out(_title, sheet_url, india, tracker_release)

    # ---- notebook cell 87: Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)'
    #done

    usa_oper = df[(df["Status"].isin(["operating", "mothballed", "retired"]) & (df["Start year"] >= 2000) & (df["Country"] == "United States"))]
    usa = pd.pivot_table(
        usa_oper, 
        values='Capacity (MW)', 
        index='Subnational unit (province, state)', 
        columns='Start year',
        aggfunc='sum', fill_value=0
    )
    usa.columns = usa.columns.get_level_values(0).rename(None)
    usa.reset_index(inplace=True)

    # ---- notebook cell 88: Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)'
    #add missing states

    #filter for usa
    usa_all = df[df["Country"] == "United States"]

    # From original df, get the unique country/regions.
    all_provinces_and_states = list(usa_all["Subnational unit (province, state)"].unique())

    # From usa, get the country/regions that are in it.
    existing_provinces_and_states = list(usa_oper["Subnational unit (province, state)"].unique())

    # Get the country/regions that are in original but not in usa.
    v2 = list(set(all_provinces_and_states) - set(existing_provinces_and_states))
    missing_provinces_and_states = [province_state for province_state in all_provinces_and_states if province_state not in existing_provinces_and_states]

    # Set min and max years
    min_year = 2000
    max_year = current_year + 1

    years_to_add = list(range(min_year, max_year))

    for x in missing_provinces_and_states:
        idx = usa.shape[0]
        usa.loc[idx, "Subnational unit (province, state)"] = x
        for year in years_to_add: 
            usa.loc[idx, year] = 0

    usa = usa.sort_values(["Subnational unit (province, state)"])
    usa.rename(columns={"Subnational unit (province, state)": 'State'}, inplace=True)
    usa = usa.fillna(0)
    usa.reset_index(inplace=True, drop=True)
    usa

    # ---- notebook cell 89: Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)'
    total = ["Total"] + list(usa.sum(numeric_only=True))

    usa.loc[usa.shape[0]] = total

    usa['Total'] = usa.sum(numeric_only=True, axis=1)
    usa.tail()
    #usa.to_excel('data/output/USA new by year.xlsx', index=False)

    # ---- notebook cell 90: Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)
    _title = 'Newly Operating Coal Plant Capacity by Year in USA, 2000-current year (MW)'
    # write to google sheets

    sheet_url = "https://docs.google.com/spreadsheets/d/1qT0geRtYXtPHDVkRm-YKjYhAj9WDJy-TKHQ7N1gKXYI/edit?gid=1991705990#gid=1991705990"

    # be sure to put the correct df
    _out(_title, sheet_url, usa, tracker_release)

    # ---- notebook cell 92: Coal Plants in China (MW)
    _title = 'Coal Plants in China (MW)'
    #this is done

    result = df[df["Country"] == "China"]

    result = pd.pivot_table(
        result,
        values='Capacity (MW)', # Need to count something so decided with capacity
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()
    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = status_dict
    )

    column_order = ["Subnational unit (province, state)"] + list(status_dict.values())
    result = result[column_order]
    result.rename(columns={"Subnational unit (province, state)": 'Province/Region'}, inplace=True)
    result.tail()
    #result.to_excel('data/output/Coal capacity in China (MW).xlsx', index=False)

    # ---- notebook cell 93: Coal Plants in China (MW)
    _title = 'Coal Plants in China (MW)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1sHBsK_Ez7C9XA4HKRQSvopO4IvGSLz65jxdG0GQXeVk/edit#gid=1236850196"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 97: Coal Plants in India (MW)
    _title = 'Coal Plants in India (MW)'
    result = df[df["Country"] == "India"].copy()

    result = pd.pivot_table(
        result,
        values="Capacity (MW)",
        index="Subnational unit (province, state)",
        columns="Status",
        aggfunc="sum",
        fill_value=0
    ).reset_index()

    result.columns.name = None

    # Ensure pivot has every status key you expect (even if absent)
    for k in status_dict.keys():          # keys are raw status codes like "shelved"
        if k not in result.columns:
            result[k] = 0
    # ------------------------

    # If you use this combined column, make sure these exist too
    for k in ["announced", "pre-permit", "permitted"]:
        if k not in result.columns:
            result[k] = 0

    result["Announced + Pre-permit + Permitted"] = (
        result["announced"] + result["pre-permit"] + result["permitted"]
    )

    total = result.sum(numeric_only=True)
    result.loc[result.shape[0]] = ["Total"] + list(total)

    # Rename to pretty labels
    result = result.rename(columns=status_dict)

    # IMPORTANT: use the renamed names in the column order
    column_order = ["Subnational unit (province, state)"] + [status_dict[k] for k in status_dict.keys()]
    # Optionally include your combined column where you want it:
    # column_order.insert(column_order.index(status_dict["permitted"]) + 1, "Announced + Pre-permit + Permitted")

    # Only keep columns that exist (extra safety)
    result = result[[c for c in column_order if c in result.columns]]

    result = result.rename(columns={"Subnational unit (province, state)": "State"})
    result.tail()

    # ---- notebook cell 98: Coal Plants in India (MW)
    _title = 'Coal Plants in India (MW)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1v0eRGKhmdN7hYoYhrw2tRC3UNFlvbsjbj4ndgTGw5JY/edit?gid=1237033555#gid=1237033555"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 100: Coal Plants in USA (MW)
    _title = 'Coal Plants in USA (MW)'
    #this is done

    column_order = list(status_dict.values())

    usa = df[df["Country"] == "United States"]

    result = pd.pivot_table(
        usa,
        values='Capacity (MW)', # Need to count something so decided with capacity
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='sum', fill_value=0
    ).reset_index()

    result = result.rename(columns=status_dict)
    result.columns = result.columns.get_level_values(0).rename(None)


    for column in column_order:
        if column not in list(result.columns):
            result[column] = 0

    result["Announced + Pre-permit + Permitted"] = result["Announced"] + result["Pre-permit"] + result["Permitted"]

    # Sort columns such that it has the same order of column_order (i.e. column_order[0] is the first column, column_order[1] is the second, etc.)
    result = result[["Subnational unit (province, state)"] + column_order]

    result.loc[result.shape[0]] = ["Total"] + list(result.sum(numeric_only=True))
    result.rename(columns={"Subnational unit (province, state)": 'State'}, inplace=True)

    result.tail()
    #result.to_excel('data/output/Coal capacity in USA (MW).xlsx', index=False)

    # ---- notebook cell 101: Coal Plants in USA (MW)
    _title = 'Coal Plants in USA (MW)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1fw5n00tZXaWeXGMpAHfHnV2_7GofSztHJJ5ipM-n7Ac/edit?gid=1338085819#gid=1338085819"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 103: Coal Plants in China (Power Stations)
    _title = 'Coal Plants in China (Power Stations)'
    #this is done

    china = df_stations[df_stations["Country"] == "China"]

    result = china.pivot_table(
        values='GEM location ID', 
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='nunique', fill_value=0
    ).reset_index()
    result.columns.name = None

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = station_dict
    )

    column_order = ["Subnational unit (province, state)"] + list(station_dict.values())

    result = result[column_order]
    result.rename(columns={"Subnational unit (province, state)": 'Province/Region'}, inplace=True)
    result.tail()
    #result.to_excel('data/output/Coal power stations in China.xlsx', index=False)

    # ---- notebook cell 104: Coal Plants in China (Power Stations)
    _title = 'Coal Plants in China (Power Stations)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1dE14JCFfaL-s5dnKUmyhpRvTMEsRcpagtga4iMLVKlg/edit#gid=1845243279"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 106: Coal Plants in India (Power Stations)
    _title = 'Coal Plants in India (Power Stations)'
    #this is done

    india = df_stations[df_stations["Country"] == "India"]

    result = india.pivot_table(
        values='GEM location ID', 
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='nunique', fill_value=0
    ).reset_index()
    result.columns.name = None

    # Ensure pivot has every status key you expect (even if absent)
    for k in status_dict.keys():          # keys are raw status codes like "shelved"
        if k not in result.columns:
            result[k] = 0
    # ------------------------

    # If you use this combined column, make sure these exist too
    for k in ["announced", "pre-permit", "permitted"]:
        if k not in result.columns:
            result[k] = 0


    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = station_dict
    )

    column_order = ["Subnational unit (province, state)"] + list(station_dict.values())

    result = result[column_order]
    result.rename(columns={"Subnational unit (province, state)": 'State'}, inplace=True)
    result.tail()
    #result.to_excel('data/output/Coal power stations in India.xlsx', index=False)

    # ---- notebook cell 107: Coal Plants in India (Power Stations)
    _title = 'Coal Plants in India (Power Stations)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1hWRTcpbUMtvrz_MD_dl-wfYO7_yaM3BLAI6Z0NjUVvs/edit?gid=1421281986#gid=1421281986"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 109: Coal Plants in USA (Power Stations)
    _title = 'Coal Plants in USA (Power Stations)'
    #this is done

    station_column_order = list(station_dict.values())

    usa = df_stations[df_stations["Country"] == "United States"]

    result = pd.pivot_table(
        usa,
        values='GEM location ID', 
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='nunique', fill_value=0
    ).reset_index()

    result = result.rename(columns=station_dict)
    result.columns = result.columns.get_level_values(0).rename(None)

    for column in station_column_order:
        if column not in list(result.columns):
            result[column] = 0

    # Sort columns such that it has the same order of column_order (i.e. column_order[0] is the first column, column_order[1] is the second, etc.)
    result = result[["Subnational unit (province, state)"] + station_column_order]

    result.loc[result.shape[0]] = ["Total"] + list(result.sum(numeric_only=True))
    result.rename(columns={"Subnational unit (province, state)": 'State'}, inplace=True)
    result.tail()
    #result.to_excel('data/output/Coal power stations in USA.xlsx', index=False)

    # ---- notebook cell 110: Coal Plants in USA (Power Stations)
    _title = 'Coal Plants in USA (Power Stations)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1KrT-znsDR1jrVPoJrQbCP0EHtK7JARYIqLyRsehBwWg/edit?gid=707750972#gid=707750972"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 112: Coal Plants in China (Units)
    _title = 'Coal Plants in China (Units)'
    #this is done

    result = df[df["Country"] == "China"]

    result = pd.pivot_table(
        result,
        values='Capacity (MW)', 
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='count', fill_value=0
    ).reset_index()
    result.columns.name = None
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = status_dict
    )

    column_order = ["Subnational unit (province, state)"] + list(status_dict.values())

    result = result[column_order]
    result.rename(columns={"Subnational unit (province, state)": 'Province/Region'}, inplace=True)
    result.tail()
    #result.to_excel('data/output/Coal power units in China.xlsx', index=False)

    # ---- notebook cell 113: Coal Plants in China (Units)
    _title = 'Coal Plants in China (Units)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1yESp-dY3hHJpgZ5HS-9V8x70eiY0oDqLFJYup0AwkbY/edit#gid=680007428"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 115: Coal Plants in India (Units)
    _title = 'Coal Plants in India (Units)'
    #this is done

    result = df[df["Country"] == "India"]

    result = pd.pivot_table(
        result,
        values='Capacity (MW)', 
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='count', fill_value=0
    ).reset_index()
    result.columns.name = None

    # Ensure pivot has every status key you expect (even if absent)
    for k in status_dict.keys():          # keys are raw status codes like "shelved"
        if k not in result.columns:
            result[k] = 0
    # ------------------------

    # If you use this combined column, make sure these exist too
    for k in ["announced", "pre-permit", "permitted"]:
        if k not in result.columns:
            result[k] = 0
        
    result["Announced + Pre-permit + Permitted"] = result["announced"] + result["permitted"] + result["pre-permit"]

    total  = result.sum(numeric_only=True)

    result.loc[result.shape[0]] = ["Total"] + list(total)

    result = result.rename(
        columns = status_dict
    )

    column_order = ["Subnational unit (province, state)"] + list(status_dict.values())

    result = result[column_order]
    result.rename(columns={"Subnational unit (province, state)": 'State'}, inplace=True)
    result.tail()
    #result.to_excel('data/output/Coal power units in India.xlsx', index=False)

    # ---- notebook cell 116: Coal Plants in India (Units)
    _title = 'Coal Plants in India (Units)'
    sheet_url = "https://docs.google.com/spreadsheets/d/1hHUttK9ijx7lzLJHlRpLg9Vb4PypHTNwXhzRCn2AWos/edit?gid=635930842#gid=635930842"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 118: Coal Plants in USA (Units)
    _title = 'Coal Plants in USA (Units)'
    #this is done

    column_order = list(status_dict.values())

    usa = df[df["Country"] == "United States"]

    result = pd.pivot_table(
        usa,
        values='Capacity (MW)', # Need to count something so decided with capacity
        index='Subnational unit (province, state)', 
        columns='Status',
        aggfunc='count', fill_value=0
    ).reset_index()

    result = result.rename(columns=status_dict)
    result.columns = result.columns.get_level_values(0).rename(None)


    for column in column_order:
        if column not in list(result.columns):
            result[column] = 0

    result["Announced + Pre-permit + Permitted"] = result["Announced"] + result["Pre-permit"] + result["Permitted"]

    # Sort columns 
    result = result[["Subnational unit (province, state)"] + column_order]

    result.loc[result.shape[0]] = ["Total"] + list(result.sum(numeric_only=True))
    result.rename(columns={"Subnational unit (province, state)": 'State'}, inplace=True)
    result.tail()
    #result.to_excel('data/output/Coal power units in USA.xlsx', index=False)

    # ---- notebook cell 119: Coal Plants in USA (Units)
    _title = 'Coal Plants in USA (Units)'
    sheet_url = "https://docs.google.com/spreadsheets/d/13ugjWhOOnGgOV6zpiPqazFdGjs0IRIaJcmeFaAFJfuA/edit?gid=1618255870#gid=1618255870"

    # be sure to put the correct df
    _out(_title, sheet_url, result, tracker_release)

    # ---- notebook cell 120: Coal Plants in USA (Units)
    _title = 'Coal Plants in USA (Units)'


    return tables


# ---------------------------------------------------------------------------------------------
# Checks: each table against its own totals and against the dashboard's aggregates for the same
# release (dashboard_aggregates.csv: analysis, period, geography, category, metric, value,
# plant_type). Both come from the same GCPT, so anything that doesn't match is flagged.
# ---------------------------------------------------------------------------------------------

STATUS_COLUMNS = {
    "Announced": "announced", "Pre-permit": "pre-permit", "Permitted": "permitted",
    "Announced + Pre-permit + Permitted": "Pre-construction", "Construction": "construction",
    "Shelved": "shelved", "Cancelled (since 2010)": "cancelled", "Operating": "operating",
    "Mothballed": "mothballed", "Retired (since 2000)": "retired",
}
STATION_COLUMNS = {
    "Pre-construction": "Pre-construction", "Construction": "construction", "Shelved": "shelved",
    "Cancelled (since 2010)": "cancelled", "Operating": "Operating + Mothballed", "Retired (since 2000)": "retired",
}
DERIVED_ROWS = {"total", "china and india", "outside china and india", "outside china", "percent china"}
TOL = 0.5


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _label(v):
    return str(v).strip()


def _spec(t):
    """What a table can be compared with on the dashboard: (kind, metric, geography of a row)."""
    title, tab, cols = t["title"], t["worksheet_name"] or "", list(t["frame"].columns)
    first = str(cols[0])
    metric = "units" if "(Units)" in title or "Units by" in title else "power_stations" if "Power Stations" in title or "power stations" in title else "capacity_mw"
    place = None
    for c in ["China", "India", "USA"]:
        if f" in {c}" in title:
            place = "United States" if c == "USA" else c
    if place:
        geo = lambda r, p=place: f"{p} — {r}"
    elif first.startswith("Region"):
        geo = lambda r: r.lstrip(" -").strip()
    elif first in ("Country", "Country/Area"):
        geo = lambda r: r
    else:
        geo = None
    if title.startswith("Newly Operating"):
        return ("year_event", "Start year", "capacity_mw", geo)
    if title.startswith("Retired Coal Plant Capacity"):
        return ("year_event", "Retired year", "capacity_mw", geo)
    if title.startswith("Retired Coal Units"):
        return ("year_event", "Retired year", "units", geo)
    if title.startswith("Planned Coal Plant Retirement Capacity"):
        return ("year_event", "Planned retirement", "capacity_mw", geo)
    if title.startswith("Planned Coal Plant Retirement Units"):
        return ("year_event", "Planned retirement", "units", geo)
    if geo and ("Coal Plants" in title or "power stations" in title) and "CO2" not in title and "Combustion" not in title and "Captive" not in title:
        return ("status", None, metric, geo)
    return (None, None, None, None)


def _internal_checks(t):
    """Totals add up: the Total row is the sum of its rows (regions: of the regions), a Total column
    is the sum of its row, and China + India + the rest come to the Total."""
    f = t["frame"]
    first = f.columns[0]
    labels = f[first].map(_label)
    num_cols = [c for c in f.columns[1:] if pd.to_numeric(f[c], errors="coerce").notna().any()]
    out = []
    is_total = labels.str.casefold().eq("total")
    if is_total.any() and num_cols:
        if str(first).startswith("Region"):
            parts = ~labels.str.casefold().isin(DERIVED_ROWS) & ~f[first].astype(str).str.startswith(" - ")
        else:
            parts = ~labels.str.casefold().isin(DERIVED_ROWS)
        tot = f[is_total].iloc[0]
        for c in num_cols:
            want = pd.to_numeric(f.loc[parts, c], errors="coerce").sum()
            got = _num(tot[c])
            if got is not None and abs(got - want) > TOL:
                out.append({"row": "TOTAL", "column": str(c).replace(".0", ""), "table": got, "expected": float(want), "why": "Total row ≠ sum of rows"})
        if str(first).startswith("Region"):
            current, acc = None, None
            rows = list(f.itertuples(index=False))
            def close(cur, acc_):
                if cur is None or acc_ is None:
                    return
                for c in num_cols:
                    a, b = _num(cur[f.columns.get_loc(c)]), acc_.get(c, 0.0)
                    if a is not None and abs(a - b) > TOL:
                        out.append({"row": _label(cur[0]), "column": str(c), "table": a, "expected": b, "why": "Region ≠ sum of its subregions"})
            for r in rows:
                lab = str(r[0])
                if lab.startswith(" - "):
                    if acc is not None:
                        for c in num_cols:
                            acc[c] = acc.get(c, 0.0) + (_num(r[f.columns.get_loc(c)]) or 0.0)
                else:
                    close(current, acc)
                    current, acc = (r, {}) if _label(lab).casefold() not in DERIVED_ROWS else (None, None)
            close(current, acc)
    if "Total" in f.columns:
        parts = [c for c in num_cols if c != "Total"]
        for _, r in f.iterrows():
            vals = [_num(r[c]) for c in parts]
            if any(v is None for v in vals) or _num(r["Total"]) is None:
                continue
            if abs(_num(r["Total"]) - sum(vals)) > TOL:
                out.append({"row": _label(r[first]), "column": "Total", "table": _num(r["Total"]), "expected": sum(vals), "why": "Total column ≠ sum of its row"})
    by = dict(zip(labels.str.casefold(), range(len(f))))
    for a, b in [(["china and india", "outside china and india"], "total"), (["china", "outside china"], "total")]:
        if all(x in by for x in a + [b]):
            for c in num_cols:
                s = sum(_num(f.iloc[by[x]][c]) or 0 for x in a)
                tv = _num(f.iloc[by[b]][c])
                if tv is not None and abs(s - tv) > TOL:
                    out.append({"row": " + ".join(x.title() for x in a), "column": str(c), "table": s, "expected": tv, "why": "Parts ≠ Total"})
    return out


def _dashboard_checks(t, agg, latest_period):
    kind, category, metric, geo = _spec(t)
    if not kind or geo is None or agg is None:
        return None, []
    f = t["frame"]
    first = f.columns[0]
    a = agg[(agg["plant_type"] == "All") & (agg["metric"] == metric) & (agg["analysis"] == kind)]
    if kind == "status":
        a = a[a["period"] == latest_period]
        colmap = STATION_COLUMNS if metric == "power_stations" else STATUS_COLUMNS
        lookup = a.set_index(["geography", "category"])["value"].to_dict()
        cols = [c for c in f.columns[1:] if c in colmap]
        key = lambda g, c: (g, colmap[c])
    else:
        a = a[a["category"] == category]
        lookup = a.set_index(["geography", "period"])["value"].to_dict()
        cols = [c for c in f.columns[1:] if re.fullmatch(r"\d{4}(\.0)?", str(c))]
        key = lambda g, c: (g, str(int(float(c))))
    geos = set(a["geography"].astype(str))
    out, compared = [], 0
    for _, r in f.iterrows():
        lab = _label(r[first])
        if lab.casefold() in DERIVED_ROWS:
            continue
        g = geo(str(r[first]))
        if g not in geos:
            if any(_num(r[c]) for c in cols):
                out.append({"row": lab, "column": "", "table": None, "expected": None, "why": f"“{g}” is not a dashboard place"})
            continue
        for c in cols:
            v = _num(r[c])
            if v is None:
                continue
            d = float(lookup.get(key(g, c), 0.0))
            compared += 1
            if abs(v - d) > TOL:
                out.append({"row": lab, "column": str(c).replace(".0", ""), "table": v, "expected": d, "why": "Differs from the dashboard"})
    what = {"status": "status totals", "year_event": f"{category} by year"}[kind]
    return f"Dashboard {what} ({ {'capacity_mw': 'MW', 'units': 'units', 'power_stations': 'power stations'}[metric] }, {compared:,} cells)", out


# The GCPT columns the tables (and their checks) use. Published dashboards keep just these, as
# summary_input.csv, so the Summary tables page also works from a shared dashboard link.
SUMMARY_INPUT_COLUMNS = [
    "GEM location ID", "Country/Area", "Capacity (MW)", "Status", "Start year", "Retired year",
    "Planned retirement", "Combustion technology", "Subnational unit (province, state)", "Subregion",
    "Region", "Captive", "Annual CO2 (million tonnes / annum)", "Lifetime CO2 (million tonnes)",
]

STANDARD_STATUSES = ["announced", "pre-permit", "permitted", "construction", "shelved", "cancelled", "operating", "mothballed", "retired"]


def input_notes(units):
    """Things in the GCPT itself that change the tables: statuses the notebook doesn't recognise
    (left out of every status column), units without a region (left out of the region tables), and
    units that are not retired but have a retired year."""
    notes = []
    if units is None:
        return notes
    st = units["Status"].astype(str).str.strip()
    odd = units[~st.isin(STANDARD_STATUSES)]
    if len(odd):
        kinds = ", ".join(f"“{k}” ({v:,})" for k, v in odd["Status"].astype(str).value_counts().items())
        notes.append(f"{len(odd):,} units ({odd['Capacity (MW)'].sum():,.0f} MW) have a status the tables don’t recognise, so they are left out of every status column: {kinds}. The dashboard reads these as their main status.")
    for col in ["Region", "Subregion"]:
        if col in units.columns and units[col].isna().any():
            miss = units[units[col].isna()]
            notes.append(f"{len(miss):,} units have no {col.lower()} ({', '.join(sorted(miss['Country/Area'].astype(str).unique())[:6])}), so they are missing from the region tables.")
    if "Retired year" in units.columns:
        stray = units[~st.str.lower().eq("retired") & pd.to_numeric(units["Retired year"], errors="coerce").notna()]
        if len(stray):
            notes.append(f"{len(stray):,} units that are not retired have a retired year ({stray['Capacity (MW)'].sum():,.0f} MW). The retirement tables count only retired units.")
    return notes


def check_tables(tables, agg=None, latest_period=None, units=None):
    """One result per table: internal checks, a dashboard comparison where one exists, and notes
    that explain known differences."""
    results = []
    stray = None
    if units is not None and "Retired year" in units.columns:
        st = units["Status"].astype(str).str.lower()
        stray = units[~st.eq("retired") & pd.to_numeric(units["Retired year"], errors="coerce").notna()]
    for t in tables:
        issues = _internal_checks(t)
        against, diffs = _dashboard_checks(t, agg, latest_period)
        notes = []
        if t["title"].startswith("Retired Coal") and diffs and stray is not None and len(stray):
            notes.append(f"{len(stray):,} units that are not retired have a retired year ({stray['Capacity (MW)'].sum():,.0f} MW); the dashboard counts their retired year, this table does not.")
        if "Combustion" in t["title"] and units is not None:
            cfb = units[units["Combustion technology"].astype(str).str.replace("/CCS", "") == "CFB"]
            if len(cfb):
                notes.append(f"The notebook leaves out CFB units ({len(cfb):,} units, {cfb['Capacity (MW)'].sum():,.0f} MW).")
        results.append({"internal": issues, "against": against, "diffs": diffs, "notes": notes,
                        "status": "Differs" if (issues or diffs) else ("Matches" if against else "Totals add up")})
    return results


# ---------------------------------------------------------------------------------------------
# Excel download: one tab per sheet, laid out as in Google Sheets (title rows, release line in
# row 4, header in row 8) with the same colours, so the PM can review it offline.
# ---------------------------------------------------------------------------------------------

def tab_label(t):
    return t["worksheet_name"] or t["title"]


def release_line(tracker_release):
    return f"This data is based on the Global Coal Plant Tracker, updated {tracker_release} (Download here)"


def write_xlsx(tables, tracker_release, path):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    teal, off, grey, black = "004A63", "F2F2EB", "D9D9D9", "000000"
    thin = lambda c: Border(*(Side(style="thin", color=c),) * 4)
    wb = Workbook()
    wb.remove(wb.active)
    used = set()
    for t in tables:
        headers, rows = prepare_table(t["frame"])
        name = re.sub(r"[\[\]:*?/\\]", " ", tab_label(t))[:31].strip()
        base, k = name, 2
        while name.lower() in used:
            name = f"{base[:28]} {k}"; k += 1
        used.add(name.lower())
        ws = wb.create_sheet(name)
        ws["A1"] = t["title"]; ws["A1"].font = Font(name="Plus Jakarta Sans", size=14, bold=True)
        ws["A2"] = "Global Coal Plant Tracker, Global Energy Monitor"; ws["A2"].font = Font(name="Plus Jakarta Sans", size=10)
        ws["A4"] = release_line(tracker_release); ws["A4"].font = Font(name="Plus Jakarta Sans", size=12, color="FE4F2D")
        ws["A6"] = f"Google Sheet: {t['sheet_url']}" + (f" · tab “{t['worksheet_name']}”" if t["worksheet_name"] else " · first tab")
        ws["A6"].font = Font(name="Plus Jakarta Sans", size=8, color="7A888D")
        for j, h in enumerate(headers, start=1):
            c = ws.cell(row=8, column=j, value=h)
            c.font = Font(name="Plus Jakarta Sans", size=8, bold=True, color=off)
            c.fill = PatternFill("solid", fgColor=teal); c.border = thin(black)
            c.alignment = Alignment(wrap_text=True, vertical="bottom", horizontal="right" if re.fullmatch(r"\d{4}", h) else None)
        for i, row in enumerate(rows, start=9):
            total = str(row[0]).strip().upper() == "TOTAL"
            for j, v in enumerate(row, start=1):
                c = ws.cell(row=i, column=j, value=v if v != "" else None)
                c.font = Font(name="Plus Jakarta Sans", size=8, bold=total, color=off if total else black)
                if total:
                    c.fill = PatternFill("solid", fgColor=teal)
                elif j == 1:
                    c.fill = PatternFill("solid", fgColor=off)
                c.border = thin(black if total and j == 1 else grey)
                if j > 1:
                    c.number_format = "#,##0"; c.alignment = Alignment(horizontal="right")
        ws.freeze_panes = "B9"
        ws.column_dimensions["A"].width = 30
    wb.save(path)
