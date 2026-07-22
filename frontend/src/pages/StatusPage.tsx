import { useEffect, useState } from "react";
import type { HealthResponse, VersionResponse, PublicConfigResponse } from "@healthchron/shared";
import { fetchHealth, fetchVersion, fetchConfig } from "../services/api";

type LoadState =
  | { kind: "loading" }
  | { kind: "unreachable" }
  | {
      kind: "loaded";
      health: HealthResponse;
      version: VersionResponse;
      config: PublicConfigResponse;
    };

export function StatusPage() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const [health, version, config] = await Promise.all([
          fetchHealth(),
          fetchVersion(),
          fetchConfig(),
        ]);
        if (!cancelled) {
          setState({ kind: "loaded", health, version, config });
        }
      } catch {
        if (!cancelled) {
          setState({ kind: "unreachable" });
        }
      }
    }

    // Einmaliger Ladevorgang beim Mount, keine automatische Wiederholungsschleife.
    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main>
      <h1>HealthChron</h1>

      {state.kind === "loading" && <p>Lade Status …</p>}

      {state.kind === "unreachable" && (
        <p role="alert">Backend ist aktuell nicht erreichbar. Bitte später erneut versuchen.</p>
      )}

      {state.kind === "loaded" && (
        <dl>
          <dt>Version</dt>
          <dd data-testid="version">{state.version.version}</dd>

          <dt>Serverstatus</dt>
          <dd data-testid="server-status">{state.health.status === "ok" ? "ok" : "Fehler"}</dd>

          <dt>Datenbankstatus</dt>
          <dd data-testid="database-status">
            {state.health.database.status === "ok" ? "ok" : "Fehler"}
          </dd>

          <dt>Umgebung</dt>
          <dd data-testid="environment">{state.version.environment}</dd>

          <dt>Buildstatus</dt>
          <dd data-testid="build-status">ok</dd>
        </dl>
      )}
    </main>
  );
}
