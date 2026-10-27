import { CardMedia } from '@/components/ui/card-media';
import type { ContentCard } from '@/lib/content/contracts';
type Profile = ContentCard & {
  qualifications: string[];
  appointmentYear?: number;
  department?: string;
  specialty?: string;
};
type Presentation = 'director' | 'administration' | 'coordinator' | 'directory';
type HeadingLevel = 'h3' | 'h4';
export function LeadershipProfile({
  profile,
  priority = false,
  variant = 'directory',
  headingLevel = 'h3',
}: {
  profile: Profile;
  priority?: boolean;
  variant?: Presentation;
  headingLevel?: HeadingLevel;
}) {
  const Heading = headingLevel;
  const position = profile.position === 'Faculty member' ? undefined : profile.position;
  const department = ['Faculty', 'College leadership', 'Administration'].includes(
    profile.department ?? '',
  )
    ? undefined
    : profile.department;
  return (
    <article
      className={`leadership-profile people-profile people-profile--${variant}`}
      id={profile.slug}
    >
      <CardMedia
        image={profile.image}
        kind="person"
        title={profile.title}
        priority={priority}
        sizes={
          variant === 'director'
            ? '(max-width: 639px) calc(100vw - 80px), 320px'
            : variant === 'directory'
              ? '(max-width: 340px) 240px, (max-width: 639px) 96px, 240px'
              : '240px'
        }
      />
      <div className="card-content">
        <Heading className="people-profile-name">{profile.title}</Heading>
        {position && <p className="eyebrow profile-role">{position}</p>}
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

export function LeadershipProfileGrid({
  profiles,
  variant = 'directory',
  headingLevel = 'h3',
}: {
  profiles: Profile[];
  variant?: Presentation;
  headingLevel?: HeadingLevel;
}) {
  return (
    <div className={`directory-grid people-grid people-grid--${variant}`}>
      {profiles.map((profile, index) => (
        <LeadershipProfile
          key={profile.slug}
          profile={profile}
          priority={index < 2}
          variant={variant}
          headingLevel={headingLevel}
        />
      ))}
    </div>
  );
}
