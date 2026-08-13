import { Command } from "commander";
import { configCommand } from "./commands/config.js";
import { doctorCommand } from "./commands/doctor.js";
import { installCommand } from "./commands/install.js";
import { makeCrudCommand, makeModuleCommand, makeResourceCommand } from "./commands/make.js";
import { newCommand } from "./commands/new.js";
import { removeCommand } from "./commands/remove.js";
import { validateCommand } from "./commands/validate.js";

export function createProgram(): Command {
  const program = new Command();
  program
    .name("starter")
    .description("Configurable Next.js + NestJS + PostgreSQL starter builder")
    .version("0.1.0");

  program
    .command("new")
    .argument("[name]", "project name")
    .option("--defaults", "use safe defaults without the wizard")
    .option("--dry-run", "print the plan without writing files")
    .option("-y, --yes", "skip confirmation")
    .action(async (name: string | undefined, options) => {
      await newCommand(name, options);
    });

  program
    .command("install")
    .argument("<feature>", "feature id, e.g. auth or stripe")
    .option("--dry-run", "show packages, files, env, and docker changes")
    .option("-y, --yes", "skip confirmation")
    .action(async (feature: string, options) => {
      await installCommand(feature, options);
    });

  program
    .command("remove")
    .argument("<feature>", "feature id")
    .option("-y, --yes", "skip confirmation")
    .action(async (feature: string, options) => {
      await removeCommand(feature, options);
    });

  program
    .command("make:crud")
    .argument("<resource>", "resource name, e.g. Product")
    .option("--fields <fields>", "comma-separated field spec")
    .option("-y, --yes", "skip confirmation")
    .action(async (resource: string, options) => {
      await makeCrudCommand(resource, options);
    });

  program
    .command("make:resource")
    .argument("<resource>", "resource name")
    .action(async (resource: string) => {
      await makeResourceCommand(resource);
    });

  program
    .command("make:module")
    .argument("<name>", "module name, e.g. Orders")
    .action(async (name: string) => {
      await makeModuleCommand(name);
    });

  program.command("doctor").action(async () => {
    await doctorCommand();
  });

  program.command("validate").action(async () => {
    await validateCommand();
  });

  program.command("config").action(async () => {
    await configCommand();
  });

  return program;
}
