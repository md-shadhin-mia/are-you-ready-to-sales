import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const secretOrKey = configService.get<string>("JWT_ACCESS_SECRET");
    if (!secretOrKey) {
      throw new Error("JWT_ACCESS_SECRET must be set (see .env.example)");
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        isVerified: true,
        roleAssignments: {
          select: {
            role: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException("User account is inactive or not found");
    }

    const assignedRoleNames = (user.roleAssignments || []).map((ra) => ra.role.name);
    const roles = Array.from(
      new Set(
        assignedRoleNames.length > 0
          ? [user.role, ...assignedRoleNames]
          : [user.role],
      ),
    );

    const { roleAssignments: _, ...baseUser } = user;
    return {
      ...baseUser,
      roles,
    };
  }
}
