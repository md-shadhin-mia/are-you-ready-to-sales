import { Controller, Post, Body, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { StorageService } from "./storage.service";
import { PresignedUrlRequestDto } from "./dto/storage.dto";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { DynamicPermissionsGuard } from "../auth/dynamic-permissions.guard";
import { RequireAnyPermission } from "../auth/permissions.decorator";

@ApiTags("Storage & Media")
@Controller("api/v1/admin/media")
@UseGuards(JwtAuthGuard, DynamicPermissionsGuard)
@ApiBearerAuth()
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post("presigned-url")
  @RequireAnyPermission("catalog:create", "catalog:update", "cms:manage")
  @ApiOperation({
    summary: "Generate presigned MinIO/S3 upload URL for product media",
  })
  @ApiResponse({
    status: 201,
    description: "Presigned upload URL generated successfully",
  })
  async generatePresignedUrl(@Body() dto: PresignedUrlRequestDto) {
    return this.storageService.generatePresignedUploadUrl(
      dto.fileName,
      dto.contentType,
      dto.fileSize,
    );
  }
}
