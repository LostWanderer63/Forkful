import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="container page">
        <div className="empty">
          <h3>Something went wrong on this page</h3>
          <p>{this.state.error.message}</p>
          <a className="btn btn-primary" href="/">Back to recipes</a>
        </div>
      </div>
    );
  }
}
