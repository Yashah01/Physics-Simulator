import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { HardwareButton } from './TactileControls';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Simulation UI runtime fault' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    // Sentry / Datadog RUM reporter hook
    console.error('[QuantumLab ErrorBoundary]', {
      error: error.message,
      componentStack: info.componentStack,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="lab-panel max-w-md w-full p-6 flex flex-col gap-4 border-[var(--accent-secondary)]">
            <div className="flex items-center gap-3 text-[var(--accent-secondary)]">
              <AlertTriangle className="w-6 h-6" />
              <h2 className="font-display text-lg font-bold">Simulation Surface Recovered</h2>
            </div>
            <p className="text-sm opacity-80 font-mono-tech">{this.state.message}</p>
            <HardwareButton
              variant="primary"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
            >
              <RotateCcw className="w-4 h-4" />
              Reinitialize Lab Viewport
            </HardwareButton>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
