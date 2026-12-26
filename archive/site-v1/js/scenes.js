// Illustrative pictures by industry. Empty until assets are approved and generated; the page is complete without them.
// Add one as: packaging: { src: 'img/packaging.webp', alt: '…', video: 'img/packaging.mp4' (optional) }
const SCENES = {};
const WORDS = { packaging: /packag|carton|box/i, logistics: /logistic|freight|transport|shipping/i };
export function sceneFor({ industry, company }) {
  const kind = Object.keys(WORDS).find((k) => WORDS[k].test(industry ?? '')) ?? Object.keys(WORDS).find((k) => WORDS[k].test(company));
  return SCENES[kind] ?? null;
}
