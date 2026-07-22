import { describe, it, expect, vi } from "vitest";
import type { Request, Response } from "express";
import { notFoundHandler, createErrorHandler } from "../../src/middleware/errorHandler";
import type { Logger } from "../../src/services/logger";

function mockResponse(): Response {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response;
}

describe("notFoundHandler", () => {
  it("responds with 404 and a generic error code", () => {
    const res = mockResponse();
    notFoundHandler({} as Request, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "not_found" });
  });
});

describe("createErrorHandler", () => {
  it("logs the error server-side and returns a generic 500 without leaking details to the client", () => {
    const errorLog = vi.fn();
    const logger: Logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: errorLog };
    const handler = createErrorHandler(logger);
    const res = mockResponse();

    handler(new Error("sensitive database path leaked"), {} as Request, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "internal_error" });
    expect(JSON.stringify((res.json as ReturnType<typeof vi.fn>).mock.calls[0][0])).not.toContain(
      "sensitive database path leaked",
    );
    expect(errorLog).toHaveBeenCalledTimes(1);
  });
});
