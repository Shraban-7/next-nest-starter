import { describe, expect, it } from "vitest";
import { generateProjectFiles } from "../src/generators/project.js";
import { parseFields } from "../src/generators/crud.js";
import { generateCrud } from "../src/generators/crud.js";
import { DEFAULT_BLUEPRINT } from "../src/types.js";

describe("project generation", () => {
  it("emits starter.json, docs, cursor rules, api and web apps", () => {
    const files = generateProjectFiles(DEFAULT_BLUEPRINT);
    expect(files["starter.json"]).toContain("nextjs");
    expect(files["docs/AI_CONTEXT.md"]).toBeTruthy();
    expect(files[".cursor/rules/architecture.mdc"]).toContain("layered");
    expect(files["apps/api/src/main.ts"]).toContain("ValidationPipe");
    expect(files["apps/web/app/page.tsx"]).toContain("my-app");
    expect(files["apps/api/prisma/schema.prisma"]).toContain("model User");
    expect(files[".env.example"]).toContain("DATABASE_URL");
  });

  it("does not create extra monorepo packages when monorepo is none", () => {
    const files = generateProjectFiles({ ...DEFAULT_BLUEPRINT, monorepo: "none" });
    expect(files["packages/types/package.json"]).toBeUndefined();
    expect(files["api/src/main.ts"]).toBeTruthy();
    expect(files["web/app/page.tsx"]).toBeTruthy();
  });

  it("parses crud field specs", () => {
    const fields = parseFields([
      "name:string|required",
      "slug:string|required|unique",
      "price:decimal|required",
      "categoryId:uuid|relation:Category",
    ]);
    expect(fields[0]?.required).toBe(true);
    expect(fields[1]?.unique).toBe(true);
    expect(fields[3]?.relation).toBe("Category");
  });

  it("generates crud module files", () => {
    const files = generateCrud(DEFAULT_BLUEPRINT, "Product", parseFields(["name:string|required"]));
    expect(files["apps/api/src/modules/products/products.controller.ts"]).toContain("products");
    expect(files["apps/web/app/(app)/products/page.tsx"]).toContain("Products");
  });
});
