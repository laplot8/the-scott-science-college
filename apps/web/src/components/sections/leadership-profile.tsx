import { CardMedia } from '@/components/ui/card-media';
import type { ContentCard } from '@/lib/content/contracts';
type Profile = ContentCard & {
  qualifications: string[];
  appointmentYear?: number;
  department?: string;
  specialty?: string;
};
export function LeadershipProfile({
  profile,
  priority = false,
}: {
  profile: Profile;
  priority?: boolean;
}) {
  const position = profile.position === 'Faculty member' ? undefined : profile.position;
  const department = ['Faculty', 'College leadership', 'Administration'].includes(
    profile.department ?? '',
  )
    ? undefined
    : profile.department;
  return (
    <article className="leadership-profile" id={profile.slug}>
      <CardMedia image={profile.image} kind="person" title={profile.title} priority={priority} />
      <div className="card-content">
        {position && <p className="eyebrow">{position}</p>}
        <h3>{profile.title}</h3>
        {department && <p className="profile-department">{department}</p>}
        {profile.specialty && <p>{profile.specialty}</p>}
        {profile.qualifications.length > 0 && (
          <p className="profile-qualifications">{profile.qualifications.join(' · ')}</p>
        )}
        {profile.appointmentYear && <p>Appointed {profile.appointmentYear}</p>}
        {profile.description && <p>{profile.description}</p>}
      </div>
    </article>
  );
}

export function LeadershipProfileGrid({ profiles }: { profiles: Profile[] }) {
  return (
    <div className="directory-grid">
      {profiles.map((profile, index) => (
        <LeadershipProfile key={profile.slug} profile={profile} priority={index < 2} />
      ))}
    </div>
  );
}
