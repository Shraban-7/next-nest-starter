import { describe, expect, it } from "vitest";
import { createProgram } from "../src/cli.js";

describe("CLI", () => {
  it("registers the core commands", () => {
    const names = createProgram().commands.map((command) => command.name());
    expect(names).toEqual(
      expect.arrayContaining([
        "new",
        "install",
        "remove",
        "make:crud",
        "make:resource",
        "make:module",
        "doctor",
        "validate",
        "config",
      ]),
    );
  });
});
