import type { Blueprint, GenerationPlan } from "../types.js";
import { collectDockerServices, collectEnvVars, mergePackages, resolveFeatures } from "../registry/resolve.js";
import { featureIdsFor } from "../registry/features.js";
import { generateApi } from "./api.js";
import { generateCursorRules, generateDocs } from "./docs.js";
import { generateEnvExample, generateDocker, generateRoot } from "./root.js";
import { generatePrisma } from "./prisma.js";
import { generateWeb } from "./web.js";
import { mergeFiles, type FileMap } from "./files.js";

export function generateProjectFiles(blueprint: Blueprint): FileMap {
  const features = resolveFeatures(featureIdsFor(blueprint), blueprint);
  const env = collectEnvVars(features);
  const dockerServices = collectDockerServices(features);

  return mergeFiles(
    generateRoot(blueprint),
    { ".env.example": generateEnvExample(blueprint, env) },
    generateDocker(blueprint, dockerServices),
    generatePrisma(blueprint),
    generateApi(blueprint),
    generateWeb(blueprint),
    generateDocs(blueprint, env),
    generateCursorRules(blueprint),
  );
}

export function buildPlan(blueprint: Blueprint, files: FileMap): GenerationPlan {
  const features = resolveFeatures(featureIdsFor(blueprint), blueprint);
  return {
    packages: mergePackages(features),
    files: Object.entries(files).map(([path, content]) => ({
      path,
      action: "create" as const,
      content,
      reason: "project generation",
    })),
    environmentVariables: collectEnvVars(features),
    dockerServices: collectDockerServices(features),
    databaseChanges: blueprint.orm === "prisma" ? ["Prisma schema and initial User/auth models"] : [],
    warnings: [
      ...(blueprint.orm !== "prisma"
        ? ["Prisma is the fully wired ORM in this generator. Drizzle/TypeORM emit packages and config; wire adapters before production use."]
        : []),
      ...(blueprint.database === "mongodb"
        ? ["MongoDB is an explicit extension. This specification is for PostgreSQL."]
        : []),
    ],
  };
}
