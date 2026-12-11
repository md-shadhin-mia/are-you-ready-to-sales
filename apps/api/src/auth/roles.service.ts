import {
  Injectable,
  Logger,
  OnModuleInit,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { Prisma, UserRole } from "@repo/db";
import { PrismaService } from "../prisma/prisma.service";
import { RedisService } from "../redis/redis.service";
import { PasswordService } from "./password.service";
import {
  DEFAULT_PERMISSIONS,
  NON_STAFF_USER_ROLES,
  PRESET_STAFF_ROLES,
  derivePrimaryUserRole,
} from "./rbac-presets";

export interface ActorContext {
  id: string;
  role: UserRole | string;
  roles?: string[];
}

export interface CreateStaffUserInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  roleIds: string[];
  primaryRole?: UserRole;
  isActive?: boolean;
}

export interface UpdateStaffUserInput {
  fullName?: string;
  phone?: string;
  password?: string;
  roleIds?: string[];
  primaryRole?: UserRole;
  isActive?: boolean;
}

const NEWLY_SYNCED_SYSTEM_SLUGS = new Set<string>([
  "reviews:moderate",
  "challenges:manage",
  "cms:manage",
  "students:kyc_audit",
]);

@Injectable()
export class RolesService implements OnModuleInit {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly passwordService: PasswordService,
  ) {}

  async onModuleInit() {
    try {
      await this.syncPresetRolesAndPermissions();
    } catch (err: any) {
      this.logger.warn(
        `Skipped automatic RBAC preset sync on startup: ${err?.message || err}`,
      );
    }
  }

  private isSuperAdmin(actor?: ActorContext): boolean {
    if (!actor) return false;
    return (
      actor.role === UserRole.SUPER_ADMIN ||
      actor.role === "SUPER_ADMIN" ||
      Boolean(actor.roles?.includes(UserRole.SUPER_ADMIN)) ||
      Boolean(actor.roles?.includes("SUPER_ADMIN"))
    );
  }

  /**
   * Idempotently ensures all default permissions and common preset roles exist
   * without overwriting custom permission edits on pre-existing roles.
   */
  async syncPresetRolesAndPermissions() {
    const permissionsMap = new Map<string, string>();

    for (const perm of DEFAULT_PERMISSIONS) {
      const saved = await this.prisma.permission.upsert({
        where: { slug: perm.slug },
        update: {
          name: perm.name,
          description: perm.description,
          module: perm.module,
        },
        create: perm,
      });
      permissionsMap.set(perm.slug, saved.id);
    }

    let createdRoles = 0;
    const touchedRoleIds: string[] = [];

    for (const preset of PRESET_STAFF_ROLES) {
      const existing = await this.prisma.role.findUnique({
        where: { name: preset.name },
      });

      if (!existing) {
        const created = await this.prisma.role.create({
          data: {
            name: preset.name,
            description: preset.description,
            isSystemRole: preset.isSystemRole,
          },
        });
        createdRoles += 1;

        const permIds = preset.permissionSlugs
          .map((slug) => permissionsMap.get(slug))
          .filter((id): id is string => Boolean(id));

        if (permIds.length > 0) {
          await this.prisma.rolePermission.createMany({
            data: permIds.map((permissionId) => ({
              roleId: created.id,
              permissionId,
            })),
            skipDuplicates: true,
          });
        }
      } else if (existing.isSystemRole) {
        // Ensure newly introduced platform capabilities exist on built-in system roles
        const syncSlugs = preset.permissionSlugs.filter((slug) =>
          NEWLY_SYNCED_SYSTEM_SLUGS.has(slug),
        );
        const permIds = syncSlugs
          .map((slug) => permissionsMap.get(slug))
          .filter((id): id is string => Boolean(id));

        if (permIds.length > 0) {
          const res = await this.prisma.rolePermission.createMany({
            data: permIds.map((permissionId) => ({
              roleId: existing.id,
              permissionId,
            })),
            skipDuplicates: true,
          });
          if (res.count > 0) {
            touchedRoleIds.push(existing.id);
          }
        }
      }
    }

    if (touchedRoleIds.length > 0) {
      const assigned = await this.prisma.userRoleAssignment.findMany({
        where: { roleId: { in: touchedRoleIds } },
        select: { userId: true },
      });
      for (const u of assigned) {
        await this.redis.del(`user:permissions:${u.userId}`);
      }
    }

    return {
      syncedPermissions: DEFAULT_PERMISSIONS.length,
      presetRolesTotal: PRESET_STAFF_ROLES.length,
      createdRoles,
    };
  }

  /**
   * Retrieves all roles with attached permissions and user assignment count.
   */
  async getAllRoles() {
    const roles = await this.prisma.role.findMany({
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
        },
        _count: {
          select: {
            userAssignments: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isSystemRole: r.isSystemRole,
      assignedUsersCount: r._count.userAssignments,
      permissions: r.rolePermissions.map((rp) => rp.permission),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  private async assertNoWildcardEscalation(
    permissionIds: string[],
    actor?: ActorContext,
  ) {
    if (!actor || permissionIds.length === 0 || this.isSuperAdmin(actor)) {
      return;
    }
    const wildcardPerm = await this.prisma.permission.findFirst({
      where: {
        id: { in: permissionIds },
        slug: "*",
      },
    });
    if (wildcardPerm) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can grant the universal wildcard (*) permission",
      );
    }
  }

  /**
   * Creates a new custom staff role.
   */
  async createRole(
    dto: {
      name: string;
      description?: string;
      permissionIds?: string[];
    },
    actor?: ActorContext,
  ) {
    const trimmedName = dto.name.trim();
    if (!trimmedName) {
      throw new BadRequestException("Role name is required");
    }

    const existing = await this.prisma.role.findUnique({
      where: { name: trimmedName },
    });

    if (existing) {
      throw new ConflictException(`Role with name "${trimmedName}" already exists`);
    }

    if (dto.permissionIds && dto.permissionIds.length > 0) {
      await this.assertNoWildcardEscalation(dto.permissionIds, actor);
    }

    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          name: trimmedName,
          description: dto.description || null,
          isSystemRole: false,
        },
      });

      if (dto.permissionIds && dto.permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: dto.permissionIds.map((permissionId) => ({
            roleId: role.id,
            permissionId,
          })),
          skipDuplicates: true,
        });
      }

      return tx.role.findUnique({
        where: { id: role.id },
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      });
    });
  }

  /**
   * Updates permission associations for a given role.
   */
  async updateRolePermissions(
    roleId: string,
    permissionIds: string[],
    actor?: ActorContext,
  ) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
    });

    if (!role) {
      throw new NotFoundException("Role not found");
    }

    if (role.name === "SUPER_ADMIN" && actor && !this.isSuperAdmin(actor)) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can modify SUPER_ADMIN role permissions",
      );
    }

    await this.assertNoWildcardEscalation(permissionIds, actor);

    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({
        where: { roleId },
      });

      if (permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((permId) => ({
            roleId,
            permissionId: permId,
          })),
          skipDuplicates: true,
        });
      }
    });

    const assignedUsers = await this.prisma.userRoleAssignment.findMany({
      where: { roleId },
      select: { userId: true },
    });

    for (const u of assignedUsers) {
      await this.redis.del(`user:permissions:${u.userId}`);
    }

    return this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
      },
    });
  }

  /**
   * Retrieves all registered system permissions grouped by domain module.
   */
  async getAllPermissions() {
    const permissions = await this.prisma.permission.findMany({
      orderBy: [{ module: "asc" }, { slug: "asc" }],
    });

    const grouped: Record<string, typeof permissions> = {};
    for (const perm of permissions) {
      if (!grouped[perm.module]) {
        grouped[perm.module] = [];
      }
      grouped[perm.module].push(perm);
    }

    return {
      all: permissions,
      grouped,
    };
  }

  /**
   * Assigns a role to a user.
   */
  async assignRoleToUser(userId: string, roleId: string, actor?: ActorContext) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
      },
    });
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    const grantsWildcard = role.rolePermissions.some(
      (rp) => rp.permission?.slug === "*",
    );
    if (
      actor &&
      !this.isSuperAdmin(actor) &&
      (role.name === "SUPER_ADMIN" ||
        grantsWildcard ||
        user.role === UserRole.SUPER_ADMIN)
    ) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can assign or modify SUPER_ADMIN privileges",
      );
    }

    const assignment = await this.prisma.userRoleAssignment.upsert({
      where: {
        userId_roleId: { userId, roleId },
      },
      update: {},
      create: { userId, roleId },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    // If user was a non-staff enum (e.g. STUDENT) and receives an admin role, promote primary role
    if (NON_STAFF_USER_ROLES.has(user.role) && role.name !== "STUDENT") {
      const nextPrimary = derivePrimaryUserRole([role.name]);
      await this.prisma.user.update({
        where: { id: userId },
        data: { role: nextPrimary },
      });
    }

    await this.redis.del(`user:permissions:${userId}`);

    return assignment;
  }

  /**
   * Removes a role from a user.
   */
  async removeRoleFromUser(userId: string, roleId: string, actor?: ActorContext) {
    const [user, role] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.role.findUnique({ where: { id: roleId } }),
    ]);

    if (actor) {
      if (
        !this.isSuperAdmin(actor) &&
        (user?.role === UserRole.SUPER_ADMIN || role?.name === "SUPER_ADMIN")
      ) {
        throw new ForbiddenException(
          "Only SUPER_ADMIN can modify SUPER_ADMIN role assignments",
        );
      }
      if (actor.id === userId && role?.name === "SUPER_ADMIN") {
        throw new BadRequestException(
          "You cannot remove SUPER_ADMIN from your own account",
        );
      }
    }

    try {
      await this.prisma.userRoleAssignment.delete({
        where: {
          userId_roleId: { userId, roleId },
        },
      });
    } catch {
      throw new NotFoundException("Role assignment not found for this user");
    }

    await this.redis.del(`user:permissions:${userId}`);

    return { success: true, message: "Role successfully removed" };
  }

  /**
   * Retrieves all roles and effective permissions for a user.
   */
  async getUserRoles(userId: string) {
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { userId },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    const permissions = new Set<string>();
    const roles = assignments.map((a) => {
      for (const rp of a.role.rolePermissions) {
        permissions.add(rp.permission.slug);
      }
      return {
        id: a.role.id,
        name: a.role.name,
        description: a.role.description,
        isSystemRole: a.role.isSystemRole,
      };
    });

    return {
      userId,
      roles,
      effectivePermissions: Array.from(permissions),
    };
  }

  // =====================================================================
  // ADMIN & STAFF MULTI-ROLE USER MANAGEMENT
  // =====================================================================

  private formatStaffUser(
    user: {
      id: string;
      email: string;
      fullName: string;
      phone: string | null;
      role: UserRole;
      isActive: boolean;
      isVerified: boolean;
      createdAt: Date;
      updatedAt: Date;
      roleAssignments: Array<{
        role: {
          id: string;
          name: string;
          description: string | null;
          isSystemRole: boolean;
          rolePermissions: Array<{ permission: { slug: string } }>;
        };
      }>;
    },
    systemRolesByName?: Map<string, string[]>,
  ) {
    const permissions = new Set<string>();
    const assignedRoles = user.roleAssignments
      .filter((ra) => ra.role.name !== "STUDENT")
      .map((ra) => {
        for (const rp of ra.role.rolePermissions) {
          if (rp.permission?.slug) {
            permissions.add(rp.permission.slug);
          }
        }
        return {
          id: ra.role.id,
          name: ra.role.name,
          description: ra.role.description,
          isSystemRole: ra.role.isSystemRole,
        };
      });

    if (
      user.role === UserRole.SUPER_ADMIN ||
      assignedRoles.some((r) => r.name === "SUPER_ADMIN")
    ) {
      permissions.clear();
      permissions.add("*");
    } else if (assignedRoles.length === 0 && systemRolesByName?.has(user.role)) {
      for (const slug of systemRolesByName.get(user.role) || []) {
        permissions.add(slug);
      }
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
      isVerified: user.isVerified,
      assignedRoles,
      effectivePermissions: Array.from(permissions),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Lists all admin & staff accounts with their assigned multi-role profiles.
   */
  async listStaffUsers(query: {
    search?: string;
    roleId?: string;
    includeInactive?: boolean;
  } = {}) {
    const andFilters: Prisma.UserWhereInput[] = [
      {
        OR: [
          {
            role: {
              notIn: [UserRole.STUDENT, UserRole.CUSTOMER, UserRole.SELLER],
            },
          },
          {
            roleAssignments: {
              some: {
                role: {
                  name: { not: "STUDENT" },
                },
              },
            },
          },
        ],
      },
    ];

    if (query.includeInactive === false) {
      andFilters.push({ isActive: true });
    }

    if (query.roleId) {
      andFilters.push({
        roleAssignments: {
          some: { roleId: query.roleId },
        },
      });
    }

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      andFilters.push({
        OR: [
          { fullName: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
          { phone: { contains: term, mode: "insensitive" } },
        ],
      });
    }

    const [users, systemRoles] = await Promise.all([
      this.prisma.user.findMany({
        where: { AND: andFilters },
        orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
        include: {
          roleAssignments: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.role.findMany({
        where: { isSystemRole: true },
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      }),
    ]);

    const systemRolesByName = new Map<string, string[]>(
      systemRoles.map((r) => [
        r.name,
        r.rolePermissions.map((rp) => rp.permission.slug),
      ]),
    );

    return users.map((u) => this.formatStaffUser(u, systemRolesByName));
  }

  /**
   * Creates a new admin/staff user with one or more assigned roles atomically.
   */
  async createStaffUser(dto: CreateStaffUserInput, actor?: ActorContext) {
    const email = dto.email.trim().toLowerCase();
    const fullName = dto.fullName.trim();

    if (!fullName || !email) {
      throw new BadRequestException("Full name and email are required");
    }

    const uniqueRoleIds = Array.from(new Set(dto.roleIds || [])).filter(Boolean);
    if (uniqueRoleIds.length === 0) {
      throw new BadRequestException(
        "At least one role must be assigned to an admin/staff user",
      );
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new ConflictException(`Email "${email}" is already registered`);
    }

    const roles = await this.prisma.role.findMany({
      where: { id: { in: uniqueRoleIds } },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
      },
    });

    if (roles.length !== uniqueRoleIds.length) {
      throw new NotFoundException("One or more selected roles were not found");
    }

    const roleNames = roles.map((r) => r.name);
    const hasWildcardRole = roles.some(
      (r) =>
        r.name === "SUPER_ADMIN" ||
        r.rolePermissions.some((rp) => rp.permission?.slug === "*"),
    );

    const primaryRole = dto.primaryRole ?? derivePrimaryUserRole(roleNames);

    if (NON_STAFF_USER_ROLES.has(primaryRole)) {
      throw new BadRequestException(
        `Primary role "${primaryRole}" is not a valid staff/admin role`,
      );
    }

    if (
      actor &&
      !this.isSuperAdmin(actor) &&
      (hasWildcardRole || primaryRole === UserRole.SUPER_ADMIN)
    ) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can create or assign SUPER_ADMIN accounts",
      );
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          fullName,
          phone: dto.phone?.trim() || null,
          passwordHash,
          role: primaryRole,
          isActive: dto.isActive ?? true,
          isVerified: true,
        },
      });

      await tx.userRoleAssignment.createMany({
        data: uniqueRoleIds.map((roleId) => ({
          userId: user.id,
          roleId,
        })),
        skipDuplicates: true,
      });

      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: {
          roleAssignments: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });
    });

    await this.redis.del(`user:permissions:${created.id}`);

    return this.formatStaffUser(created);
  }

  /**
   * Updates an existing admin/staff user's profile, status, password, and multi-role assignments.
   */
  async updateStaffUser(
    userId: string,
    dto: UpdateStaffUserInput,
    actor?: ActorContext,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roleAssignments: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException("Staff user not found");
    }

    const targetIsSuperAdmin =
      existing.role === UserRole.SUPER_ADMIN ||
      existing.roleAssignments.some((ra) => ra.role.name === "SUPER_ADMIN");

    if (actor && !this.isSuperAdmin(actor) && targetIsSuperAdmin) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN can modify a SUPER_ADMIN account",
      );
    }

    if (actor && actor.id === userId) {
      if (dto.isActive === false) {
        throw new BadRequestException("You cannot deactivate your own account");
      }
      if (
        targetIsSuperAdmin &&
        dto.primaryRole &&
        dto.primaryRole !== UserRole.SUPER_ADMIN
      ) {
        throw new BadRequestException(
          "You cannot downgrade your own SUPER_ADMIN primary role",
        );
      }
    }

    let nextPrimaryRole: UserRole | undefined = dto.primaryRole;
    let uniqueRoleIds: string[] | undefined;

    if (dto.roleIds !== undefined) {
      uniqueRoleIds = Array.from(new Set(dto.roleIds)).filter(Boolean);
      if (uniqueRoleIds.length === 0) {
        throw new BadRequestException(
          "At least one role must remain assigned to a staff user",
        );
      }

      const roles = await this.prisma.role.findMany({
        where: { id: { in: uniqueRoleIds } },
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      });

      if (roles.length !== uniqueRoleIds.length) {
        throw new NotFoundException("One or more selected roles were not found");
      }

      const roleNames = roles.map((r) => r.name);
      const hasWildcardRole = roles.some(
        (r) =>
          r.name === "SUPER_ADMIN" ||
          r.rolePermissions.some((rp) => rp.permission?.slug === "*"),
      );

      if (actor && !this.isSuperAdmin(actor) && hasWildcardRole) {
        throw new ForbiddenException(
          "Only SUPER_ADMIN can assign SUPER_ADMIN or wildcard (*) roles",
        );
      }

      if (
        actor &&
        actor.id === userId &&
        targetIsSuperAdmin &&
        !roleNames.includes("SUPER_ADMIN")
      ) {
        throw new BadRequestException(
          "You cannot remove SUPER_ADMIN from your own account",
        );
      }

      if (!nextPrimaryRole) {
        nextPrimaryRole = derivePrimaryUserRole(roleNames);
      }
    }

    if (nextPrimaryRole) {
      if (NON_STAFF_USER_ROLES.has(nextPrimaryRole)) {
        throw new BadRequestException(
          `Primary role "${nextPrimaryRole}" is not a valid staff/admin role`,
        );
      }
      if (
        actor &&
        !this.isSuperAdmin(actor) &&
        nextPrimaryRole === UserRole.SUPER_ADMIN
      ) {
        throw new ForbiddenException(
          "Only SUPER_ADMIN can set primary role to SUPER_ADMIN",
        );
      }
    }

    let passwordHash: string | undefined;
    if (dto.password && dto.password.trim()) {
      passwordHash = await this.passwordService.hash(dto.password.trim());
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
          ...(nextPrimaryRole !== undefined ? { role: nextPrimaryRole } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(passwordHash !== undefined ? { passwordHash } : {}),
        },
      });

      if (uniqueRoleIds !== undefined) {
        await tx.userRoleAssignment.deleteMany({
          where: { userId },
        });
        await tx.userRoleAssignment.createMany({
          data: uniqueRoleIds.map((roleId) => ({
            userId,
            roleId,
          })),
          skipDuplicates: true,
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: {
          roleAssignments: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });
    });

    await this.redis.del(`user:permissions:${userId}`);
    if (passwordHash || dto.isActive === false) {
      await this.redis.delByPrefix(`auth:refresh:${userId}:`);
    }

    return this.formatStaffUser(updated);
  }
}
