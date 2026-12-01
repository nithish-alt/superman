import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface AlertErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AlertErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AlertErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): AlertErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred in Alert Management.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('AlertErrorBoundary caught error:', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      let displayDetail = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && parsed.error) {
          displayDetail = `${parsed.error} (Operation: ${parsed.operationType || 'unknown'}, Path: ${
            parsed.path || 'unknown'
          })`;
        }
      } catch {
        // non-JSON message
      }

      return (
        <div className="bg-slate-900 border border-red-500/40 rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">
                Firebase Emergency Broadcast Error
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed break-words">
                {displayDetail}
              </p>
            </div>
          </div>
          <button
            onClick={this.handleReset}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry Alert System</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
