import fs from 'node:fs';
import path from 'node:path';

// Cargar variables de entorno desde .env manualmente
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
import { finalizeEvent } from 'nostr-tools/pure';
import { getSecretKeyFromEnv, getRelays } from '../lib/nostr';

async function main() {
  const sk = getSecretKeyFromEnv();
  const relays = getRelays();

  console.log('Estableciendo metadatos de perfil (Kind 0) para Pibot...');
  
  // Estructura del evento de metadatos (Kind 0) según el protocolo Nostr
  const profileMetadata = {
    name: 'pibot',
    display_name: 'Pibot 🤖⚡',
    about: '🤖 Creado por el @capscabio. Realizo búsquedas web, resúmenes de links y traducciones a cambio de zaps. Salud y libertad ⚡🍻',
    picture: 'https://files.catbox.moe/3fo25w.png', // Avatar de robot pirata
    banner: 'https://files.catbox.moe/snuvke.png',  // Banner de robot pirata con laptop
    lud16: 'ancientdream586@getalby.com', // Enlazado a tu billetera para mostrar el rayo de zaps
  };

  const event = finalizeEvent({
    kind: 0,
    created_at: Math.floor(Date.now() / 1000),
    tags: [],
    content: JSON.stringify(profileMetadata),
  }, sk);

  const pool = new SimplePool();
  console.log(`Publicando metadatos en relays: ${relays.join(', ')}...`);
  
  try {
    const results = await Promise.allSettled(pool.publish(relays, event));
    const accepted = results.filter((r) => r.status === 'fulfilled').length;
    console.log(`\n✅ ¡Metadatos publicados con éxito!`);
    console.log(`Aceptado por: ${accepted} de ${relays.length} relays.`);
    console.log('Ahora los clientes de Nostr indexarán el perfil. Podrás buscar y etiquetar al bot como "@pibot".');
  } catch (error) {
    console.error('Error al publicar metadatos:', error);
  } finally {
    pool.close(relays);
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('Error fatal:', err);
  process.exit(1);
});
