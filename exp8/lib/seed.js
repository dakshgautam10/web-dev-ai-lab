// Deterministic demo data (same students every time) — used by the server seed and the benchmark.
const FIRST = ['Aarav', 'Riya', 'Arjun', 'Neha', 'Kabir', 'Isha', 'Rohan', 'Priya', 'Vivaan', 'Ananya', 'Aditya', 'Sneha', 'Karan', 'Tanya', 'Yash', 'Meera'];
const LAST = ['Sharma', 'Verma', 'Gupta', 'Singh', 'Jain', 'Agarwal', 'Mehta', 'Choudhary', 'Rathore', 'Saini'];
const BRANCH_CODE = { CSE: 'BCON', IT: 'BITN', ECE: 'BECN', ME: 'BMEN', CE: 'BCEN' };
const SUBJECTS = {
  CSE: [['Operating Systems', 'CS501', 4], ['Computer Networks', 'CS502', 4], ['Compiler Design', 'CS503', 3], ['Web Development using AI', 'CS504', 3], ['Soft Skills', 'HS501', 1]],
  IT: [['Software Engineering', 'IT501', 4], ['Cloud Computing', 'IT502', 4], ['Data Mining', 'IT503', 3], ['Web Technologies', 'IT504', 3], ['Soft Skills', 'HS501', 1]],
  ECE: [['Digital Signal Processing', 'EC501', 4], ['VLSI Design', 'EC502', 4], ['Microwave Engineering', 'EC503', 3], ['Embedded Systems', 'EC504', 3], ['Soft Skills', 'HS501', 1]],
  ME: [['Heat Transfer', 'ME501', 4], ['Machine Design', 'ME502', 4], ['Manufacturing Technology', 'ME503', 3], ['CAD/CAM', 'ME504', 3], ['Soft Skills', 'HS501', 1]],
  CE: [['Structural Analysis', 'CE501', 4], ['Geotechnical Engineering', 'CE502', 4], ['Transportation Engineering', 'CE503', 3], ['Hydrology', 'CE504', 3], ['Soft Skills', 'HS501', 1]],
};
const BRANCHES = Object.keys(SUBJECTS);

// small seeded random generator so the data is reproducible
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

export function makeStudents(n, seed = 2026) {
  const r = rng(seed); const out = [];
  for (let i = 0; i < n; i++) {
    const branch = BRANCHES[i % BRANCHES.length];
    const first = i === 0 ? 'Daksh' : FIRST[Math.floor(r() * FIRST.length)];
    const last = i === 0 ? 'Gautam' : LAST[Math.floor(r() * LAST.length)];
    const skill = 0.45 + r() * 0.55; // how strong this student is
    const marks = SUBJECTS[branch].map(([subject, code, credits]) => ({
      subject, code, credits,
      internal: Math.min(30, Math.round(30 * Math.min(1, skill + (r() - 0.4) * 0.3))),
      external: Math.min(70, Math.max(0, Math.round(70 * Math.min(1, skill + (r() - 0.5) * 0.45)))),
    }));
    out.push({ name: `${first} ${last}`, rollNo: `23${BRANCH_CODE[branch]}${String(1000 + i).padStart(4, '0')}`, email: `${first}.${last}.${i}@college.edu`.toLowerCase(), branch, semester: 5 + (i % 2), marks });
  }
  return out;
}
