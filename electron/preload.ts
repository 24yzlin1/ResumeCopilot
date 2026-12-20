import { contextBridge } from "electron";

contextBridge.exposeInMainWorld("resumeCopilotDesktop", {
  isElectron: true,
});
