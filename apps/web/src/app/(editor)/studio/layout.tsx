import type { ReactNode } from 'react';
import { currentEditor } from '@/lib/auth/session';
import { StudioNavigation } from '@/components/layout/studio-navigation';
import { EditorChanges } from '@/components/layout/editor-changes';
import { ConfirmationProvider } from '@/components/ui/confirmation-provider';

export default async function StudioLayout({ children }: { children: ReactNode }) {
  const user = await currentEditor();
  return (
    <div className="studio-workspace">
      {user && (
        <StudioNavigation
          admin={user.websiteRole === 'WebsiteAdmin'}
          inquiry={user.inquiryAccess}
          recruitment={user.recruitmentAccess}
          support={user.supportAccess}
        />
      )}
      {user ? (
        <ConfirmationProvider>
          <EditorChanges>{children}</EditorChanges>
        </ConfirmationProvider>
      ) : (
        children
      )}
    </div>
  );
}
