import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Globon UI Boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen globon-mint-wash-feed flex items-center justify-center p-6">
          <div className="bg-white rounded-[28px] p-6 max-w-md w-full globon-card-shadow text-center">
            <h2 className="font-display text-lg font-bold text-[#14161A]">
              Something interrupted Globon
            </h2>
            <p className="text-sm text-[#8C939D] mt-2 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-6 py-2.5 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] text-[#14161A] font-semibold text-sm transition-colors cursor-pointer"
            >
              Reload Globon
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
