import { writeFile } from "node:fs/promises";
import * as p from "@clack/prompts";
import { detectProject } from "../engine/detect.js";
import { pretty } from "../lib/json.js";
import { toStarterJson } from "../schema/starter-json.js";
import type { Blueprint } from "../types.js";

export async function removeCommand(featureId: string, options?: { yes?: boolean }) {
  const project = await detectProject();
  if (!options?.yes) {
    const confirmed = await p.confirm({
      message: `Remove ${featureId} from starter.json? User code will not be deleted automatically.`,
    });
    if (p.isCancel(confirmed) || !confirmed) {
      p.cancel("Cancelled");
      return;
    }
  }

  const blueprint: Blueprint = {
    ...project.blueprint,
    features: project.blueprint.features.filter((item) => item !== featureId),
    redis: featureId === "redis" ? false : project.blueprint.redis,
    queues: featureId === "queues" ? false : project.blueprint.queues,
    docker: featureId === "docker" ? false : project.blueprint.docker,
    payments:
      featureId === "stripe"
        ? project.blueprint.payments.filter((item) => item !== "stripe")
        : project.blueprint.payments,
  };
  await writeFile(project.starterJsonPath, pretty(toStarterJson(blueprint)), "utf8");
  p.outro(`Removed ${featureId} from the registry. Delete generated files manually if they are unused.`);
}
