import { app, BrowserWindow, dialog, Menu, session } from "electron";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import type { RunningServer } from "../server/index.js";

type ServerModule = {
  startServer: () => Promise<RunningServer>;
};

const appId = "com.resumecopilot.app";

let mainWindow: BrowserWindow | null = null;
let runningServer: RunningServer | null = null;

function configurePermissions(origin: string): void {
  const defaultSession = session.defaultSession;
  const allowedPermissions = new Set([
    "media",
    "clipboard-read",
    "clipboard-sanitized-write",
  ]);

  defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      const requestingUrl = details.requestingUrl || webContents.getURL();
      callback(
        allowedPermissions.has(permission) && requestingUrl.startsWith(origin),
      );
    },
  );

  defaultSession.setPermissionCheckHandler(
    (_webContents, permission, requestingOrigin) =>
      allowedPermissions.has(permission) && requestingOrigin.startsWith(origin),
  );
}

function configureDownloads(): void {
  session.defaultSession.on("will-download", (_event, item) => {
    const window = mainWindow;

    if (window === null) {
      item.cancel();
      return;
    }

    const savePath = dialog.showSaveDialogSync(window, {
      title: "保存文件",
      defaultPath: join(app.getPath("downloads"), item.getFilename()),
    });

    if (savePath === undefined || savePath.length === 0) {
      item.cancel();
      return;
    }

    item.setSavePath(savePath);
  });
}

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 820,
    show: false,
    autoHideMenuBar: true,
    title: "",
    backgroundColor: "#ffffff",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  return window;
}

function buildSplashUrl(): string {
  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { height: 100%; margin: 0; display: grid; place-items: center; background: #ffffff; }
      .spinner { width: 32px; height: 32px; border: 3px solid #e5e7eb; border-top-color: #111827; border-radius: 50%; animation: spin 0.9s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
    </style>
  </head>
  <body><div class="spinner"></div></body>
</html>`;

  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

async function bootstrap(): Promise<void> {
  const baseDir =
    process.env.PORTABLE_EXECUTABLE_DIR?.trim() || app.getPath("userData");
  const dataDir =
    process.env.RESUME_COPILOT_DATA_DIR?.trim() || join(baseDir, "data");
  const distDir = join(app.getAppPath(), "dist");

  process.env.NODE_ENV = "production";
  process.env.RESUME_COPILOT_EMBEDDED = "1";
  process.env.RESUME_COPILOT_DATA_DIR = dataDir;
  process.env.RESUME_COPILOT_DIST_DIR = distDir;
  process.env.RESUME_COPILOT_ENV_FILE = join(baseDir, ".env");

  Menu.setApplicationMenu(null);

  const window = createMainWindow();
  mainWindow = window;

  window.once("ready-to-show", () => {
    window.show();
  });

  window.on("closed", () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  await window.loadURL(buildSplashUrl());

  const serverModulePath = join(__dirname, "..", "dist-server", "index.cjs");

  if (!existsSync(serverModulePath)) {
    throw new Error(`服务端构建产物不存在：${serverModulePath}`);
  }

  const { startServer } = (await import(
    pathToFileURL(serverModulePath).href
  )) as ServerModule;

  runningServer = await startServer();
  const origin = `http://127.0.0.1:${runningServer.port}`;

  configurePermissions(origin);
  configureDownloads();

  window.webContents.setWindowOpenHandler(({ url }) => {
    return url.startsWith(origin) ? { action: "allow" } : { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(origin)) {
      event.preventDefault();
    }
  });

  await window.loadURL(origin);
}

function shutdownServer(): void {
  if (runningServer === null) {
    return;
  }

  const server = runningServer;
  runningServer = null;
  void server.close();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId(appId);

  app.on("second-instance", () => {
    if (mainWindow !== null) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }

      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.on("window-all-closed", () => {
    app.quit();
  });

  app.on("before-quit", () => {
    shutdownServer();
  });

  app
    .whenReady()
    .then(bootstrap)
    .catch((error: unknown) => {
      console.error("Failed to start ResumeCopilot", error);
      dialog.showErrorBox(
        "启动失败",
        error instanceof Error ? error.message : String(error),
      );
      app.quit();
    });
}
