# Darzi — The Tailor App

Darzi is a desktop app for managing tailoring customers, measurements, orders, payments, and PDF invoices. It is designed for one shop user and stores its data in a local SQLite database.

## Install and open on Windows

1. Get the Windows x64 installer, `Darzi Setup 1.0.0.exe`, from the maintainer.
2. Open the installer and follow the prompts.
3. Launch **Darzi** from the Start menu or desktop shortcut.

The Windows installer runs on its own. Node.js is needed only when running or building from source. Installers are distributed separately from the source repository.

## Run from source on Windows

Use Node.js 20 with its bundled npm to match the build workflow. Open PowerShell in the project folder and run:

```powershell
npm.cmd ci
npm.cmd run rebuild:native
npm.cmd run build:electron
npm.cmd exec -- vite
```

`rebuild:native` prepares the SQLite module for Electron. Leave that PowerShell window running. Once Vite is ready on port `5173`, open a second PowerShell window in the same project folder:

```powershell
$env:NODE_ENV = "development"
npm.cmd exec -- electron .
```

Use the Electron window for real local storage. Opening the Vite URL in a regular browser starts a demo with sample data.

On macOS, you can run `npm ci`, `npm run rebuild:native`, then `npm run dev`.

## First launch

1. Open **Settings → Shop & Invoice** and enter the shop details. Leave the UPI ID blank until you are ready to accept QR payments.
2. Add a customer and create an order. Open the order and select **Download Invoice** to save a PDF.
3. Use **Settings → Backup & Restore → Backup Now** to save a copy of the local database.

## Build the Windows installer

On Windows, run this from the project folder after installing dependencies:

```powershell
npm.cmd run build:win
```

The installer is generated in `release/`. To check compilation without packaging, run `npm.cmd run build`.

For more on invoices and restoring backups, see the [shop guide](context/shop-guide-install-invoice-backup.md).
