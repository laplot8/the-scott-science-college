import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { RegistryWorkspace } from '@/components/registry-workspace';
export default async function Registry() {
  const me = await moduleSession(['profile.read', 'registry.manage', 'registry.roster']);
  return (
    <section className="panel wide">
      <p className="eyebrow">SYNTHETIC LOCAL REGISTRY</p>
      <h1>Academic registry</h1>
      <SessionNavigation me={me} />
      <p>
        Source: synthetic local demonstration. Dates and consent examples are not approved college
        policy. End dates are exclusive.
      </p>
      <RegistryWorkspace
        csrf={me.csrf}
        manage={me.actions.includes('registry.manage')}
        guardian={me.actions.includes('registry.guardian')}
        rosterAllowed={me.actions.includes('registry.roster')}
      />
    </section>
  );
}
