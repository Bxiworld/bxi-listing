import React from 'react';
import { Lock } from 'lucide-react';
import { Button } from '../ui/button';

const DASHBOARD_URL = (process.env.REACT_APP_DASHBOARD_URL || '').replace(/\/+$/, '');

/** Shown to team members without the "List products" page right. */
export default function NoListingAccess() {
  return (
    <div
      className="min-h-[70vh] flex flex-col items-center justify-center text-center px-6"
      data-testid="no-listing-access"
    >
      <div className="w-14 h-14 rounded-full bg-[#FCE7F3] flex items-center justify-center mb-4">
        <Lock className="w-6 h-6 text-[#C64091]" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold text-[#111827]">
        You don&apos;t have access to list products
      </h1>
      <p className="text-sm text-[#6B7A99] mt-2 max-w-md">
        Ask your company&apos;s account owner to give you the List products right,
        then open the Seller Hub again.
      </p>
      {DASHBOARD_URL ? (
        <Button
          onClick={() => window.location.assign(DASHBOARD_URL)}
          className="mt-6 bg-[#C64091] hover:bg-[#A03375]"
        >
          Back to dashboard
        </Button>
      ) : null}
    </div>
  );
}
