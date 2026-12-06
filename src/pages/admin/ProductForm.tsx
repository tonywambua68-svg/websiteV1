import { FormEvent, useEffect, useState } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { slugify } from '@/lib/commerce'
import { generateProductSeo } from '@/lib/productSeo'
import { classifyProduct, COLLECTION_LABELS } from '@/lib/classification'
import { inferCategorySlug } from '@/lib/categories'
import { LEGACY_CATEGORY_MAP, normalizeCategorySlug } from '@/lib/categories'
import {
  ArrowLeft,
  Save,
  Upload,
  Plus,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Send,
  X,
  Keyboard,
  Image as ImageIcon,
  Link as LinkIcon,
  Monitor,
  Move,
  Eye,
  Maximize,
  ImageMinus,
  ImagePlus,
  PackageCheck,
} from 'lucide-react'
import RichTextEditor from '@/components/editor/RichTextEditor'
import { SeoPreview, SeoCompletenessIndicator } from '@/components/seo/SeoComponents'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

function isValidImageUrl(url: string): boolean {
  if (!url || !url.trim()) return false
  const trimmed = url.trim()
  // Relative paths are valid
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true
  // Must be valid HTTP/HTTPS URL
  try {
    const u = new URL(trimmed)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

function withSeoDefaults(form: {
  name: string
  model: string
  brand_name: string
  laptop_condition: string
  processor_model: string
  ram: string
  storage_capacity: string
  category_slug: string
  warranty: string
  slug: string
  seo_title: string
  seo_description: string
  seo_focus_keyword: string
  seo_secondary_keywords: string
  seo_social_title: string
  seo_social_description: string
}) {
  const suggested = generateProductSeo({
    name: form.name,
    model: form.model,
    brand: form.brand_name,
    condition: form.laptop_condition,
    processor: form.processor_model,
    ram: form.ram,
    storage: form.storage_capacity,
    category: form.category_slug.replace(/-/g, ' '),
    warranty: form.warranty,
  })
  return {
    slug: form.slug.trim() || suggested.slug,
    seo_title: form.seo_title.trim() || suggested.seo_title,
    seo_description: form.seo_description.trim() || suggested.seo_description,
    seo_focus_keyword: form.seo_focus_keyword.trim() || suggested.seo_focus_keyword,
    seo_secondary_keywords: form.seo_secondary_keywords.trim() || suggested.seo_secondary_keywords,
    seo_social_title: form.seo_social_title.trim() || suggested.seo_social_title,
    seo_social_description: form.seo_social_description.trim() || suggested.seo_social_description,
  }
}

export default function AdminProductForm() {
  const { id } = useParams<{ id?: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const presetCategory = searchParams.get('category') || 'laptops'

  const [loading, setLoading] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [publishDone, setPublishDone] = useState(false)
  const { user } = useAuthStore()
  const isOwner = user?.role === 'owner'
  const [newProdId, setNewProdId] = useState<string | null>(null)
  const [productVerification, setProductVerification] = useState<{
    id: string
    verified_at: string | null
    condition: string | null
    verified_price: number | null
    notes: string | null
  } | null>(null)
  const [verifiedPrice, setVerifiedPrice] = useState('')
  const [verifiedCondition, setVerifiedCondition] = useState('new')
  const [verificationNotes, setVerificationNotes] = useState('')
  const [inspectionConfirmed, setInspectionConfirmed] = useState(false)
  const [savingVerification, setSavingVerification] = useState(false)

  const [categories, setCategories] = useState<Array<{ id: string; name: string; slug: string }>>([])

  const [brands, setBrands] = useState<Array<{ id: string; name: string; slug: string }>>([])
  const [collections, setCollections] = useState<string[] | null>(null)
  const [imageErrors, setImageErrors] = useState<Record<number, string>>({})

  const [form, setForm] = useState({
    name: '',
    slug: '',
    brand_name: 'HP',
    category_slug: presetCategory,
    model: '',
    description: '',
    selling_price: '',
    comparison_price: '',
    reference_price_basis: 'previous_oremitech_price',
    purchase_cost: '',
    laptop_condition: 'new',
    warranty: '1 Year Warranty',
    processor_manufacturer: 'Intel',
    processor_model: '',
    ram: '16GB',
    ram_type: 'DDR4',
    storage_capacity: '512GB',
    storage_type: 'SSD',
    screen_size: '14-inch FHD',
    graphics: 'Integrated Intel Iris Xe',
    operating_system: 'Windows 11 Pro',
    battery_condition: 'Healthy (100%)',
    keyboard_layout: 'Standard QWERTY',
    weight: '1.4 kg',
    colour: 'Silver',
    featured: false,
    publication_status: 'draft',
    images: [{ url: '/images/products/laptop-placeholder.svg', alt: 'Product image' }],
    pendingUploads: [] as File[],
    imageUploading: false,
    initial_stock: '0',
    // SEO fields
    seo_title: '',
    seo_description: '',
    seo_focus_keyword: '',
    seo_secondary_keywords: '',
    seo_social_title: '',
    seo_social_description: '',
    extra_specs: {},
  })

  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const loadForm = async () => {
      const supabase = getSupabase()
      if (!supabase) {
        setError('The store database is not configured.')
        return
      }

      const [categoryResult, brandResult] = await Promise.all([
        supabase.from('categories').select('id, name, slug').eq('is_active', true).order('sort_order'),
        supabase.from('brands').select('id, name, slug').eq('is_active', true).order('name'),
      ])
      if (!active) return
      if (categoryResult.error) setError(`Categories could not be loaded: ${categoryResult.error.message}`)
      if (brandResult.error) setError(`Brands could not be loaded: ${brandResult.error.message}`)
      const legacySlugs = new Set(Object.keys(LEGACY_CATEGORY_MAP))
      const rawCategories = categoryResult.data ?? []
      const cleanCategories = rawCategories.filter((c) => !legacySlugs.has(c.slug))
      const loadedCategories = cleanCategories.length > 0 ? cleanCategories : rawCategories
      const loadedBrands = brandResult.data ?? []
      setCategories(loadedCategories)
      setBrands(loadedBrands)
      if (!id) {
        setForm((previous) => ({
          ...previous,
          category_slug: loadedCategories.find((category) => category.slug === normalizeCategorySlug(previous.category_slug))?.slug
            || loadedCategories[0]?.slug
            || '',
          brand_name: loadedBrands.find((brand) => brand.name.toLowerCase() === previous.brand_name.toLowerCase())?.name
            || loadedBrands[0]?.name
            || '',
        }))
        return
      }

      setLoading(true)
      const [productResult, verificationResult] = await Promise.all([
        supabase.from('products').select(`
          *, categories(name, slug), brands(name), product_images(url, alt, sort_order, is_primary),
          inventory_balances(owned_qty, reserved_qty, supplier_qty, supplier_reserved_qty)
        `).eq('id', id).maybeSingle(),
        supabase.from('product_verifications')
          .select('id, verified_at, condition, verified_price, notes')
          .eq('product_id', id)
          .eq('result', 'verified')
          .order('verified_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ])
      if (!active) return
      if (productResult.error || !productResult.data) {
        setError(productResult.error?.message || 'This product could not be loaded for editing.')
        setLoading(false)
        return
      }
      if (verificationResult.error) {
        setError(`Product inspection could not be loaded: ${verificationResult.error.message}`)
      }

      const product = productResult.data as any
      const category = Array.isArray(product.categories) ? product.categories[0] : product.categories
      const brand = Array.isArray(product.brands) ? product.brands[0] : product.brands
      const inventory = Array.isArray(product.inventory_balances) ? product.inventory_balances[0] : product.inventory_balances
      const images = (product.product_images ?? [])
        .slice()
        .sort((a: any, b: any) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) || a.sort_order - b.sort_order)
        .map((image: any) => ({ url: image.url, alt: image.alt || product.name }))

      setForm({
        name: product.name,
        slug: product.slug,
        brand_name: brand?.name || '',
        category_slug: normalizeCategorySlug(category?.slug || 'laptops'),
        model: product.model || '',
        description: product.description || '',
        selling_price: String(product.selling_price),
        comparison_price: product.comparison_price ? String(product.comparison_price) : '',
      reference_price_basis: product.reference_price_basis || 'previous_oremitech_price',
        purchase_cost: String(product.purchase_cost || ''),
        laptop_condition: product.laptop_condition === 'new' ? 'new' : 'refurbished',
        warranty: product.warranty || '',
        processor_manufacturer: product.processor_manufacturer || '',
        processor_model: product.processor_model || '',
        ram: product.ram || '',
        ram_type: product.ram_type || '',
        storage_capacity: product.storage_capacity || '',
        storage_type: product.storage_type || '',
        screen_size: product.screen_size || '',
        graphics: product.graphics || '',
        operating_system: product.operating_system || '',
        battery_condition: product.battery_condition || '',
        keyboard_layout: product.keyboard_layout || '',
        weight: product.weight || '',
        colour: product.colour || '',
        featured: Boolean(product.featured),
        publication_status: product.publication_status || 'draft',
        images: images.length ? images : [{ url: PLACEHOLDER, alt: product.name || 'Product image' }],
        initial_stock: String(Math.max(0, Number(inventory?.owned_qty || 0) - Number(inventory?.reserved_qty || 0))),
        seo_title: product.seo_title || '',
        seo_description: product.seo_description || '',
        seo_focus_keyword: product.seo_focus_keyword || '',
        seo_secondary_keywords: product.seo_secondary_keywords || '',
        seo_social_title: product.seo_social_title || '',
        seo_social_description: product.seo_social_description || '',
        extra_specs: product.extra_specs || {},
        pendingUploads: [],
        imageUploading: false,
      })
      setCollections(product.collections ?? null)
      if (verificationResult.data) {
        setProductVerification(verificationResult.data)
        setVerifiedPrice(verificationResult.data.verified_price == null ? '' : String(verificationResult.data.verified_price))
        setVerifiedCondition(verificationResult.data.condition || 'new')
        setVerificationNotes(verificationResult.data.notes || '')
      }
      setLoading(false)
    }
    void loadForm()
    return () => { active = false }
  }, [id])

  const [categoryManual, setCategoryManual] = useState(false)

  const handleNameChange = (nameVal: string) => {
    setForm((prev) => ({
      ...prev,
      name: nameVal,
      slug: isEdit ? prev.slug : slugify(nameVal),
    }))
  }

  const generateSeoNow = () => {
    setForm((previous) => ({ ...previous, ...withSeoDefaults(previous) }))
    setMessage('SEO suggestions filled in. Review and edit them before saving.')
    window.requestAnimationFrame(() => {
      document.getElementById('product-seo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const addImage = () => {
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, { url: '', alt: '' }],
    }))
  }

  const updateImageUrl = (index: number, val: string) => {
    setForm((prev) => {
      const updated = [...prev.images]
      updated[index] = { ...updated[index], url: val }
      return { ...prev, images: updated }
    })
    const isValid = isValidImageUrl(val)
    setImageErrors((prev) => {
      const next = { ...prev }
      if (isValid) delete next[index]
      else next[index] = 'Invalid image URL'
      return next
    })
  }

  const handleImageLoad = (index: number) => {
    setImageErrors((prev) => {
      const next = { ...prev }
      delete next[index]
      return next
    })
  }

  const handleImageError = (index: number) => {
    setImageErrors((prev) => ({ ...prev, [index]: 'Image could not load' }))
  }

  const updateImageAlt = (index: number, val: string) => {
    setForm((prev) => {
      const updated = [...prev.images]
      updated[index] = { ...updated[index], alt: val }
      return { ...prev, images: updated }
    })
  }

  const removeImage = (index: number) => {
    setForm((prev) => {
      const updated = prev.images.filter((_, i) => i !== index)
      if (updated.length === 0) {
        updated.push({ url: '/images/products/laptop-placeholder.svg', alt: 'Product image' })
      }
      return { ...prev, images: updated }
    })
    setImageErrors((prev) => {
      const next = { ...prev }
      delete next[index]
      // Shift down errors for images after removed one
      const shifted: Record<number, string> = {}
      Object.entries(next).forEach(([key, val]) => {
        const k = Number(key)
        if (k > index) shifted[k - 1] = val
        else if (k < index) shifted[k] = val
      })
      return shifted
    })
  }

  const moveImage = (fromIndex: number, toIndex: number) => {
    if (fromIndex < 0 || fromIndex >= form.images.length || toIndex < 0 || toIndex >= form.images.length)
      return
    setForm((prev) => {
      const updated = [...prev.images]
      const [moved] = updated.splice(fromIndex, 1)
      updated.splice(toIndex, 0, moved)
      return { ...prev, images: updated }
    })
  }

  const handleImageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    const supabase = getSupabase()
    if (!supabase) {
      setError('Supabase not configured. Cannot upload images.')
      return
    }

    setForm((prev) => ({ ...prev, imageUploading: true }))

    try {
      const uploaded: Array<{ url: string; alt: string }> = []
      for (const file of files) {
        const fileExt = file.name.split('.').pop() || 'jpg'
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`
        const { data, error } = await supabase.storage
          .from('product-images')
          .upload(fileName, file, { cacheControl: '3600' })

        if (error) throw error

        const { data: urlData } = supabase.storage
          .from('product-images')
          .getPublicUrl(data.path)

        uploaded.push({
          url: urlData.publicUrl,
          alt: file.name.replace(/\.[^/.]+$/, ''),
        })
      }

      setForm((prev) => ({
        ...prev,
        images: [...uploaded, ...prev.images.filter((img) => isValidImageUrl(img.url))],
        imageUploading: false,
      }))
      e.target.value = ''
    } catch (err: any) {
      setError(err.message || 'Failed to upload images')
      setForm((prev) => ({ ...prev, imageUploading: false }))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)

    if (!form.name.trim() || !form.selling_price) {
      setError('Please provide product name and valid selling price.')
      return
    }

    setLoading(true)
    const supabase = getSupabase()
    if (!supabase) {
      setError('Product was not saved because the store database is not configured.')
      setLoading(false)
      return
    }

    try {
      const matchedCat = categories.find((c) => c.slug === form.category_slug)
      if (!matchedCat) throw new Error('Choose a valid product category before saving.')
      const matchedBrand = brands.find((b) => b.name.toLowerCase() === form.brand_name.toLowerCase())
      
      // Validate all image URLs
      const invalidImages = form.images.filter((img, idx) => img.url && !isValidImageUrl(img.url))
      if (invalidImages.length > 0) {
        throw new Error('Please fix invalid image URLs before saving.')
      }
      
      const seo = withSeoDefaults(form)

      if (isEdit && id) {
          const { error: updErr } = await supabase
            .from('products')
            .update({
              name: form.name.trim(),
              slug: form.slug.trim() || seo.slug,
              brand_id: matchedBrand?.id || null,
              category_id: matchedCat.id,
              model: form.model.trim(),
              description: form.description.trim(),
              selling_price: Number(form.selling_price),
              comparison_price: form.comparison_price ? Number(form.comparison_price) : null,
              reference_price_basis: form.comparison_price ? form.reference_price_basis || null : null,
              collections,
              laptop_condition: form.laptop_condition,
              warranty: form.warranty,
              processor_manufacturer: form.processor_manufacturer,
              processor_model: form.processor_model,
              ram: form.ram,
              ram_type: form.ram_type,
              storage_capacity: form.storage_capacity,
              storage_type: form.storage_type,
              screen_size: form.screen_size,
              graphics: form.graphics,
              operating_system: form.operating_system,
              battery_condition: form.battery_condition,
              keyboard_layout: form.keyboard_layout,
              weight: form.weight,
              colour: form.colour,
              featured: form.featured,
              publication_status: form.publication_status,
              seo_title: seo.seo_title,
              seo_description: seo.seo_description,
              seo_focus_keyword: seo.seo_focus_keyword,
              seo_secondary_keywords: seo.seo_secondary_keywords,
              seo_social_title: seo.seo_social_title,
              seo_social_description: seo.seo_social_description,
              extra_specs: form.extra_specs || {},
            })
            .eq('id', id)

          if (updErr) throw updErr

          // Save purchase cost to product_costs table (separate from products table)
          const costValue = form.purchase_cost ? Number(form.purchase_cost) : null
          if (costValue !== null) {
            const { error: costError } = await supabase.from('product_costs').upsert({
              product_id: id,
              purchase_cost: costValue,
              updated_at: new Date().toISOString(),
              updated_by: user?.id || null,
            })
            if (costError) throw new Error(`Product updated, but purchase cost was not saved: ${costError.message}`)
          }

          // Update stock on existing product via adjust_stock RPC (delta from current balance)
          const newStock = Number(form.initial_stock) || 0
          const { data: currentInv } = await supabase
            .from('inventory_balances')
            .select('owned_qty')
            .eq('product_id', id)
            .maybeSingle()
          if (!currentInv) {
            const { error: invError } = await supabase.from('inventory_balances').insert({
              product_id: id,
              owned_qty: 0,
              supplier_qty: 0,
              reserved_qty: 0,
              damaged_qty: 0,
              awaiting_verification_qty: 0,
            })
            if (invError) throw new Error(`Product updated, but inventory was not initialized: ${invError.message}`)
          }
          const currentStock = currentInv?.owned_qty ?? 0
          const stockDelta = newStock - currentStock
          if (stockDelta !== 0) {
            const { error: stockError } = await supabase.rpc('adjust_stock', {
              p_product_id: id,
              p_bucket: 'owned',
              p_delta: stockDelta,
              p_notes: `Stock updated from ${currentStock} to ${newStock}`,
            })
            if (stockError) throw new Error(`Product updated, but stock was not adjusted: ${stockError.message}`)
          }

          // Replace all product images (existing + new uploads)
          const { error: deleteImagesError } = await supabase.from('product_images').delete().eq('product_id', id)
          if (deleteImagesError) throw deleteImagesError
          const imageRows = form.images
            .filter((img) => isValidImageUrl(img.url))
            .map((img, idx) => ({
              product_id: id,
              url: img.url,
              alt: img.alt.trim() || form.name,
              sort_order: idx,
              is_primary: idx === 0,
            }))
          if (imageRows.length > 0) {
            const { error: imageInsertError } = await supabase.from('product_images').insert(imageRows)
            if (imageInsertError) throw imageInsertError
          }

          setForm((previous) => ({ ...previous, ...seo }))
          setMessage('Product updated successfully!')
      } else {
          // Create product in database
          const { data: newProd, error: insertErr } = await supabase
            .from('products')
            .insert({
              name: form.name.trim(),
              slug: form.slug.trim() || seo.slug || slugify(form.name),
              brand_id: matchedBrand?.id || null,
              category_id: matchedCat.id,
              model: form.model.trim(),
              description: form.description.trim(),
              selling_price: Number(form.selling_price),
              comparison_price: form.comparison_price ? Number(form.comparison_price) : null,
              reference_price_basis: form.comparison_price ? form.reference_price_basis || null : null,
              collections,
              laptop_condition: form.laptop_condition,
              warranty: form.warranty,
              processor_manufacturer: form.processor_manufacturer,
              processor_model: form.processor_model,
              ram: form.ram,
              ram_type: form.ram_type,
              storage_capacity: form.storage_capacity,
              storage_type: form.storage_type,
              screen_size: form.screen_size,
              graphics: form.graphics,
              operating_system: form.operating_system,
              battery_condition: form.battery_condition,
              keyboard_layout: form.keyboard_layout,
              weight: form.weight,
              colour: form.colour,
              featured: form.featured,
              publication_status: form.publication_status,
              seo_title: seo.seo_title,
              seo_description: seo.seo_description,
              seo_focus_keyword: seo.seo_focus_keyword,
              seo_secondary_keywords: seo.seo_secondary_keywords,
              seo_social_title: seo.seo_social_title,
              seo_social_description: seo.seo_social_description,
              extra_specs: form.extra_specs || {},
            })
            .select('id')
            .single()

          if (insertErr) throw insertErr

          if (newProd) {
            setNewProdId(newProd.id)

            // Save purchase cost to product_costs table
            const costValue = form.purchase_cost ? Number(form.purchase_cost) : null
            if (costValue !== null) {
              const { error: costError } = await supabase.from('product_costs').insert({
                product_id: newProd.id,
                purchase_cost: costValue,
                updated_at: new Date().toISOString(),
                updated_by: user?.id || null,
              })
              if (costError) throw new Error(`Product saved as draft, but purchase cost was not saved: ${costError.message}`)
            }

            // Always ensure inventory_balances row exists (catalogue_products INNER JOINs this table)
            const stockQty = Number(form.initial_stock) || 0
            const { error: invError } = await supabase.from('inventory_balances').insert({
              product_id: newProd.id,
              owned_qty: 0,
              supplier_qty: 0,
              reserved_qty: 0,
              damaged_qty: 0,
              awaiting_verification_qty: 0,
            })
            if (invError) throw new Error(`Product saved as draft, but inventory was not initialized: ${invError.message}`)

            // Record initial stock movement if stock > 0
            if (stockQty > 0) {
              const { error: stockError } = await supabase.rpc('adjust_stock', {
                p_product_id: newProd.id,
                p_bucket: 'owned',
                p_delta: stockQty,
                p_notes: 'Initial inventory entry',
              })
              if (stockError) throw new Error(`Product saved as draft, but initial stock movement was not recorded: ${stockError.message}`)
            }

            // Save images
            const imageRows = form.images
              .filter((img) => isValidImageUrl(img.url))
              .map((img, idx) => ({
                product_id: newProd.id,
                url: img.url,
                alt: img.alt.trim() || form.name,
                sort_order: idx,
                is_primary: idx === 0,
              }))
            if (imageRows.length > 0) {
              const { error: imageError } = await supabase.from('product_images').insert(imageRows)
              if (imageError) throw new Error(`Product saved as a draft, but its images were not saved: ${imageError.message}`)
            }
          }

          setMessage('Product saved as a draft. An owner can approve and publish it.')
          setForm((previous) => ({ ...previous, ...seo }))
      }
    } catch (err: any) {
      setError(err.message || 'Error saving product.')
    } finally {
      setLoading(false)
    }
  }
  const handlePublish = async () => {
    const targetId = isEdit ? id : newProdId
    if (!targetId) {
      setError('No product ID available to publish.')
      return
    }
    setError(null)
    setMessage(null)
    setIsPublishing(true)
    const supabase = getSupabase()
    if (!supabase) {
      setError('Supabase client not available.')
      setIsPublishing(false)
      return
    }
    try {
      // Workflow: draft/pending_approval → approve → publish
      const currentStatus = form.publication_status

      if (currentStatus === 'draft' || currentStatus === 'pending_approval') {
        const { error: approveErr } = await supabase.rpc('decide_product', {
          p_id: targetId,
          p_decision: 'approved',
          p_note: 'Approved before publishing from product form',
        })
        if (approveErr) throw approveErr
        setMessage('Product approved. Now publishing to website…')
      }

      const { error } = await supabase.rpc('decide_product', {
        p_id: targetId,
        p_decision: 'published',
        p_note: 'Published to website from product form',
      })
      if (error) throw error

      setPublishDone(true)
      setMessage('Product published to website! It is now live on the storefront.')
    } catch (err: any) {
      setError(err.message || 'Error publishing product.')
    } finally {
      setIsPublishing(false)
    }
  }

  const handleRecordPhysicalVerification = async () => {
    const targetId = isEdit ? id : newProdId
    const actualPrice = Number(verifiedPrice)
    if (!targetId) {
      setError('Save the product as a draft before recording its physical inspection.')
      return
    }
    if (!inspectionConfirmed || !Number.isFinite(actualPrice) || actualPrice <= 0 || verificationNotes.trim().length < 10) {
      setError('Confirm the hands-on inspection, enter the verified price, and add at least 10 characters of inspection notes.')
      return
    }
    const supabase = getSupabase()
    if (!supabase || !user?.id) {
      setError('The store database is unavailable. The inspection was not recorded.')
      return
    }

    setError(null)
    setSavingVerification(true)
    try {
      const { data, error: verificationError } = await supabase
        .from('product_verifications')
        .insert({
          product_id: targetId,
          verified_price: actualPrice,
          condition: verifiedCondition,
          verified_specs: {
            model: form.model.trim(),
            processor: form.processor_model.trim(),
            ram: form.ram.trim(),
            storage: form.storage_capacity.trim(),
            battery_condition: form.battery_condition.trim(),
          },
          notes: verificationNotes.trim(),
          result: 'verified',
          verified_by: user.id,
          verified_at: new Date().toISOString(),
        })
        .select('id, verified_at, condition, verified_price, notes')
        .single()
      if (verificationError) throw verificationError
      setProductVerification(data)
      setInspectionConfirmed(false)
      setMessage('Physical inspection recorded. The product is ready for owner approval and publication.')
    } catch {
      setError('The physical inspection could not be saved. Check your staff permissions and try again.')
    } finally {
      setSavingVerification(false)
    }
  }

  return (
    <AdminLayout
      title={isEdit ? 'Edit Laptop Product' : 'Add New Laptop Product'}
      subtitle="Configure hardware specifications, pricing in KSh, and inventory limits"
      actions={
        <Link to="/admin/products" className="btn btn-outline !h-9 text-xs font-bold">
          <ArrowLeft className="h-4 w-4" /> Cancel
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        {error && (
          <div className="rounded-lg border border-error/30 bg-error/10 p-3 text-xs font-bold text-error">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {message}
          </div>
        )}

        {/* Storefront visibility banner removed per request. */}

        <div className="rounded-xl border border-teal/30 bg-mint/30 p-4 shadow-xs sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div>
            <h2 className="font-display text-sm font-bold text-ink">SEO for this product</h2>
            <p className="mt-1 text-xs text-muted">Enter the product name and specifications, then generate editable search and social text. Blank SEO fields are also filled automatically when you save.</p>
          </div>
          <button type="button" onClick={generateSeoNow} disabled={!form.name.trim()} className="btn btn-emerald mt-3 !h-10 shrink-0 gap-2 text-xs font-bold disabled:opacity-50 sm:mt-0">
            <Keyboard className="h-4 w-4" /> Generate & Review SEO
          </button>
        </div>

        {/* Basic Info Card */}
        <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
            1. Basic Information
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-muted">Product Title *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. HP EliteBook 840 G8 Core i7 16GB 512GB"
                className="input mt-1.5 w-full text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">URL Slug *</label>
              <input
                type="text"
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="hp-elitebook-840-g8"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Brand *</label>
              <select
                value={form.brand_name}
                onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                className="input mt-1.5 w-full text-xs font-bold"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Category *</label>
              <select
                value={form.category_slug}
                onChange={(e) => {
                  setCategoryManual(true)
                  setForm({ ...form, category_slug: e.target.value })
                }}
                className="input mt-1.5 w-full text-xs font-bold"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
                <div className="mt-2 rounded-lg border border-line bg-page/60 p-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wide text-muted">Intelligent category detection</p>
                  {(() => {
                    const suggestedSlug = inferCategorySlug({ name: form.name, model: form.model, description: form.description, currentSlug: form.category_slug })
                    const suggestedCat = categories.find((c) => c.slug === suggestedSlug)
                    const suggestion = classifyProduct({ name: form.name, model: form.model, description: form.description, categorySlug: form.category_slug, processor: form.processor_model, ram: form.ram, graphics: form.graphics })
                    return (
                      <div className="mt-1 text-[11px] text-muted">
                        <p>Suggested category: <span className="font-bold text-ink">{suggestedCat?.name || suggestedSlug}</span></p>
                        <p>Collections: <span className="font-bold text-ink">{suggestion.collections.map((c) => COLLECTION_LABELS[c] || c).join(', ') || 'none'}</span></p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <button type="button" onClick={() => setForm({ ...form, category_slug: suggestedSlug })} className="rounded border border-line bg-white px-2 py-1 text-[10px] font-bold text-primary">Use suggested category</button>
                          <button type="button" onClick={() => setCollections(null)} className="rounded border border-line bg-white px-2 py-1 text-[10px] font-bold text-primary">Use automatic collections</button>
                        </div>
                      </div>
                    )
                  })()}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(COLLECTION_LABELS).map(([slug, label]) => {
                    const active = collections?.includes(slug)
                    return (
                      <button key={slug} type="button" onClick={() => setCollections(active ? (collections || []).filter((c) => c !== slug) : [...(collections || []), slug])} className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${active ? 'border-primary bg-primary text-white' : 'border-line bg-white text-muted'}`}>{label}</button>
                    )
                  })}
                </div>
                <p className="mt-1 text-[10px] text-muted">{collections === null ? 'Automatic collections are active.' : 'Manual collection override active.'}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Specific Model Number</label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="e.g. 840 G8 / 2021"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-muted">Description & Condition Notes</label>
              <RichTextEditor
                value={form.description}
                onChange={(html) => setForm({ ...form, description: html })}
                placeholder="Comprehensive technical notes, port selection, battery health, and aesthetic condition."
                className="mt-1.5"
              />
              <p className="mt-1 text-[10px] text-muted">
                Use headings (H2/H3), bold, lists, and tables for technical specifications. H1 is reserved for the product page title.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Publication Status *</label>
              <select
                value={form.publication_status}
                onChange={(e) => setForm({ ...form, publication_status: e.target.value })}
                className="input mt-1.5 w-full text-xs font-semibold"
              >
                <option value="draft">Draft — Not visible on storefront</option>
                <option value="pending_approval">Pending Approval — Awaiting owner signoff</option>
              </select>
              <p className="mt-1 text-[10px] text-muted">
                Only the Owner can approve or publish products. New products start as Draft.
              </p>
            </div>
          </div>
        </div>

        {/* Pricing & Stock Card */}
        <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
            2. Commercial Pricing & Inventory (KES)
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-muted">Selling Price (KSh) *</label>
              <input
                type="number"
                required
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                placeholder="85000"
                className="input mt-1.5 w-full text-xs font-extrabold text-teal"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Comparison / Strike-Through Price</label>
              <input
                type="number"
                value={form.comparison_price}
                onChange={(e) => setForm({ ...form, comparison_price: e.target.value })}
                placeholder="95000"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Reference Price Basis</label>
              <select
                value={form.reference_price_basis}
                onChange={(e) => setForm({ ...form, reference_price_basis: e.target.value })}
                className="input mt-1.5 w-full text-xs"
              >
                <option value="previous_oremitech_price">Previous OREMITECH selling price</option>
                <option value="manufacturer_rrp">Verified manufacturer RRP</option>
                <option value="other_verified_reference">Other verified reference</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Initial Stock Units</label>
              <input
                type="number"
                value={form.initial_stock}
                onChange={(e) => setForm({ ...form, initial_stock: e.target.value })}
                placeholder="5"
                className="input mt-1.5 w-full text-xs font-bold"
              />
            </div>
          </div>
        </div>

        {/* Hardware Specifications Card */}
        <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
            3. Hardware Specifications
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-muted">Processor (CPU)</label>
              <input
                type="text"
                value={form.processor_model}
                onChange={(e) => setForm({ ...form, processor_model: e.target.value })}
                placeholder="e.g. Intel Core i7-1165G7"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">RAM Memory</label>
              <input
                type="text"
                value={form.ram}
                onChange={(e) => setForm({ ...form, ram: e.target.value })}
                placeholder="e.g. 16GB"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Storage Drive</label>
              <input
                type="text"
                value={form.storage_capacity}
                onChange={(e) => setForm({ ...form, storage_capacity: e.target.value })}
                placeholder="e.g. 512GB NVMe SSD"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Screen Size & Panel</label>
              <input
                type="text"
                value={form.screen_size}
                onChange={(e) => setForm({ ...form, screen_size: e.target.value })}
                placeholder="e.g. 14.0-inch FHD IPS (1920x1080)"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Graphics (GPU)</label>
              <input
                type="text"
                value={form.graphics}
                onChange={(e) => setForm({ ...form, graphics: e.target.value })}
                placeholder="e.g. NVIDIA RTX 3050 4GB"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Operating System</label>
              <input
                type="text"
                value={form.operating_system}
                onChange={(e) => setForm({ ...form, operating_system: e.target.value })}
                placeholder="Windows 11 Pro 64-bit"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Physical Condition</label>
              <select
                value={form.laptop_condition}
                onChange={(e) => { setForm({ ...form, laptop_condition: e.target.value }); setVerifiedCondition(e.target.value) }}
                className="input mt-1.5 w-full text-xs font-semibold"
              >
                <option value="new">Brand New Sealed</option>
                <option value="refurbished">Certified Refurbished</option>
                <option value="open_box">Open Box Ex-Demo</option>
                <option value="used_excellent">Used - Grade A+ Pristine</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Battery Condition</label>
              <input
                type="text"
                value={form.battery_condition}
                onChange={(e) => setForm({ ...form, battery_condition: e.target.value })}
                placeholder="e.g. Excellent (>90% health)"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Warranty Period</label>
              <input
                type="text"
                value={form.warranty}
                onChange={(e) => setForm({ ...form, warranty: e.target.value })}
                placeholder="e.g. 1 Year Official Warranty"
                className="input mt-1.5 w-full text-xs"
              />
            </div>
          </div>
        </div>

        {/* Images Card */}
        <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
              4. Product Photographs & Images
            </h2>
            <button
              type="button"
              onClick={addImage}
              className="admin-btn-link-sm flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add Another Photo
            </button>
          </div>

          {/* File Upload */}
          <div className="mt-4 flex items-center gap-3">
            <label className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-line bg-muted cursor-pointer text-xs font-bold hover:bg-line/50">
              <Upload className="h-3 w-3" />
              Upload Photos
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                onChange={handleImageFiles}
                className="sr-only"
              />
            </label>
            {form.imageUploading && (
              <span className="text-xs text-muted animate-pulse">Uploading…</span>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {form.images.map((img, index) => (
              <div key={index} className="flex items-center gap-3 rounded-lg border border-line p-2 bg-muted/50">
                <img
                  src={img.url || PLACEHOLDER}
                  alt={img.alt || form.name}
                  className="w-16 h-16 object-cover rounded-md bg-white"
                  onLoad={() => handleImageLoad(index)}
                  onError={(e) => {
                    handleImageError(index)
                    ;(e.target as HTMLImageElement).src = PLACEHOLDER
                  }}
                />
                {imageErrors[index] && (
                  <span className="text-[10px] text-error font-bold ml-1">{imageErrors[index]}</span>
                )}
                <input
                  type="text"
                  value={img.url}
                  onChange={(e) => updateImageUrl(index, e.target.value)}
                  placeholder="/images/products/hp-elitebook.svg or https://..."
                  className={`input !h-9 flex-1 text-xs ${imageErrors[index] ? 'border-error' : ''}`}
                />
                <input
                  type="text"
                  value={img.alt}
                  onChange={(e) => updateImageAlt(index, e.target.value)}
                  placeholder="Alt text"
                  className="input !h-9 w-32 text-xs"
                />
                <div className="flex items-center gap-1 ml-2">
                  {index > 0 && (
                    <button
                      type="button"
                      onClick={() => moveImage(index, index - 1)}
                      className="p-1 rounded text-muted hover:text-primary"
                      title="Move up"
                    >
                      <Move className="h-3 w-3 rotate-180" />
                    </button>
                  )}
                  {index < form.images.length - 1 && (
                    <button
                      type="button"
                      onClick={() => moveImage(index, index + 1)}
                      className="p-1 rounded text-muted hover:text-primary"
                      title="Move down"
                    >
                      <Move className="h-3 w-3" />
                    </button>
                  )}
                </div>
                {form.images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="p-1 text-muted hover:text-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
            {form.images.length === 0 && (
              <p className="text-xs text-muted italic mt-2">
                At least one image is required.
              </p>
            )}
          </div>
        </div>

        {/* Image Alt Text */}
        <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
              5. Main Image Alt Text
            </h2>
          </div>
          <div className="mt-4">
            <label className="block text-xs font-bold text-muted">Image Alt Text *</label>
            <input
              type="text"
              value={form.images?.[0]?.alt || ''}
              onChange={(e) => updateImageAlt(0, e.target.value)}
              placeholder="e.g. HP EliteBook 840 G8 laptop silver 14-inch"
              className="input mt-1.5 w-full text-xs font-bold"
            />
            <p className="mt-1 text-[10px] text-muted">
              Describes the main product image for accessibility and image search. Be specific and descriptive.
            </p>
          </div>
        </div>

        {/* SEO Settings */}
        <div id="product-seo" className="scroll-mt-6 rounded-xl border border-line bg-card p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
              6. Product SEO Settings
            </h2>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-muted">SEO Title *</label>
              <input
                type="text"
                value={form.seo_title}
                onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                placeholder="HP EliteBook 840 G8 - Verified Laptop in Kenya"
                className="input mt-1.5 w-full text-xs font-bold"
                maxLength={60}
              />
              <p className="mt-1 text-[10px] text-muted">
                Appears as the clickable title in search results. Keep under 60 characters.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-muted">Meta Description *</label>
              <textarea
                rows={3}
                value={form.seo_description}
                onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
                placeholder="Buy verified HP EliteBook 840 G8 laptop at OREMITECH Kenya. Core i7, 16GB RAM, 512GB SSD. Nationwide delivery."
                className="input mt-1.5 w-full py-2 text-xs"
                maxLength={160}
              />
              <p className="mt-1 text-[10px] text-muted">
                Appears under the SEO title in search results. Keep between 140-160 characters.
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted">URL Slug</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="hp-elitebook-840-g8"
                className="input mt-1.5 w-full text-xs font-bold"
              />
              <p className="mt-1 text-[10px] text-muted">Clean, descriptive URL for the product page.</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted">Focus Keyword</label>
              <input
                type="text"
                value={form.seo_focus_keyword}
                onChange={(e) => setForm({ ...form, seo_focus_keyword: e.target.value })}
                placeholder="HP EliteBook 840 G8"
                className="input mt-1.5 w-full text-xs font-bold"
              />
              <p className="mt-1 text-[10px] text-muted">Primary keyword this page targets.</p>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-muted">Secondary Keywords</label>
              <input
                type="text"
                value={form.seo_secondary_keywords}
                onChange={(e) => setForm({ ...form, seo_secondary_keywords: e.target.value })}
                placeholder="refurbished laptop Kenya, business laptop, Core i7 laptop"
                className="input mt-1.5 w-full text-xs font-bold"
              />
              <p className="mt-1 text-[10px] text-muted">Comma-separated related search terms.</p>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-muted">Social Sharing Title</label>
              <input
                type="text"
                value={form.seo_social_title}
                onChange={(e) => setForm({ ...form, seo_social_title: e.target.value })}
                placeholder="HP EliteBook 840 G8 - Verified & Ready to Ship"
                className="input mt-1.5 w-full text-xs font-bold"
              />
              <p className="mt-1 text-[10px] text-muted">Open Graph title for Facebook, Twitter, LinkedIn.</p>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-muted">Social Sharing Description</label>
              <textarea
                rows={2}
                value={form.seo_social_description}
                onChange={(e) => setForm({ ...form, seo_social_description: e.target.value })}
                placeholder="Get a verified HP EliteBook 840 G8 with nationwide delivery in Kenya. Quality assured."
                className="input mt-1.5 w-full py-2 text-xs"
              />
              <p className="mt-1 text-[10px] text-muted">Open Graph description for social shares.</p>
            </div>
          </div>

          {/* SEO Preview */}
          <div className="mt-6">
            <SeoPreview
              seoTitle={form.seo_title || `Draft: ${form.name}`}
              seoDescription={form.seo_description || ''}
              urlSlug={form.slug || slugify(form.name)}
              businessName="OREMITECH"
              siteUrl="https://oremitech.co.ke"
            />
          </div>

          {/* SEO Completeness */}
          <div className="mt-6">
            <SeoCompletenessIndicator
              values={{
                title: form.name,
                description: form.description,
                seoTitle: form.seo_title,
                seoDescription: form.seo_description,
                urlSlug: form.slug,
                mainImage: form.images?.[0]?.url || '',
                imageAlt: form.images?.[0]?.alt || '',
                specifications: Boolean(form.processor_model || form.ram || form.storage_capacity),
              }}
            />
          </div>

          {/* Generate SEO Suggestions */}
          <div className="mt-6">
            <button
              type="button"
              onClick={generateSeoNow}
              className="btn btn-emerald !h-10 w-full text-xs font-bold flex items-center justify-center gap-2"
            >
              <Keyboard className="h-4 w-4" /> Generate SEO Suggestions
            </button>
            <p className="mt-1 text-[10px] text-muted">
              Suggestions are generated from your entered product data. Review and edit before saving. No AI API is used.
            </p>
          </div>
        </div>

        {/* Submit Bar */}
        <div className="flex items-center justify-end gap-3 rounded-xl border border-line bg-card p-4 shadow-xs">
          <Link to="/admin/products" className="btn btn-outline !h-10 text-xs font-bold">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="btn btn-emerald !h-10 px-6 text-xs font-bold shadow-md disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {loading ? 'Saving…' : isEdit ? 'Update Product' : 'Save Product'}
          </button>
          {isOwner && (isEdit || newProdId) && !publishDone && (
            <button
              type="button"
              onClick={handlePublish}
              disabled={loading || isPublishing}
              className={`btn !h-11 px-6 font-bold shadow-md disabled:opacity-50 ${
                isPublishing ? 'bg-muted' : 'bg-amber hover:bg-amberdeep text-ink'
              }`}
            >
              {isPublishing ? (
                <>
                  <Send className="h-4 w-4 animate-spin" /> Publishing…
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" /> Publish to Website
                </>
              )}
            </button>
          )}
          {publishDone && (
            <span className="flex items-center gap-2 text-xs font-bold text-tealdeep">
              <CheckCircle2 className="h-4 w-4" /> Published to website
            </span>
          )}
        </div>
      </form>
    </AdminLayout>
  )
}

