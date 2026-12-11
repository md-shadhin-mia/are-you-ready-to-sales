import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { UserRole } from "@repo/db";
import { ROLES_KEY } from "./roles.decorator";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      throw new ForbiddenException("Authentication required");
    }

    // SUPER_ADMIN has access to everything
    const userRoles: string[] = Array.isArray(user.roles)
      ? user.roles
      : [user.role];

    if (
      user.role === UserRole.SUPER_ADMIN ||
      userRoles.includes(UserRole.SUPER_ADMIN)
    ) {
      return true;
    }

    const hasRole = requiredRoles.some(
      (role) => role === user.role || userRoles.includes(role),
    );
    if (!hasRole) {
      throw new ForbiddenException(
        `Access denied. Required roles: [${requiredRoles.join(", ")}]. Current role: ${user.role}`,
      );
    }

    return true;
  }
}
