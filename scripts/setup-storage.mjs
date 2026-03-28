// Run with: node scripts/setup-storage.mjs

const SUPABASE_URL = 'https://wvgvlcpysswxlcfuhqiw.supabase.co';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind2Z3ZsY3B5c3N3eGxjZnVocWl3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDM4NTI3MSwiZXhwIjoyMDg5OTYxMjcxfQ.QMdmEjfcIU6t5pHFndun2UJDAW18IRWAGmP-33GbNNo';

const headers = {
  'Authorization': `Bearer ${SERVICE_KEY}`,
  'apikey': SERVICE_KEY,
  'Content-Type': 'application/json',
};

async function main() {
  console.log('🔧 Setting up Supabase Storage...\n');

  // 1. Create the images bucket
  console.log('1️⃣  Creating "images" bucket...');
  const bucketRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      id: 'images',
      name: 'images',
      public: true,
      file_size_limit: 10485760,  // 10 MB
    }),
  });

  const bucketData = await bucketRes.json();
  if (bucketRes.ok) {
    console.log('   ✅ Bucket created!\n');
  } else if (bucketData?.error === 'The resource already exists') {
    console.log('   ℹ️  Bucket already exists, updating to public...');
    // Make sure it's public
    const updateRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket/images`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ public: true, file_size_limit: 10485760 }),
    });
    console.log(updateRes.ok ? '   ✅ Bucket updated!\n' : '   ⚠️  Could not update bucket: ' + (await updateRes.text()) + '\n');
  } else {
    console.error('   ❌ Bucket error:', bucketData);
  }

  // 2. Create open RLS policies via Postgres REST
  console.log('2️⃣  Creating storage policies...');
  const sql = `
    DO $$
    BEGIN
      -- Drop old policies if they exist
      DROP POLICY IF EXISTS "open_read"    ON storage.objects;
      DROP POLICY IF EXISTS "open_insert"  ON storage.objects;
      DROP POLICY IF EXISTS "open_update"  ON storage.objects;
      DROP POLICY IF EXISTS "open_delete"  ON storage.objects;
      DROP POLICY IF EXISTS "images_public_read"   ON storage.objects;
      DROP POLICY IF EXISTS "images_auth_insert"   ON storage.objects;
      DROP POLICY IF EXISTS "images_auth_update"   ON storage.objects;
      DROP POLICY IF EXISTS "images_auth_delete"   ON storage.objects;
      DROP POLICY IF EXISTS "Allow Auth Insert"     ON storage.objects;
      DROP POLICY IF EXISTS "Allow Auth Update"     ON storage.objects;
      DROP POLICY IF EXISTS "Allow Auth Delete"     ON storage.objects;
      DROP POLICY IF EXISTS "Allow Auth Select"     ON storage.objects;
      DROP POLICY IF EXISTS "Public Access"         ON storage.objects;
    EXCEPTION WHEN others THEN NULL;
    END$$;

    CREATE POLICY "img_read"   ON storage.objects FOR SELECT USING  (bucket_id = 'images');
    CREATE POLICY "img_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'images');
    CREATE POLICY "img_update" ON storage.objects FOR UPDATE USING  (bucket_id = 'images');
    CREATE POLICY "img_delete" ON storage.objects FOR DELETE USING  (bucket_id = 'images');
  `;

  const sqlRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ sql }),
  }).catch(() => null);

  // Try alternate endpoint
  const pgRes = await fetch(`${SUPABASE_URL}/pg/query`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query: sql }),
  }).catch(() => null);

  if (pgRes?.ok) {
    console.log('   ✅ Policies created via pg endpoint!\n');
  } else {
    console.log('   ⚠️  Could not auto-create policies via API.');
    console.log('   👉 Please run this SQL in your Supabase Dashboard → SQL Editor:\n');
    console.log(`   CREATE POLICY "img_read"   ON storage.objects FOR SELECT USING  (bucket_id = 'images');`);
    console.log(`   CREATE POLICY "img_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'images');`);
    console.log(`   CREATE POLICY "img_update" ON storage.objects FOR UPDATE USING  (bucket_id = 'images');`);
    console.log(`   CREATE POLICY "img_delete" ON storage.objects FOR DELETE USING  (bucket_id = 'images');`);
  }

  // 3. Verify
  console.log('\n3️⃣  Verifying bucket...');
  const verifyRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket/images`, { headers });
  const verifyData = await verifyRes.json();
  if (verifyRes.ok) {
    console.log('   ✅ Bucket verified:', verifyData.name, '| public:', verifyData.public);
  } else {
    console.error('   ❌ Verification failed:', verifyData);
  }

  console.log('\n🎉 Done! Restart your dev server and try uploading again.');
}

main().catch(console.error);
