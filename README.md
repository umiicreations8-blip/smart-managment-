# MTR Material Management

Mobile-friendly material control website for MTR operations.

## Modules
- Dashboard with Store / Floor WIP overview and low-stock alerts
- Items Management with item-code lookup
- Store Inventory
- Floor Inventory / WIP
- Issue Material: Store stock decreases and Floor WIP increases
- Received Records: record-only workflow; does not change stock balances
- Transaction History, search, CSV export, PDF print, and JSON backup

## Low-stock thresholds
- KGS: below 100
- NOS: below 500
- MTR: below 500
- SET: below 100
- PAD: below 100

## Important data note
This first website version stores data in the browser's local storage. Data does not automatically synchronize across different phones or browsers. Configure a shared database and authentication before using it as a multi-user production system.

## Hosting
A GitHub Actions workflow in `.github/workflows/deploy.yml` deploys the root website to GitHub Pages.

Deployment workflow refreshed on 2026-12-14.
