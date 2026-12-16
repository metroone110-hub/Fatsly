'use client';

import React from 'react';
import { Button } from './ui/button';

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
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-lg mx-auto px-5 py-24 text-center space-y-4">
          <h2 className="font-display text-2xl font-extrabold uppercase">
            Une erreur est survenue
          </h2>
          <p className="text-sm text-neutral-600">
            Veuillez rafraîchir la page ou réessayer dans un instant.
          </p>
          <Button onClick={() => this.setState({ hasError: false, message: '' })}>
            Réessayer
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
