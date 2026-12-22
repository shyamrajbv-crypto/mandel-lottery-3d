// Brand-new cast for "The Guy Who Legally Hacked the Lottery 14 Times" (Stefan Mandel, Virginia 1992)
// Locked Ricks Clips style (characters/rick.js). Faces stay PURE WHITE in every scene.

export const MANDEL_OUTFITS = {
  stefan: {
    outfit: 'suit',
    top: '#2e7d6f',
    shirt: '#f7f3ea',
    tie: '#a6323e',
    trim: '#d9b55a',
    hairStyle: 'hair',
    hair: '#3d2a20',
    glasses: 'round',
    moustache: '#3d2a20',
    shoes: '#2b1f1c',
  },
  buddy: {
    outfit: 'hoodie',
    top: '#e0a82e',
    print: '#d94f3a',
    hat: 'cap',
    hatCol: '#d9433a',
    shoes: '#2b1f1c',
  },
  clerk: {
    outfit: 'school',
    top: '#fff9f0',
    tie: '#c94334',
    pants: '#2f4b7c',
    hat: 'cap',
    hatCol: '#2e6eb8',
    shoes: '#2b1f1c',
  },
  agent: {
    outfit: 'suit',
    top: '#222c44',
    shirt: '#eef2f7',
    tie: '#1d212b',
    hat: 'fedora',
    hatCol: '#262d3d',
    band: '#b83232',
    glasses: 'aviator',
    shoes: '#1c181a',
  },
  lawmaker: {
    outfit: 'suit',
    top: '#683a7a',
    shirt: '#fffdf7',
    tie: '#e5b842',
    hairStyle: 'bald',
    hair: '#ece8e0',
    beard: '#ece8e0',
    shoes: '#2b1f1c',
  },
  shopperA: {
    outfit: 'tee',
    top: '#4d8fd6',
    pants: '#32384a',
    hairStyle: 'curly',
    hair: '#2b1f1c',
    shoes: '#2b1f1c',
  },
  shopperB: {
    outfit: 'hoodie',
    top: '#e07a42',
    hat: 'beanie',
    hatCol: '#3f8f6f',
    shoes: '#2b1f1c',
  },
};

export function drawActor(g, who, opts = {}) {
  const o = MANDEL_OUTFITS[who] || MANDEL_OUTFITS.stefan;
  // Center card at (300, 975) soles in the 600x1000 design canvas
  g.save();
  g.translate(300, 975);
  const sc = opts.scale || 1.48;
  g.scale(sc, sc);
  rick(g, o, opts);
  g.restore();
}

export const CAST = Object.keys(MANDEL_OUTFITS);
