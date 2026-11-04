import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { RegistryWorkspace } from '@/components/registry-workspace';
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
      eyebrow="SYNTHETIC LOCAL REGISTRY"
    >
      <p>
        Source: synthetic local demonstration. Dates and consent examples are not approved college
        policy. End dates are exclusive.
      </p>
      <RegistryWorkspace
        staffPresentation={staffView}
        officePresentation={
          me.roles.includes('Clerk') &&
          (me.actions.includes('registry.manage') || me.actions.includes('registry.roster'))
        }
        csrf={me.csrf}
        manage={me.actions.includes('registry.manage')}
        guardian={me.actions.includes('registry.guardian')}
        rosterAllowed={me.actions.includes('registry.roster')}
      />
    </WorkspaceShell>
  );
}
