import { jdDiffTool } from "./jd-diff.js";
import { proposeBulletTool } from "./propose-bullet.js";
import { readProfileTool } from "./read-profile.js";
import { readResumeTool } from "./read-resume.js";
import { saveMemoryTool } from "./save-memory.js";
import { updateResumeTool } from "./update-resume.js";

// Tool keys are the names the model sees and the names TraceList maps to Chinese
// titles, so they must stay identical to the tool ids.
export const resumeTools = {
  read_profile: readProfileTool,
  read_resume: readResumeTool,
  jd_diff: jdDiffTool,
  propose_bullet: proposeBulletTool,
  update_resume: updateResumeTool,
  save_memory: saveMemoryTool,
};
