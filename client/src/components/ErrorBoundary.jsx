import React from 'react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ error, errorInfo });
        console.error("ErrorBoundary caught an error", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div style={{ padding: '2rem', color: 'var(--danger-color)', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '0.5rem' }}>
                    <h3>Such empty. Many errors.</h3>
                    <p>{this.state.error && this.state.error.toString()}</p>
                    <pre style={{ overflow: 'auto', maxHeight: '200px', fontSize: '0.8rem' }}>
                        {this.state.errorInfo && this.state.errorInfo.componentStack}
                    </pre>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
