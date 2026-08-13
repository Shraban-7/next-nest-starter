import type { Blueprint } from "../types.js";
import { apiRoot, posix } from "../engine/paths.js";
import type { FileMap } from "./files.js";

export function generatePrisma(blueprint: Blueprint): FileMap {
  if (blueprint.orm !== "prisma" || blueprint.database !== "postgresql") return {};
  const schemaPath = posix(apiRoot(blueprint), "prisma", "schema.prisma");
  const seedPath = posix(apiRoot(blueprint), "prisma", "seed.ts");
  return {
    [schemaPath]: schema(blueprint),
    [seedPath]: seed(blueprint),
  };
}

function schema(blueprint: Blueprint): string {
  const auth = blueprint.auth !== "none";
  const rbac = blueprint.rbac !== "none";
  const tenancy = blueprint.tenancy !== "none";
  const payments = blueprint.payments.length > 0;

  return `generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id              String    @id @default(uuid()) @db.Uuid
  email           String    @unique
  passwordHash    String
  name            String?
  emailVerifiedAt DateTime?
  isActive        Boolean   @default(true)
  deletedAt       DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
${tenancy ? "  tenantId        String?   @db.Uuid\n  tenant          Tenant?   @relation(fields: [tenantId], references: [id])\n" : ""}${auth ? "  refreshTokens   RefreshToken[]\n  auditEvents     AuditEvent[]\n  passwordResets  PasswordReset[]\n" : ""}${rbac ? "  roles           UserRole[]\n" : ""}
  @@index([email])
  @@index([deletedAt])
${tenancy ? "  @@index([tenantId])\n" : ""}}

${
  auth
    ? `model RefreshToken {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @db.Uuid
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash String
  expiresAt DateTime
  revokedAt DateTime?
  replacedBy String?  @db.Uuid
  createdAt DateTime  @default(now())
  userAgent String?
  ip        String?
  @@index([userId])
  @@index([expiresAt])
}

model PasswordReset {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @db.Uuid
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash String
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime  @default(now())
}

model AuditEvent {
  id        String   @id @default(uuid()) @db.Uuid
  userId    String?  @db.Uuid
  user      User?    @relation(fields: [userId], references: [id], onDelete: SetNull)
  action    String
  metadata  Json?
  ip        String?
  createdAt DateTime @default(now())
  @@index([userId, createdAt])
}
`
    : ""
}

${
  rbac
    ? `model Role {
  id          String       @id @default(uuid()) @db.Uuid
  name        String       @unique
  description String?
  users       UserRole[]
  permissions RolePermission[]
}

model Permission {
  id          String           @id @default(uuid()) @db.Uuid
  key         String           @unique
  description String?
  roles       RolePermission[]
}

model UserRole {
  userId String @db.Uuid
  roleId String @db.Uuid
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  role   Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)
  @@id([userId, roleId])
}

model RolePermission {
  roleId       String     @db.Uuid
  permissionId String     @db.Uuid
  role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)
  @@id([roleId, permissionId])
}
`
    : ""
}

${
  tenancy
    ? `model Tenant {
  id        String   @id @default(uuid()) @db.Uuid
  slug      String   @unique
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  users     User[]
}
`
    : ""
}

${
  payments
    ? `model PaymentTransaction {
  id              String   @id @default(uuid()) @db.Uuid
  provider        String
  providerRef     String   @unique
  amount          Decimal  @db.Decimal(12, 2)
  currency        String
  status          String
  rawPayloadHash  String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  @@index([provider, status])
}
`
    : ""
}
`;
}

function seed(blueprint: Blueprint): string {
  const rbac = blueprint.rbac !== "none";
  return `import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe!123", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      name: "Admin",
      passwordHash,
      emailVerifiedAt: new Date(),
    },
  });
${
  rbac
    ? `
  const adminRole = await prisma.role.upsert({
    where: { name: "admin" },
    update: {},
    create: { name: "admin", description: "Full access" },
  });
  const userRole = await prisma.role.upsert({
    where: { name: "user" },
    update: {},
    create: { name: "user", description: "Standard user" },
  });
  const permissions = ["users.read", "users.write", "roles.manage"];
  for (const key of permissions) {
    const permission = await prisma.permission.upsert({
      where: { key },
      update: {},
      create: { key },
    });
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
      update: {},
      create: { roleId: adminRole.id, permissionId: permission.id },
    });
  }
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
    update: {},
    create: { userId: admin.id, roleId: adminRole.id },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: userRole.id } },
    update: {},
    create: { userId: admin.id, roleId: userRole.id },
  });
`
    : ""
}
  console.log("Seeded admin@example.com / ChangeMe!123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
`;
}
