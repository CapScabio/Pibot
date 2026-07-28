import fs from 'node:fs';
import path from 'node:path';

// Cargar variables de entorno desde .env manualmente para scripts de consola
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
import { getPublicKey, finalizeEvent } from 'nostr-tools/pure';
import * as nip19 from 'nostr-tools/nip19';
import * as nip04 from 'nostr-tools/nip04';
import { getSecretKeyFromEnv, getRelays } from '../lib/nostr';
import { makeInvoice, isInvoicePaid } from '../lib/lightning';
import { assistant } from '../src/mastra/agents/assistant';
import { generateText } from 'ai';
import { getModel } from '../lib/model';

export async function calculateDynamicFee(prompt: string): Promise<number> {
  try {
    const model = getModel();
    const systemPrompt = `Sos un cotizador de tareas para un bot de Nostr.
Analizá el pedido del usuario y clasificá su complejidad de 1 a 5 para determinar el precio en satoshis:
- Nivel 1 (Charlas básicas, saludos, preguntas extremadamente simples): 100 sats.
- Nivel 2 (Preguntas de conocimiento general simple sin búsqueda web): 300 sats.
- Nivel 3 (Requiere traducción de textos cortos o búsquedas web muy simples): 700 sats.
- Nivel 4 (Requiere búsquedas web complejas o resumir un enlace/artículo): 1500 sats.
- Nivel 5 (Tareas complejas, análisis profundos, desarrollo de código o múltiples pasos): 5000 sats.

Respondé ÚNICAMENTE con el número entero de satoshis recomendado (por ejemplo: "300" o "1500"). No agregues ninguna otra palabra, formato ni aclaración.`;

    const { text } = await generateText({
      model,
      system: systemPrompt,
      prompt: `Pedido del usuario: "${prompt}"`,
      temperature: 0.1,
    });

    const parsed = parseInt(text.trim(), 10);
    if (!isNaN(parsed) && parsed >= 100 && parsed <= 10000) {
      return parsed;
    }
    return 300; // Fallback
  } catch (error) {
    console.error('[PIBOT] Error al calcular tarifa dinámica:', error);
    return 100; // Fallback
  }
}

async function sendReplyEvent(
  sk: Uint8Array,
  incomingEvent: any,
  content: string,
  pool: SimplePool,
  relays: string[]
) {
  let eventToPublish;
  if (incomingEvent.kind === 4) {
    // Direct Message Encriptado (NIP-04)
    const encryptedContent = await nip04.encrypt(sk, incomingEvent.pubkey, content);
    eventToPublish = finalizeEvent({
      kind: 4,
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['p', incomingEvent.pubkey],
        ['e', incomingEvent.id]
      ],
      content: encryptedContent,
    }, sk);
  } else {
    // Mención Pública (Kind 1)
    eventToPublish = finalizeEvent({
      kind: 1,
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['e', incomingEvent.id, relays[0] || '', 'reply'],
        ['p', incomingEvent.pubkey],
        ['client', 'Pibot Daemon']
      ],
      content,
    }, sk);
  }

  await Promise.allSettled(pool.publish(relays, eventToPublish));
  return eventToPublish;
}

async function handleMention(event: any, sk: Uint8Array, botPubkey: string, pool: SimplePool, relays: string[]) {
  let rawContent = event.content;
  if (event.kind === 4) {
    try {
      rawContent = await nip04.decrypt(sk, event.pubkey, event.content);
    } catch (err: any) {
      console.error(`[PIBOT] Error desencryptando mensaje directo (Kind 4) de ${event.pubkey}:`, err.message || err);
      return;
    }
  }

  const botNpub = nip19.npubEncode(botPubkey);
  // Eliminar menciones al bot (npub, nprofile, pubkey, @pibot) del contenido para obtener el prompt limpio
  const botMentionRegex = new RegExp(`(nostr:)?(nprofile1|npub1)[a-z0-9]+|@?${botPubkey}|@?pibot|@?assistant`, 'gi');
  let prompt = rawContent.replace(botMentionRegex, '').replace(/\s+/g, ' ').trim();

  if (!prompt) {
    console.log(`[PIBOT] Mención vacía (Kind ${event.kind}) de ${nip19.npubEncode(event.pubkey)}, ignorando.`);
    return;
  }

  // Verificar en los relays si ya respondimos a este evento anteriormente
  try {
    const replyFilter = {
      kinds: [1, 4],
      authors: [botPubkey],
      '#e': [event.id]
    };
    const existingReplies = await pool.querySync(relays, replyFilter);
    if (existingReplies.length > 0) {
      console.log(`[PIBOT] El evento ${event.id} (Kind ${event.kind}) ya fue respondido anteriormente. Ignorando.`);
      return;
    }
  } catch (err: any) {
    console.error('[PIBOT] Error al verificar respuestas existentes en relays:', err.message || err);
  }

  console.log(`\n[PIBOT] 📬 Nueva mención/DM recibida (Kind ${event.kind}) de ${nip19.npubEncode(event.pubkey)}`);
  console.log(`[PIBOT] Tarea solicitada: "${prompt}"`);

  console.log(`[PIBOT] Calculando tarifa dinámica...`);
  const feeSats = await calculateDynamicFee(prompt);
  console.log(`[PIBOT] Tarifa calculada: ${feeSats} sats. Creando factura Lightning...`);

  let invoice;
  try {
    invoice = await makeInvoice(feeSats, `Pibot: ${prompt.substring(0, 30)}`);
    console.log(`[PIBOT] Factura generada: ${invoice.bolt11}`);
  } catch (err: any) {
    console.error(`[PIBOT] Error al crear la factura (¿NWC_URL configurado?):`, err.message);
    return;
  }

  const contentReply = `¡Hola! Recibí tu pedido para: "${prompt}"

Para comenzar a trabajar, por favor realizá un Zap/Pago de ${feeSats} sats.

Factura Lightning:
${invoice.bolt11}`;

  console.log('[PIBOT] Enviando factura en Nostr...');
  const replyEvent = await sendReplyEvent(sk, event, contentReply, pool, relays);
  console.log(`[PIBOT] Respuesta publicada (ID: ${replyEvent.id})`);

  // Esperar el pago
  console.log(`[PIBOT] Monitoreando pago para hash: ${invoice.paymentHash}...`);
  let isPaid = false;
  const timeoutMs = 10 * 60 * 1000; // 10 minutos
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    isPaid = await isInvoicePaid(invoice.paymentHash);
    if (isPaid) {
      break;
    }
  }

  if (!isPaid) {
    console.log(`[PIBOT] Expiró el tiempo de espera del pago para hash: ${invoice.paymentHash}`);
    await sendReplyEvent(
      sk,
      event,
      `⚠️ Expiró el tiempo de espera de 10 minutos para el pago de ${feeSats} sats. Si aún querés realizar la tarea, por favor enviá el pedido de nuevo.`,
      pool,
      relays
    );
    return;
  }

  console.log(`[PIBOT] ✅ ¡Pago verificado exitosamente!`);

  // Publicar confirmación de pago
  await sendReplyEvent(
    sk,
    event,
    `⚡ ¡Pago recibido, compañero! Ya estoy trabajando en tu respuesta, dame unos segundos... 🦾🤖`,
    pool,
    relays
  );

  // Ejecutar el Agente Pibot
  try {
    console.log(`[PIBOT] Generando respuesta con Mastra...`);
    const result = await assistant.generate(prompt);
    const answer = result.text;
    console.log(`[PIBOT] Respuesta generada con éxito.`);

    // Publicar respuesta final
    await sendReplyEvent(sk, event, `🤖 Respuesta de Pibot:\n\n${answer}`, pool, relays);
    console.log(`[PIBOT] Respuesta final publicada en Nostr!`);
  } catch (error: any) {
    console.error(`[PIBOT] Error al procesar con Mastra:`, error);
    await sendReplyEvent(
      sk,
      event,
      `❌ Ocurrió un error al procesar tu solicitud con el modelo: ${error.message}`,
      pool,
      relays
    );
  }
}

async function main() {
  const sk = getSecretKeyFromEnv();
  const botPubkey = getPublicKey(sk);
  const botNpub = nip19.npubEncode(botPubkey);
  const relays = getRelays();

  console.log(`========================================`);
  console.log(`🤖 PIBOT DAEMON - LA CRYPTA HACKATHON`);
  console.log(`========================================`);
  console.log(`👉 Npub:   ${botNpub}`);
  console.log(`👉 Pubkey: ${botPubkey}`);
  console.log(`👉 Relays: ${relays.join(', ')}`);
  console.log(`----------------------------------------`);
  console.log(`Escuchando menciones públicas (Kind 1) y DMs (Kind 4)...`);

  const pool = new SimplePool();
  const processedMentions = new Set<string>();

  // Iniciar la búsqueda 24 horas en el pasado para procesar menciones acumuladas mientras estuvo apagado
  let lastCheckedTime = Math.floor(Date.now() / 1000) - (24 * 3600);

  console.log(`[PIBOT] Iniciando ciclo de consulta cada 10 segundos...`);

  // Mantener el script corriendo
  let isRunning = true;
  process.on('SIGINT', () => {
    console.log('\n[PIBOT] Apagando daemon...');
    isRunning = false;
    pool.close(relays);
    process.exit(0);
  });

  while (isRunning) {
    try {
      const filter = {
        kinds: [1, 4],
        '#p': [botPubkey],
        since: lastCheckedTime,
      };

      const events = await pool.querySync(relays, filter);
      for (const event of events) {
        if (processedMentions.has(event.id)) continue;
        processedMentions.add(event.id);

        console.log(`[PIBOT] 📥 Evento detectado (Kind ${event.kind}, ID: ${event.id})`);
        handleMention(event, sk, botPubkey, pool, relays).catch((err) => {
          console.error('[PIBOT] Error en handleMention:', err);
        });
      }

      // Actualizar timestamp restando un margen de 10 segundos
      lastCheckedTime = Math.floor(Date.now() / 1000) - 10;
    } catch (err: any) {
      console.error('[PIBOT] Error en consulta de relays:', err.message || err);
    }

    // Esperar 10 segundos antes de la siguiente consulta
    await new Promise((resolve) => setTimeout(resolve, 10000));
  }
}

main().catch((err) => {
  console.error('❌ Error fatal en main:', err);
  process.exit(1);
});
