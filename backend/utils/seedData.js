const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Color = require('../models/Color');
const Pattern = require('../models/Pattern');

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

const SAMPLE_COLORS = [

  { name: 'Warm Ivory', hexCode: '#F7F3EB', category: 'Neutral', brand: 'Atelier Pigments (Sample)', description: 'Soft sunlit off-white with gentle linen warmth.' },
  { name: 'Alabaster Mist', hexCode: '#EFECE6', category: 'Neutral', brand: 'Atelier Pigments (Sample)', description: 'Balanced gallery white ideal for living rooms.' },
  { name: 'Oatmeal Linen', hexCode: '#E4DDD0', category: 'Neutral', brand: 'Terra & Linen (Sample)', description: 'Organic woven beige with calming undertones.' },
  { name: 'Limestone Veil', hexCode: '#D6CFC2', category: 'Neutral', brand: 'Nordic Coat (Sample)', description: 'Architectural stone neutral for minimalist spaces.' },
  { name: 'Greige Whisper', hexCode: '#C7BFB3', category: 'Neutral', brand: 'Atelier Pigments (Sample)', description: 'Timeless grey-beige bridge for wood and brass.' },
  { name: 'Warm Taupe', hexCode: '#B2A89B', category: 'Neutral', brand: 'Terra & Linen (Sample)', description: 'Grounded earthy taupe with subtle depth.' },
  { name: 'Pebble Slate', hexCode: '#9B9B96', category: 'Neutral', brand: 'Nordic Coat (Sample)', description: 'Contemporary mid-tone grey without coldness.' },
  { name: 'Smoked Pewter', hexCode: '#787A76', category: 'Neutral', brand: 'Nordic Coat (Sample)', description: 'Moody architectural grey for feature walls.' },
  { name: 'Charcoal Velvet', hexCode: '#363937', category: 'Neutral', brand: 'Atelier Pigments (Sample)', description: 'Deep tailored charcoal with soft matte richness.' },
  { name: 'Sandstone Cream', hexCode: '#EAE0D0', category: 'Neutral', brand: 'Terra & Linen (Sample)', description: 'Sun-baked cream with delicate mineral warmth.' },
  { name: 'Parchment Silk', hexCode: '#F3ECE0', category: 'Neutral', brand: 'Atelier Pigments (Sample)', description: 'Refined warm ivory for heritage interiors.' },
  { name: 'Driftwood Ash', hexCode: '#ABA396', category: 'Neutral', brand: 'Nordic Coat (Sample)', description: 'Coastal weathered neutral for bedrooms.' },

  { name: 'Terracotta Clay', hexCode: '#C87658', category: 'Warm', brand: 'Terra & Linen (Sample)', description: 'Sun-drenched Mediterranean earth tone.' },
  { name: 'Baked Sienna', hexCode: '#B56347', category: 'Warm', brand: 'Terra & Linen (Sample)', description: 'Rich kiln-fired clay for dining spaces.' },
  { name: 'Apricot Glow', hexCode: '#E5B28A', category: 'Warm', brand: 'Atelier Pigments (Sample)', description: 'Soft golden peach that warms north-facing rooms.' },
  { name: 'Honeyed Ochre', hexCode: '#D4A15A', category: 'Warm', brand: 'Terra & Linen (Sample)', description: 'Artisanal golden ochre with vintage warmth.' },
  { name: 'Cinnamon Spice', hexCode: '#9E5B40', category: 'Warm', brand: 'Atelier Pigments (Sample)', description: 'Cozy spiced brown-red for intimate corners.' },
  { name: 'Caramel Suede', hexCode: '#B98761', category: 'Warm', brand: 'Terra & Linen (Sample)', description: 'Velvety warm tan inspired by natural leather.' },
  { name: 'Desert Rose', hexCode: '#C98E82', category: 'Warm', brand: 'Atelier Pigments (Sample)', description: 'Muted rosy clay with sophisticated restraint.' },
  { name: 'Saffron Cream', hexCode: '#E7C98F', category: 'Warm', brand: 'Verdant Home (Sample)', description: 'Gentle sunlit yellow-cream for kitchens.' },
  { name: 'Roasted Chestnut', hexCode: '#7B4E3D', category: 'Warm', brand: 'Terra & Linen (Sample)', description: 'Deep enveloping brown for studies and libraries.' },
  { name: 'Amber Linen', hexCode: '#D8A97C', category: 'Warm', brand: 'Atelier Pigments (Sample)', description: 'Warm sand-gold that pairs with oak.' },
  { name: 'Blush Terracotta', hexCode: '#D69984', category: 'Warm', brand: 'Terra & Linen (Sample)', description: 'Airy terracotta softened with warm cream.' },

  { name: 'Sage Sanctuary', hexCode: '#7E9686', category: 'Cool', brand: 'Verdant Home (Sample)', description: 'Signature muted sage green for calm living.' },
  { name: 'Eucalyptus Leaf', hexCode: '#8EA69B', category: 'Cool', brand: 'Verdant Home (Sample)', description: 'Botanical grey-green with spa-like serenity.' },
  { name: 'Misty Fjord', hexCode: '#8FA7B3', category: 'Cool', brand: 'Nordic Coat (Sample)', description: 'Nordic slate blue with crisp daylight clarity.' },
  { name: 'Nordic Slate', hexCode: '#5B707D', category: 'Cool', brand: 'Nordic Coat (Sample)', description: 'Deep steel blue-grey for grounded bedrooms.' },
  { name: 'Seafoam Mineral', hexCode: '#A7C1BA', category: 'Cool', brand: 'Verdant Home (Sample)', description: 'Breezy coastal mineral green-blue.' },
  { name: 'Deep Pine', hexCode: '#3E574C', category: 'Cool', brand: 'Verdant Home (Sample)', description: 'Rich forest evergreen for dramatic paneling.' },
  { name: 'Harbor Navy', hexCode: '#2E4356', category: 'Cool', brand: 'Nordic Coat (Sample)', description: 'Classic maritime navy with refined depth.' },
  { name: 'Glacier Mist', hexCode: '#CFDCE0', category: 'Cool', brand: 'Nordic Coat (Sample)', description: 'Whisper-light cool ice blue.' },
  { name: 'Olive Grove', hexCode: '#6B7A5E', category: 'Cool', brand: 'Verdant Home (Sample)', description: 'Earthy Mediterranean olive with natural poise.' },
  { name: 'Celadon Stone', hexCode: '#9BB0A5', category: 'Cool', brand: 'Atelier Pigments (Sample)', description: 'Ceramic celadon green for tranquil studios.' },
  { name: 'Twilight Indigo', hexCode: '#3F4B66', category: 'Cool', brand: 'Nordic Coat (Sample)', description: 'Softened dusk blue with violet undertone.' },

  { name: 'Blush Petal', hexCode: '#EBD5D2', category: 'Pastel', brand: 'Atelier Pigments (Sample)', description: 'Delicate plaster pink for nurseries and suites.' },
  { name: 'Soft Lavender', hexCode: '#D7CFE2', category: 'Pastel', brand: 'Atelier Pigments (Sample)', description: 'Muted French lilac with grey undertone.' },
  { name: 'Mint Whisper', hexCode: '#CFE2D9', category: 'Pastel', brand: 'Verdant Home (Sample)', description: 'Fresh botanical mint softened for daylight.' },
  { name: 'Buttercream Silk', hexCode: '#F2E4C6', category: 'Pastel', brand: 'Terra & Linen (Sample)', description: 'Gentle creamy yellow that brightens hallways.' },
  { name: 'Powder Sky', hexCode: '#CFE0EC', category: 'Pastel', brand: 'Nordic Coat (Sample)', description: 'Airy morning sky blue.' },
  { name: 'Peach Sorbet', hexCode: '#F1D4C4', category: 'Pastel', brand: 'Terra & Linen (Sample)', description: 'Warm pastel peach for inviting guest rooms.' },
  { name: 'Sage Whisper', hexCode: '#D4E0D7', category: 'Pastel', brand: 'Verdant Home (Sample)', description: 'Ultra-light sage tint for subtle colour.' },
  { name: 'Lilac Haze', hexCode: '#E1D9E6', category: 'Pastel', brand: 'Atelier Pigments (Sample)', description: 'Dreamy muted mauve-lavender.' },
  { name: 'Rosewater Chalk', hexCode: '#E8D2D6', category: 'Pastel', brand: 'Atelier Pigments (Sample)', description: 'Chalky vintage rose pastel.' },
  { name: 'Aqua Dew', hexCode: '#CBE2E2', category: 'Pastel', brand: 'Nordic Coat (Sample)', description: 'Crisp pale aqua for bathrooms.' },

  { name: 'Emerald Velvet', hexCode: '#2A5C4A', category: 'Accent', brand: 'Verdant Home (Sample)', description: 'Jewel-toned botanical emerald for bold walls.' },
  { name: 'Midnight Ink', hexCode: '#1F2A38', category: 'Accent', brand: 'Nordic Coat (Sample)', description: 'Architectural ink blue-black for high contrast.' },
  { name: 'Burgundy Wine', hexCode: '#6E323B', category: 'Accent', brand: 'Atelier Pigments (Sample)', description: 'Opulent plum-burgundy for dining rooms.' },
  { name: 'Mustard Gold', hexCode: '#C79236', category: 'Accent', brand: 'Terra & Linen (Sample)', description: 'Statement vintage mustard with rich pigment.' },
  { name: 'Cobalt Studio', hexCode: '#2E5387', category: 'Accent', brand: 'Nordic Coat (Sample)', description: 'Gallery-inspired deep cobalt blue.' },
  { name: 'Rustic Coral', hexCode: '#C85A48', category: 'Accent', brand: 'Terra & Linen (Sample)', description: 'Energetic burnt coral for creative spaces.' },
  { name: 'Plum Noir', hexCode: '#4E3647', category: 'Accent', brand: 'Atelier Pigments (Sample)', description: 'Moody aubergine with velvet finish.' },
  { name: 'Teal Peacock', hexCode: '#28646C', category: 'Accent', brand: 'Verdant Home (Sample)', description: 'Rich coastal teal for statement alcoves.' },
  { name: 'Forest Moss', hexCode: '#4A5D3F', category: 'Accent', brand: 'Verdant Home (Sample)', description: 'Deep woodland moss for organic contrast.' },
  { name: 'Espresso Bean', hexCode: '#3D2E28', category: 'Accent', brand: 'Terra & Linen (Sample)', description: 'Warm dark espresso alternative to black.' },
];

function svgToDataUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

const SAMPLE_PATTERNS = [
  {
    name: 'Nordic Linen Weave',
    description: 'Subtle cross-hatched woven linen texture for warm minimalism.',
    category: 'Textured',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
        <rect width="80" height="80" fill="#efe9df"/>
        <path d="M0 10h80M0 30h80M0 50h80M0 70h80" stroke="#dfd6c7" stroke-width="1.5"/>
        <path d="M10 0v80M30 0v80M50 0v80M70 0v80" stroke="#e4dccf" stroke-width="1.5"/>
      </svg>
    `),
    scale: 1.0,
    rotation: 0,
    opacity: 0.72,
  },
  {
    name: 'Architectural Fluted Stripes',
    description: 'Clean vertical minimalist stripes that elongate ceiling height.',
    category: 'Minimalist',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="60" height="60">
        <rect width="60" height="60" fill="#f5f1ea"/>
        <rect x="0" y="0" width="18" height="60" fill="#e2dbd0"/>
        <rect x="30" y="0" width="18" height="60" fill="#e9e3d8"/>
      </svg>
    `),
    scale: 1.0,
    rotation: 0,
    opacity: 0.75,
  },
  {
    name: 'Herringbone Sage',
    description: 'Modern geometric chevron weave in muted sage and ivory.',
    category: 'Geometric',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
        <rect width="80" height="80" fill="#eef1ed"/>
        <path d="M0 20 L40 0 L80 20 M0 60 L40 40 L80 60" fill="none" stroke="#7e9686" stroke-width="3"/>
        <path d="M0 40 L40 20 L80 40 M0 80 L40 60 L80 80" fill="none" stroke="#b9c7bd" stroke-width="2"/>
      </svg>
    `),
    scale: 1.0,
    rotation: 0,
    opacity: 0.75,
  },
  {
    name: 'Art Deco Arches',
    description: 'Refined geometric scalloped arches in warm champagne.',
    category: 'Geometric',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
        <rect width="80" height="80" fill="#f4efe6"/>
        <path d="M0 40 A40 40 0 0 1 80 40" fill="none" stroke="#c7b299" stroke-width="2"/>
        <path d="M0 80 A40 40 0 0 1 80 80" fill="none" stroke="#c7b299" stroke-width="2"/>
        <path d="M-40 40 A40 40 0 0 1 40 40" fill="none" stroke="#dfd3c3" stroke-width="1.5"/>
      </svg>
    `),
    scale: 1.1,
    rotation: 0,
    opacity: 0.75,
  },
  {
    name: 'Botanical Meadow',
    description: 'Delicate hand-drawn sage leaves on warm alabaster.',
    category: 'Floral',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#f6f3ec"/>
        <path d="M25 80 Q25 45 50 20 Q50 55 25 80 Z" fill="#8ea69b" opacity="0.65"/>
        <path d="M75 90 Q75 55 55 40 Q55 70 75 90 Z" fill="#7e9686" opacity="0.55"/>
        <circle cx="52" cy="18" r="3" fill="#c87658" opacity="0.6"/>
      </svg>
    `),
    scale: 1.2,
    rotation: 0,
    opacity: 0.78,
  },
  {
    name: 'Minimalist Grid',
    description: 'Fine architectural plaster grid for contemporary studios.',
    category: 'Minimalist',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">
        <rect width="64" height="64" fill="#f8f6f2"/>
        <path d="M64 0H0v64" fill="none" stroke="#d9d2c7" stroke-width="1.5"/>
      </svg>
    `),
    scale: 1.0,
    rotation: 0,
    opacity: 0.7,
  },
  {
    name: 'Venetian Limewash',
    description: 'Organic cloud-like mineral plaster texture.',
    category: 'Textured',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">
        <rect width="120" height="120" fill="#e8e1d5"/>
        <circle cx="35" cy="35" r="28" fill="#ded5c6" opacity="0.55"/>
        <circle cx="88" cy="75" r="32" fill="#f2ece2" opacity="0.5"/>
        <circle cx="70" cy="25" r="20" fill="#d8cebe" opacity="0.4"/>
      </svg>
    `),
    scale: 1.4,
    rotation: 0,
    opacity: 0.68,
  },
  {
    name: 'Pressed Wildflowers',
    description: 'Romantic vintage floral motif in terracotta and olive.',
    category: 'Floral',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#f7f2ea"/>
        <circle cx="30" cy="30" r="8" fill="#d69984" opacity="0.7"/>
        <circle cx="30" cy="30" r="3" fill="#c79236" opacity="0.8"/>
        <circle cx="75" cy="70" r="9" fill="#8ea69b" opacity="0.65"/>
        <circle cx="75" cy="70" r="3" fill="#f2e4c6" opacity="0.9"/>
        <path d="M30 38 Q26 55 34 65" stroke="#6b7a5e" stroke-width="1.5" fill="none"/>
      </svg>
    `),
    scale: 1.1,
    rotation: 0,
    opacity: 0.78,
  },
  {
    name: 'Architectural Micro-Concrete',
    description: 'Trowelled cool mineral concrete surface for contemporary studios.',
    category: 'Concrete',
    finishType: 'Matte',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">
        <rect width="120" height="120" fill="#c9c6bf"/>
        <circle cx="24" cy="30" r="24" fill="#bebbb4" opacity="0.5"/>
        <circle cx="88" cy="82" r="30" fill="#d4d1ca" opacity="0.45"/>
        <path d="M0 60 L120 55" stroke="#b3b0a9" stroke-width="1" opacity="0.4"/>
      </svg>
    `),
    scale: 1.3,
    rotation: 0,
    opacity: 0.7,
  },
  {
    name: 'Quarter-Sawn Warm Teak',
    description: 'Fine architectural timber grain inspired by South Indian joinery.',
    category: 'Wood',
    finishType: 'Satin',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#b78a5d"/>
        <path d="M0 12 Q50 18 100 10 M0 34 Q50 28 100 36 M0 58 Q50 64 100 54 M0 82 Q50 76 100 84" stroke="#966a41" stroke-width="2" fill="none" opacity="0.5"/>
      </svg>
    `),
    scale: 1.2,
    rotation: 0,
    opacity: 0.65,
  },
  {
    name: 'Kota Limestone Honed',
    description: 'Muted slate-stone mineral tile grain inspired by Indian courtyards.',
    category: 'Stone',
    finishType: 'Matte',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#8f958e"/>
        <rect x="0" y="0" width="49" height="49" fill="#959b94"/>
        <rect x="51" y="51" width="49" height="49" fill="#888e87"/>
      </svg>
    `),
    scale: 1.2,
    rotation: 0,
    opacity: 0.62,
  },
  {
    name: 'Brushed Champagne Leaf',
    description: 'Subtle horizontal metallic sheen for feature alcoves and niches.',
    category: 'Metallic',
    finishType: 'Metallic',
    imageUrl: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <rect width="100" height="100" fill="#c5ad8d"/>
        <path d="M0 10h100M0 24h100M0 44h100M0 68h100M0 86h100" stroke="#dfd0b8" stroke-width="1" opacity="0.65"/>
      </svg>
    `),
    scale: 1.0,
    rotation: 0,
    opacity: 0.58,
  },
];

const REGIONAL_INSPIRATION_COLORS = [
  { name: 'Chettinad Athangudi Ochre', hexCode: '#B86F50', shadeCode: 'IN-CH01', collectionTag: 'Chettinad Inspiration', category: 'Traditional Indian', brand: 'Smart Wall Inspiration Palette', description: 'Warm oxide terracotta inspired by historic Athangudi courtyard floors.' },
  { name: 'Kaveri Banana Leaf', hexCode: '#5C6D4F', shadeCode: 'IN-SI02', collectionTag: 'South Indian Inspiration', category: 'Traditional Indian', brand: 'Smart Wall Inspiration Palette', description: 'Deep botanical olive green echoing Tamil veranda woodwork.' },
  { name: 'Kerala Backwater Laterite', hexCode: '#9B4D38', shadeCode: 'IN-KL03', collectionTag: 'Kerala Inspiration', category: 'Traditional Indian', brand: 'Smart Wall Inspiration Palette', description: 'Sun-warmed Malabar laterite earth tone for shaded courtyards.' },
  { name: 'Kasaragod Limewash', hexCode: '#EFE8DA', shadeCode: 'IN-KL04', collectionTag: 'Kerala Inspiration', category: 'Warm', brand: 'Smart Wall Inspiration Palette', description: 'Breathable off-white slaked-lime wash suited for tropical light.' },
  { name: 'Madurai Jasmine Chalk', hexCode: '#F5F1E9', shadeCode: 'IN-SI05', collectionTag: 'South Indian Inspiration', category: 'Modern Minimalism', brand: 'Smart Wall Inspiration Palette', description: 'Crisp warm ivory reflecting diffused morning sunlight.' },
  { name: 'Jaipur Sandstone Rose', hexCode: '#C9957E', shadeCode: 'IN-TI06', collectionTag: 'Traditional Indian Inspiration', category: 'Earth & Nature', brand: 'Smart Wall Inspiration Palette', description: 'Soft heritage plaster rose paired beautifully with cane and brass.' },
  { name: 'Coorg Mist Sage', hexCode: '#777B60', shadeCode: 'IN-CI07', collectionTag: 'Contemporary Indian Inspiration', category: 'Earth & Nature', brand: 'Smart Wall Inspiration Palette', description: 'Grounded muted olive balanced for modern walnut interiors.' },
  { name: 'Champagne Courtyard', hexCode: '#C5AD8D', shadeCode: 'IN-CI08', collectionTag: 'Contemporary Indian Inspiration', category: 'Contemporary Luxury', brand: 'Smart Wall Inspiration Palette', description: 'Tailored sandstone-champagne neutral with serene elegance.' },
  { name: 'Malabar Indigo', hexCode: '#2A3F54', shadeCode: 'IN-SI09', collectionTag: 'South Indian Inspiration', category: 'Coastal Serenity', brand: 'Smart Wall Inspiration Palette', description: 'Deep natural-dye indigo for dramatic libraries and studies.' },
  { name: 'Tanjore Charcoal Slate', hexCode: '#242522', shadeCode: 'IN-TI10', collectionTag: 'Contemporary Indian Inspiration', category: 'Dark & Dramatic', brand: 'Smart Wall Inspiration Palette', description: 'Architectural charcoal inspired by temple granite and brass inlays.' },
  { name: 'Goan Sea Salt', hexCode: '#C9D8D6', shadeCode: 'IN-CS11', collectionTag: 'Coastal Serenity Inspiration', category: 'Coastal Serenity', brand: 'Smart Wall Inspiration Palette', description: 'Breezy mineral sea-blue suited for airy bedrooms.' },
  { name: 'Mysore Sandalwood', hexCode: '#B6966D', shadeCode: 'IN-SI12', collectionTag: 'South Indian Inspiration', category: 'Contemporary Luxury', brand: 'Smart Wall Inspiration Palette', description: 'Golden muted sandalwood tan with refined matte depth.' },
];

async function seedDatabaseIfEmpty() {
  const colorCount = await Color.countDocuments();
  if (colorCount === 0) {
    const colorDocs = [...SAMPLE_COLORS, ...REGIONAL_INSPIRATION_COLORS].map((c, idx) => ({
      ...c,
      shadeCode: c.shadeCode || `SW-${String(idx + 1).padStart(3, '0')}`,
      collectionTag: c.collectionTag || 'Core Collection',
      rgb: hexToRgb(c.hexCode),
      finishes: ['Matte', 'Eggshell', 'Satin', 'Semi-Gloss', 'Textured'],
      isActive: true,
    }));
    await Color.insertMany(colorDocs);
    console.log(`Seeded ${colorDocs.length} sample paint colors.`);
  } else {
    const existingNames = new Set((await Color.find({}, 'name').lean()).map((d) => d.name));
    const missingRegional = REGIONAL_INSPIRATION_COLORS.filter((c) => !existingNames.has(c.name)).map((c) => ({
      ...c,
      rgb: hexToRgb(c.hexCode),
      finishes: ['Matte', 'Eggshell', 'Satin', 'Semi-Gloss', 'Textured'],
      isActive: true,
    }));
    if (missingRegional.length > 0) {
      await Color.insertMany(missingRegional);
      console.log(`Added ${missingRegional.length} regional inspiration colours.`);
    }
  }

  const patternCount = await Pattern.countDocuments();
  if (patternCount === 0) {
    await Pattern.insertMany(SAMPLE_PATTERNS);
    console.log(`Seeded ${SAMPLE_PATTERNS.length} sample wall patterns.`);
  } else {
    const existingPats = new Set((await Pattern.find({}, 'name').lean()).map((d) => d.name));
    const missingPats = SAMPLE_PATTERNS.filter((p) => !existingPats.has(p.name));
    if (missingPats.length > 0) {
      await Pattern.insertMany(missingPats);
      console.log(`Added ${missingPats.length} architectural material finishes.`);
    }
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const adminHash = await bcrypt.hash('Admin@1234', 12);
    const demoHash = await bcrypt.hash('Demo@1234', 12);

    await User.create([
      {
        name: 'Elena Vance (Admin)',
        email: 'admin@smartwall.app',
        passwordHash: adminHash,
        role: 'admin',
        isActive: true,
      },
      {
        name: 'Marcus Sterling',
        email: 'demo@smartwall.app',
        passwordHash: demoHash,
        role: 'user',
        isActive: true,
      },
    ]);
    console.log('Seeded default admin (admin@smartwall.app) and demo user (demo@smartwall.app).');
  }
}

module.exports = {
  seedDatabaseIfEmpty,
  SAMPLE_COLORS,
  SAMPLE_PATTERNS,
};
