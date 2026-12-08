# GCPT internal dashboard generator

A browser-based workflow for building the enriched Global Coal Plant Tracker and publishing the internal GCPT dashboard. Project managers can start from a raw GCPT database export or skip directly to the dashboard when they already have a finalized GCPT workbook.

## Privacy

Input files are processed locally in a browser worker. Published dashboard releases are the only generated data stored by Apps Script. The Ember API key remains in Apps Script properties, and only the reference rows needed for the GCPT calculation are sent to an authorized project manager's browser.

## Run locally

The application must be served over HTTP because it uses a web worker and loads Pyodide.

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in a current browser.

## Publish

GitHub Pages deployment is configured in `.github/workflows/pages.yml`. In the repository settings, choose **GitHub Actions** as the Pages source.

## Inputs

- Raw GCPT `.csv` or `.xlsx` database export (when using **Build the GCPT**)
- Status-history `.csv` or `.xlsx` containing `GEM unit/phase ID` and H1/H2 status columns
- Latest GCPT `.xlsx` containing the required Units fields
- A new reporting-period label such as `H1 2027`

## Apps Script configuration

The GCPT builder is available in the internal Apps Script deployment. Add these Script Properties before deploying:

- `EMBER_API_KEY`: Ember API key used for yearly coal generation
- `GCPT_COMMITMENTS_SHEET_ID`: optional; defaults to the current coal phaseout/net-zero workbook
- `GCPT_COMMITMENTS_TAB`: optional; defaults to `combined`

The manifest requests Google Sheets access in addition to the existing Drive, external request, and user-email scopes. Apps Script requires the full Sheets scope for `SpreadsheetApp.openById`, although this application only reads the commitments table. After adding the property and updated manifest, create a new deployment version so Google can request the added authorization once.

