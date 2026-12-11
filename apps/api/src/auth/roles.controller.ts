import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { UserRole } from "@repo/db";
import { Request } from "express";
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { DynamicPermissionsGuard } from "./dynamic-permissions.guard";
import { RequirePermission } from "./permissions.decorator";
import { ActorContext, RolesService } from "./roles.service";

export class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  permissionIds?: string[];
}

export class UpdateRolePermissionsDto {
  @IsArray()
  permissionIds!: string[];
}

export class AssignRoleDto {
  @IsString()
  @IsNotEmpty()
  roleId!: string;
}

export class CreateStaffUserDto {
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters long" })
  password!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsArray()
  @ArrayMinSize(1, { message: "Select at least one role" })
  @IsString({ each: true })
  roleIds!: string[];

  @IsOptional()
  @IsEnum(UserRole)
  primaryRole?: UserRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateStaffUserDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fullName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: "New password must be at least 8 characters long" })
  password?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: "Select at least one role" })
  @IsString({ each: true })
  roleIds?: string[];

  @IsOptional()
  @IsEnum(UserRole)
  primaryRole?: UserRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Controller("api/v1/admin/roles")
@UseGuards(JwtAuthGuard, DynamicPermissionsGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermission("roles:manage")
  async getAllRoles() {
    return this.rolesService.getAllRoles();
  }

  @Post("sync-presets")
  @RequirePermission("roles:manage")
  async syncPresetRoles() {
    return this.rolesService.syncPresetRolesAndPermissions();
  }

  @Post()
  @RequirePermission("roles:manage")
  async createRole(
    @Body() dto: CreateRoleDto,
    @Req() req: Request & { user: ActorContext },
  ) {
    return this.rolesService.createRole(dto, req.user);
  }

  @Get("permissions")
  @RequirePermission("roles:manage")
  async getAllPermissions() {
    return this.rolesService.getAllPermissions();
  }

  @Put(":id/permissions")
  @RequirePermission("roles:manage")
  async updateRolePermissions(
    @Param("id") id: string,
    @Body() dto: UpdateRolePermissionsDto,
    @Req() req: Request & { user: ActorContext },
  ) {
    return this.rolesService.updateRolePermissions(
      id,
      dto.permissionIds || [],
      req.user,
    );
  }

  @Get("staff")
  @RequirePermission("roles:manage")
  async listStaffUsers(
    @Query("search") search?: string,
    @Query("roleId") roleId?: string,
    @Query("includeInactive") includeInactive?: string,
  ) {
    return this.rolesService.listStaffUsers({
      search,
      roleId,
      includeInactive: includeInactive === "false" ? false : true,
    });
  }

  @Post("staff")
  @RequirePermission("roles:manage")
  async createStaffUser(
    @Body() dto: CreateStaffUserDto,
    @Req() req: Request & { user: ActorContext },
  ) {
    return this.rolesService.createStaffUser(dto, req.user);
  }

  @Put("staff/:userId")
  @RequirePermission("roles:manage")
  async updateStaffUser(
    @Param("userId") userId: string,
    @Body() dto: UpdateStaffUserDto,
    @Req() req: Request & { user: ActorContext },
  ) {
    return this.rolesService.updateStaffUser(userId, dto, req.user);
  }

  @Post("users/:userId/assign")
  @RequirePermission("roles:manage")
  async assignRole(
    @Param("userId") userId: string,
    @Body() dto: AssignRoleDto,
    @Req() req: Request & { user: ActorContext },
  ) {
    return this.rolesService.assignRoleToUser(userId, dto.roleId, req.user);
  }

  @Delete("users/:userId/remove/:roleId")
  @RequirePermission("roles:manage")
  async removeRole(
    @Param("userId") userId: string,
    @Param("roleId") roleId: string,
    @Req() req: Request & { user: ActorContext },
  ) {
    return this.rolesService.removeRoleFromUser(userId, roleId, req.user);
  }

  @Get("users/:userId")
  @RequirePermission("roles:manage")
  async getUserRoles(@Param("userId") userId: string) {
    return this.rolesService.getUserRoles(userId);
  }
}
