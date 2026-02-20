import { useEffect, useRef, useCallback } from 'react';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const GoogleOneTapButton = ({ onSuccess, onError, disabled }) => {
  const buttonRef = useRef(null);
  const isInitialized = useRef(false);

  const handleCredentialResponse = useCallback(
    (response) => {
      if (response.credential) {
        onSuccess(response.credential);
      } else {
        onError?.('No credential received from Google');
      }
    },
    [onSuccess, onError]
  );

  useEffect(() => {
    if (disabled || isInitialized.current) return;

    const initializeGoogle = () => {
      if (!window.google || isInitialized.current) return;

      try {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        if (buttonRef.current) {
          window.google.accounts.id.renderButton(buttonRef.current, {
            type: 'standard',
            theme: 'filled_black',
            size: 'large',
            text: 'continue_with',
            shape: 'rectangular',
            width: buttonRef.current.offsetWidth,
          });
        }

        isInitialized.current = true;
      } catch (err) {
        onError?.('Failed to initialize Google Sign-In');
      }
    };

    // Check if script is already loaded
    if (window.google?.accounts?.id) {
      initializeGoogle();
      return;
    }

    if (document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      const checkGoogle = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(checkGoogle);
          initializeGoogle();
        }
      }, 100);
      return () => clearInterval(checkGoogle);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogle;
    script.onerror = () => onError?.('Failed to load Google Sign-In');
    document.head.appendChild(script);

    return () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.cancel();
      }
      isInitialized.current = false;
    };
  }, [disabled, handleCredentialResponse, onError]);

  if (disabled) return null;

  return <div ref={buttonRef} className="google-signin-btn"></div>;
};

export default GoogleOneTapButton;
