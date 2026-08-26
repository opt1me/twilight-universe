import React, { useState } from 'react';
import { Lock, ArrowRight } from 'lucide-react';
import { APP_PASSWORD, rememberAuthentication } from '../lib/auth';

/* The access-code gate. Cosmetic by design -- see lib/auth.js. The footer strip
 * says so outright rather than implying security the app does not have. */

const LoginGate = ({ onAuthenticated }) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    if (value !== APP_PASSWORD) {
      setError(true);
      return;
    }
    rememberAuthentication();
    setError(false);
    onAuthenticated();
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--canvas)',
        padding: 24,
      }}
    >
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 11,
            marginBottom: 30,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 7,
              background: 'var(--accent)',
              color: 'var(--accent-ink)',
              fontFamily: 'var(--font-mono)',
              fontSize: 15,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            C
          </div>
          <span style={{ fontSize: 20, fontWeight: 600 }}>Compendium</span>
        </div>

        <form
          onSubmit={submit}
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '22px 24px 24px' }}>
            <h1 style={{ fontSize: 17, fontWeight: 600, margin: 0 }}>Restricted access</h1>
            <p
              style={{
                fontSize: 13.5,
                color: 'var(--muted)',
                lineHeight: 1.55,
                margin: '8px 0 22px',
                textWrap: 'pretty',
              }}
            >
              This instance is private. Enter the access code to continue.
            </p>

            <label
              htmlFor="access-code"
              style={{
                display: 'block',
                fontFamily: 'var(--font-mono)',
                fontSize: 9.5,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: 'var(--dim)',
                marginBottom: 7,
              }}
            >
              Access code
            </label>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                height: 42,
                padding: '0 12px',
                background: 'var(--panel-head)',
                border: `1px solid ${error ? 'var(--bad)' : 'var(--border-focus)'}`,
                borderRadius: 6,
                boxShadow: error ? 'none' : '0 0 0 3px rgba(75, 184, 212, 0.1)',
              }}
            >
              <Lock size={15} color="var(--dim)" style={{ flexShrink: 0 }} />
              <input
                id="access-code"
                type="password"
                value={value}
                autoFocus
                onChange={(e) => {
                  setValue(e.target.value);
                  if (error) setError(false);
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 15,
                  letterSpacing: '0.28em',
                }}
              />
            </div>

            {error && (
              <div style={{ color: 'var(--bad)', fontSize: 12.5, marginTop: 9 }}>
                That code is not right.
              </div>
            )}

            <button
              type="submit"
              style={{
                width: '100%',
                height: 42,
                marginTop: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                background: 'var(--accent)',
                color: 'var(--accent-ink)',
                border: 'none',
                borderRadius: 6,
                fontFamily: 'var(--font-sans)',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Continue
              <ArrowRight size={14} />
            </button>
          </div>

          <div
            style={{
              padding: '13px 24px',
              background: '#0f1216',
              borderTop: '1px solid var(--border)',
              fontSize: 12,
              color: 'var(--dim)',
              lineHeight: 1.5,
              textWrap: 'pretty',
            }}
          >
            The gate is convenience only — it does not protect the API proxy behind it.
          </div>
        </form>
      </div>
    </div>
  );
};

export default LoginGate;
