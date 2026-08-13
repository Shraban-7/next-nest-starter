import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as p from "@clack/prompts";
import { detectProject } from "../engine/detect.js";
import { writeFiles } from "../engine/write.js";
import { generateCrud, parseFields, prismaModelSnippet } from "../generators/crud.js";
import { pascal, kebab, plural } from "../lib/strings.js";
import { apiRoot, posix } from "../engine/paths.js";

export async function makeCrudCommand(resource: string, options?: { fields?: string; yes?: boolean }) {
  const project = await detectProject();
  const rawFields =
    options?.fields ??
    String(
      await p.text({
        message: "Fields (name:string|required,slug:string|unique)",
        initialValue: "name:string|required",
      }),
    );
  const fields = parseFields(
    rawFields
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );
  const files = generateCrud(project.blueprint, resource, fields);
  p.note(Object.keys(files).join("\n"), `CRUD ${resource}`);
  if (!options?.yes) {
    const confirmed = await p.confirm({ message: "Write these files?" });
    if (p.isCancel(confirmed) || !confirmed) {
      p.cancel("Cancelled");
      return;
    }
  }
  await writeFiles(project.root, files);
  if (project.hasPrisma) {
    const schemaPath = join(project.root, apiRoot(project.blueprint), "prisma", "schema.prisma");
    const current = await readFile(schemaPath, "utf8");
    const snippet = prismaModelSnippet(resource, fields);
    if (!current.includes(`model ${pascal(resource)} `)) {
      await writeFile(schemaPath, `${current.trimEnd()}\n${snippet}\n`, "utf8");
    }
  }
  p.outro(`Generated ${resource} CRUD. Register ${pascal(resource)}Module in app.module.ts.`);
}

export async function makeResourceCommand(resource: string) {
  return makeCrudCommand(resource, { fields: "name:string|required", yes: true });
}

export async function makeModuleCommand(name: string) {
  const project = await detectProject();
  const slug = kebab(name);
  const moduleName = plural(slug);
  const className = pascal(name);
  const base = posix(apiRoot(project.blueprint), "src", "modules", moduleName);
  await writeFiles(project.root, {
    [posix(base, `${moduleName}.module.ts`)]: `import { Module } from "@nestjs/common";
import { ${className}Controller } from "./${moduleName}.controller";
import { ${className}Service } from "./${moduleName}.service";

@Module({
  controllers: [${className}Controller],
  providers: [${className}Service],
  exports: [${className}Service],
})
export class ${className}Module {}
`,
    [posix(base, `${moduleName}.controller.ts`)]: `import { Controller, Get } from "@nestjs/common";
import { ${className}Service } from "./${moduleName}.service";

@Controller({ path: "${moduleName}", version: "1" })
export class ${className}Controller {
  constructor(private readonly service: ${className}Service) {}

  @Get()
  list() {
    return this.service.list();
  }
}
`,
    [posix(base, `${moduleName}.service.ts`)]: `import { Injectable } from "@nestjs/common";

@Injectable()
export class ${className}Service {
  list() {
    return [];
  }
}
`,
  });
  p.outro(`Created ${className}Module. Import it from AppModule.`);
}
