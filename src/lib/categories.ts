/**
 * Canonical OREMITECH category taxonomy, colour accents, and product-placement helpers.
 * Single source of truth used by navigation, storefront, search, import, and product forms
 * so categories stay clean, uncluttered, and products are never misplaced.
 */

export interface CoreCategoryDef {
  slug: string
  name: string
  shortName: string
  description: string
  sortOrder: number
  /** Accent gradient / colour pair matching the OREMITECH navy-blue-cyan-amber palette. */
  accentColor: string
  accentBg: string
  textColor: string
  iconKey:
    | 'laptop'
    | 'desktop'
    | 'monitor'
    | 'storage'
    | 'accessories'
    | 'networking'
    | 'printer'
    | 'phone'
    | 'audio'
    | 'gaming'
    | 'power'
}

export const CORE_CATEGORIES: CoreCategoryDef[] = [
  {
    slug: 'laptops',
    name: 'Laptops',
    shortName: 'Laptops',
    description: 'Business, student, ultrabook & gaming laptops',
    sortOrder: 10,
    accentColor: '#087BFF',
    accentBg: 'linear-gradient(90deg, #101820 0%, #087BFF 100%)',
    textColor: '#FFFFFF',
    iconKey: 'laptop',
  },
  {
    slug: 'desktops',
    name: 'Desktops & Workstations',
    shortName: 'Desktops',
    description: 'Tower PCs, mini PCs, all-in-ones & workstations',
    sortOrder: 20,
    accentColor: '#1D4ED8',
    accentBg: 'linear-gradient(90deg, #0F172A 0%, #1D4ED8 100%)',
    textColor: '#FFFFFF',
    iconKey: 'desktop',
  },
  {
    slug: 'monitors',
    name: 'Monitors & Displays',
    shortName: 'Monitors',
    description: 'Full HD, QHD, 4K monitors & projectors',
    sortOrder: 30,
    accentColor: '#0284C7',
    accentBg: 'linear-gradient(90deg, #0C4A6E 0%, #0284C7 100%)',
    textColor: '#FFFFFF',
    iconKey: 'monitor',
  },
  {
    slug: 'storage-devices',
    name: 'Storage & Memory',
    shortName: 'Storage & SSDs',
    description: 'NVMe SSDs, SATA drives, external HDDs & RAM',
    sortOrder: 40,
    accentColor: '#0E7490',
    accentBg: 'linear-gradient(90deg, #164E63 0%, #0891B2 100%)',
    textColor: '#FFFFFF',
    iconKey: 'storage',
  },
  {
    slug: 'computer-accessories',
    name: 'Accessories & Peripherals',
    shortName: 'Accessories',
    description: 'Keyboards, mice, chargers, hubs, bags & webcams',
    sortOrder: 50,
    accentColor: '#4F46E5',
    accentBg: 'linear-gradient(90deg, #1E1B4B 0%, #4F46E5 100%)',
    textColor: '#FFFFFF',
    iconKey: 'accessories',
  },
  {
    slug: 'networking-equipment',
    name: 'Networking & Wi-Fi',
    shortName: 'Networking',
    description: 'Routers, switches, access points & mesh Wi-Fi',
    sortOrder: 60,
    accentColor: '#0369A1',
    accentBg: 'linear-gradient(90deg, #0F172A 0%, #0369A1 100%)',
    textColor: '#FFFFFF',
    iconKey: 'networking',
  },
  {
    slug: 'printers',
    name: 'Printers & Scanners',
    shortName: 'Printers',
    description: 'LaserJet, InkTank, multifunction & thermal printers',
    sortOrder: 70,
    accentColor: '#334155',
    accentBg: 'linear-gradient(90deg, #101820 0%, #334155 100%)',
    textColor: '#FFFFFF',
    iconKey: 'printer',
  },
  {
    slug: 'tablets-smartphones',
    name: 'Phones & Tablets',
    shortName: 'Phones & Tablets',
    description: 'Smartphones, iPads, Android tablets & wearables',
    sortOrder: 80,
    accentColor: '#7C3AED',
    accentBg: 'linear-gradient(90deg, #2E1065 0%, #7C3AED 100%)',
    textColor: '#FFFFFF',
    iconKey: 'phone',
  },
  {
    slug: 'audio',
    name: 'Audio & Speakers',
    shortName: 'Audio',
    description: 'Headphones, earbuds, Bluetooth speakers & mics',
    sortOrder: 90,
    accentColor: '#0F766E',
    accentBg: 'linear-gradient(90deg, #0A1F1C 0%, #0F766E 100%)',
    textColor: '#FFFFFF',
    iconKey: 'audio',
  },
  {
    slug: 'gaming',
    name: 'Gaming & Consoles',
    shortName: 'Gaming',
    description: 'PlayStation, Xbox, Nintendo & gaming gear',
    sortOrder: 100,
    accentColor: '#D97706',
    accentBg: 'linear-gradient(90deg, #101820 0%, #D97706 100%)',
    textColor: '#FFFFFF',
    iconKey: 'gaming',
  },
  {
    slug: 'power',
    name: 'Power & UPS',
    shortName: 'Power & UPS',
    description: 'UPS battery backups, surge protectors & power banks',
    sortOrder: 110,
    accentColor: '#B45309',
    accentBg: 'linear-gradient(90deg, #1E293B 0%, #B45309 100%)',
    textColor: '#FFFFFF',
    iconKey: 'power',
  },
]

export const CORE_CATEGORY_SLUGS = new Set(CORE_CATEGORIES.map((c) => c.slug))

/** Maps legacy, redundant, or alias category slugs/names to the canonical core category slug. */
export const LEGACY_CATEGORY_MAP: Record<string, string> = {
  // Laptop use-case duplicates (use collections instead)
  'business-laptops': 'laptops',
  'student-laptops': 'laptops',
  'gaming-laptops': 'laptops',
  'ultrabooks': 'laptops',
  // Desktops & servers
  'workstations': 'desktops',
  'servers-components': 'desktops',
  'servers': 'desktops',
  // Displays
  'monitors-tvs': 'monitors',
  'tvs-displays': 'monitors',
  'projectors': 'monitors',
  // Storage & memory
  'storage': 'storage-devices',
  'memory': 'storage-devices',
  'printers-storage': 'printers',
  // Accessories & peripherals
  'accessories': 'computer-accessories',
  'keyboards': 'computer-accessories',
  'mice': 'computer-accessories',
  'chargers': 'computer-accessories',
  'input-devices': 'computer-accessories',
  'laptop-bags': 'computer-accessories',
  'security-smart-home': 'computer-accessories',
  'cameras': 'computer-accessories',
  'software-spare-parts': 'computer-accessories',
  'other': 'computer-accessories',
  'other-electronics': 'computer-accessories',
  // Networking
  'networking': 'networking-equipment',
  // Phones & tablets
  'phones': 'tablets-smartphones',
  'tablets': 'tablets-smartphones',
  'wearables': 'tablets-smartphones',
}

export function normalizeCategorySlug(raw?: string | null): string {
  const clean = (raw || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!clean) return 'computer-accessories'
  if (CORE_CATEGORY_SLUGS.has(clean)) return clean
  return LEGACY_CATEGORY_MAP[clean] || clean
}

export function getCategoryMeta(slug?: string | null): CoreCategoryDef {
  const norm = normalizeCategorySlug(slug)
  return CORE_CATEGORIES.find((c) => c.slug === norm) || CORE_CATEGORIES[4] // default Accessories
}

export function getCategoryOptionsForSelect() {
  return CORE_CATEGORIES.map((c) => ({
    value: c.slug,
    label: c.name,
    name: c.name,
  }))
}

/**
 * Accurately infers the canonical category slug from a product's title, model,
 * description, and specs. Ordered carefully so peripherals/printers/monitors/SSDs
 * are never misclassified as laptops even if "laptop" appears in compatibility text.
 */
export function inferCategorySlug(input: {
  name?: string | null
  model?: string | null
  description?: string | null
  productType?: string | null
  currentSlug?: string | null
}): string {
  const title = `${input.name || ''} ${input.model || ''}`.toLowerCase().trim()
  const extra = `${input.description || ''} ${input.productType || ''}`.toLowerCase().trim()
  const combined = `${title} ${extra}`

  const hasWord = (src: string, terms: string[]) =>
    terms.some((term) => {
      if (term.startsWith(' ')) return src.includes(term)
      return new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(src)
    })

  // 1. Check title/model FIRST so phrases like "bag for laptop" or "charger for laptop" go to accessories!
  if (hasWord(title, ['laptop bag', 'backpack', 'sleeve', 'charger', 'adapter', 'power brick', 'dock', 'docking', 'usb-c hub', 'usb hub', 'cable', 'mouse', 'keyboard', 'combo', 'webcam', 'stand', 'cooling pad', 'sleeve', 'case', 'toner', 'cartridge', 'office 2024', 'microsoft 365', 'windows 11', 'license', 'security camera', 'tapo', 'camera', 'eos ', 'alpha '])) {
    return 'computer-accessories'
  }
  if (hasWord(title, ['ups', 'back-ups', 'easy ups', 'surge protector', 'power bank', 'inverter', 'power station', 'stabilizer'])) {
    return 'power'
  }
  if (hasWord(title, ['printer', 'laserjet', 'inkjet', 'ink tank', 'smart tank', 'ecotank', 'pixma', 'deskjet', 'officejet', 'scanner', 'mfp'])) {
    return 'printers'
  }
  if (hasWord(title, ['monitor', 'ultrasharp', 'projector', 'smart tv', 'oled', 'qled', 'display'])) {
    return 'monitors'
  }
  if (hasWord(title, ['ssd', 'nvme', 'hard drive', 'external hdd', 'hdd', 'flash drive', 'memory card', 'microsd', 'ddr4', 'ddr5', 'sodimm', 'ram module'])) {
    return 'storage-devices'
  }
  if (hasWord(title, ['router', 'switch', 'access point', 'unifi', 'mikrotik', 'archer', 'deco', 'mesh', 'modem', 'ethernet', 'wi-fi', 'wifi'])) {
    return 'networking-equipment'
  }
  if (hasWord(title, ['speaker', 'headphone', 'headphones', 'earbud', 'earbuds', 'headset', 'soundbar', 'microphone', 'jbl', 'partybox', 'airpods'])) {
    return 'audio'
  }
  if (hasWord(title, ['playstation', 'ps5', 'ps4', 'xbox', 'nintendo', 'dualsense', 'controller', 'console'])) {
    return 'gaming'
  }
  if (hasWord(title, ['iphone', 'smartphone', 'galaxy s', 'galaxy a', 'galaxy tab', 'ipad', 'tablet', 'redmi', 'pixel', 'watch'])) {
    return 'tablets-smartphones'
  }
  if (hasWord(title, ['desktop', 'prodesk', 'elitedesk', 'optiplex', 'thinkcentre', 'all-in-one', 'aio', 'workstation', 'precision', 'zbook', 'thinkstation', 'server', 'poweredge', 'proliant', 'nas', 'synology', 'qnap', 'mini pc', 'nuc', 'tower'])) {
    // Note: ZBook / Precision mobile workstations with "14" or "15" laptops stay laptops if explicitly laptop/zbook/precision 35xx, else desktops
    if (hasWord(title, ['zbook', 'precision 3', 'precision 5', 'precision 7'])) {
      return 'laptops'
    }
    return 'desktops'
  }
  if (hasWord(title, ['laptop', 'notebook', 'elitebook', 'probook', 'thinkpad', 'ideapad', 'yoga', 'latitude', 'inspiron', 'vostro', 'xps', 'macbook', 'vivobook', 'zenbook', 'victus', 'omen', 'pavilion', 'envy', 'spectre', 'chromebook', 'aspire', 'swift', 'nitro', 'legion', 'rog', 'tuf', 'alienware'])) {
    return 'laptops'
  }

  // 2. Fall back to combined text (title + description)
  if (hasWord(combined, ['printer', 'scanner', 'toner'])) return 'printers'
  if (hasWord(combined, ['monitor', 'projector'])) return 'monitors'
  if (hasWord(combined, ['ssd', 'nvme', 'hard drive', 'hdd'])) return 'storage-devices'
  if (hasWord(combined, ['router', 'access point', 'network switch'])) return 'networking-equipment'
  if (hasWord(combined, ['speaker', 'headset', 'earbuds', 'microphone'])) return 'audio'
  if (hasWord(combined, ['ups', 'power supply', 'power bank'])) return 'power'
  if (hasWord(combined, ['smartphone', 'tablet', 'ipad', 'iphone'])) return 'tablets-smartphones'
  if (hasWord(combined, ['desktop', 'tower', 'server'])) return 'desktops'
  if (hasWord(combined, ['laptop', 'notebook', 'macbook'])) return 'laptops'

  if (input.currentSlug) {
    const norm = normalizeCategorySlug(input.currentSlug)
    if (CORE_CATEGORY_SLUGS.has(norm)) return norm
  }

  return 'computer-accessories'
}
