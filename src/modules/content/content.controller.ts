import { Controller, Get, Post, Put, Delete, Param, Body, Headers, UseGuards, HttpException, HttpStatus } from '@nestjs/common';
import { ContentService } from './content.service';
import { AuthService } from '../auth/auth.service';
import { TokenGateGuard, RequireTier } from '../auth/token-gate.guard';
import { MembershipTier } from '@prisma/client';

@Controller('content')
export class ContentController {
  constructor(
    private readonly contentService: ContentService,
    private readonly authService: AuthService,
  ) {}

  @Get()
  async listPublic() {
    const data = await this.contentService.listPublic();
    return { data };
  }

  @Get(':id')
  async getContent(
    @Param('id') id: string,
    @Headers('authorization') authHeader?: string,
  ) {
    let userTier: number | undefined;

    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      try {
        const user = await this.authService.verifyToken(token);
        userTier = user.tier;
      } catch {
        // Continue as unauthenticated
      }
    }

    const content = await this.contentService.getContent(id, userTier);
    if (!content) throw new HttpException('Content not found', HttpStatus.NOT_FOUND);

    return { data: content };
  }

  @Post()
  async createContent(
    @Body() body: { title: string; description?: string; contentUrl: string; requiredTier: MembershipTier },
  ) {
    const content = await this.contentService.createContent(body);
    return { data: content };
  }

  @Put(':id')
  async updateContent(
    @Param('id') id: string,
    @Body() body: Partial<{ title: string; description: string; contentUrl: string; requiredTier: MembershipTier; isPublished: boolean }>,
  ) {
    const content = await this.contentService.updateContent(id, body);
    return { data: content };
  }

  @Delete(':id')
  async deleteContent(@Param('id') id: string) {
    await this.contentService.deleteContent(id);
    return { message: 'Content deleted' };
  }
}
