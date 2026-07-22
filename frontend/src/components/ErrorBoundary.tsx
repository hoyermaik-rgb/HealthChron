import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Letzte Sicherheitsnetz-Ebene gegen einen Absturz der gesamten Seite (siehe
 * docs/fortschritt/HC-01.md, "Fehlerzustand"). Zeigt niemals Stacktraces an.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return <p role="alert">Es ist ein unerwarteter Fehler aufgetreten. Bitte Seite neu laden.</p>;
    }
    return this.props.children;
  }
}
