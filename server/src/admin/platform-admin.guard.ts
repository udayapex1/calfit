import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

// The CALFIT admin panel: the signed-in person (checked by the global JwtAuthGuard first) must have
// platformRole ADMIN. The role is read from the database on every request, so taking it away works at once.
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.user?.id;
    const user = userId ? await this.prisma.user.findUnique({ where: { id: userId }, select: { platformRole: true } }) : null;
    if (user?.platformRole !== 'ADMIN') {
      throw new ForbiddenException({ code: 'ADMIN_ONLY', message: 'Only CALFIT admins can do this.' });
    }
    return true;
  }
}
