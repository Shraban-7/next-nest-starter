import { FEATURE_BY_ID, featureIdsFor } from "./features.js";
import type { Blueprint, EnvVar, FeatureDefinition } from "../types.js";

export class FeatureResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeatureResolutionError";
  }
}

export function resolveFeatures(requested: string[], blueprint?: Blueprint): FeatureDefinition[] {
  const resolved = new Set<string>();
  const visiting = new Set<string>();

  const visit = (id: string) => {
    if (resolved.has(id)) return;
    if (visiting.has(id)) {
      throw new FeatureResolutionError(`Circular feature dependency involving "${id}".`);
    }
    const feature = FEATURE_BY_ID.get(id);
    if (!feature) {
      throw new FeatureResolutionError(`Unknown feature "${id}".`);
    }
    visiting.add(id);
    for (const dep of feature.dependencies) {
      visit(dep);
    }
    visiting.delete(id);
    resolved.add(id);
  };

  const seed = requested.length > 0 ? requested : blueprint ? featureIdsFor(blueprint) : [];
  for (const id of seed) {
    visit(id);
  }

  const features = [...resolved].map((id) => FEATURE_BY_ID.get(id)!);

  for (const feature of features) {
    for (const conflict of feature.conflicts) {
      if (resolved.has(conflict)) {
        throw new FeatureResolutionError(
          `Feature "${feature.id}" conflicts with "${conflict}". Resolve the conflict before continuing.`,
        );
      }
    }
  }

  return features;
}

export function collectEnvVars(features: FeatureDefinition[]): EnvVar[] {
  const seen = new Set<string>();
  const vars: EnvVar[] = [];
  for (const feature of features) {
    for (const env of feature.environmentVariables) {
      if (seen.has(env.key)) continue;
      seen.add(env.key);
      vars.push(env);
    }
  }
  return vars;
}

export function collectDockerServices(features: FeatureDefinition[]): string[] {
  return [...new Set(features.flatMap((feature) => feature.dockerServices ?? []))];
}

export function mergePackages(features: FeatureDefinition[]) {
  const packages = {
    root: {} as Record<string, string>,
    api: {} as Record<string, string>,
    web: {} as Record<string, string>,
    devRoot: {} as Record<string, string>,
    devApi: {} as Record<string, string>,
    devWeb: {} as Record<string, string>,
  };

  for (const feature of features) {
    Object.assign(packages.root, feature.packages.root);
    Object.assign(packages.api, feature.packages.api);
    Object.assign(packages.web, feature.packages.web);
    Object.assign(packages.devRoot, feature.packages.devRoot);
    Object.assign(packages.devApi, feature.packages.devApi);
    Object.assign(packages.devWeb, feature.packages.devWeb);
  }

  return packages;
}
