import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()

const mig = await c.query(`select version, name, statements from supabase_migrations.schema_migrations order by version`)
console.log('## migration history')
for (const r of mig.rows) console.log(`  ${r.version} ${r.name} stmts=${Array.isArray(r.statements) ? r.statements.length : r.statements}`)

const pol = await c.query(`select schemaname, tablename, policyname, cmd, roles::text, qual, with_check from pg_policies where schemaname in ('public','storage') and (tablename in ('invoices','invoice_audit') or (schemaname='storage' and tablename='objects')) order by schemaname, tablename, policyname`)
console.log('\n## policies')
for (const r of pol.rows) console.log(`  ${r.schemaname}.${r.tablename} ${r.policyname} [${r.cmd}] roles=${r.roles}\n     qual=${r.qual}\n     check=${r.with_check}`)

const b = await c.query(`select id, public from storage.buckets where id='invoices'`)
console.log('\n## invoices bucket:', JSON.stringify(b.rows[0]))

const left = await c.query(`select count(*)::int n from public.orders where order_number like 'TEST-%'`)
console.log('leftover TEST orders:', left.rows[0].n)
const invLeft = await c.query(`select count(*)::int n from public.invoices`)
console.log('invoices rows total:', invLeft.rows[0].n)
const seq = await c.query(`select last_value, is_called from public.invoice_number_seq`)
console.log('invoice_number_seq:', JSON.stringify(seq.rows[0]))

const fns = await c.query(`select p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('allocate_invoice_number','get_my_invoices','queue_order_created_emails','enqueue_email')`)
console.log('\n## functions')
for (const r of fns.rows) console.log(`  ${r.proname}(${r.args})`)

const trg = await c.query(`select event_object_table, trigger_name, action_timing, event_manipulation from information_schema.triggers where trigger_schema='public' and event_object_table in ('orders','payment_records') order by event_object_table, trigger_name`)
console.log('\n## triggers on orders/payment_records')
for (const r of trg.rows) console.log(`  ${r.event_object_table} ${r.trigger_name} ${r.action_timing} ${r.event_manipulation}`)

await c.end()