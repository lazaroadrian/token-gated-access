import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../auth/auth.service';

export const TIER_KEY = 'requiredTier';

export function RequireTier(tier: number) {
  return (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => {
    Reflect.defineMetadata(TIER_KEY, tier, descriptor?.value || target);
    return descriptor || target;
  };
}

@Injectable()
export class TokenGateGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];
    const token = authHeader?.replace('Bearer ', '');

    if (!token) {
      throw new HttpException('Authorization required', HttpStatus.UNAUTHORIZED);
    }

    try {
      const user = await this.authService.verifyToken(token);

      if (!user.hasMembership) {
        throw new HttpException('NFT membership required', HttpStatus.FORBIDDEN);
      }

      const requiredTier = this.reflector.get<number>(TIER_KEY, context.getHandler());
      if (requiredTier !== undefined && (user.tier ?? 0) < requiredTier) {
        const tierNames = ['Basic', 'Premium', 'VIP'];
        throw new HttpException(
          `${tierNames[requiredTier] || 'Higher'} tier membership required`,
          HttpStatus.FORBIDDEN,
        );
      }

      request.user = user;
      return true;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException('Invalid token', HttpStatus.UNAUTHORIZED);
    }
  }
}
