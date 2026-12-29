import { Component, type ReactNode } from 'react';

/** Shown instead of a blank page when a screen breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main role="alert" className="mx-auto max-w-md space-y-4 p-8 pt-24">
        <h1 className="text-3xl font-bold">This page stopped working</h1>
        <p className="text-soft">Your saved data is safe. Reload to carry on.</p>
        <button className="btn" onClick={() => location.reload()}>Reload</button>
      </main>
    );
  }
}
