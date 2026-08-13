import type { Blueprint, CrudField, CrudFieldType } from "../types.js";
import { apiRoot, includeRepository, posix, webRoot } from "../engine/paths.js";
import { camel, kebab, pascal, plural, title } from "../lib/strings.js";
import type { FileMap } from "./files.js";

export function parseFields(raw: string[]): CrudField[] {
  return raw.map((entry) => {
    const [name, ...rest] = entry.split(":");
    if (!name) throw new Error(`Invalid field: ${entry}`);
    const tokens = rest.join(":").split("|");
    const type = (tokens[0] || "string") as CrudFieldType;
    const flags = new Set(tokens.slice(1));
    const relation = [...flags].find((flag) => flag.startsWith("relation:"))?.split(":")[1];
    return {
      name,
      type,
      required: flags.has("required"),
      unique: flags.has("unique"),
      relation,
    };
  });
}

export function generateCrud(blueprint: Blueprint, resource: string, fields: CrudField[]): FileMap {
  const name = pascal(resource);
  const slug = kebab(resource);
  const moduleName = plural(slug);
  const camelName = camel(resource);
  const files: FileMap = {};
  const src = posix(apiRoot(blueprint), "src", "modules", moduleName);

  files[posix(src, `${moduleName}.module.ts`)] = `import { Module } from "@nestjs/common";
import { ${name}Controller } from "./${moduleName}.controller";
import { ${name}Service } from "./${moduleName}.service";
${includeRepository(blueprint.architecture) ? `import { ${name}Repository } from "./${moduleName}.repository";` : ""}

@Module({
  controllers: [${name}Controller],
  providers: [${name}Service${includeRepository(blueprint.architecture) ? `, ${name}Repository` : ""}],
  exports: [${name}Service],
})
export class ${name}Module {}
`;

  files[posix(src, `${moduleName}.controller.ts`)] = `import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PaginationQueryDto } from "../../common/dto/pagination.dto";
import { Create${name}Dto } from "./dto/create-${slug}.dto";
import { Update${name}Dto } from "./dto/update-${slug}.dto";
import { ${name}Service } from "./${moduleName}.service";

@ApiTags("${moduleName}")
@ApiBearerAuth()
@Controller({ path: "${moduleName}", version: "1" })
export class ${name}Controller {
  constructor(private readonly ${camelName}s: ${name}Service) {}

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.${camelName}s.list(query);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.${camelName}s.findOne(id);
  }

  @Post()
  create(@Body() dto: Create${name}Dto) {
    return this.${camelName}s.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: Update${name}Dto) {
    return this.${camelName}s.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.${camelName}s.remove(id);
  }
}
`;

  files[posix(src, `${moduleName}.service.ts`)] = `import { Injectable, NotFoundException } from "@nestjs/common";
import { PaginationQueryDto } from "../../common/dto/pagination.dto";
import { paginate } from "../../common/utils/pagination";
import { PrismaService } from "../prisma/prisma.service";
import { Create${name}Dto } from "./dto/create-${slug}.dto";
import { Update${name}Dto } from "./dto/update-${slug}.dto";

@Injectable()
export class ${name}Service {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto) {
    const where = { deletedAt: null };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.${camelName}.count({ where }),
      this.prisma.${camelName}.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return paginate(data, total, query.page, query.limit);
  }

  async findOne(id: string) {
    const item = await this.prisma.${camelName}.findFirst({ where: { id, deletedAt: null } });
    if (!item) throw new NotFoundException("${name} not found");
    return item;
  }

  create(dto: Create${name}Dto) {
    return this.prisma.${camelName}.create({ data: dto });
  }

  async update(id: string, dto: Update${name}Dto) {
    await this.findOne(id);
    return this.prisma.${camelName}.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.${camelName}.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
`;

  if (includeRepository(blueprint.architecture)) {
    files[posix(src, `${moduleName}.repository.ts`)] = `import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ${name}Repository {
  constructor(private readonly prisma: PrismaService) {}
}
`;
  }

  files[posix(src, `dto/create-${slug}.dto.ts`)] = createDto(name, fields);
  files[posix(src, `dto/update-${slug}.dto.ts`)] = `import { PartialType } from "@nestjs/swagger";
import { Create${name}Dto } from "./create-${slug}.dto";

export class Update${name}Dto extends PartialType(Create${name}Dto) {}
`;
  files[posix(src, `tests/${moduleName}.service.spec.ts`)] = `describe("${name}Service", () => {
  it("placeholder", () => {
    expect(true).toBe(true);
  });
});
`;

  files[posix(webRoot(blueprint), "app", "(app)", moduleName, "page.tsx")] = `export default function ${name}ListPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl">${title(plural(resource))}</h1>
      <p className="mt-2 text-sm">Generated list page. Wire to /api/v1/${moduleName}.</p>
    </main>
  );
}
`;
  files[posix(webRoot(blueprint), "app", "(app)", moduleName, "new", "page.tsx")] =
    `export default function New${name}Page() {
  return <main className="mx-auto max-w-xl px-6 py-10"><h1 className="text-3xl">Create ${title(resource)}</h1></main>;
}
`;
  files[posix(webRoot(blueprint), "app", "(app)", moduleName, "[id]", "page.tsx")] =
    `export default function ${name}DetailPage() {
  return <main className="mx-auto max-w-xl px-6 py-10"><h1 className="text-3xl">${title(resource)}</h1></main>;
}
`;

  files[`docs/crud/${slug}.md`] = `# ${name}

REST: \`/api/v1/${moduleName}\`

Fields:
${fields.map((field) => `- \`${field.name}\`: ${field.type}${field.required ? " required" : ""}${field.unique ? " unique" : ""}`).join("\n")}
`;

  return files;
}

function createDto(name: string, fields: CrudField[]): string {
  const imports = new Set<string>(["IsOptional", "IsString"]);
  const body = fields
    .filter((field) => field.type !== "file")
    .map((field) => {
      const decorators = [];
      if (!field.required) {
        decorators.push("@IsOptional()");
      }
      if (field.type === "int") {
        imports.add("IsInt");
        decorators.push("@IsInt()");
      } else if (field.type === "boolean") {
        imports.add("IsBoolean");
        decorators.push("@IsBoolean()");
      } else if (field.type === "decimal") {
        imports.add("IsNumber");
        decorators.push("@IsNumber()");
      } else {
        decorators.push("@IsString()");
      }
      const tsType =
        field.type === "int" || field.type === "decimal"
          ? "number"
          : field.type === "boolean"
            ? "boolean"
            : "string";
      return `  ${decorators.join("\n  ")}\n  ${field.name}${field.required ? "!" : "?"}: ${tsType};`;
    })
    .join("\n\n");

  return `import { ${[...imports].join(", ")} } from "class-validator";

export class Create${name}Dto {
${body}
}
`;
}

export function prismaModelSnippet(resource: string, fields: CrudField[]): string {
  const name = pascal(resource);
  const lines = fields.map((field) => {
    const prismaType = prismaTypeFor(field);
    const attrs = [
      field.unique ? "@unique" : "",
      field.type === "decimal" ? "@db.Decimal(12, 2)" : "",
      field.type === "uuid" ? "@db.Uuid" : "",
    ]
      .filter(Boolean)
      .join(" ");
    return `  ${field.name} ${prismaType}${field.required ? "" : "?"} ${attrs}`.trimEnd();
  });
  return `
model ${name} {
  id        String    @id @default(uuid()) @db.Uuid
${lines.join("\n")}
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?
}
`;
}

function prismaTypeFor(field: CrudField): string {
  switch (field.type) {
    case "int":
      return "Int";
    case "decimal":
      return "Decimal";
    case "boolean":
      return "Boolean";
    case "date":
    case "datetime":
      return "DateTime";
    case "json":
      return "Json";
    default:
      return "String";
  }
}
