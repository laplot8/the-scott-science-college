import {
  AcademicOverview,
  AcademicWorkspaceFrame,
  academicReadActions,
} from '@/components/academic-workspace-frame';
import { WorkspaceShell } from '@/components/workspace-shell';
import { moduleSession } from '@/server/identity/page-guard';
import '../academic-premium.css';

export default async function Academics() {
  const me = await moduleSession(academicReadActions);
  return (
    <WorkspaceShell
      me={me}
      title="Academics"
      eyebrow="Academic work"
      guide="Overview of academic programs, subject allocations, and curriculum schedules."
    >
      <AcademicWorkspaceFrame actions={me.actions} current="/academics">
        <AcademicOverview actions={me.actions} />
      </AcademicWorkspaceFrame>
    </WorkspaceShell>
  );
}
