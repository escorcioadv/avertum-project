import React, { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Alert } from './ui/alert';
import { Button } from './ui/button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({
      error,
      errorInfo
    });

    // Log to external service (Sentry, etc.)
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // Log to console in development
    if (import.meta.env.VITE_APP_ENV === 'development') {
      console.error('ErrorBoundary caught an error:', error, errorInfo);
    }
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback UI
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-md w-full space-y-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900 mb-4">
                Oops! Algo deu errado
              </h1>
              <p className="text-gray-600 mb-8">
                Ocorreu um erro inesperado. Nossa equipe foi notificada.
              </p>
            </div>

            <Alert
              variant="error"
              title="Erro na aplicação"
              description="Clique no botão abaixo para tentar novamente ou recarregue a página."
              className="mb-6"
            />

            <div className="space-y-4">
              <Button
                onClick={this.handleReset}
                fullWidth
                variant="primary"
              >
                Tentar Novamente
              </Button>

              <Button
                onClick={() => window.location.reload()}
                fullWidth
                variant="secondary"
              >
                Recarregar Página
              </Button>
            </div>

            {import.meta.env.VITE_APP_ENV === 'development' && this.state.error && (
              <details className="mt-8 p-4 bg-red-50 border border-red-200 rounded-lg">
                <summary className="cursor-pointer font-medium text-red-800 mb-2">
                  Detalhes do erro (desenvolvimento)
                </summary>
                <div className="text-sm text-red-700 space-y-2">
                  <div>
                    <strong>Erro:</strong>
                    <pre className="mt-1 p-2 bg-red-100 rounded text-xs overflow-auto">
                      {this.state.error.toString()}
                    </pre>
                  </div>
                  {this.state.errorInfo && (
                    <div>
                      <strong>Stack Trace:</strong>
                      <pre className="mt-1 p-2 bg-red-100 rounded text-xs overflow-auto">
                        {this.state.errorInfo.componentStack}
                      </pre>
                    </div>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Hook-based error boundary for functional components
export const useErrorHandler = () => {
  return (error: Error, errorInfo?: ErrorInfo) => {
    // Log to external service
    if (import.meta.env.VITE_APP_ENV === 'development') {
      console.error('Error caught by useErrorHandler:', error, errorInfo);
    }

    // You can extend this to send to Sentry or other error tracking services
    // For now, we'll re-throw to let the ErrorBoundary catch it
    throw error;
  };
};

// Higher-order component for wrapping components with error boundary
export const withErrorBoundary = <T extends object>(
  Component: React.ComponentType<T>,
  fallback?: ReactNode,
  onError?: (error: Error, errorInfo: ErrorInfo) => void
) => {
  const WrappedComponent = (props: T) => (
    <ErrorBoundary fallback={fallback} onError={onError}>
      <Component {...props} />
    </ErrorBoundary>
  );

  WrappedComponent.displayName = `withErrorBoundary(${Component.displayName || Component.name})`;

  return WrappedComponent;
};