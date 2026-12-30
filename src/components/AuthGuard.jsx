import React, { useEffect, useState } from 'react';
import { useAuthUser } from '../hooks/useAuthUser';
import { waitForSellerHandoff } from '../utils/api';
import { canListProducts } from '../utils/memberAccess';
import { goToLogin } from '../utils/loginUrl';
import NoListingAccess from './guards/NoListingAccess';
import SessionEndedDialog from './SessionEndedDialog';

/**
 * Auth guard: wait for any dashboard handoff code exchange, then require a
 * session. Unauthenticated users are sent to the configured dashboard login
 * (not a hardcoded production host).
 */
export function AuthGuard({ children }) {
  const { user, isAuthenticated, loading } = useAuthUser();
  const [handoffSettled, setHandoffSettled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await waitForSellerHandoff();
      } catch {
        /* exchange failed — treat as settled so we can redirect cleanly */
      }
      if (!cancelled) setHandoffSettled(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || !handoffSettled) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="animate-pulse text-[#C64091]">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    goToLogin();
    return null;
  }

  return (
    <>
      {canListProducts(user) ? children : <NoListingAccess />}
      <SessionEndedDialog />
    </>
  );
}

export default AuthGuard;
