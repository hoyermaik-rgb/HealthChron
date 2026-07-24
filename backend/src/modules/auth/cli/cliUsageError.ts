/**
 * Eingabefehler auf CLI-Ebene (fehlende/inkonsistente Umgebungsvariablen,
 * nicht übereinstimmende Passwort-Bestätigung). Die Message-Texte sind
 * ausschließlich selbst verfasst und enthalten nie Geheimnisse — deshalb
 * dürfen sie, anders als unbekannte/unerwartete Fehler, direkt ausgegeben
 * werden (siehe setupCli.ts/resetPasswordCli.ts).
 */
export class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliUsageError";
  }
}
