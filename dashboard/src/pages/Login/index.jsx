import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, Zap, ShieldCheck, Sun, Moon, AlertCircle } from 'lucide-react';
import { LogoMark } from '../../components/common/LogoMark';
import { useAuth } from '../../hooks/useAuth';
import { useColorMode } from '../../theme';

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z"/>
    <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"/>
    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z"/>
  </svg>
);

const FEATURES = [
  { icon: Layers, text: 'Unified explorer across Google Drive, Dropbox & OneDrive' },
  { icon: Zap, text: 'Fast cross-account transfers, streaming & Office editing' },
  { icon: ShieldCheck, text: 'Zero server-side file storage — your files stay in your cloud' },
];

const Login = () => {
  const { signIn, loading, error, user } = useAuth();
  const { mode, toggleColorMode } = useColorMode();
  const navigate = useNavigate();
  const [localError, setLocalError] = useState('');
  const [isPopupBlocked, setIsPopupBlocked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  const handleSignIn = async (useRedirect = false) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLocalError('');
    setIsPopupBlocked(false);
    setIsSubmitting(true);

    try {
      await signIn(useRedirect);
    } catch (err) {
      if (err.code === 'auth/popup-blocked' || err.message?.includes('popup-blocked')) {
        setIsPopupBlocked(true);
        setLocalError('Your browser blocked the sign-in popup. Allow popups in your address bar or use the redirect option below.');
      } else if (err.code === 'auth/unauthorized-domain' || err.message?.includes('unauthorized-domain')) {
        const currentDomain = typeof window !== 'undefined' ? window.location.hostname : 'your domain';
        setLocalError(`This domain (${currentDomain}) is not authorized in Firebase Console. Add "${currentDomain}" to Authorized Domains.`);
      } else if (!err.message?.includes('popup-closed-by-user')) {
        setLocalError(err.message || 'Sign in failed. Please try again.');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const displayError = localError || error;
  const busy = isSubmitting || loading;

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--color-bg-base)',
        color: 'var(--color-text-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Subtle Cobalt ambient glow */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: mode === 'dark'
            ? 'radial-gradient(60% 50% at 50% 0%, rgba(79, 124, 255, 0.16), transparent 70%)'
            : 'radial-gradient(60% 50% at 50% 0%, rgba(37, 99, 235, 0.10), transparent 70%)',
        }}
      />

      {/* Top-right theme toggle */}
      <button
        type="button"
        onClick={toggleColorMode}
        aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="du-icon-btn du-icon-btn-outline"
        style={{ position: 'absolute', top: 20, right: 20, zIndex: 2, background: 'var(--color-bg-surface)' }}
      >
        {mode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      </button>

      {/* Sign-in card */}
      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 420 }}>
        <div
          className="du-card"
          style={{
            padding: '36px 32px 30px',
            borderRadius: 20,
            boxShadow: 'var(--shadow-popup)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 12, marginBottom: 28 }}>
            <LogoMark size={52} />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--color-text-primary)' }}>
                Welcome to DriveUnify
              </h1>
              <p style={{ margin: '6px 0 0', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                All your cloud drives in one calm workspace
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 28 }}>
            {FEATURES.map(({ icon: Icon, text }) => (
              <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: 'var(--color-accent-soft)',
                    color: 'var(--color-accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={15} />
                </div>
                <span style={{ fontSize: '0.8125rem', lineHeight: 1.4, color: 'var(--color-text-secondary)' }}>
                  {text}
                </span>
              </div>
            ))}
          </div>

          {displayError && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.24)',
                color: '#ef4444',
                fontSize: '0.8rem',
                lineHeight: 1.45,
                marginBottom: 16,
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{displayError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleSignIn(false)}
            disabled={busy}
            className="du-btn du-btn-lg"
            style={{
              width: '100%',
              height: 44,
              borderRadius: 11,
              fontWeight: 600,
              fontSize: '0.875rem',
              background: mode === 'dark' ? '#ffffff' : '#0f172a',
              color: mode === 'dark' ? '#0f172a' : '#ffffff',
              borderColor: 'transparent',
            }}
          >
            {!busy && <GoogleIcon />}
            <span>{busy ? 'Signing in…' : 'Continue with Google'}</span>
          </button>

          {isPopupBlocked && (
            <div style={{ marginTop: 12, textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => handleSignIn(true)}
                className="du-link-btn"
                style={{ color: 'var(--color-accent)', textDecoration: 'underline' }}
              >
                Sign in with page redirect instead
              </button>
            </div>
          )}

          <p style={{ margin: '22px 0 0', textAlign: 'center', fontSize: '0.75rem', lineHeight: 1.5, color: 'var(--color-text-muted)' }}>
            By signing in, you agree to our Terms and Privacy Policy.
            <br />
            We never store your Drive files on our servers.
          </p>
        </div>

        <p style={{ margin: '16px 0 0', textAlign: 'center', fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
          DriveUnify v2.0
        </p>
      </div>
    </div>
  );
};

export default Login;
