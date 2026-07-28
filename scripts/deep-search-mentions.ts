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
    'wss://purplepag.es',
    'wss://nostr.wine',
    'wss://relay.snort.social',
    'wss://offchain.pub',
    'wss://relay.current.montreal',
    'wss://nostr.mom'
  ];
  const botPubkey = 'c853ddaf55d15027b1f6b780ec53fe21bdad10e49c516cc0582dc06c11463606';

  console.log('--- BUSCANDO EVENTOS RELACIONADOS A PIBOT EN 10 RELAYS ---');
  const pool = new SimplePool();
  const thirtyDaysAgo = Math.floor(Date.now() / 1000) - (30 * 24 * 3600);

  // 1. Kind 1 con #p tag
  const f1 = { kinds: [1], '#p': [botPubkey], since: thirtyDaysAgo };
  // 2. Kind 4 (Direct Messages NIP-04)
  const f2 = { kinds: [4], '#p': [botPubkey], since: thirtyDaysAgo };
  // 3. Kind 1059 (Encrypted Direct Messages NIP-17)
  const f3 = { kinds: [1059], '#p': [botPubkey], since: thirtyDaysAgo };
  // 4. Kind 1 search "pibot"
  const f4 = { kinds: [1], search: 'pibot', since: thirtyDaysAgo };

  console.log('Querying p-tags (kind 1)...');
  const ev1 = await pool.querySync(relays, f1);

  console.log('Querying DMs (kind 4)...');
  const ev2 = await pool.querySync(relays, f2);

  console.log('Querying NIP-17 DMs (kind 1059)...');
  const ev3 = await pool.querySync(relays, f3);

  let ev4: any[] = [];
  try {
    console.log('Querying text search "pibot"...');
    ev4 = await pool.querySync(relays, f4);
  } catch (err: any) {
    console.log('Text search notice:', err.message);
  }

  const allMap = new Map();
  for (const e of [...ev1, ...ev2, ...ev3, ...ev4]) {
    allMap.set(e.id, e);
  }

  const allEvents = Array.from(allMap.values()).sort((a, b) => b.created_at - a.created_at);

  console.log(`\n========================================`);
  console.log(`TOTAL EVENTOS ÚNICOS ENCONTRADOS: ${allEvents.length}`);
  console.log(`========================================\n`);

  for (const ev of allEvents) {
    const dateStr = new Date(ev.created_at * 1000).toISOString();
    console.log(`[ID: ${ev.id}] (Kind ${ev.kind})`);
    console.log(`Fecha: ${dateStr}`);
    console.log(`De: ${ev.pubkey}`);
    console.log(`Contenido: "${ev.content}"`);
    console.log(`Tags: ${JSON.stringify(ev.tags)}`);
    console.log(`----------------------------------------`);
  }

  pool.close(relays);
  process.exit(0);
}

main().catch(console.error);
