/** Every topic under UPSC's own line, word for word from notice 05/2026-CSE. Nothing moves in RemNote. */
import LINES from '../data/syllabus.json';

const line = (start: string): string => { const l = LINES.find((x) => x.startsWith(start)); if (!l) throw new Error(`no line ${start}`); return l; };
/** part of a line, still word for word */
const part = (start: string, from: string, to: string): string => { const l = line(start), a = l.indexOf(from), b = l.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`no part ${from}`); return l.slice(a, b + to.length); };
const GEO = 'Important Geophysical', RES = 'Distribution of key';
const L = {
  culture: line('Indian culture'), modern: line('Modern Indian'), postind: line('Post-independence'), world: line('History of the world'), society: line('Role of women'), physical: line('Salient features of world'),
  resources: part(RES, 'Distribution', 'sub-continent)'), industry: part(RES, 'factors responsible', '(including India)'),
  geophysical: part(GEO, 'Important', 'cyclone etc.'), features: part(GEO, 'geographical features and', 'location'), changes: part(GEO, 'changes in critical', 'ice-caps)'), flora: part(GEO, 'flora and fauna', 'such changes'),
  constitution: line('Indian Constitution'), federal: line('Functions and'), parliament: line('Parliament and'), executive: line('Structure, org'), rpa: line('Salient features of the Rep'), posts: line('Appointment to'),
  policies: line('Government pol'), ngos: line('Development proc'), welfare: line('Welfare schemes'), social: line('Issues relating to dev'), poverty: line('Issues relating to pov'), governance: line('Important aspects'), civil: line('Role of civil'),
  neighbours: line('India and its'), bodies: line('Important International'),
  crops: line('Major crops'), subsidies: line('Issues related to direct'), food: line('Food processing'), land: line('Land reforms'), liberal: line('Effects of liberal'), infra: line('Infrastructure'), conservation: line('Conservation'), disaster: line('Disaster and'),
  extremism: line('Linkages between'), external: line('Role of external'), networks: line('Challenges to internal'), border: line('Security challenges'), forces: line('Various Security'), human: line('Ethics and Human'), attitude: line('Attitude'),
};
const WHOLE: Record<string, string> = { 'Ancient History': L.culture, 'Medieval History': L.culture, 'Art & Culture': L.culture, 'Modern History': L.modern, Society: L.society, 'Disaster Management': L.disaster, Environment: L.conservation };
const TOPIC: Record<string, Record<string, string>> = {
  'Post-independence & World History': { 'World History': L.world, 'Post-independence India': L.postind },
  Polity: { Constitution: L.constitution, Preamble: L.constitution, Rights: L.constitution, Federalism: L.federal, 'Local bodies': L.federal, Legislature: L.parliament, Executive: L.executive, Judiciary: L.executive, Elections: L.rpa, Bodies: L.posts, 'Governor and ordinances': L.posts, 'Civil society': L.ngos },
  Governance: { 'Good policy execution': L.policies, 'Civil servants': L.civil, '*': L.governance },
  'Social Justice': { Poverty: L.poverty, Hunger: L.poverty, Health: L.social, Education: L.social, 'Human resources': L.social, '*': L.welfare },
  Agriculture: { 'Major crops and cropping patterns': L.crops, Irrigation: L.crops, 'Storage, transport and marketing': L.crops, 'E-technology': L.crops, Subsidies: L.subsidies, Prices: L.subsidies, 'PDS and food security': L.subsidies, 'Technology Missions': L.subsidies, 'Economics of animal rearing': L.subsidies, 'Food processing': L.food, 'Land reforms': L.land },
  'Internal Security': { 'Development and the spread of extremism': L.extremism, 'External state and non-state actors': L.external, 'Communication networks, media and cyber security': L.networks, 'Money laundering and its prevention': L.networks, 'Security in border areas': L.border, 'Terrorism and organised crime': L.border, 'Area by area': L.border, 'Forces and agencies': L.forces },
  'Energy, water, farming and industry': { 'Water pollution and seawater intrusion': L.conservation, 'Forests and desertification': L.conservation, 'Disaster management': L.disaster, 'Farm policy': L.subsidies, "India's cropping pattern": L.crops, 'Mining and industrial policy': L.liberal, '*': L.infra },
  'Rivers, sea law and human development': { 'Shared rivers': L.neighbours, 'Law of the sea': L.bodies, 'Water governance': L.federal, 'Human development': L.social },
  Ethics: { 'Ethics and human interface': L.human, Attitude: L.attitude },
};
const CHANGES = ['Himalayan glaciers', 'Climate change', 'Lakes', 'Cryosphere', 'Climate belts', 'Dead zones', 'Soil degradation', 'Desertification', 'Land-use change', 'Groundwater', 'Rainwater harvesting and watersheds', 'Water stress', 'Saving water', 'Indus Waters Treaty', 'Floods as a resource', 'River interlinking'];
const FLORA = ['Coral reefs', 'Forests and wildlife', 'Mangroves', 'Plants and animals: where they live', 'Plants and animals: how they change', 'Grasslands of India'];
/** The line a topic falls under, given the headings above it, nearest first; a subject UPSC's lines are not matched to yet keeps its own name. */
export function lineOf(t: { name: string; subject: string }, ...above: string[]): string {
  const names = [t.name, ...above.map((x) => x.replace(/^\s*\d{1,2}[.)]?\s+/, '').trim())];
  const has = (list: string[]) => names.some((n) => list.includes(n));
  if (t.subject === 'Geography') {
    const folder = [...above].reverse().find((x) => /^\d\./.test(x)) ?? ''; // the numbered folder of the syllabus, not a numbered heading inside it
    if (/^2\./.test(folder)) return L.resources;
    if (/^3\./.test(folder)) return L.industry;
    if (has(['Geophysical Phenomena'])) return L.geophysical;
    if (/^5\./.test(folder)) return has(CHANGES) ? L.changes : has(FLORA) ? L.flora : L.features;
    return L.physical;
  }
  return WHOLE[t.subject] ?? names.map((n) => TOPIC[t.subject]?.[n]).find(Boolean) ?? TOPIC[t.subject]?.['*'] ?? t.subject;
}
const ORDER = Object.values(L);
/** In the order of the syllabus; anything else comes last. */
export const rankOf = (l: string): number => {
  const full = LINES.findIndex((x) => x.includes(l));
  return full < 0 ? 1e6 : full * 100 + (ORDER.indexOf(l) % 100);
};
