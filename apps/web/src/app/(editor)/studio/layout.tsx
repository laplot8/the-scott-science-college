import type { ReactNode } from 'react';
import { currentEditor } from '@/lib/auth/session';
import { StudioShell } from '@/components/studio/studio-shell';
import { EditorChanges } from '@/components/layout/editor-changes';
import { ConfirmationProvider } from '@/components/ui/confirmation-provider';

export default async function StudioLayout({ children }: { children: ReactNode }) {
  const user = await currentEditor();
  const plainUser = user
    ? {
        displayName: user.displayName,
        websiteRole: user.websiteRole,
        inquiryAccess: Boolean(user.inquiryAccess),
        recruitmentAccess: Boolean(user.recruitmentAccess),
        supportAccess: Boolean(user.supportAccess),
        mustChangePassword: Boolean(user.mustChangePassword),
      }
    : null;

  return (
    <div className="studio-workspace">
      {plainUser ? (
        <ConfirmationProvider>
          <EditorChanges>
            <StudioShell user={plainUser}>{children}</StudioShell>
          </EditorChanges>
        </ConfirmationProvider>
      ) : (
        children
      )}
    </div>
  );
}
