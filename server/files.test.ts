import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createAnonymousContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("files router", () => {
  it("requires authentication to list stored files", async () => {
    const caller = appRouter.createCaller(createAnonymousContext());
    await expect(caller.files.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("requires authentication to upload a file", async () => {
    const caller = appRouter.createCaller(createAnonymousContext());
    await expect(
      caller.files.upload({
        originalName: "note.txt",
        mimeType: "text/plain",
        size: 4,
        data: "dGVzdA==",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
