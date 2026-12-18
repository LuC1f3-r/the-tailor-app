# Darzi: installing, invoices and backups

A short guide for the shop.

## Installing on a Mac

1. Open `Darzi-1.0.0-arm64.dmg` and drag **Darzi** into **Applications**.
2. The first time, **right-click Darzi → Open → Open**. The app isn't signed with an Apple certificate yet, so a plain double-click shows a warning the first time.
3. This build is for Apple-silicon Macs (M1, M2, M3, M4). An older Intel Mac needs the macOS build from the GitHub workflow instead.

For Windows, use the `.exe` from the GitHub workflow. Windows may show "Windows protected your PC" the first time. Click **More info → Run anyway**.

## First-time setup

Open **Settings → Shop & Invoice** and fill in:

- shop name
- shop phone
- shop address
- UPI ID
- shop logo and invoice terms, if you want them on the bill

The UPI QR appears when the order has a balance due. Darzi uses the Modern Tailors logo from the reference invoice unless you upload a replacement.

## Invoices

1. Open an order and click **Download Invoice**.
2. Choose where to save the PDF. You can then send it on WhatsApp.

What the invoice shows:

- Each outfit, with quantity, rate and extras such as lining.
- The total, what has been paid, and the balance.
- If money is still owed, a **Scan to pay** UPI QR code for exactly the balance.

Making cost and profit are **never** printed on the invoice.

## Backups

Darzi creates a backup at startup if you have saved customer data and the last backup is about a day old. By default it goes to `Documents/Darzi Backups`. The working database stays on this computer.

- **Settings → Backup & Restore → Change** lets you pick another folder. For a fully local setup, use **Backup Now** while a USB drive is connected, or copy a saved backup to the drive and store it separately.
- **Backup Now** makes a backup straight away, for example before updating the app.
- Only the newest 20 backups are kept.

## Restoring

Use this on a new computer, or after a mistake.

1. Go to **Settings → Backup & Restore**.
2. Click **Restore** next to a backup in the list, or **Restore from File…** to choose one from a pen drive.
3. Darzi shows how many customers and orders that backup has. Click **Restore and Restart**.

Restoring replaces everything with that backup. Darzi saves today's data as a backup first, marked "Before restore", so a wrong choice can be undone.

## Running from source

After `npm ci`, run `npm run rebuild:native` before starting Electron or running its tests. This builds the native SQLite dependency for Electron. Start the app with `npm run dev`.
