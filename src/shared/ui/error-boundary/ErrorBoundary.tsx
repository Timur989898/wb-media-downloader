import { Component, type ErrorInfo, type ReactNode } from 'react';

type FallbackProps = {
  error: unknown;
  /** Renders the children again, e.g. after the user asks to retry. */
  reset: () => void;
};

type ErrorBoundaryProps = {
  children: ReactNode;
  fallback: (props: FallbackProps) => ReactNode;
};

type ErrorBoundaryState = { failed: false } | { failed: true; error: unknown };

/** Catches render errors below it, so one broken part doesn't blank the whole page. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { failed: true, error };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private readonly reset = () => {
    this.setState({ failed: false });
  };

  override render() {
    return this.state.failed
      ? this.props.fallback({ error: this.state.error, reset: this.reset })
      : this.props.children;
  }
}
