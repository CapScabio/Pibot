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

import { NWCClient } from '@getalby/sdk/nwc';

async function main() {
  const url = process.env.NWC_URL;
  if (!url) throw new Error('No NWC_URL');

  const client = new NWCClient({ nostrWalletConnectUrl: url });
  const paymentHash = 'e2a6fcf24c489f8b54f563b0c5e4d05bc6407327eaf23cdf59892adf4a68b6d7';

  console.log(`Consultando estado del hash de pago: ${paymentHash}...`);
  try {
    const res = await client.lookupInvoice({ payment_hash: paymentHash });
    console.log('RESULTADO:', JSON.stringify(res, null, 2));
  } catch (error: any) {
    console.error('ERROR:', error);
  } finally {
    await client.close();
    process.exit(0);
  }
}

main().catch(console.error);
