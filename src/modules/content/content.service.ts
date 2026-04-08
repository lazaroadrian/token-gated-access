import { Injectable } from '@nestjs/common';
import prisma from '../../common/prisma';
import { MembershipTier } from '@prisma/client';

@Injectable()
export class ContentService {
  async listPublic() {
    return prisma.protectedContent.findMany({
      where: { isPublished: true },
      select: { id: true, title: true, description: true, requiredTier: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getContent(contentId: string, userTier?: number) {
    const content = await prisma.protectedContent.findUnique({ where: { id: contentId } });
    if (!content || !content.isPublished) return null;

    const tierOrder: Record<MembershipTier, number> = {
      BASIC: 0,
      PREMIUM: 1,
      VIP: 2,
    };

    const requiredLevel = tierOrder[content.requiredTier];
    const userLevel = userTier ?? -1;

    if (userLevel < requiredLevel) {
      return {
        id: content.id,
        title: content.title,
        description: content.description,
        requiredTier: content.requiredTier,
        locked: true,
      };
    }

    return { ...content, locked: false };
  }

  async createContent(data: {
    title: string;
    description?: string;
    contentUrl: string;
    requiredTier: MembershipTier;
  }) {
    return prisma.protectedContent.create({ data });
  }

  async updateContent(id: string, data: Partial<{
    title: string;
    description: string;
    contentUrl: string;
    requiredTier: MembershipTier;
    isPublished: boolean;
  }>) {
    return prisma.protectedContent.update({ where: { id }, data });
  }

  async deleteContent(id: string) {
    return prisma.protectedContent.delete({ where: { id } });
  }
}
