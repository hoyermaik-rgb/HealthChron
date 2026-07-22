import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { StatusPage } from "../src/pages/StatusPage";

type MockEntry = { ok: boolean; status: number; body: unknown } | "network-error";

function mockFetchSequence(responses: [MockEntry, ...MockEntry[]]): void {
  let call = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      const index = Math.min(call, responses.length - 1);
      const entry = responses[index] ?? responses[0];
      call += 1;
      if (entry === "network-error") {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      return Promise.resolve({
        ok: entry.ok,
        status: entry.status,
        json: () => Promise.resolve(entry.body),
      } as Response);
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("StatusPage", () => {
  it("renders a loading state before data arrives", () => {
    mockFetchSequence([
      {
        ok: true,
        status: 200,
        body: {
          status: "ok",
          service: "healthchron",
          version: "0.1.0",
          database: { status: "ok" },
        },
      },
    ]);

    render(<StatusPage />);

    expect(screen.getByText(/Lade Status/)).toBeInTheDocument();
  });

  it("shows the real API state once loaded successfully", async () => {
    mockFetchSequence([
      {
        ok: true,
        status: 200,
        body: {
          status: "ok",
          service: "healthchron",
          version: "0.1.0",
          database: { status: "ok" },
        },
      },
      {
        ok: true,
        status: 200,
        body: { name: "HealthChron", version: "0.1.0", environment: "test" },
      },
      {
        ok: true,
        status: 200,
        body: {
          applicationName: "HealthChron",
          version: "0.1.0",
          environment: "test",
          features: { paperless: false, authentication: false, pwa: false },
        },
      },
    ]);

    render(<StatusPage />);

    await waitFor(() => expect(screen.getByTestId("server-status")).toHaveTextContent("ok"));
    expect(screen.getByTestId("database-status")).toHaveTextContent("ok");
    expect(screen.getByTestId("version")).toHaveTextContent("0.1.0");
    expect(screen.getByTestId("environment")).toHaveTextContent("test");
  });

  it("shows a friendly, non-technical message when the backend is unreachable", async () => {
    mockFetchSequence(["network-error", "network-error", "network-error"]);

    render(<StatusPage />);

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/nicht erreichbar/));
    expect(screen.queryByText(/TypeError/)).not.toBeInTheDocument();
    expect(screen.queryByText(/at /)).not.toBeInTheDocument();
  });

  it("shows the database error state understandably when the backend is reachable but unhealthy", async () => {
    mockFetchSequence([
      {
        ok: false,
        status: 503,
        body: {
          status: "error",
          service: "healthchron",
          version: "0.1.0",
          database: { status: "error" },
        },
      },
      {
        ok: true,
        status: 200,
        body: { name: "HealthChron", version: "0.1.0", environment: "test" },
      },
      {
        ok: true,
        status: 200,
        body: {
          applicationName: "HealthChron",
          version: "0.1.0",
          environment: "test",
          features: { paperless: false, authentication: false, pwa: false },
        },
      },
    ]);

    render(<StatusPage />);

    await waitFor(() => expect(screen.getByTestId("database-status")).toHaveTextContent("Fehler"));
  });
});
