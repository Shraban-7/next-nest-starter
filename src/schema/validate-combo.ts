import type { Blueprint } from "../types.js";

export function validateCombinations(blueprint: Blueprint): string[] {
  const errors: string[] = [];

  if (blueprint.database === "postgresql" && blueprint.orm === "mongoose") {
    errors.push("Mongoose is only allowed when the database is MongoDB.");
  }

  if (blueprint.database === "mongodb" && blueprint.orm !== "mongoose") {
    errors.push("MongoDB requires the Mongoose ORM.");
  }

  if (blueprint.database === "mongodb") {
    errors.push(
      "This starter is specified for PostgreSQL. MongoDB is an explicit opt-in extension only.",
    );
  }

  if (blueprint.queues && !blueprint.redis) {
    errors.push("BullMQ queues require Redis.");
  }

  if (blueprint.oauth.length > 0 && blueprint.auth === "none") {
    errors.push("OAuth providers require an authentication mode other than none.");
  }

  if (blueprint.rbac !== "none" && blueprint.auth === "none") {
    errors.push("RBAC requires an authentication mode other than none.");
  }

  if (blueprint.tenancy !== "none" && blueprint.auth === "none") {
    errors.push("Multi-tenancy requires authentication so tenant boundaries can be enforced.");
  }

  if (blueprint.monorepo === "none" && (blueprint.cicd || blueprint.testing)) {
    // allowed — single-app still gets tests/CI
  }

  return errors;
}
