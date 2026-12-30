import React, { useEffect, useState } from 'react';
import { checkSession, onSessionEnded } from '../utils/api';
import { goToLogin } from '../utils/loginUrl';
import { PRIMARY_BUTTON } from './ListingFormParts';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

/**
 * Shown when the login ends while the app is open: it expired, or the member
 * logged out of the dashboard. It can be closed, to copy unsaved text first.
 */
export default function SessionEndedDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => onSessionEnded(() => setOpen(true)), []);

  useEffect(() => {
    const checkOnReturn = () => {
      if (document.visibilityState === 'visible') void checkSession();
    };
    document.addEventListener('visibilitychange', checkOnReturn);
    return () => document.removeEventListener('visibilitychange', checkOnReturn);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Please log in again</DialogTitle>
          <DialogDescription>
            You have been logged out. Anything you typed on this page and did not save will be
            lost, so copy it first if you need it.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" className={PRIMARY_BUTTON} onClick={goToLogin}>
            Log in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
