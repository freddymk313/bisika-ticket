export class DatabaseFoundationError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode: number) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class UnauthorizedError extends DatabaseFoundationError {
  constructor(message = "Authentification requise.") {
    super("unauthorized", message, 401);
  }
}

export class ForbiddenError extends DatabaseFoundationError {
  constructor(message = "Action non autorisee pour ce compte ou cette agence.") {
    super("forbidden", message, 403);
  }
}

export class MissingTenantContextError extends DatabaseFoundationError {
  constructor(message = "Contexte d'organisation manquant ou invalide.") {
    super("missing_tenant_context", message, 403);
  }
}

export class MissingPlatformContextError extends DatabaseFoundationError {
  constructor(message = "Contexte d'administration plateforme manquant ou invalide.") {
    super("missing_platform_context", message, 403);
  }
}

export class OrganizationBoundaryError extends DatabaseFoundationError {
  constructor(message = "Acces inter-organisation interdit.") {
    super("organization_boundary_violation", message, 403);
  }
}

export class UnsafeDatabaseRoleError extends DatabaseFoundationError {
  constructor(
    message = "Le role PostgreSQL runtime ne doit pas etre superuser ni posseder BYPASSRLS.",
  ) {
    super("unsafe_runtime_role", message, 500);
  }
}
