import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { assertDemoIsolation, messageRateLimiter } from "../lib/security";
import { requireAuth, requireCsrf } from "../middleware/auth";
import { reportCreateSchema } from "../../shared/validators";

export const messagesRouter = Router();

messagesRouter.get(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.auth!.user.id;
    const convos = await prisma.conversation.findMany({
      where: {
        participants: { some: { userId } },
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
          },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        booking: { select: { id: true, bookingNumber: true, status: true } },
        careRequest: { select: { id: true, title: true, status: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    const formatted = convos.map((c) => {
      const me = c.participants.find((p) => p.userId === userId);
      const other = c.participants.find((p) => p.userId !== userId)?.user || null;
      const lastMessage = c.messages[0] || null;
      const unread = Boolean(
        lastMessage &&
          lastMessage.senderId !== userId &&
          (!me?.lastReadAt || lastMessage.createdAt > me.lastReadAt)
      );
      return {
        id: c.id,
        subject: c.subject,
        booking: c.booking,
        careRequest: c.careRequest,
        otherUser: other,
        lastMessage,
        unread,
        updatedAt: c.updatedAt,
      };
    });

    return res.json({ ok: true, data: { conversations: formatted } });
  })
);

messagesRouter.post(
  "/conversations",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      recipientUserId: z.string().min(1),
      subject: z.string().trim().max(160).optional(),
      initialMessage: z.string().trim().min(1).max(2000).optional(),
    });
    const input = schema.parse(req.body);
    const senderId = req.auth!.user.id;

    if (input.recipientUserId === senderId) {
      throw new AppError(400, "SELF_CHAT", "O'zingizga xabar yubora olmaysiz.");
    }

    const recipient = await prisma.user.findUnique({ where: { id: input.recipientUserId } });
    if (!recipient || recipient.deletedAt) {
      throw new AppError(404, "USER_NOT_FOUND", "Qabul qiluvchi topilmadi.");
    }

    assertDemoIsolation(req.auth!.user.isDemo, recipient.isDemo, "foydalanuvchi");

    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: senderId, blockedId: recipient.id },
          { blockerId: recipient.id, blockedId: senderId },
        ],
      },
    });
    if (blocked) {
      throw new AppError(403, "USER_BLOCKED", "Ushbu foydalanuvchi bilan muloqot bloklangan.");
    }

    let existing = await prisma.conversation.findFirst({
      where: {
        bookingId: null,
        careRequestId: null,
        AND: [
          { participants: { some: { userId: senderId } } },
          { participants: { some: { userId: recipient.id } } },
        ],
      },
    });

    if (!existing) {
      existing = await prisma.conversation.create({
        data: {
          subject: input.subject || `${recipient.fullName} bilan suhbat`,
          isDemo: req.auth!.user.isDemo,
          participants: {
            create: [{ userId: senderId }, { userId: recipient.id }],
          },
        },
      });
    }

    if (input.initialMessage) {
      await prisma.message.create({
        data: {
          conversationId: existing.id,
          senderId,
          body: input.initialMessage,
        },
      });
      await prisma.conversation.update({
        where: { id: existing.id },
        data: { updatedAt: new Date() },
      });
      await prisma.notification.create({
        data: {
          userId: recipient.id,
          type: "NEW_MESSAGE",
          title: "Yangi xabar",
          body: `${req.auth!.user.fullName} sizga xabar yubordi.`,
          linkUrl: `/messages?conversationId=${existing.id}`,
        },
      });
    }

    return res.status(201).json({ ok: true, data: { conversation: existing } });
  })
);

messagesRouter.get(
  "/conversations/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.auth!.user.id;
    const convoId = paramStr(req.params.id);
    const participant = await prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: { conversationId: convoId, userId },
      },
    });
    if (!participant) {
      throw new AppError(403, "FORBIDDEN", "Siz bu suhbat ishtirokchisi emassiz.");
    }

    const [messages] = await Promise.all([
      prisma.message.findMany({
        where: { conversationId: convoId },
        include: {
          sender: { select: { id: true, fullName: true, avatarUrl: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.conversationParticipant.update({
        where: { id: participant.id },
        data: { lastReadAt: new Date() },
      }),
    ]);

    return res.json({ ok: true, data: { messages } });
  })
);

messagesRouter.post(
  "/conversations/:id/messages",
  requireAuth,
  requireCsrf,
  messageRateLimiter,
  asyncHandler(async (req, res) => {
    const schema = z.object({ body: z.string().trim().min(1, "Xabar bo'sh bo'lmasligi kerak").max(2000) });
    const { body } = schema.parse(req.body);
    const userId = req.auth!.user.id;

    const convo = await prisma.conversation.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { participants: true },
    });
    if (!convo) throw new AppError(404, "CONVERSATION_NOT_FOUND", "Suhbat topilmadi.");
    if (!convo.participants.some((p) => p.userId === userId)) {
      throw new AppError(403, "FORBIDDEN", "Siz bu suhbatga xabar yubora olmaysiz.");
    }

    const otherIds = convo.participants.filter((p) => p.userId !== userId).map((p) => p.userId);
    if (otherIds.length > 0) {
      const blocked = await prisma.userBlock.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedId: { in: otherIds } },
            { blockerId: { in: otherIds }, blockedId: userId },
          ],
        },
      });
      if (blocked) {
        throw new AppError(403, "USER_BLOCKED", "Foydalanuvchi bloklanganligi sababli xabar yuborib bo'lmaydi.");
      }
    }

    const message = await prisma.message.create({
      data: {
        conversationId: convo.id,
        senderId: userId,
        body,
      },
      include: {
        sender: { select: { id: true, fullName: true, avatarUrl: true } },
      },
    });

    await prisma.conversation.update({
      where: { id: convo.id },
      data: { updatedAt: new Date() },
    });

    const otherParticipants = convo.participants.filter((p) => p.userId !== userId);
    if (otherParticipants.length > 0) {
      await prisma.notification.createMany({
        data: otherParticipants.map((p) => ({
          userId: p.userId,
          type: "NEW_MESSAGE",
          title: "Yangi xabar keldi",
          body: `${req.auth!.user.fullName}: ${body.slice(0, 80)}`,
          linkUrl: `/messages?conversationId=${convo.id}`,
        })),
      });
    }

    return res.status(201).json({ ok: true, data: { message } });
  })
);

messagesRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    return res.json({ ok: true, data: { notifications } });
  })
);

messagesRouter.post(
  "/notifications/read",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const schema = z.object({ id: z.string().optional() });
    const { id } = schema.parse(req.body || {});
    await prisma.notification.updateMany({
      where: {
        userId: req.auth!.user.id,
        ...(id ? { id } : {}),
      },
      data: { isRead: true },
    });
    return res.json({ ok: true, data: { markedRead: true } });
  })
);

messagesRouter.post(
  "/reports",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = reportCreateSchema.parse(req.body);
    const report = await prisma.report.create({
      data: {
        reporterId: req.auth!.user.id,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        details: input.details || null,
        status: "OPEN",
      },
    });
    return res.status(201).json({ ok: true, data: { report } });
  })
);
