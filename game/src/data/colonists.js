// The people of Saltmarrow: given names, family names and the traits a settler arrives with. The
// first eight are the founders; later settlers come off the cogs, drawn from the same lists.

export const FOUNDERS = [
  { name: 'Orla Penhallow', trait: 'saltwise', look: 0 },
  { name: 'Teodric Vane', trait: 'strong', look: 1 },
  { name: 'Wren Abbot', trait: 'swift', look: 2 },
  { name: 'Maudie Crake', trait: 'hardy', look: 3 },
  { name: 'Bram Tolley', trait: 'devout', look: 4 },
  { name: 'Isolde Marrin', trait: 'cook', look: 5 },
  { name: 'Peder Gull', trait: 'mason', look: 6 },
  { name: 'Hester Rook', trait: 'gloomy', look: 7 },
];

export const GIVEN_NAMES = [
  'Ansel', 'Brannagh', 'Cador', 'Dilys', 'Ebba', 'Faro', 'Gisla', 'Hob', 'Ines', 'Jory', 'Kettil', 'Linnet',
  'Merrow', 'Nell', 'Osric', 'Pell', 'Quenna', 'Ruan', 'Senna', 'Tamsin', 'Ulla', 'Vigo', 'Wynn', 'Yorick',
  'Agnes', 'Corwen', 'Elowen', 'Hamon',
];

export const FAMILY_NAMES = [
  'Ashby', 'Brine', 'Cobb', 'Dunmore', 'Easterly', 'Fenwick', 'Greaves', 'Holloway', 'Jessop', 'Kelloway',
  'Lugg', 'Marrish', 'Noakes', 'Oddie', 'Pengelly', 'Quill', 'Rudd', 'Shingle', 'Treloar', 'Varcoe',
];

/** Traits: each one changes a number the simulation already uses. */
export const TRAITS = {
  saltwise: { name: 'Saltwise', note: 'Salt pans +50%', work: { saltpan: 1.5, boilinghouse: 1.25 } },
  strong: { name: 'Strong', note: 'Quarry and woods +30%, carries more', work: { quarry: 1.3, woodcutter: 1.3 } },
  swift: { name: 'Swift', note: 'Walks 40% faster', walk: 1.4 },
  hardy: { name: 'Hardy', note: 'Feels the cold half as much', cold: 0.5 },
  devout: { name: 'Devout', note: 'Lifts the spirit of all near the chapel', spirit: 4 },
  cook: { name: 'Cook', note: 'Bakehouse and smokehouse +40%', work: { bakehouse: 1.4, smokehouse: 1.4 } },
  mason: { name: 'Mason', note: 'Builds 50% faster', build: 1.5 },
  gloomy: { name: 'Gloomy', note: 'Spirit falls faster', spirit: -3 },
  fisher: { name: 'Fisher', note: 'Weirs and kelp +40%', work: { weir: 1.4, kelprake: 1.4 } },
  tinker: { name: 'Tinker', note: 'Smithy and ropewalk +40%', work: { smithy: 1.4, ropewalk: 1.4 } },
  sleepy: { name: 'Sleepy', note: 'Needs more rest', rest: 1.4 },
  farmer: { name: 'Farmer', note: 'Barley +40%', work: { barley: 1.4, peatcut: 1.2 } },
};

export const TRAIT_IDS = Object.keys(TRAITS);

/** Shirt, hair and skin colours for each look index (8 looks, cycled). */
export const LOOKS = [
  { shirt: '#c0533a', hair: '#3b2a1e', skin: '#e8c3a0' },
  { shirt: '#3d6e8f', hair: '#c9a15a', skin: '#d9a57f' },
  { shirt: '#6d8f3d', hair: '#7a3a22', skin: '#f0cfb0' },
  { shirt: '#8a5aa0', hair: '#2a2a2a', skin: '#b97f5a' },
  { shirt: '#d6a531', hair: '#5b3b25', skin: '#e3b894' },
  { shirt: '#2f8f84', hair: '#d8d0c0', skin: '#c98e68' },
  { shirt: '#a33a5c', hair: '#4a3020', skin: '#efc9a8' },
  { shirt: '#5a5f6a', hair: '#9a6a3a', skin: '#a8714f' },
];
