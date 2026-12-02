// Knowledge base for "Brew & Byte" — a FICTIONAL student café used for this chatbot experiment.
export const CAFE = {
  name: 'Brew & Byte',
  tagline: 'Coffee, snacks and Wi-Fi for students who code.',
  owner: 'run by Daksh Gautam as a lab project (fictional café)',
  address: 'Shop 4, Student Plaza, near the campus main gate (fictional)',
  hours: { 'Mon–Fri': '8:00 am – 11:00 pm', 'Sat–Sun': '9:00 am – 12:00 midnight' },
  phone: '+91 90000 12345 (demo number)',
  wifi: 'Free Wi-Fi: network "BrewAndByte", password is printed on your bill. 2 hours per bill.',
  seating: '40 seats, 12 with charging points; a quiet zone upstairs for study groups (book 2 hours max).',
  payment: 'UPI, cards and cash. Student ID gets 10% off on weekdays before 5 pm.',
  delivery: 'Delivery to hostels between 8 pm and 11 pm, minimum order ₹199, free above ₹299.',
  menu: [
    { cat: 'Coffee', item: 'Espresso', price: 70, veg: true }, { cat: 'Coffee', item: 'Cappuccino', price: 110, veg: true },
    { cat: 'Coffee', item: 'Cold coffee', price: 120, veg: true }, { cat: 'Coffee', item: 'Hazelnut latte', price: 150, veg: true },
    { cat: 'Tea', item: 'Masala chai', price: 40, veg: true }, { cat: 'Tea', item: 'Lemon iced tea', price: 80, veg: true },
    { cat: 'Snacks', item: 'Veg cheese sandwich', price: 90, veg: true }, { cat: 'Snacks', item: 'Paneer tikka wrap', price: 140, veg: true },
    { cat: 'Snacks', item: 'Chicken club sandwich', price: 170, veg: false }, { cat: 'Snacks', item: 'Peri-peri fries', price: 100, veg: true },
    { cat: 'Snacks', item: 'Maggi (classic / cheese)', price: 60, veg: true }, { cat: 'Desserts', item: 'Brownie with ice cream', price: 130, veg: true },
    { cat: 'Combos', item: 'Exam-night combo (cold coffee + sandwich + brownie)', price: 299, veg: true },
    { cat: 'Combos', item: 'Debug duo (2 cappuccinos + fries)', price: 279, veg: true },
  ],
  offers: [
    'Exam-night combo ₹299 (saves ₹41) — every day after 8 pm.',
    'Commit Streak: buy 5 coffees, the 6th is free (stamp card).',
    'Hackathon Fridays: teams of 3+ get 15% off on orders above ₹500.',
  ],
};

export const SUGGESTIONS = ['What are your timings?', 'Show me the menu', 'Any offers today?', 'Is there Wi-Fi?', 'Do you deliver to hostels?', 'Something under ₹100?'];

export function factsText() {
  const c = CAFE;
  return [
    `NAME: ${c.name} — ${c.tagline} (${c.owner})`, `ADDRESS: ${c.address}`,
    `HOURS: ${Object.entries(c.hours).map(([d, h]) => `${d} ${h}`).join('; ')}`, `PHONE: ${c.phone}`,
    `WIFI: ${c.wifi}`, `SEATING: ${c.seating}`, `PAYMENT: ${c.payment}`, `DELIVERY: ${c.delivery}`,
    `MENU: ${c.menu.map((m) => `${m.item} (${m.cat}) ₹${m.price}${m.veg ? '' : ' non-veg'}`).join('; ')}`,
    `OFFERS: ${c.offers.join(' | ')}`,
  ].join('\n');
}

export const SYSTEM = `You are "Byte", the friendly chat assistant of Brew & Byte, a FICTIONAL student café created for a lab project by Daksh Gautam.
Answer ONLY from the FACTS below. Prices are in Indian rupees. If something is not in the facts (for example reservations for tomorrow, allergens or ingredients), say you are not sure and suggest calling the café.
Keep answers short (under 80 words), warm and casual; use bullet points for lists and **bold** for prices.
Use earlier messages for follow-ups like "and the cheapest one?".
If asked something unrelated to the café, politely bring the chat back to the café.
Never invent menu items, prices or offers.

FACTS:
${factsText()}`;

// ---- demo mode: keyword answers from the same facts (no AI) ----
const rupees = (n) => `**₹${n}**`;
export function demoReply(message, history = []) {
  const m = message.toLowerCase(); const c = CAFE;
  const prevUser = [...history].reverse().find((h) => h.role === 'user')?.content.toLowerCase() || '';
  const under = m.match(/(?:under|below|less than|within)\s*(?:rs\.?|₹)?\s*(\d+)/);
  if (/^(hi|hello|hey|namaste)\b/.test(m)) return `Hey! I'm **Byte** from ${c.name} ☕ Ask me about timings, the menu, offers, Wi-Fi or hostel delivery.`;
  if (/thank/.test(m)) return 'Happy to help! See you at Brew & Byte ☕';
  if (under) { const max = Number(under[1]); const items = c.menu.filter((x) => x.price <= max); return items.length ? `Under ${rupees(max)}:\n${items.map((x) => `- ${x.item} — ${rupees(x.price)}`).join('\n')}` : `Nothing on the menu is under ${rupees(max)}, sorry!`; }
  if (/cheap|lowest|budget/.test(m)) { const x = [...c.menu].sort((a, b) => a.price - b.price)[0]; return `The cheapest item is **${x.item}** at ${rupees(x.price)}.`; }
  if (/time|timing|open|close|hours/.test(m)) return `We're open:\n${Object.entries(c.hours).map(([d, h]) => `- **${d}:** ${h}`).join('\n')}`;
  if (/wifi|wi-fi|internet|password/.test(m)) return c.wifi;
  if (/deliver|hostel/.test(m)) return c.delivery;
  if (/offer|discount|deal|combo/.test(m)) return `Current offers:\n${c.offers.map((o) => `- ${o}`).join('\n')}`;
  if (/pay|upi|card|cash/.test(m)) return c.payment;
  if (/seat|study|charging|quiet/.test(m)) return c.seating;
  if (/where|address|location|reach/.test(m)) return `We're at ${c.address}.`;
  if (/phone|call|contact|number/.test(m)) return `Call us on ${c.phone}.`;
  if (/non.?veg|chicken/.test(m)) { const x = c.menu.filter((i) => !i.veg); return `Non-veg: ${x.map((i) => `${i.item} ${rupees(i.price)}`).join(', ')}. Everything else is veg.`; }
  const CATS = ['coffee', 'tea', 'snack', 'dessert', 'combo'];
  // a category named in this message wins; otherwise a follow-up ("and…", "what about…") reuses the previous one
  const cat = CATS.find((k) => m.includes(k)) || (/^(and|what about)\b/.test(m) ? CATS.find((k) => prevUser.includes(k)) : undefined);
  if (/menu|eat|food|drink/.test(m) || cat) {
    const items = cat ? c.menu.filter((x) => x.cat.toLowerCase().startsWith(cat)) : c.menu;
    return `${cat ? `Our ${cat}s` : 'Our menu'}:\n${items.map((x) => `- ${x.item} — ${rupees(x.price)}`).join('\n')}`;
  }
  return "I'm not sure about that one — I can help with timings, menu & prices, offers, Wi-Fi, seating, payment and hostel delivery. For anything else, call the café.";
}
