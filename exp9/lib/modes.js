// CodeMentor AI — one system prompt per mode, plus an honest demo answer when no API key is set.
export const LANGS = ['JavaScript', 'Python', 'Java', 'C++', 'C', 'SQL'];
export const LEVELS = { beginner: 'a first-year student — explain every term simply', placement: 'a student preparing for placement interviews — be precise and mention interview tips' };

const BASE = 'You are CodeMentor, a friendly programming mentor inside a lab project by Daksh Gautam. Use Markdown with short headings and code blocks. Never invent APIs that do not exist. If the code is not code, say so politely.';

export const MODES = {
  explain: { label: 'Explain', icon: '💡', prompt: 'Explain what this code does: a one-line summary, then a step-by-step walkthrough of the important lines, the output for a sample input, and 3 "remember" bullets.' },
  debug: { label: 'Find bugs', icon: '🐞', prompt: 'Find bugs and risky code. For each issue give: the line, what goes wrong (with an input that breaks it), and the fixed code. End with the full corrected version. If there is no bug, say so and suggest one improvement.' },
  comment: { label: 'Add comments', icon: '📝', prompt: 'Return the same code with clear comments added (a header comment and a comment for each important block). Do not change the logic. Return only one code block.' },
  tests: { label: 'Write tests', icon: '🧪', prompt: 'Write test cases for this code: a table of 6 cases (normal, edge, invalid input) with input and expected output, then runnable tests in the usual framework for the language (Jest / pytest / JUnit / simple asserts).' },
  convert: { label: 'Convert', icon: '🔁', prompt: 'Convert this code to the TARGET language, keeping the same logic and names. Then list any differences the student should know (types, libraries, indexing).' },
  complexity: { label: 'Complexity', icon: '⏱️', prompt: 'Give the time and space complexity in Big-O with a short reason for each loop/recursion, the best/worst case, and one way to make it faster if possible.' },
};

export function systemPrompt(mode, level, lang, target) {
  return `${BASE}\nThe student is ${LEVELS[level] || LEVELS.beginner}.\nLanguage of the code: ${lang}.${mode === 'convert' ? `\nTARGET language: ${target}.` : ''}\nTask: ${MODES[mode].prompt}`;
}

// ---- demo mode: simple, clearly labelled static analysis (no AI) ----
export function demoAnswer(mode, code, lang, target) {
  const lines = code.split('\n');
  const loops = (code.match(/\b(for|while)\b/g) || []).length;
  const fns = (code.match(/\b(function|def|void|int|public|static)\s+\w+\s*\(|=>\s*[{(]/g) || []).length;
  const note = '\n\n> *Demo mode — this answer comes from simple rules, not AI. Add a GEMINI_API_KEY for a real review.*';
  const big = loops >= 2 ? 'O(n²) (nested or repeated loops)' : loops === 1 ? 'O(n) (one loop)' : 'O(1) (no loops found)';
  if (mode === 'explain') return `## Summary\nA ${lang} snippet with **${lines.length} lines**, **${fns}** function(s) and **${loops}** loop(s).\n\n## Walkthrough\n${lines.filter((l) => l.trim()).slice(0, 6).map((l, i) => `${i + 1}. \`${l.trim().slice(0, 70)}\``).join('\n')}\n\n## Remember\n- Read the function signature first.\n- Trace one small input by hand.\n- Check what happens with empty input.${note}`;
  if (mode === 'debug') {
    const issues = [];
    if (lang === 'JavaScript' && /[^=!]==[^=]/.test(code)) issues.push('- Uses `==` — prefer `===` to avoid type conversion surprises.');
    if (/\bvar\b/.test(code)) issues.push('- Uses `var` — `let`/`const` are block-scoped and safer.');
    if (/<=\s*\w+\.length/.test(code)) issues.push('- `i <= arr.length` reads one item past the end — use `<`.');
    if (!issues.length) issues.push('- No common mistakes found by the simple rules.');
    return `## Possible issues\n${issues.join('\n')}${note}`;
  }
  if (mode === 'comment') return `\`\`\`${lang.toLowerCase()}\n// Reviewed with CodeMentor (Daksh Gautam's lab project)\n${code}\n\`\`\`${note}`;
  if (mode === 'tests') return `## Test ideas\n| # | Case | Input | Expected |\n|---|---|---|---|\n| 1 | normal | typical value | correct result |\n| 2 | empty | [] / "" | no crash |\n| 3 | one item | [x] | x handled |\n| 4 | large | 10⁵ items | finishes quickly |\n| 5 | negative | -1 | handled |\n| 6 | invalid | null | clear error |${note}`;
  if (mode === 'convert') return `## Convert ${lang} → ${target}\nDemo mode cannot translate code. Things to check by hand:\n- types (${target === 'Python' ? 'dynamic' : 'declared'})\n- array indexing and length\n- printing / input functions${note}`;
  return `## Complexity\n- **Time:** ${big}\n- **Space:** O(1) extra unless new arrays/objects are created.${note}`;
}
