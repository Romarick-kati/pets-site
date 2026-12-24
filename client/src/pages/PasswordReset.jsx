import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Layout';
export default function PasswordReset() {
  const [email, setEmail] = useState('');
  return (
    <section className="auth-page single">
      <div className="auth-main">
        <div className="auth-box rise">
          <div className="auth-logo"><Logo /></div>
          <h1>Reset your password</h1>
          <p className="muted">Enter the email linked to your account and we will send a reset link.</p>
          <form className="form-stack" onSubmit={(e) => e.preventDefault()}>
            <label className="field">Email address<span className="input-wrap"><i className="fa-regular fa-envelope" /><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></span></label>
            <div className="notice soft"><i className="fa-solid fa-circle-info" /> Email delivery is not configured in this build, so reset links cannot be sent yet.</div>
            <button className="btn btn-primary btn-block btn-lg" disabled>Send reset link</button>
          </form>
          <p className="auth-switch"><Link to="/login"><i className="fa-solid fa-arrow-left" /> Back to sign in</Link></p>
        </div>
      </div>
    </section>
  );
}
