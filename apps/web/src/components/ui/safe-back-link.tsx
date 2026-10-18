'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from './button';

/** A real home link also works before hydration or without JavaScript. */
export function SafeBackLink() {
  return (
    <Button asChild variant="outline">
      <Link
        href="/"
        data-native-navigation
        onClick={(event) => {
          if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
          let localReferrer = false;
          try {
            localReferrer = new URL(document.referrer).origin === location.origin;
          } catch {
            // An empty referrer is normal on direct navigation.
          }
          if (history.length > 1 && (history.state?.scottCanGoBack === true || localReferrer)) {
            event.preventDefault();
            history.back();
          }
        }}
      >
        <ArrowLeft size={18} aria-hidden /> Go Back
      </Link>
    </Button>
  );
}
