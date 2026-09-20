import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createStoredFile, listStoredFilesForUser } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { storagePut } from "./storage";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function safeFileName(name: string) {
  return name.trim().replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-").slice(0, 180) || "upload";
}

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  files: router({
    list: protectedProcedure.query(({ ctx }) => listStoredFilesForUser(ctx.user.id)),
    upload: protectedProcedure
      .input(z.object({
        originalName: z.string().min(1).max(255),
        mimeType: z.string().min(1).max(160),
        size: z.number().int().positive().max(MAX_FILE_SIZE),
        data: z.string().min(1).max(14_000_000),
      }))
      .mutation(async ({ ctx, input }) => {
        const buffer = Buffer.from(input.data, "base64");
        if (buffer.byteLength !== input.size) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "File size verification failed" });
        }

        const storageKey = `users/${ctx.user.id}/${Date.now()}-${safeFileName(input.originalName)}`;
        const stored = await storagePut(storageKey, buffer, input.mimeType);
        return createStoredFile({
          userId: ctx.user.id,
          originalName: input.originalName,
          fileKey: stored.key,
          fileUrl: stored.url,
          mimeType: input.mimeType,
          size: input.size,
        });
      }),
  }),
});

export type AppRouter = typeof appRouter;
