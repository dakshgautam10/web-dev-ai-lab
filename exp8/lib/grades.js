// Grade points and SGPA (10-point scale). Pure functions → easy to unit test.
// total = internal (max 30) + external (max 70)
export const GRADES = [[90, 'O', 10], [80, 'A+', 9], [70, 'A', 8], [60, 'B+', 7], [50, 'B', 6], [45, 'C', 5], [40, 'P', 4], [0, 'F', 0]];

export function grade(total) {
  const [, letter, points] = GRADES.find(([min]) => total >= min);
  return { letter, points };
}

// SGPA = Σ(grade points × credits) / Σ credits, rounded to 2 decimals
export function sgpa(marks = []) {
  const credits = marks.reduce((a, m) => a + m.credits, 0);
  if (!credits) return 0;
  const weighted = marks.reduce((a, m) => a + grade(m.internal + m.external).points * m.credits, 0);
  return Math.round((weighted / credits) * 100) / 100;
}

export const hasBacklog = (marks = []) => marks.some((m) => grade(m.internal + m.external).points === 0);
