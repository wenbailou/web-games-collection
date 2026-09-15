import { Component } from 'react';

/**
 * ErrorBoundary - 捕获 React 渲染错误，防止白屏
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: '#002D28',
          color: '#FFF',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          fontFamily: 'sans-serif',
          zIndex: 9999,
        }}>
          <h2 style={{ color: '#CEA472', marginBottom: 16 }}>游戏出错了</h2>
          <pre style={{
            maxWidth: '90%',
            maxHeight: '50vh',
            overflow: 'auto',
            background: 'rgba(255,255,255,0.1)',
            padding: 16,
            borderRadius: 8,
            fontSize: 12,
            lineHeight: 1.5,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}>
            {this.state.error?.toString()}
            {'\n\n'}
            {this.state.errorInfo?.componentStack}
          </pre>
          <button
            onClick={this.handleReset}
            style={{
              marginTop: 20,
              padding: '12px 32px',
              background: '#CEA472',
              color: '#FFF',
              border: 'none',
              borderRadius: 8,
              fontSize: 16,
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            重新尝试
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
