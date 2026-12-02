// PitchCraft — content types, tones and the prompt builder (+ honest demo templates)
export const TYPES = {
  cover: { label: 'Cover letter', icon: '📄', guide: 'A cover letter: greeting to the hiring team, opening line naming the role, 2 short paragraphs linking the candidate\'s projects to the role, a closing paragraph with a call to action, sign-off with the candidate\'s name. 220–300 words.' },
  cold: { label: 'Recruiter cold email', icon: '✉️', guide: 'A cold email to a recruiter: a "Subject:" line first, 4–6 short sentences — who the candidate is, one strong proof (project/achievement), why this company, a clear ask (a 15-minute call or referral), polite sign-off. Under 140 words.' },
  linkedin: { label: 'LinkedIn About', icon: '💼', guide: 'A LinkedIn "About" section in first person: a hook line, what the candidate builds, 3 bullet highlights with concrete results, what they are looking for, a closing line. 120–180 words. No hashtags.' },
  bullets: { label: 'Resume bullets', icon: '🧾', guide: 'Resume bullets for ONE project: 4 bullets, each starting with a strong past-tense verb, mentioning the tech used and an outcome; use [number] placeholders where a metric is unknown. Then one line "Tech:" listing the stack.' },
  referral: { label: 'Referral request', icon: '🤝', guide: 'A short LinkedIn DM asking an employee for a referral: friendly opener, 1 line about the candidate, the exact role + job link placeholder [job link], an easy ask, thanks. Under 90 words.' },
  thanks: { label: 'Thank-you email', icon: '🙏', guide: 'A thank-you email after an interview: "Subject:" line, thanks for the interviewer\'s time, one specific thing discussed (use [topic] if unknown), a line reinforcing fit, sign-off. Under 120 words.' },
};
export const TONES = { confident: 'confident and direct', friendly: 'warm and friendly', formal: 'formal and polished' };
export const LENGTHS = { short: 'Keep it on the shorter side of the range.', normal: '', detailed: 'Use the longer side of the range with more specifics.' };
export const REFINES = { shorter: 'Make it about 30% shorter without losing the key proof point.', confident: 'Make it sound more confident: active voice, no "I think" or "just".', formal: 'Make it more formal and polished.', specific: 'Make it more specific: name the technologies and add [metric] placeholders where numbers would help.' };

export const DEFAULT_PROFILE = {
  name: 'Daksh Gautam',
  headline: 'B.Tech CSE (2023–27), JECRC University · Full-stack developer (MERN + AI)',
  highlights: 'Built Asska AI, a topic-restricted educational chatbot (MERN + AI APIs). Pragati AI — AI-powered student assistance platform, Top 5 in Smart India Hackathon college-level evaluation. Working on wDigAI, a personal finance manager with AI insights. Google Cloud Computing Foundations certified. CGPA 7.5.',
  skills: 'JavaScript, React.js, Node.js, Express.js, MongoDB, REST APIs, Python, C++, Java, MySQL, OpenAI APIs, Git',
};

export function buildPrompt(b) {
  const t = TYPES[b.type];
  const system = `You are PitchCraft, a career-writing assistant in a lab project by Daksh Gautam. Write ONLY the finished text — no preface, no notes.
Format: ${t.guide}
Tone: ${TONES[b.tone]}. ${LENGTHS[b.length]}
Rules: use only facts from the candidate profile; NEVER invent companies, numbers, dates, names or achievements — use placeholders like [Hiring Manager], [metric], [job link]. Indian English is fine. No emojis.`;
  const user = `CANDIDATE PROFILE
Name: ${b.profile.name}
Headline: ${b.profile.headline}
Highlights: ${b.profile.highlights}
Skills: ${b.profile.skills}

TARGET
Role: ${b.role || '[role]'}
Company: ${b.company || '[company]'}
${b.notes ? `Job notes / what to mention: ${b.notes}` : ''}`;
  return { system, user };
}

// ---- demo templates (no AI): fill-in-the-blanks, clearly marked ----
export function demoText(b) {
  const p = b.profile; const role = b.role || '[role]'; const company = b.company || '[company]';
  const first = (p.highlights.split(/(?<=\.)\s+/)[0] || '').trim();
  const tag = '\n\n[Demo mode: template text — add a GEMINI_API_KEY for AI-written content]';
  switch (b.type) {
    case 'cold': return `Subject: ${role} — ${p.name}, full-stack (MERN + AI)\n\nHi [Recruiter name],\n\nI'm ${p.name}, ${p.headline}. ${first}\nI'd love to bring that experience to ${company} as a ${role}.\nCould we have a 15-minute call this week, or could you point me to the right person?\n\nThanks,\n${p.name}${tag}`;
    case 'linkedin': return `I build full-stack products that people actually use.\n\nI'm ${p.headline}.\n• ${p.highlights.split(/(?<=\.)\s+/).slice(0, 3).join('\n• ')}\n\nRight now I'm looking for a ${role} role where I can ship real features end to end.${tag}`;
    case 'bullets': return `• Built [project] using ${p.skills.split(',').slice(0, 3).join(',')} serving [number] users\n• Designed REST APIs and MongoDB schemas for [feature]\n• Integrated AI APIs to [outcome], cutting [metric]\n• Deployed on [platform] with Git-based workflow\nTech: ${p.skills}${tag}`;
    case 'referral': return `Hi [Name], I hope you're doing well! I'm ${p.name}, ${p.headline}. I'm applying for the ${role} role at ${company} ([job link]) and would be grateful for a referral if you think I'm a fit. Happy to share my resume. Thank you!${tag}`;
    case 'thanks': return `Subject: Thank you — ${role} interview\n\nDear [Interviewer name],\n\nThank you for your time today. I enjoyed discussing [topic] and learning how ${company}'s team works.\nIt confirmed my interest in the ${role} role — ${first}\n\nBest regards,\n${p.name}${tag}`;
    default: return `Dear Hiring Team,\n\nI am writing to apply for the ${role} position at ${company}. I am ${p.headline}.\n\n${p.highlights}\n\nMy core skills are ${p.skills}. I would welcome the chance to discuss how I can contribute to ${company}.\n\nSincerely,\n${p.name}${tag}`;
  }
}
