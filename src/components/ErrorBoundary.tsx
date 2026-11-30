import React from 'react';

interface State { error: Error | null }

/** يمنع الصفحة البيضاء: إذا تعطّلت شاشة يُعرض سبب الخطأ وتبقى بقية التطبيق تعمل. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { console.error('خطأ في الشاشة', error, info.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="max-w-xl mx-auto mt-16 p-6 bg-white border border-[#E5E1D8] rounded text-center space-y-3">
        <h2 className="text-base font-bold text-[#A6403A]">تعذّر عرض هذه الشاشة</h2>
        <p className="text-xs text-[#5A6472] break-words" dir="ltr">{this.state.error.message}</p>
        <button
          onClick={() => this.setState({ error: null })}
          className="px-4 h-9 text-xs font-bold text-white bg-[#0B1A2A] rounded cursor-pointer"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }
}
