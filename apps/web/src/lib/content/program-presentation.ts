type BriefProgram = { title: string; summary?: string; description?: string };

// Short subject notes from the official catalogue. No duration, awarding-body,
// intake or career promises are inferred from these titles.
export const sourceBriefDescriptions: Record<string, string> = {
  'F.Sc. Pre-Medical': 'Biology, Chemistry and Physics.',
  'F.Sc. Pre-Engineering': 'Mathematics, Chemistry and Physics.',
  ICS: 'Computer Science and Mathematics with Physics, Statistics or Economics.',
  'F.A.': 'Humanities and Social Sciences with a choice of subject combinations.',
  'F.A. Information Technology': 'Information Technology with Humanities electives.',
  'ADP Arts': 'An associate degree program in Arts.',
  'BS Zoology': 'An undergraduate program in Zoology.',
  'BS Botany': 'An undergraduate program in Botany.',
  'BS Chemistry': 'An undergraduate program in Chemistry.',
  'BS Information Technology': 'An undergraduate program in Information Technology.',
  'BS Computer Science': 'An undergraduate program in Computer Science.',
  'BS Software Engineering': 'An undergraduate program in Software Engineering.',
};
export function briefProgramDescription(item: BriefProgram) {
  const text = (
    item.summary ||
    sourceBriefDescriptions[item.title] ||
    item.description ||
    'Contact the college to ask about this program.'
  )
    .split(/\n\s*\n/)[0]
    .trim();
  return text.length <= 180 ? text : `${text.slice(0, 177).replace(/\s+\S*$/, '')}…`;
}
export function programListingHref(item: { title: string; slug: string }) {
  return `/academics?q=${encodeURIComponent(item.title.slice(0, 100))}#${encodeURIComponent(item.slug)}`;
}
