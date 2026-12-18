import "./userDataOverride.js";
import { app, BrowserWindow, dialog, Menu, shell } from "electron";
import path from "path";
import { fileURLToPath } from "url";

process.on("unhandledRejection", (reason, promise) => {
  console.error("[main] Unhandled Rejection at:", promise, "reason:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("[main] Uncaught Exception:", error);
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDevelopment = !app.isPackaged && process.env.NODE_ENV === "development";

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 720,
    title: "Darzi",
    icon: path.join(__dirname, "../resources/icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDevelopment) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../renderer/index.html"));
  }

  // Links that open a new window (WhatsApp, UPI apps) go to the system browser, not an
  // Electron window. Only web links; anything else is dropped.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function setAppMenu({ menuBackup, menuRestore }: typeof import("./ipc/backup.js")) {
  const developerItems: Electron.MenuItemConstructorOptions[] = isDevelopment ? [
    { role: "reload" },
    { role: "forceReload" },
    { role: "toggleDevTools" },
    { type: "separator" },
  ] : [];

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: "File",
      submenu: [
        { label: "Backup Now", click: () => void menuBackup(mainWindow) },
        { label: "Restore...", click: () => void menuRestore(mainWindow) },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "View",
      submenu: [
        ...developerItems,
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
  ]));
}

app.whenReady().then(async () => {
  try {
    // Loading the IPC module also opens and migrates the database. Catch failures before
    // showing the workspace, so users can't enter data with a broken connection.
    const { createApiHandlers } = await import("./ipc/index.js");
    const backup = await import("./ipc/backup.js");
    createApiHandlers();
    console.log("[main] API handlers registered");
    setAppMenu(backup);
    backup.scheduleAutoBackup();
  } catch (err) {
    console.error("[main] Could not initialize local storage:", err);
    dialog.showErrorBox(
      "Darzi couldn’t open local data",
      "Check that your disk has free space, then reopen Darzi. If the problem continues, keep your backup files and contact whoever set up the app."
    );
    app.quit();
    return;
  }

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
