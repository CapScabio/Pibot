import fs from 'node:fs';
import path from 'node:path';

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

async function main() {
  const relays = [
    'wss://relay.damus.io',
    'wss://nos.lol',
    'wss://relay.primal.net',
    'wss://relay.nostr.band',
    'wss://purplepag.es'
  ];
  const botPubkey = 'c853ddaf55d15027b1f6b780ec53fe21bdad10e49c516cc0582dc06c11463606';

  console.log('Buscando TODAS las menciones a Pibot en relays en los últimos 30 días...');
  const pool = new SimplePool();
  const thirtyDaysAgo = Math.floor(Date.now() / 1000) - (30 * 24 * 3600);

  const filterByTag = {
    kinds: [1],
    '#p': [botPubkey],
    since: thirtyDaysAgo
  };

  const events = await pool.querySync(relays, filterByTag);
  console.log(`\nTotal notas encontradas con #p = ${botPubkey}: ${events.length}`);
  
  // Ordenar por fecha descendente
  events.sort((a, b) => b.created_at - a.created_at);

  for (const ev of events) {
    const dateStr = new Date(ev.created_at * 1000).toISOString();
    console.log(`\n--- [NOTA ID: ${ev.id}] ---`);
    console.log(`Fecha: ${dateStr} (hace ${Math.round((Date.now()/1000 - ev.created_at)/3600)} horas)`);
    console.log(`De: ${ev.pubkey}`);
    console.log(`Contenido: "${ev.content}"`);
  }

  pool.close(relays);
  process.exit(0);
}

main().catch(console.error);
