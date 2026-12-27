/**
 * OAuthCallback — /oauth/callback
 *
 * This page is the redirect target for Google's Authorization Code flow.
 * It opens as a popup window. When Google redirects here with `?code=xxx`,
 * we post the code to the parent window and close ourselves.
 *
 * The parent window (ConnectDriveModal) picks up the code and sends it
 * to the Cloud Function for secure token exchange.
 */

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LogoMark } from '../../components/common/LogoMark';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';

const OAuthCallback = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('processing'); // 'processing' | 'success' | 'error'
  const [message, setMessage] = useState('');

  useEffect(() => {
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const state = searchParams.get('state');

    if (error) {
      setStatus('error');
      const msg = error === 'access_denied'
        ? 'Access was denied. Please try again.'
        : `OAuth error: ${error}`;
      setMessage(msg);

      // Notify parent and close
      if (window.opener) {
        window.opener.postMessage(
          { type: 'OAUTH_ERROR', error: msg },
          window.location.origin
        );
      }
      setTimeout(() => window.close(), 2000);
      return;
    }

    if (!code) {
      setStatus('error');
      setMessage('No authorization code received.');
      setTimeout(() => window.close(), 2000);
      return;
    }

    setStatus('success');
    setMessage('Authorization successful! Closing…');

    // Send code to parent window
    if (window.opener) {
      window.opener.postMessage(
        { type: 'OAUTH_CODE', code, state },
        window.location.origin
      );
    }

    // Close popup after short delay so user sees the success state
    setTimeout(() => window.close(), 1200);
  }, [searchParams]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg-base)', color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', padding: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <LogoMark size={44} />

        {status === 'processing' && (
          <>
            <Loader2 size={32} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
            <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: '0.875rem', fontWeight: 500 }}>Connecting your Drive…</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle size={32} style={{ color: 'var(--color-success)' }} />
            <p style={{ margin: 0, color: 'var(--color-text-primary)', fontSize: '0.875rem', fontWeight: 500 }}>{message}</p>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle size={32} style={{ color: 'var(--color-danger)' }} />
            <p style={{ margin: 0, color: 'var(--color-danger)', fontSize: '0.875rem', fontWeight: 500 }}>{message}</p>
            <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>This window will close automatically.</p>
          </>
        )}
      </div>
    </div>
  );
};

export default OAuthCallback;
