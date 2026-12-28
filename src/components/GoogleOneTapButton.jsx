import { useEffect, useRef } from 'react';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

const GoogleOneTapButton = ({ onSuccess, onError, disabled }) => {
  const buttonRef = useRef(null);
  // Google keeps the callback given at start-up. Read the latest handlers
  // through refs, so a sign-in always runs the current page's code, not the
  // version from the first render.
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  });

  useEffect(() => {
    let cancelled = false;
    let poll = null;

    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
      try {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (response.credential) onSuccessRef.current?.(response.credential);
            else onErrorRef.current?.('No credential received from Google');
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: buttonRef.current.offsetWidth,
        });
      } catch {
        onErrorRef.current?.('Failed to initialize Google Sign-In');
      }
    };

    if (window.google?.accounts?.id) {
      render();
    } else {
      if (!document.querySelector(`script[src="${SCRIPT_SRC}"]`)) {
        const script = document.createElement('script');
        script.src = SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        script.onerror = () => onErrorRef.current?.('Failed to load Google Sign-In');
        document.head.appendChild(script);
      }
      poll = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(poll);
          render();
        }
      }, 100);
    }

    return () => {
      cancelled = true;
      if (poll) clearInterval(poll);
    };
  }, []);

  // The button stays in the page while a sign-in runs (just not clickable), so
  // Google's button is never lost and does not need drawing again.
  return (
    <div
      ref={buttonRef}
      className="google-signin-btn"
      aria-disabled={disabled || undefined}
      style={disabled ? { pointerEvents: 'none', opacity: 0.6 } : undefined}
    />
  );
};

export default GoogleOneTapButton;
