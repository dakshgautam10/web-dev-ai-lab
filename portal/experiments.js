// Data for Daksh Gautam's lab portal — one entry per experiment.
// kind: "static" (served from this site), "server" (own Render service), "docs" (repository), "external" (own site)
// After deploying, only the URLs below need updating.
const GH = 'https://github.com/DAKSH_GITHUB_USERNAME/web-dev-ai-lab/tree/main';
// On the live site the server apps are on Render; when the portal is opened on this laptop
// (localhost) the cards point to the local servers started by `npm start` in the lab folder.
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const PORTS = { lostfound: 4105, hostelfix: 4106, eventhub: 4107, resultdesk: 4108, codementor: 4109, brewbyte: 4110, pitchcraft: 4111, posterlab: 4112, wdigai: 4115 };
const R = (name) => (LOCAL ? `http://localhost:${PORTS[name]}` : `https://${name}-daksh.onrender.com`);

window.EXPERIMENTS = [
  { n: 1, title: 'Personal Portfolio', name: 'DAKSH.DEV', group: 'frontend', kind: 'external',
    url: 'https://portfolio1-green-kappa.vercel.app/', tags: ['Responsive', 'Animations', 'Portfolio'],
    about: 'Daksh\'s own responsive portfolio — projects (Asska AI, Pragati AI, wDigAI), skills, journey and contact.' },
  { n: 2, title: 'Startup Landing Page', name: 'TeamUp', group: 'frontend', kind: 'static',
    url: '/exp2/', tags: ['Bootstrap 5.3', 'Carousel', 'Modal'],
    about: 'A startup that matches students into hackathon teams: navbar, hero, features, pricing, stories carousel, FAQ and a validated sign-up modal.' },
  { n: 3, title: 'DOM Manipulation', name: 'BunkMeter', group: 'frontend', kind: 'static',
    url: '/exp3/', tags: ['JavaScript', 'DOM', 'localStorage'],
    about: 'Subject-wise attendance tracker: tells you how many classes you can skip — or must attend — to stay above 75%. Pure DOM APIs.' },
  { n: 4, title: 'Multi-page Site + Forms', name: 'HackSprint \'26', group: 'frontend', kind: 'static',
    url: '/exp4/', tags: ['4 pages', 'Validation', 'ARIA'],
    about: 'A hackathon website with tracks, schedule tabs, a countdown and a team-registration form with dynamic members and full validation.' },
  { n: 5, title: 'CRUD Application', name: 'Lost & Found Desk', group: 'backend', kind: 'server',
    url: R('lostfound'), tags: ['Node.js', 'Express', 'MongoDB'],
    about: 'Campus lost & found board: post, edit, mark returned and delete items through a REST API stored in MongoDB.' },
  { n: 6, title: 'Authentication & Roles', name: 'HostelFix', group: 'backend', kind: 'server',
    url: R('hostelfix'), tags: ['bcrypt', 'JWT', 'Student / Warden'],
    about: 'Students raise hostel complaints, the warden updates their status. bcrypt passwords, JWT sessions and role checks (401 / 403).' },
  { n: 7, title: 'REST API + Docs', name: 'EventHub API', group: 'backend', kind: 'server',
    url: R('eventhub'), tags: ['REST', 'Swagger', 'Postman · Newman'],
    about: 'College events API with seat booking, OpenAPI docs in Swagger UI and an 18-request Postman collection (37 assertions, 0 failed).' },
  { n: 8, title: 'Debugging & Optimization', name: 'ResultDesk SMS', group: 'backend', kind: 'server',
    url: R('resultdesk'), tags: ['SGPA', 'Indexes', 'node:test'],
    about: 'Student Management with marks and SGPA. Tests caught 8 bugs in v1 (1/10 → 10/10); indexes and aggregation made queries up to 18× faster.' },
  { n: 9, title: 'AI Text Generation', name: 'CodeMentor AI', group: 'ai', kind: 'server',
    url: R('codementor'), tags: ['Gemini', 'OpenAI', 'Code'],
    about: 'Paste code and get an explanation, a bug hunt, comments, test cases, a translation or Big-O analysis from Gemini / OpenAI.' },
  { n: 10, title: 'AI Chatbot', name: 'Brew & Byte', group: 'ai', kind: 'server',
    url: R('brewbyte'), tags: ['Chatbot', 'Memory', 'Business site'],
    about: 'A (fictional) student café website with "Byte", an AI chat assistant that answers only from the menu, timings and offers.' },
  { n: 11, title: 'AI Content Generator', name: 'PitchCraft', group: 'ai', kind: 'server',
    url: R('pitchcraft'), tags: ['Emails', 'LinkedIn', 'Cover letters'],
    about: 'Career writing with AI: recruiter cold emails, cover letters, LinkedIn About, resume bullets — from your real profile, no made-up facts.' },
  { n: 12, title: 'AI Image Generation', name: 'PosterLab', group: 'ai', kind: 'server',
    url: R('posterlab'), tags: ['Text-to-image', 'Canvas', 'Captions'],
    about: 'AI paints a poster background, the browser adds event details on a canvas, and AI writes the Instagram caption and hashtags.' },
  { n: 13, title: 'Deployment & Version Control', name: 'GitHub + Vercel + Render', group: 'ship', kind: 'docs',
    url: 'https://github.com/DAKSH_GITHUB_USERNAME/web-dev-ai-lab', tags: ['Git', 'GitHub Actions', 'Vercel', 'Render'],
    about: 'The whole lab in one Git repository with CI. This portal and the static pages on Vercel, every server app on Render, data on MongoDB Atlas.',
    source: `${GH}/exp13` },
  { n: 14, title: 'Testing, Security & Performance', name: 'QA Report — HostelFix', group: 'ship', kind: 'static',
    url: '/exp14/', tags: ['OWASP', 'Lighthouse', '29 tests'],
    about: 'Unit, API and security tests on Exp 6: five real issues found and fixed (24/29 → 29/29); Lighthouse 79 → 88 performance, 96 → 100 best practices.' },
  { n: 15, title: 'Complete AI Full-Stack App', name: 'wDigAI', group: 'ai', kind: 'server', star: true,
    url: R('wdigai'), tags: ['SPA', 'MongoDB Atlas', 'JWT', 'Gemini'],
    about: 'Personal finance manager from Daksh\'s portfolio: income & expenses, monthly budgets with alerts and AI spending insights.' },
];

window.GROUPS = [['all', 'All 15'], ['frontend', 'Frontend'], ['backend', 'Backend'], ['ai', 'Generative AI'], ['ship', 'Deploy & Test']];
window.GH = GH;
