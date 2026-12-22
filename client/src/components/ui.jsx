import { Component, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../context/auth.jsx';
import { mark } from '../utils/match.js';

export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="var(--lime)" />
      <path d="M13 4.500c5 9 5 22 0 31M27 4.500c-5 9-5 22 0 31" fill="none" stroke="var(--night)" strokeWidth="2.600" strokeDasharray="3.500 2.600" />
    </svg>
  );
}

export function Header() {
  const { user, askToLogin, logout } = useAuth();
  return (
    <header className="top">
      <Link to="/" className="brand"><Logo /><span>Krikbuzz Live</span></Link>
      <nav aria-label="Account">
        {user?.role === 'admin' && <Link to="/admin">Admin</Link>}
        {user
          ? <><span className="who">{user.name}</span><button type="button" className="quiet" onClick={logout}>Log out</button></>
          : <button type="button" className="quiet" onClick={() => askToLogin()}>Log in</button>}
      </nav>
    </header>
  );
}

export function LoginDialog() {
  const { prompt, closeLogin, submit } = useAuth();
  const ref = useRef(null);
  const [mode, setMode] = useState('signup');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const open = prompt !== null;
  useEffect(() => {
    if (open) { setError(''); ref.current.showModal(); } else ref.current.close();
  }, [open]);

  async function onSubmit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try { await submit(mode, body); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  const signup = mode === 'signup';
  return (
    <dialog ref={ref} className="login" aria-labelledby="login-title" onClose={closeLogin} onClick={(e) => e.target === ref.current && closeLogin()}>
      <form onSubmit={onSubmit}>
        <h2 id="login-title">{signup ? 'Create your account' : 'Log in'}</h2>
        {prompt && <p className="muted">{prompt}</p>}
        {signup && <label>Name<input name="name" autoComplete="nickname" maxLength={40} required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" minLength={6} maxLength={72} autoComplete={signup ? 'new-password' : 'current-password'} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'One moment…' : signup ? 'Create account' : 'Log in'}</button>
        <button type="button" className="quiet" onClick={() => { setMode(signup ? 'login' : 'signup'); setError(''); }}>
          {signup ? 'I already have an account' : 'Create an account instead'}
        </button>
        <button type="button" className="close" aria-label="Close" onClick={closeLogin}>×</button>
      </form>
    </dialog>
  );
}

export function BallMark({ ball, fresh }) {
  const m = mark(ball);
  return <span className={`ball ${m.kind}${fresh ? ' fresh' : ''}`} role="img" aria-label={m.label}>{m.text}</span>;
}

export function Notice({ title, children, action }) {
  return <div className="notice"><p className="notice-title">{title}</p>{children && <p>{children}</p>}{action}</div>;
}

export const Skeleton = ({ lines = 4 }) => (
  <div className="skeleton" role="status" aria-label="Loading">{Array.from({ length: lines }, (_, i) => <span key={i} />)}</div>
);

/** One broken section shows a message; the score above it keeps running. */
export class Boundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    return <Notice title="This section stopped working" action={<button type="button" className="primary" onClick={() => this.setState({ failed: false })}>Try again</button>}>The live score isn't affected.</Notice>;
  }
}
