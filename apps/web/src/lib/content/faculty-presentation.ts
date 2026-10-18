type GroupedProfile = { title: string; group?: string | null };

// Reviewed focal positions for tall source photos; crop pixels, never the source bytes.
export function facultyPortraitPosition(title: string) {
  const positions: Record<string, string> = {
    'Hifza Dar': '50% 15%',
    'Tahreem Iftikhar': '50% 30%',
    'Rimsha Ashraf': '50% 30%',
    'Saba Ashraf Bhatti': '50% 45%',
  };
  return positions[title] ?? '50% 0%';
}
const groupOrder: Record<string, number> = { board: 0, administration: 1, coordination: 2 };

export function compareFacultyProfiles(a: GroupedProfile, b: GroupedProfile) {
  return (
    (groupOrder[a.group ?? ''] ?? 3) - (groupOrder[b.group ?? ''] ?? 3) ||
    a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
  );
}

// Correct accidental source capitalization only. Original Mongo/source values
// remain available for review; no missing title, department or degree is guessed.
export function facultyDisplayText(value: string) {
  const corrections: Record<string, string> = {
    'Akasha BAshir': 'Akasha Bashir',
    'BS MAth': 'BS Math',
    'Bs Zoology': 'BS Zoology',
    'MSC Zoology': 'MSc Zoology',
    'Msc Mathematics': 'MSc Mathematics',
    'Director of I.T': 'Director of IT',
  };
  return corrections[value] ?? value;
}
