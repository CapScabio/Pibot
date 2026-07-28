import fs from 'node:fs';
import path from 'node:path';

// Cargar variables de entorno
function loadEnv() {
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const env = fs.readFileSync(envPath, 'utf8');
    for (const line of env.split('\n')) {
      const match = line.match(/^\s*([\w.\-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let val = match[2] || '';
        if (val.startsWith('"') && val.endsWith('"')) {
          val = val.substring(1, val.length - 1);
        } else if (val.startsWith("'") && val.endsWith("'")) {
          val = val.substring(1, val.length - 1);
        }
        process.env[key] = val.trim();
      }
    }
  }
}
loadEnv();

import { SimplePool } from 'nostr-tools/pool';
import { getRelays } from '../lib/nostr';

async function main() {
  const relays = getRelays();
  const botPubkey = 'c853ddaf55d15027b1f6b780ec53fe21bdad10e49c516cc0582dc06c11463606';
  
  console.log('Buscando menciones y referencias en los relays...');
  console.log(`Relays: ${relays.join(', ')}`);
  
  const pool = new SimplePool();
  const oneHourAgo = Math.floor(Date.now() / 1000) - 3600;
  
  // Filtro 1: Menciones con tag 'p' (como debería ser)
  const filterByTag = {
    kinds: [1],
    '#p': [botPubkey],
    since: oneHourAgo
  };
  
  // Filtro 2: Búsqueda por texto (por si escribieron pibot en texto plano)
  const filterByText = {
    kinds: [1],
    search: 'pibot', // Algunos relays soportan búsqueda por palabra clave
    since: oneHourAgo
  };

  console.log('Querying tags...');
  const eventsByTag = await pool.querySync(relays, filterByTag);
  console.log(`Encontradas por tag 'p': ${eventsByTag.length} notas.`);
  for (const ev of eventsByTag) {
    console.log(`- Nota ID: ${ev.id}`);
    console.log(`  De: ${ev.pubkey}`);
    console.log(`  Created at: ${ev.created_at} (${new Date(ev.created_at * 1000).toISOString()})`);
    console.log(`  Contenido: "${ev.content}"`);
    console.log(`  Tags: ${JSON.stringify(ev.tags)}`);
  }

  console.log('\nQuerying search...');
  try {
    const eventsByText = await pool.querySync(relays, filterByText);
    console.log(`Encontradas por texto "pibot": ${eventsByText.length} notas.`);
    for (const ev of eventsByText) {
      console.log(`- Nota ID: ${ev.id}`);
      console.log(`  De: ${ev.pubkey}`);
      console.log(`  Contenido: "${ev.content}"`);
    }
  } catch (err: any) {
    console.log('La búsqueda por texto no está soportada por estos relays:', err.message);
  }

  pool.close(relays);
  process.exit(0);
}

main().catch(console.error);
