/**
 * The broad heads of each subject, in the words and order of the syllabus where it has them, short enough for
 * one line. They only arrange what the
 * dashboard shows; nothing moves in RemNote. A topic that is not named here stands as a head of its own.
 */
import type { Topic } from './model';

/** Folders that are no subject of their own: which subject each of their topics belongs to. */
const FILED: Record<string, Record<string, string>> = {
  'Energy, water, farming and industry': { "India's cropping pattern": 'Agriculture', 'Farm policy': 'Agriculture', '*': 'Environment' },
  'Rivers, sea law and human development': { 'Human development': 'Social Justice', 'Water governance': 'Governance', '*': 'International Relations' },
};
export const filed = (subject: string, ...names: string[]): string => names.map((n) => FILED[subject]?.[n]).find(Boolean) ?? FILED[subject]?.['*'] ?? subject;

const HEADS: Record<string, Array<[string, string[]]>> = {
  Society: [['Population', ['Population and Demographic Dividend']]],
  'Ancient History': [
    ['Indus and Vedic', ['Indus Valley Civilisation', 'Vedic period']],
    ['Mauryas and after', ['Mauryan period', 'Post-Mauryan period']],
    ['Guptas', ['Gupta period and Harsha']],
    ['Regional powers', ['Pallavas, Chalukyas, Rashtrakutas, Palas', 'Cholas', 'Hoysalas, Chandellas, Pandyas']],
  ],
  'Medieval History': [
    ['Delhi Sultanate', ['Delhi Sultanate']],
    ['Regional powers', ['Vijayanagara', 'Deccan Sultanates, Sikhs, Marathas']],
    ['Mughals', ['Mughals']],
    ['Bhakti and Sufi', ['Bhakti and Sufi']],
  ],
  'Art & Culture': [
    ['Architecture', ['Buddhist art and rock-cut architecture']],
    ['Art forms', ['Paintings', 'Performing arts, crafts, material culture']],
    ['Literature', ['Literature']],
    ['Heritage, themes', ['Cross-cutting themes', 'Heritage, sources, cultural contacts']],
    ['Tables', ['Tables: Ancient, Medieval, Art and Culture']],
  ],
  'Modern History': [
    ['British rule', ['British conquest', 'Governors-General and Viceroys', 'Economic policies', 'Constitutional development']],
    ['Social reform', ['Socio-religious reform', 'Individual reformers', 'Education and the press']],
    ['Revolts', ['Revolt of 1857', 'Peasant and tribal revolts']],
    ['Freedom struggle', ['Rise of nationalism and the Congress', 'Gandhian movements', 'Groups in the freedom struggle', 'Origins to the demand for Pakistan', 'World events and India', 'Last phase, 1940–47']],
    ['Leaders', ['Leaders']],
  ],
  'Post-independence & World History': [
    ['Since 1947', ['Post-independence India']],
    ['World History', ['World History']],
  ],
  Polity: [
    ['Constitution', ['Constitution', 'Preamble', 'Rights']],
    ['Federalism', ['Federalism', 'Local bodies']],
    ['Parliament', ['Legislature']],
    ['Executive', ['Executive']],
    ['Judiciary', ['Judiciary']],
    ['Elections', ['Elections']],
    ['Posts and bodies', ['Governor and ordinances', 'Bodies']],
    ['Civil society', ['Civil society']],
  ],
  Governance: [
    ['Good governance', ['Good governance', 'Growth vs good governance', 'Participatory governance', 'Minimum government, maximum governance']],
    ['Accountability', ['Answerable government', 'Corruption']],
    ['E-governance', ['E-technology in governance', 'Changing governance with 4th Industrial Revolution']],
    ['Reforms', ['Good policy execution', 'Reforms for Viksit Bharat']],
    ['Civil services', ['Civil servants']],
    ['Water governance', ['Water governance']],
  ],
  'Social Justice': [
    ['Weaker sections', ['Vulnerability', 'Women', 'Children', 'Persons with disabilities', 'Scheduled Tribes', 'Scheduled Castes', 'Elderly', 'People the system does not see']],
    ['Welfare schemes', ['Welfare']],
    ['Health', ['Health']],
    ['Education', ['Education']],
    ['Human resources', ['Human resources']],
    ['Poverty, hunger', ['Poverty', 'Hunger']],
    ['Human development', ['Human development']],
  ],
  Agriculture: [
    ['Crops, irrigation', ['Major crops and cropping patterns', "India's cropping pattern", 'Irrigation']],
    ['Storage, marketing', ['Storage, transport and marketing', 'E-technology']],
    ['Subsidies, PDS', ['Subsidies', 'Prices', 'PDS and food security']],
    ['Missions, livestock', ['Technology Missions', 'Economics of animal rearing']],
    ['Food processing', ['Food processing']],
    ['Land reforms', ['Land reforms']],
    ['Farm economy', ['Agriculture in the economy', 'Farm policy', 'Trade', 'Credit and risk', 'Institutions, reform, federalism']],
    ['Sustainability', ['Climate', 'Sustainability']],
  ],
  Environment: [
    ['Timelines', ['Environment timelines']],
    ['Law and impact', ['Environment and development', 'Law and impact assessment']],
    ['Pollution', ['Air', 'Water and sea', 'Water pollution and seawater intrusion', 'Waste']],
    ['Land and forests', ['Land and mining', 'Mining and industrial policy', 'Forests', 'Forests and desertification', 'Farming and the environment']],
    ['Biodiversity', ['Wetlands and coast', 'Biodiversity and wildlife', 'Life sciences and the environment']],
    ['Climate change', ['Climate change', 'Cutting emissions']],
    ['Energy', ['Energy and the environment', 'Shift to renewables', 'Coal', 'Oil security', 'Hydropower', 'Solar energy', 'Wind energy', 'Biomass and ethanol', 'Green hydrogen', 'Nuclear energy']],
  ],
  'Disaster Management': [
    ['Basics', ['The basics']],
    ['Law and policy', ['Law, policy and money']],
    ['People, response', ['People, technology and response']],
    ['Natural disasters', ['Disasters of the earth', 'Water and weather']],
    ['Man-made, urban', ['Human-made and biological disasters', 'Urban disasters']],
  ],
  'Internal Security': [
    ['Extremism', ['Development and the spread of extremism']],
    ['External actors', ['External state and non-state actors']],
    ['Cyber and media', ['Communication networks, media and cyber security', 'Money laundering and its prevention']],
    ['Borders, terrorism', ['Security in border areas', 'Terrorism and organised crime', 'Area by area']],
    ['Forces, agencies', ['Forces and agencies']],
  ],
};
/** Geography follows UPSC's lines themselves. */
const LINES: Array<[string, RegExp]> = [
  ['Physical', /^Salient features of world/],
  ['Natural resources', /^Distribution of key/],
  ['Industries', /^factors responsible/],
  ['Geophysical', /^Important Geophysical/],
  ['Features', /^geographical features and/],
  ['Changes', /^changes in critical/],
  ['Flora and fauna', /^flora and fauna/],
];

/** The head a topic stands under, and that head's place in its subject. */
export function headOf(t: Pick<Topic, 'subject' | 'name' | 'line'> & Partial<Pick<Topic, 'above'>>): { name: string; at: number } {
  const heads = HEADS[t.subject] ?? [];
  let at = -1;
  for (const name of [t.name, ...(t.above ?? []).map((x) => x.name)]) {
    at = heads.findIndex(([, topics]) => topics.includes(name));
    if (at >= 0) return { name: heads[at][0], at };
  }
  if (t.name === 'Urban climate') return { name: t.name, at: 100 }; // lies outside the syllabus folders
  if (t.subject === 'Geography') at = LINES.findIndex(([, line]) => line.test(t.line));
  return at >= 0 ? { name: LINES[at][0], at } : { name: t.name, at: 1e6 };
}

/** The row a topic stands in: its subject. Ethics is a whole paper in one subject, so there it is the folder. */
export const rowOf = (t: Pick<Topic, 'subject' | 'group'>): string => (t.subject === 'Ethics' ? t.group.name : t.subject);
