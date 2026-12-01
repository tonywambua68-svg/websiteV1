import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const fn = await c.query(`select p.proname, p.prosecdef, pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='allocate_invoice_number'`)
console.log('## function'); for (const r of fn.rows) { console.log('  secdef=', r.prosecdef); console.log(r.def) }
const gr = await c.query(`select grantee, privilege_type from information_schema.routine_privileges where routine_schema='public' and routine_name='allocate_invoice_number' order by grantee`)
console.log('\n## function grants'); for (const r of gr.rows) console.log(`  ${r.grantee} ${r.privilege_type}`)
const sq = await c.query(`select sequencename, last_value, start_value, increment_by from pg_sequences where schemaname='public' and sequencename='invoice_number_seq'`)
console.log('\n## sequence', JSON.stringify(sq.rows[0]))
const sg = await c.query(`select grantee, privilege_type from information_schema.usage_privileges where object_schema='public' and object_name='invoice_number_seq' order by grantee`)
console.log('## sequence grants'); for (const r of sg.rows) console.log(`  ${r.grantee} ${r.privilege_type}`)
const existing = await c.query(`select invoice_number from public.invoices order by issued_at limit 5`)
console.log('\n## existing invoice numbers:', existing.rows.map(r => r.invoice_number).join(',') || '(none)')
// Try calling the function directly (read-only nextval advances sequence — avoid). Instead just show definition.
await c.end()