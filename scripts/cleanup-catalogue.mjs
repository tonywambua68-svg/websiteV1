import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const before = {}
before.products = (await c.query(`select count(*)::int n from public.products`)).rows[0].n
before.published = (await c.query(`select count(*)::int n from public.products where publication_status='published'`)).rows[0].n
before.drafts = (await c.query(`select count(*)::int n from public.products where publication_status='draft'`)).rows[0].n
before.imports = (await c.query(`select count(*)::int n from public.product_imports`)).rows[0].n

await c.query('begin')

// 1. Delete junk imports (all completeness 0 / irrelevant)
const di = await c.query(`delete from public.product_imports where completeness_score < 30 or title is null or trim(title)=''`)

// 2. Archive duplicate drafts (keep the one with most images, then newest)
const dd = await c.query(`
  with ranked as (
    select p.id, row_number() over (
      partition by lower(p.name)
      order by (select count(*) from public.product_images i where i.product_id=p.id) desc, p.created_at desc
    ) rn
    from public.products p
    where p.publication_status='draft'
  )
  update public.products p set publication_status='archived'
  from ranked r where p.id=r.id and r.rn>1`)

// 3. Archive placeholder drafts (0 images, price 8000)
const dp = await c.query(`update public.products set publication_status='archived'
  where publication_status='draft'
    and (select count(*) from public.product_images i where i.product_id=products.id)=0
    and selling_price=8000`)

// 4. Archive empty drafts
const de = await c.query(`update public.products set publication_status='archived'
  where publication_status='draft' and (name is null or trim(name)='' or description is null or trim(description)='')`)

await c.query('commit')

const after = {}
after.products = (await c.query(`select count(*)::int n from public.products`)).rows[0].n
after.published = (await c.query(`select count(*)::int n from public.products where publication_status='published'`)).rows[0].n
after.drafts = (await c.query(`select count(*)::int n from public.products where publication_status='draft'`)).rows[0].n
after.archived = (await c.query(`select count(*)::int n from public.products where publication_status='archived'`)).rows[0].n
after.imports = (await c.query(`select count(*)::int n from public.product_imports`)).rows[0].n

console.log('BEFORE', JSON.stringify(before))
console.log('AFTER ', JSON.stringify(after))
console.log('imports deleted', di.rowCount, '| duplicates archived', dd.rowCount, '| placeholders archived', dp.rowCount, '| empty archived', de.rowCount)
await c.end()