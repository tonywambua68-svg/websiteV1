export interface ClassifyInput {
  name?: string | null
  model?: string | null
  description?: string | null
  brand?: string | null
  categorySlug?: string | null
  processor?: string | null
  processorManufacturer?: string | null
  ram?: string | null
  storage?: string | null
  graphics?: string | null
  screenSize?: string | null
  productType?: string | null
}

export interface Classification {
  categorySlug: string
  collections: string[]
  reasons: string[]
}

const has = (text: string, terms: string[]) => terms.some((term) => text.includes(term))

const RAM_GB = (ram?: string | null): number => {
  if (!ram) return 0
  const match = String(ram).match(/(\d+)\s*gb/i)
  return match ? Number(match[1]) : 0
}

export const COLLECTION_LABELS: Record<string, string> = {
  'business-laptops': 'Business Laptops',
  'gaming-laptops': 'Gaming Laptops',
  'student-laptops': 'Student Laptops',
  workstations: 'Workstations',
  'programming-development': 'Programming & Development',
  'high-performance': 'High Performance',
  'creative-work': 'Graphic Design & Creative Work',
  'everyday-computing': 'Everyday Computing',
}

export function classifyProduct(input: ClassifyInput): Classification {
  const name = `${input.name || ''} ${input.model || ''}`.toLowerCase()
  const description = `${input.description || ''} ${input.productType || ''}`.toLowerCase()
  const text = `${name} ${description}`
  const category = (input.categorySlug || '').toLowerCase()
  const processor = `${input.processor || ''} ${input.processorManufacturer || ''}`.toLowerCase()
  const graphics = (input.graphics || '').toLowerCase()
  const ram = RAM_GB(input.ram)
  const storage = (input.storage || '').toLowerCase()
  const screen = (input.screenSize || '').toLowerCase()

  let categorySlug = category || 'laptops'
  if (has(text, ['television', ' tv', 'oled', 'qled', 'smart tv'])) categorySlug = 'tvs-displays'
  else if (has(text, ['monitor', 'display', 'screen'])) categorySlug = 'monitors'
  else if (has(text, ['ssd', 'nvme', 'hard drive', 'hdd', 'memory card', 'flash drive'])) categorySlug = 'storage-devices'
  else if (has(text, ['router', 'switch', 'access point', 'network'])) categorySlug = 'networking-equipment'
  else if (has(text, ['mouse', 'keyboard', 'headset', 'webcam', 'charger', 'adapter', 'printer', 'accessory'])) categorySlug = 'computer-accessories'
  else if (has(text, ['workstation', 'precision', 'desktop', 'tower', 'thinkcentre'])) categorySlug = 'workstations'
  else if (has(text, ['laptop', 'notebook', 'elitebook', 'thinkpad', 'latitude', 'probook', 'macbook'])) categorySlug = 'laptops'

  const collections = new Set<string>()
  const reasons: string[] = []
  const add = (slug: string, reason: string) => { collections.add(slug); reasons.push(reason) }

  const isLaptop = categorySlug === 'laptops' || has(text, ['laptop', 'notebook'])
  const isWorkstation = categorySlug === 'workstations' || has(text, ['workstation', 'precision', 'thinkpad p', 'xeon'])
  const isGaming = has(text, ['gaming', 'gamer', 'rtx', 'gtx', 'rog', 'legion', 'raider', 'predator', 'omen', 'nitro', 'tuf'])
  const isBusiness = has(text, ['elitebook', 'thinkpad', 'latitude', 'probook', 'business', 'corporate'])
  const isStudent = has(text, ['student', 'education', 'school', 'college'])

  if (isGaming && isLaptop) add('gaming-laptops', 'Gaming hardware or branding detected')
  if (isWorkstation) add('workstations', 'Workstation-class product detected')
  if (isBusiness) add('business-laptops', 'Business-class product detected')
  if (isStudent) add('student-laptops', 'Student positioning detected')
  else if (isLaptop && !isGaming && !isWorkstation && ram > 0 && ram <= 16) add('student-laptops', 'Everyday laptop specification supports student use')

  const isComputer = isLaptop || categorySlug === 'workstations' || categorySlug === 'laptops'
  if (isComputer && (ram >= 16 || has(processor, ['i7', 'i9', 'ryzen 7', 'ryzen 9', 'xeon']))) add('programming-development', 'Sufficient memory/processor for development')
  if (isComputer && (isGaming || isWorkstation || ram >= 32 || has(graphics, ['rtx', 'gtx', 'quadro', 'radeon']))) add('high-performance', 'High-performance component detected')
  if (isComputer && (has(graphics, ['rtx', 'gtx', 'quadro', 'radeon']) || ram >= 16)) add('creative-work', 'Dedicated graphics or memory for creative work')
  if (isLaptop && !isGaming && !isWorkstation && !isBusiness && !isStudent) add('everyday-computing', 'General-purpose laptop')

  if (collections.size === 0 && (isLaptop || categorySlug === 'workstations')) add('everyday-computing', 'General computing product')

  return { categorySlug, collections: Array.from(collections), reasons }
}

export function validReferencePrice(selling: number, reference: number | null | undefined): boolean {
  return Number.isFinite(reference) && Number(reference) > 0 && Number(selling) > 0 && Number(reference) > Number(selling)
}

export function discountPercent(selling: number, reference: number | null | undefined): number {
  if (!validReferencePrice(selling, reference)) return 0
  return Math.round((1 - Number(selling) / Number(reference)) * 100)
}