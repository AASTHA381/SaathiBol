import { Component } from 'react'

// Without this, any unexpected error blanks the whole screen. Show a recovery
// screen with the error text instead, so the ASHA can carry on and the cause
// can be reported.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Saathi Bol crashed:', error, info?.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <main className="page crash" role="alert">
        <h1>कुछ गड़बड़ हो गई <small>Something went wrong</small></h1>
        <p>आपका सेव किया हुआ डेटा सुरक्षित है। ऐप फिर से खोलिए।</p>
        <p className="muted">Your saved cases are safe. Reload to continue.</p>
        <button className="primary-big" onClick={() => window.location.reload()}>🔄 फिर से खोलें · Reload</button>
        <pre className="crash-detail">{String(error?.stack || error?.message || error).slice(0, 900)}</pre>
      </main>
    )
  }
}
