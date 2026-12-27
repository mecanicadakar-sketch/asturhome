import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-alabaster px-4">
          <div className="max-w-md rounded-xl border border-marble-line bg-white p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-obsidian">
              Algo no salió como esperábamos
            </h1>
            <p className="mt-2 text-sm text-stone-ink">
              Recargá la página para volver al catálogo de AsturHome.
            </p>
            <p className="mt-3 break-words rounded bg-alabaster p-3 text-left font-mono text-[11px] text-stone-muted">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[42px] items-center rounded-md bg-obsidian px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-bronze"
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
