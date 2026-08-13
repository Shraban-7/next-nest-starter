import type { Architecture, Blueprint } from "../types.js";

export function posix(...parts: string[]): string {
  return parts
    .filter(Boolean)
    .join("/")
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/");
}

export function isWorkspace(blueprint: Blueprint): boolean {
  return blueprint.monorepo !== "none";
}

export function apiRoot(blueprint: Blueprint): string {
  return isWorkspace(blueprint) ? "apps/api" : "api";
}

export function webRoot(blueprint: Blueprint): string {
  return isWorkspace(blueprint) ? "apps/web" : "web";
}

export function usesDomainFolders(architecture: Architecture): boolean {
  return ["clean", "hexagonal", "ddd"].includes(architecture);
}

export function apiSrc(blueprint: Blueprint, ...parts: string[]): string {
  return posix(apiRoot(blueprint), "src", ...parts);
}

export function moduleDir(blueprint: Blueprint, moduleName: string): string {
  if (usesDomainFolders(blueprint.architecture)) {
    return apiSrc(blueprint);
  }
  return apiSrc(blueprint, "modules", moduleName);
}

export function moduleFiles(blueprint: Blueprint, moduleName: string) {
  const base = moduleDir(blueprint, moduleName);
  if (usesDomainFolders(blueprint.architecture)) {
    return {
      module: posix(base, "presentation", `${moduleName}.module.ts`),
      controller: posix(base, "presentation", `${moduleName}.controller.ts`),
      service: posix(base, "application", `${moduleName}.service.ts`),
      repository: posix(base, "infrastructure", `${moduleName}.repository.ts`),
      entity: posix(base, "domain", `${moduleName}.entity.ts`),
      dto: posix(base, "presentation", "dto"),
      tests: posix(base, "application", `${moduleName}.service.spec.ts`),
    };
  }
  return {
    module: posix(base, `${moduleName}.module.ts`),
    controller: posix(base, `${moduleName}.controller.ts`),
    service: posix(base, `${moduleName}.service.ts`),
    repository: posix(base, `${moduleName}.repository.ts`),
    entity: posix(base, "entities", `${moduleName}.entity.ts`),
    dto: posix(base, "dto"),
    tests: posix(base, "tests", `${moduleName}.service.spec.ts`),
  };
}

export function includeRepository(architecture: Architecture): boolean {
  return ![
    "mvc",
  ].includes(architecture);
}
