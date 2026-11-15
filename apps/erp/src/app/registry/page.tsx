import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { RegistryWorkspace } from '@/components/registry-workspace';
import './registry-presentation.css';
export default async function Registry() {
  const me = await moduleSession(['profile.read', 'registry.manage', 'registry.roster']);
  const staffView =
    me.roles.includes('Staff') &&
    !me.actions.some((a) =>
      ['registry.manage', 'registry.roster', 'registry.guardian'].includes(a),
    );
  return (
    <WorkspaceShell
      me={me}
      title={staffView ? 'My profile' : 'Academic registry'}
      eyebrow="STUDENTS & STAFF REGISTRY"
      guide="Browse student profiles, class rosters, staff records, and contact details."
    >
      <RegistryWorkspace
        staffPresentation={staffView}
        ownKind={
          me.roles.includes('Student')
            ? 'Student'
            : me.roles.includes('Teacher')
              ? 'Teacher'
              : 'Staff'
        }
        canViewAttendance={me.actions.includes('attendance.read')}
        canCheckFeeStatus={me.actions.includes('fees.status.read')}
        csrf={me.csrf}
        manage={me.actions.includes('registry.manage')}
        guardian={me.actions.includes('registry.guardian')}
        rosterAllowed={me.actions.includes('registry.roster')}
      />
    </WorkspaceShell>
  );
}
