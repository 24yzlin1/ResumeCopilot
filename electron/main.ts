import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  nativeTheme,
  session,
} from "electron";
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

function usesWindowControlsOverlay(): boolean {
  return process.platform === "win32" || process.platform === "linux";
}

function titleBarOverlayColors(): { color: string; symbolColor: string } {
  return nativeTheme.shouldUseDarkColors
    ? { color: "#0a0a0a", symbolColor: "#fafafa" }
    : { color: "#ffffff", symbolColor: "#171717" };
}

function syncTitleBarOverlay(window: BrowserWindow): void {
  if (!usesWindowControlsOverlay()) {
    return;
  }

  window.setTitleBarOverlay({
    ...titleBarOverlayColors(),
    height: 36,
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
    ...(usesWindowControlsOverlay()
      ? {
          titleBarStyle: "hidden" as const,
          titleBarOverlay: {
            ...titleBarOverlayColors(),
            height: 36,
          },
        }
      : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, "preload.cjs"),
    },
  });

  return window;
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

  syncTitleBarOverlay(window);

  nativeTheme.on("updated", () => {
    if (mainWindow !== null) {
      syncTitleBarOverlay(mainWindow);
    }
  });

  window.once("ready-to-show", () => {
    window.show();
  });

  window.on("closed", () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  const serverModulePath = join(__dirname, "..", "dist-server", "index.cjs");

  if (!existsSync(serverModulePath)) {
    throw new Error(`Server bundle not found: ${serverModulePath}`);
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
        "Startup Failed",
        error instanceof Error ? error.message : String(error),
      );
      app.quit();
    });
}
