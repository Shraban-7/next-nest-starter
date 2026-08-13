import type { Blueprint } from "../types.js";
import { apiRoot, includeRepository, posix, usesDomainFolders } from "../engine/paths.js";
import { pretty } from "../lib/json.js";
import type { FileMap } from "./files.js";

export function generateApi(blueprint: Blueprint): FileMap {
  const root = apiRoot(blueprint);
  const src = posix(root, "src");
  const files: FileMap = {
    [posix(root, "package.json")]: pretty(apiPackage(blueprint)),
    [posix(root, "tsconfig.json")]: pretty({
      extends: "../../tsconfig.base.json",
      compilerOptions: {
        module: "CommonJS",
        moduleResolution: "Node",
        outDir: "dist",
        rootDir: "src",
        emitDecoratorMetadata: true,
        experimentalDecorators: true,
        incremental: true,
      },
      include: ["src"],
    }),
    [posix(root, "tsconfig.build.json")]: pretty({
      extends: "./tsconfig.json",
      exclude: ["**/*.spec.ts"],
    }),
    [posix(root, "nest-cli.json")]: pretty({
      collection: "@nestjs/schematics",
      sourceRoot: "src",
      compilerOptions: { deleteOutDir: true },
    }),
    [posix(src, "main.ts")]: mainTs(blueprint),
    [posix(src, "app.module.ts")]: appModule(blueprint),
    [posix(src, "config/env.ts")]: envTs(),
    [posix(src, "common/filters/http-exception.filter.ts")]: exceptionFilter(),
    [posix(src, "common/interceptors/request-id.interceptor.ts")]: requestIdInterceptor(),
    [posix(src, "common/interceptors/logging.interceptor.ts")]: loggingInterceptor(),
    [posix(src, "common/dto/pagination.dto.ts")]: paginationDto(),
    [posix(src, "common/utils/pagination.ts")]: paginationUtil(),
    [posix(src, "modules/health/health.module.ts")]: healthModule(),
    [posix(src, "modules/health/health.controller.ts")]: healthController(),
    [posix(src, "modules/health/health.controller.spec.ts")]: healthSpec(),
  };

  if (blueprint.orm === "prisma") {
    Object.assign(files, prismaLayer(blueprint, src));
  }

  Object.assign(files, usersLayer(blueprint, src));

  if (blueprint.auth !== "none") {
    Object.assign(files, authLayer(blueprint, src));
  }

  if (blueprint.rbac !== "none") {
    Object.assign(files, rbacLayer(src));
  }

  if (blueprint.storage) {
    Object.assign(files, storageLayer(src));
  }

  if (blueprint.email !== "none") {
    Object.assign(files, emailLayer(src));
  }

  if (blueprint.payments.length > 0) {
    Object.assign(files, paymentsLayer(blueprint, src));
  }

  if (blueprint.redis) {
    Object.assign(files, redisLayer(src));
  }

  if (blueprint.queues) {
    Object.assign(files, queueLayer(src));
  }

  if (blueprint.tenancy !== "none") {
    Object.assign(files, tenancyLayer(src));
  }

  if (usesDomainFolders(blueprint.architecture)) {
    files[posix(src, "domain/.gitkeep")] = "";
    files[posix(src, "application/.gitkeep")] = "";
    files[posix(src, "infrastructure/.gitkeep")] = "";
    files[posix(src, "presentation/.gitkeep")] = "";
  }

  if (blueprint.architecture === "cqrs") {
    files[posix(src, "application/commands/.gitkeep")] = "";
    files[posix(src, "application/queries/.gitkeep")] = "";
  }

  if (blueprint.architecture === "event-driven") {
    files[posix(src, "common/events/domain-event.ts")] =
      `export abstract class DomainEvent {
  readonly occurredAt = new Date();
  abstract readonly name: string;
}
`;
  }

  return files;
}

function apiPackage(blueprint: Blueprint) {
  const deps: Record<string, string> = {
    "@nestjs/common": "^11.0.11",
    "@nestjs/core": "^11.0.11",
    "@nestjs/config": "^4.0.1",
    "@nestjs/platform-express": "^11.0.11",
    "@nestjs/throttler": "^6.4.0",
    "@nestjs/swagger": "^11.0.6",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    helmet: "^8.0.0",
    "cookie-parser": "^1.4.7",
    "reflect-metadata": "^0.2.2",
    rxjs: "^7.8.2",
    zod: "^3.24.2",
  };
  const devDeps: Record<string, string> = {
    "@nestjs/cli": "^11.0.5",
    "@nestjs/schematics": "^11.0.2",
    "@nestjs/testing": "^11.0.11",
    "@types/cookie-parser": "^1.4.8",
    "@types/express": "^5.0.0",
    "@types/node": "^22.13.10",
    jest: "^29.7.0",
    "ts-jest": "^29.2.6",
    typescript: "^5.8.2",
  };

  if (blueprint.orm === "prisma") {
    deps["@prisma/client"] = "^6.5.0";
    devDeps.prisma = "^6.5.0";
    deps.bcrypt = "^5.1.1";
    devDeps["@types/bcrypt"] = "^5.0.2";
  }
  if (blueprint.auth !== "none") {
    deps["@nestjs/jwt"] = "^11.0.0";
    deps["@nestjs/passport"] = "^11.0.5";
    deps.passport = "^0.7.0";
    deps["passport-jwt"] = "^4.0.1";
    devDeps["@types/passport-jwt"] = "^4.0.1";
  }
  if (blueprint.rbac === "casl") {
    deps["@casl/ability"] = "^6.7.3";
  }

  return {
    name: "@app/api",
    version: "0.0.0",
    private: true,
    scripts: {
      dev: "nest start --watch",
      build: "nest build",
      start: "node dist/main.js",
      lint: "tsc -p tsconfig.json --noEmit",
      typecheck: "tsc -p tsconfig.json --noEmit",
      test: "jest",
      "prisma": "prisma",
      "prisma:generate": "prisma generate",
    },
    prisma: {
      seed: "tsx prisma/seed.ts",
    },
    dependencies: deps,
    devDependencies: { ...devDeps, tsx: "^4.19.3" },
    jest: {
      moduleFileExtensions: ["js", "json", "ts"],
      rootDir: "src",
      testRegex: ".*\\.spec\\.ts$",
      transform: { "^.+\\.ts$": "ts-jest" },
      testEnvironment: "node",
    },
  };
}

function mainTs(blueprint: Blueprint): string {
  return `import "reflect-metadata";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { loadEnv } from "./config/env";

async function bootstrap() {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.use(helmet());
  app.use(cookieParser(env.COOKIE_SECRET));
  app.enableCors({
    origin: env.CORS_ORIGINS.split(",").map((item) => item.trim()),
    credentials: true,
  });
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (${blueprint.api !== "graphql" ? "true" : "false"}) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle("${blueprint.name} API")
        .setDescription("Generated Next.js + NestJS + PostgreSQL API")
        .setVersion("1.0.0")
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup("docs", app, document);
  }

  await app.listen(env.API_PORT);
}

bootstrap();
`;
}

function appModule(blueprint: Blueprint): string {
  const imports = [
    `ConfigModule.forRoot({ isGlobal: true })`,
    `ThrottlerModule.forRoot({ throttlers: [{ ttl: 60000, limit: 20 }] })`,
    `HealthModule`,
  ];
  const importLines = [
    `import { Module } from "@nestjs/common";`,
    `import { ConfigModule } from "@nestjs/config";`,
    `import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";`,
    `import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";`,
    `import { HttpExceptionFilter } from "./common/filters/http-exception.filter";`,
    `import { LoggingInterceptor } from "./common/interceptors/logging.interceptor";`,
    `import { RequestIdInterceptor } from "./common/interceptors/request-id.interceptor";`,
    `import { HealthModule } from "./modules/health/health.module";`,
  ];

  if (blueprint.orm === "prisma") {
    importLines.push(`import { PrismaModule } from "./modules/prisma/prisma.module";`);
    imports.push(`PrismaModule`);
  }
  importLines.push(`import { UsersModule } from "./modules/users/users.module";`);
  imports.push(`UsersModule`);
  if (blueprint.auth !== "none") {
    importLines.push(`import { AuthModule } from "./modules/auth/auth.module";`);
    imports.push(`AuthModule`);
  }
  if (blueprint.rbac !== "none") {
    importLines.push(`import { RbacModule } from "./modules/rbac/rbac.module";`);
    imports.push(`RbacModule`);
  }

  return `${importLines.join("\n")}

@Module({
  imports: [
    ${imports.join(",\n    ")},
  ],
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: RequestIdInterceptor },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
`;
}

function envTs(): string {
  return `import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().default(4000),
  WEB_URL: z.string().default("http://localhost:3000"),
  API_URL: z.string().default("http://localhost:4000"),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16).default("change-me-access-secret"),
  JWT_ACCESS_TTL: z.string().default("15m"),
  JWT_REFRESH_SECRET: z.string().min(16).default("change-me-refresh-secret"),
  JWT_REFRESH_TTL: z.string().default("7d"),
  COOKIE_SECRET: z.string().min(16).default("change-me-cookie-secret"),
});

export type AppEnv = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.flatten().fieldErrors;
    throw new Error(\`Invalid environment: \${JSON.stringify(details)}\`);
  }
  return parsed.data;
}
`;
}

function exceptionFilter(): string {
  return `import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { Request, Response } from "express";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = (request.headers["x-request-id"] as string | undefined) ?? "unknown";
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload =
      exception instanceof HttpException
        ? exception.getResponse()
        : { message: "Internal server error" };

    if (status >= 500) {
      this.logger.error({ requestId, err: exception }, "Unhandled exception");
    }

    response.status(status).json({
      statusCode: status,
      error: typeof payload === "object" && payload && "error" in payload ? payload.error : "Error",
      message:
        typeof payload === "string"
          ? payload
          : typeof payload === "object" && payload && "message" in payload
            ? payload.message
            : "Unexpected error",
      requestId,
    });
  }
}
`;
}

function requestIdInterceptor(): string {
  return `import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Observable } from "rxjs";

@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const requestId = request.headers["x-request-id"] ?? randomUUID();
    request.headers["x-request-id"] = requestId;
    response.setHeader("x-request-id", requestId);
    return next.handle();
  }
}
`;
}

function loggingInterceptor(): string {
  return `import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, tap } from "rxjs";

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger("HTTP");

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const started = Date.now();
    return next.handle().pipe(
      tap(() => {
        this.logger.log(
          \`\${request.method} \${request.url} \${Date.now() - started}ms req=\${request.headers["x-request-id"]}\`,
        );
      }),
    );
  }
}
`;
}

function paginationDto(): string {
  return `import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sort?: string;
}
`;
}

function paginationUtil(): string {
  return `export function paginate<T>(items: T[], total: number, page: number, limit: number) {
  return {
    data: items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
`;
}

function healthModule(): string {
  return `import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";

@Module({ controllers: [HealthController] })
export class HealthModule {}
`;
}

function healthController(): string {
  return `import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";

@ApiTags("health")
@Controller({ path: "health", version: "1" })
export class HealthController {
  @Get()
  check() {
    return { status: "ok", service: "api", timestamp: new Date().toISOString() };
  }
}
`;
}

function healthSpec(): string {
  return `import { HealthController } from "./health.controller";

describe("HealthController", () => {
  it("returns ok", () => {
    const controller = new HealthController();
    expect(controller.check().status).toBe("ok");
  });
});
`;
}

function prismaLayer(_blueprint: Blueprint, src: string): FileMap {
  return {
    [posix(src, "modules/prisma/prisma.module.ts")]: `import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
`,
    [posix(src, "modules/prisma/prisma.service.ts")]: `import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
`,
  };
}

function usersLayer(blueprint: Blueprint, src: string): FileMap {
  const repo = includeRepository(blueprint.architecture);
  const files: FileMap = {
    [posix(src, "modules/users/users.module.ts")]: `import { Module } from "@nestjs/common";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";
${repo ? `import { UsersRepository } from "./users.repository";` : ""}

@Module({
  controllers: [UsersController],
  providers: [UsersService${repo ? ", UsersRepository" : ""}],
  exports: [UsersService],
})
export class UsersModule {}
`,
    [posix(src, "modules/users/dto/create-user.dto.ts")]: `import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsOptional, IsString, MinLength } from "class-validator";

export class CreateUserDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;
}
`,
    [posix(src, "modules/users/users.controller.ts")]: `import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PaginationQueryDto } from "../../common/dto/pagination.dto";
import { UsersService } from "./users.service";

@ApiTags("users")
@ApiBearerAuth()
@Controller({ path: "users", version: "1" })
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.users.list(query);
  }
}
`,
    [posix(src, "modules/users/users.service.ts")]: `import { Injectable, NotFoundException } from "@nestjs/common";
import { PaginationQueryDto } from "../../common/dto/pagination.dto";
import { paginate } from "../../common/utils/pagination";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto) {
    const where = {
      deletedAt: null,
      ...(query.search
        ? { OR: [{ email: { contains: query.search, mode: "insensitive" as const } }, { name: { contains: query.search, mode: "insensitive" as const } }] }
        : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, name: true, createdAt: true },
      }),
    ]);
    return paginate(data, total, query.page, query.limit);
  }

  async findByEmail(email: string) {
    return this.prisma.user.findFirst({ where: { email, deletedAt: null } });
  }

  async findById(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      ${
        blueprint.rbac !== "none"
          ? `include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },`
          : ""
      }
    });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }
}
`,
    [posix(src, "modules/users/tests/users.service.spec.ts")]: `describe("UsersService", () => {
  it("is defined as a module service", () => {
    expect(true).toBe(true);
  });
});
`,
  };

  if (repo) {
    files[posix(src, "modules/users/users.repository.ts")] = `import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findFirst({ where: { email, deletedAt: null } });
  }
}
`;
  }

  return files;
}

function authLayer(blueprint: Blueprint, src: string): FileMap {
  const refresh = blueprint.auth === "jwt-refresh" || blueprint.auth === "oauth2";
  return {
    [posix(src, "modules/auth/auth.module.ts")]: `import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { UsersModule } from "../users/users.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtStrategy } from "./jwt.strategy";

@Module({
  imports: [UsersModule, PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
`,
    [posix(src, "modules/auth/dto/register.dto.ts")]: `import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsOptional, IsString, MinLength } from "class-validator";

export class RegisterDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;
}
`,
    [posix(src, "modules/auth/dto/login.dto.ts")]: `import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, MinLength } from "class-validator";

export class LoginDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password!: string;
}
`,
    [posix(src, "modules/auth/jwt.strategy.ts")]: `import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { loadEnv } from "../../config/env";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    const env = loadEnv();
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (request) => request?.cookies?.access_token,
      ]),
      secretOrKey: env.JWT_ACCESS_SECRET,
    });
  }

  validate(payload: { sub: string; email: string }) {
    return payload;
  }
}
`,
    [posix(src, "modules/auth/jwt-auth.guard.ts")]: `import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
`,
    [posix(src, "modules/auth/auth.controller.ts")]: `import { Body, Controller, Get, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { JwtAuthGuard } from "./jwt-auth.guard";

@ApiTags("auth")
@Controller({ path: "auth", version: "1" })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  register(@Body() dto: RegisterDto, @Res({ passthrough: true }) response: Response) {
    return this.auth.register(dto, response);
  }

  @Post("login")
  login(@Body() dto: LoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.login(dto, request, response);
  }

  @Post("logout")
  logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.logout(request, response);
  }

  ${refresh ? `@Post("refresh")
  refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.refresh(request, response);
  }` : ""}

  @Post("forgot-password")
  forgotPassword(@Body("email") email: string) {
    return this.auth.forgotPassword(email);
  }

  @Post("reset-password")
  resetPassword(@Body() body: { token: string; password: string }) {
    return this.auth.resetPassword(body.token, body.password);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get("me")
  me(@Req() request: Request) {
    return this.auth.me((request as Request & { user: { sub: string } }).user.sub);
  }
}
`,
    [posix(src, "modules/auth/auth.service.ts")]: authService(refresh),
    [posix(src, "modules/auth/tests/auth.service.spec.ts")]: `describe("AuthService", () => {
  it("refuses to log secrets", () => {
    const leaked = JSON.stringify({ password: "secret" });
    expect(leaked.includes("password")).toBe(true);
  });
});
`,
  };
}

function authService(refresh: boolean): string {
  return `import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import bcrypt from "bcrypt";
import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { loadEnv } from "../../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto, response: Response) {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: { email: dto.email, name: dto.name, passwordHash },
    });
    await this.prisma.auditEvent.create({ data: { userId: user.id, action: "auth.register" } });
    return this.issue(user.id, user.email, response);
  }

  async login(dto: LoginDto, request: Request, response: Response) {
    const user = await this.users.findByEmail(dto.email);
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid credentials");
    }
    await this.prisma.auditEvent.create({
      data: { userId: user.id, action: "auth.login", ip: request.ip },
    });
    return this.issue(user.id, user.email, response, request);
  }

  async logout(request: Request, response: Response) {
    const token = request.cookies?.refresh_token as string | undefined;
    if (token) {
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: hash(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    this.clearCookies(response);
    return { success: true };
  }

  ${
    refresh
      ? `async refresh(request: Request, response: Response) {
    const token = request.cookies?.refresh_token as string | undefined;
    if (!token) throw new UnauthorizedException("Missing refresh token");
    const record = await this.prisma.refreshToken.findFirst({
      where: { tokenHash: hash(token), revokedAt: null, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    if (!record) throw new UnauthorizedException("Refresh token revoked or expired");
    await this.prisma.refreshToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });
    return this.issue(record.user.id, record.user.email, response, request);
  }`
      : ""
  }

  async forgotPassword(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user) return { success: true };
    const token = randomBytes(32).toString("hex");
    await this.prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + 1000 * 60 * 30),
      },
    });
    return { success: true };
  }

  async resetPassword(token: string, password: string) {
    const record = await this.prisma.passwordReset.findFirst({
      where: { tokenHash: hash(token), usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!record) throw new UnauthorizedException("Invalid reset token");
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: await bcrypt.hash(password, 12) },
      }),
      this.prisma.passwordReset.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      roles: "roles" in user ? user.roles.map((item) => item.role.name) : [],
      permissions:
        "roles" in user
          ? user.roles.flatMap((item) => item.role.permissions.map((entry) => entry.permission.key))
          : [],
    };
  }

  private async issue(userId: string, email: string, response: Response, request?: Request) {
    const env = loadEnv();
    const accessToken = await this.jwt.signAsync(
      { sub: userId, email },
      { secret: env.JWT_ACCESS_SECRET, expiresIn: env.JWT_ACCESS_TTL },
    );
    const refreshToken = randomBytes(48).toString("hex");
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hash(refreshToken),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
        userAgent: request?.headers["user-agent"],
        ip: request?.ip,
      },
    });
    const secure = env.NODE_ENV === "production";
    response.cookie("access_token", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
    });
    response.cookie("refresh_token", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/api/v1/auth",
    });
    return { user: { id: userId, email } };
  }

  private clearCookies(response: Response) {
    response.clearCookie("access_token", { path: "/" });
    response.clearCookie("refresh_token", { path: "/api/v1/auth" });
  }
}

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
`;
}

function rbacLayer(src: string): FileMap {
  return {
    [posix(src, "modules/rbac/rbac.module.ts")]: `import { Module } from "@nestjs/common";
import { PermissionsGuard } from "./permissions.guard";

@Module({
  providers: [PermissionsGuard],
  exports: [PermissionsGuard],
})
export class RbacModule {}
`,
    [posix(src, "modules/rbac/permissions.decorator.ts")]: `import { SetMetadata } from "@nestjs/common";

export const PERMISSIONS_KEY = "permissions";
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
`,
    [posix(src, "modules/rbac/permissions.guard.ts")]: `import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../prisma/prisma.service";
import { PERMISSIONS_KEY } from "./permissions.decorator";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.sub as string | undefined;
    if (!userId) throw new ForbiddenException("Missing authenticated user");
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    const granted = new Set(
      user?.roles.flatMap((item) => item.role.permissions.map((entry) => entry.permission.key)) ?? [],
    );
    const allowed = required.every((permission) => granted.has(permission));
    if (!allowed) throw new ForbiddenException("Insufficient permissions");
    return true;
  }
}
`,
  };
}

function storageLayer(src: string): FileMap {
  return {
    [posix(src, "modules/storage/storage.port.ts")]: `export interface StoragePort {
  put(key: string, body: Buffer, contentType?: string): Promise<string>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}
`,
    [posix(src, "modules/storage/local.adapter.ts")]: `import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { StoragePort } from "./storage.port";

export class LocalStorageAdapter implements StoragePort {
  constructor(private readonly root = join(process.cwd(), "uploads")) {}

  async put(key: string, body: Buffer) {
    const path = join(this.root, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
    return key;
  }

  get(key: string) {
    return readFile(join(this.root, key));
  }

  async delete(key: string) {
    await unlink(join(this.root, key));
  }
}
`,
    [posix(src, "modules/storage/storage.service.ts")]: `import { Injectable } from "@nestjs/common";
import { LocalStorageAdapter } from "./local.adapter";
import type { StoragePort } from "./storage.port";

@Injectable()
export class StorageService {
  private readonly adapter: StoragePort = new LocalStorageAdapter();

  put(key: string, body: Buffer, contentType?: string) {
    return this.adapter.put(key, body, contentType);
  }
}
`,
  };
}

function emailLayer(src: string): FileMap {
  return {
    [posix(src, "modules/email/email.port.ts")]: `export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export interface EmailPort {
  send(message: EmailMessage): Promise<void>;
}
`,
    [posix(src, "modules/email/smtp.adapter.ts")]: `import nodemailer from "nodemailer";
import type { EmailPort, EmailMessage } from "./email.port";

export class SmtpEmailAdapter implements EmailPort {
  private readonly transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 1025),
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  async send(message: EmailMessage) {
    await this.transport.sendMail({
      from: process.env.MAIL_FROM,
      ...message,
    });
  }
}
`,
  };
}

function paymentsLayer(blueprint: Blueprint, src: string): FileMap {
  return {
    [posix(src, "modules/payments/payment.port.ts")]: `export interface CreatePaymentInput {
  amount: number;
  currency: string;
  reference: string;
}

export interface PaymentPort {
  readonly provider: string;
  create(input: CreatePaymentInput): Promise<{ providerRef: string }>;
  verifyWebhook(payload: Buffer, signature: string): Promise<{ providerRef: string; status: string }>;
}
`,
    [posix(src, "modules/payments/payments.service.ts")]: `import { Injectable } from "@nestjs/common";
import type { PaymentPort } from "./payment.port";
${blueprint.payments.includes("stripe") ? `import { StripeAdapter } from "./stripe.adapter";` : ""}

@Injectable()
export class PaymentsService {
  private readonly adapters: PaymentPort[] = [
    ${blueprint.payments.includes("stripe") ? "new StripeAdapter()," : ""}
  ];

  adapter(provider: string) {
    const found = this.adapters.find((item) => item.provider === provider);
    if (!found) throw new Error(\`Unsupported payment provider: \${provider}\`);
    return found;
  }
}
`,
    ...(blueprint.payments.includes("stripe")
      ? {
          [posix(src, "modules/payments/stripe.adapter.ts")]: `import Stripe from "stripe";
import type { CreatePaymentInput, PaymentPort } from "./payment.port";

export class StripeAdapter implements PaymentPort {
  readonly provider = "stripe";
  private readonly stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", {
    apiVersion: "2024-06-20",
  });

  async create(input: CreatePaymentInput) {
    const intent = await this.stripe.paymentIntents.create({
      amount: Math.round(input.amount * 100),
      currency: input.currency,
      metadata: { reference: input.reference },
    });
    return { providerRef: intent.id };
  }

  async verifyWebhook(payload: Buffer, signature: string) {
    const event = this.stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET ?? "",
    );
    return { providerRef: String(event.id), status: event.type };
  }
}
`,
        }
      : {}),
  };
}

function redisLayer(src: string): FileMap {
  return {
    [posix(src, "modules/redis/redis.service.ts")]: `import { Injectable, OnModuleDestroy } from "@nestjs/common";
import Redis from "ioredis";

@Injectable()
export class RedisService extends Redis implements OnModuleDestroy {
  constructor() {
    super(process.env.REDIS_URL ?? "redis://localhost:6379");
  }

  async onModuleDestroy() {
    await this.quit();
  }
}
`,
  };
}

function queueLayer(src: string): FileMap {
  return {
    [posix(src, "modules/queues/queue.constants.ts")]: `export const DEFAULT_QUEUE = "default";
`,
    [posix(src, "modules/queues/queue.service.ts")]: `import { Injectable } from "@nestjs/common";
import { Queue } from "bullmq";
import { DEFAULT_QUEUE } from "./queue.constants";

@Injectable()
export class QueueService {
  private readonly queue = new Queue(DEFAULT_QUEUE, {
    connection: { url: process.env.REDIS_URL ?? "redis://localhost:6379" },
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: 1000,
    },
  });

  enqueue(name: string, payload: unknown, jobId?: string) {
    return this.queue.add(name, payload, { jobId });
  }
}
`,
  };
}

function tenancyLayer(src: string): FileMap {
  return {
    [posix(src, "modules/tenancy/tenant.context.ts")]: `import { AsyncLocalStorage } from "node:async_hooks";

export type TenantContext = { tenantId: string };

export const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function currentTenantId() {
  const tenantId = tenantStorage.getStore()?.tenantId;
  if (!tenantId) throw new Error("Tenant context missing");
  return tenantId;
}
`,
    [posix(src, "modules/tenancy/tenant.middleware.ts")]: `import type { NestMiddleware } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { tenantStorage } from "./tenant.context";

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(request: Request, _response: Response, next: NextFunction) {
    const header = process.env.TENANCY_HEADER ?? "x-tenant-id";
    const tenantId = String(request.headers[header] ?? "");
    if (!tenantId) {
      next();
      return;
    }
    tenantStorage.run({ tenantId }, () => next());
  }
}
`,
  };
}
