type Applicant = {
  id: string;
  first_name: string;
  last_name: string;
  phone?: string | null;
  discord_username?: string | null;
};

export type Match = { id: string; reason: string };

// "José  dela Cruz" and "Dela Cruz, Jose" both become "cruz dela jose"
export const nameKey = (a: Applicant) =>
  `${a.first_name} ${a.last_name}`
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");

// +63 917…, 0917…, 917… are the same number
const phoneKey = (a: Applicant) => (a.phone ?? "").replace(/\D/g, "").slice(-10);
const discordKey = (a: Applicant) => (a.discord_username ?? "").trim().replace(/^@/, "").toLowerCase();

function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

function reasonFor(a: Applicant, b: Applicant, ka: string, kb: string) {
  if (ka && ka === kb) return "same name";
  const pa = phoneKey(a);
  if (pa.length >= 7 && pa === phoneKey(b)) return "same phone";
  const da = discordKey(a);
  if (da && da === discordKey(b)) return "same Discord";
  // typos like "Jon"/"John"; short names are too easy to hit by chance
  if (Math.min(ka.length, kb.length) >= 8 && Math.abs(ka.length - kb.length) <= 2 && distance(ka, kb) <= 2) return "similar name";
  return null;
}

// shortcut: pairwise, fine for a few thousand applicants; bucket by key if it gets slow
export function findDuplicates(apps: Applicant[]) {
  const keys = apps.map(nameKey);
  const found = new Map<string, Match[]>();
  for (let i = 0; i < apps.length; i++) {
    for (let j = i + 1; j < apps.length; j++) {
      const reason = reasonFor(apps[i], apps[j], keys[i], keys[j]);
      if (!reason) continue;
      found.set(apps[i].id, [...(found.get(apps[i].id) ?? []), { id: apps[j].id, reason }]);
      found.set(apps[j].id, [...(found.get(apps[j].id) ?? []), { id: apps[i].id, reason }]);
    }
  }
  return found;
}
