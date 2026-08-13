import { detectProject } from "../engine/detect.js";
import { pretty } from "../lib/json.js";

export async function configCommand() {
  const project = await detectProject();
  console.log(pretty(project.blueprint));
}
