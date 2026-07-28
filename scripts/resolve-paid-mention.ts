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
import { finalizeEvent } from 'nostr-tools/pure';
import { getSecretKeyFromEnv, getRelays } from '../lib/nostr';
import { assistant } from '../src/mastra/agents/assistant';

async function main() {
  const sk = getSecretKeyFromEnv();
  const relays = getRelays();
  
  const targetEventId = 'b25665d58aa3d685282a12337bff35cfeb63a6e74f765bb680aa071e9415ef82';
  const targetPubkey = '1e0746dbd6c2a06aa0399505e0830d2ee6f10f26c0831361156511709a183cba';
  const prompt = 'que es la crypta (de Argentina), cual es su historia y quien la fundo?';

  console.log(`Resolviendo manualmente el pedido pagado para nota: ${targetEventId}`);
  const pool = new SimplePool();

  try {
    // 1. Notificar recibo del pago
    console.log('Publicando notificación de pago recibido...');
    const processingEvent = finalizeEvent({
      kind: 1,
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['e', targetEventId, relays[0] || '', 'reply'],
        ['p', targetPubkey]
      ],
      content: `⚡ ¡Pago recibido, compañero! Ya estoy trabajando en tu respuesta, dame unos segundos... 🦾🤖`
    }, sk);
    await Promise.allSettled(pool.publish(relays, processingEvent));
    console.log('Notificación publicada.');

    // 2. Generar respuesta con Mastra y Gemini
    console.log('Generando respuesta del agente...');
    const result = await assistant.generate(prompt);
    const answer = result.text;
    console.log('Respuesta generada:', answer.substring(0, 100) + '...');

    // 3. Publicar respuesta final
    console.log('Publicando respuesta final...');
    const finalEvent = finalizeEvent({
      kind: 1,
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['e', targetEventId, relays[0] || '', 'reply'],
        ['p', targetPubkey]
      ],
      content: `🤖 Respuesta de Pibot:\n\n${answer}`
    }, sk);
    await Promise.allSettled(pool.publish(relays, finalEvent));
    console.log('✅ Fielmente respondido en Nostr!');
  } catch (error) {
    console.error('Error al resolver mención:', error);
  } finally {
    pool.close(relays);
    process.exit(0);
  }
}

main().catch(console.error);
