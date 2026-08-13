import { detectProject } from "../engine/detect.js";
import { validateCombinations } from "../schema/validate-combo.js";
import { blueprintSchema } from "../schema/starter-json.js";
import { resolveFeatures } from "../registry/resolve.js";
import { featureIdsFor } from "../registry/features.js";

export async function validateCommand() {
  const project = await detectProject();
  const parsed = blueprintSchema.safeParse(project.blueprint);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => issue.message).join("\n"));
  }
  const errors = validateCombinations(parsed.data);
  resolveFeatures(featureIdsFor(parsed.data), parsed.data);
  if (errors.length) {
    throw new Error(errors.join("\n"));
  }
  console.log("starter.json is valid for Next.js + NestJS + PostgreSQL.");
}
