import * as readline from "node:readline/promises";

const CTRL_C = String.fromCharCode(3); // Ctrl+C
const BACKSPACE = String.fromCharCode(127); // Delete
const BACKSPACE_ALT = "\b"; // Backspace

/**
 * Fragt eine einzelne, nicht-geheime Zeile interaktiv ab (z. B. Anmeldename).
 */
export async function promptLine(promptText: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question(promptText);
  } finally {
    rl.close();
  }
}

/**
 * Fragt einen geheimen Wert (Passwort) interaktiv ab, ohne die Eingabe im
 * Terminal anzuzeigen. Implementiert über den rohen stdin-Modus (Raw Mode)
 * statt einer zusätzlichen Abhängigkeit — Node bietet dafür kein
 * eingebautes "hidden input" in `readline`. Erfordert ein echtes Terminal
 * (TTY); für nichtinteraktive Aufrufe (Tests, Automatisierung) siehe die
 * dokumentierten Umgebungsvariablen in setupCli.ts/resetPasswordCli.ts.
 */
export function promptSecret(promptText: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;

    if (!stdin.isTTY) {
      reject(new Error("promptSecret requires an interactive terminal (stdin is not a TTY)"));
      return;
    }

    stdout.write(promptText);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";

    const cleanup = (): void => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
    };

    function onData(chunk: string): void {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === CTRL_C) {
          cleanup();
          stdout.write("\n");
          reject(new Error("Aborted"));
          return;
        }
        if (char === BACKSPACE || char === BACKSPACE_ALT) {
          value = value.slice(0, -1);
          continue;
        }
        value += char;
      }
    }

    stdin.on("data", onData);
  });
}
