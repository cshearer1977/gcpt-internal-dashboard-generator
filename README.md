# GCPT internal dashboard generator

A browser-based generator for the internal Global Coal Plant Tracker dashboard. Users provide a status-history export and the latest GCPT workbook; the application runs the established validation and aggregation pipeline and displays the resulting dashboard as interactive HTML pages.

Current working version is here: https://cshearer1977.github.io/gcpt-internal-dashboard-generator/?v=20261201.18

## Privacy

Input files are processed locally in a browser worker. They are not uploaded to GitHub or to an application server. Source data, generated spreadsheets, JSON exports, and environment files are excluded by `.gitignore`.

## Run locally

The application must be served over HTTP because it uses a web worker and loads Pyodide.

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in a current browser.

## Publish

GitHub Pages deployment is configured in `.github/workflows/pages.yml`. In the repository settings, choose **GitHub Actions** as the Pages source.

## Inputs

- Status-history `.csv` or `.xlsx` containing `GEM unit/phase ID` and H1/H2 status columns
- Latest GCPT `.xlsx` containing the required Units fields
- A new reporting-period label such as `H1 2027`

