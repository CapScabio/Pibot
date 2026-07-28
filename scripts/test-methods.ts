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

  console.log('1. Proband getBalance...');
  try {
    const res = await client.getBalance();
    console.log('Balance:', JSON.stringify(res));
  } catch (err: any) {
    console.error('Error getBalance:', err.message || err);
  }

  console.log('\n2. Probando listTransactions...');
  try {
    const res = await client.listTransactions({ limit: 5 });
    console.log('Transactions:', JSON.stringify(res, null, 2));
  } catch (err: any) {
    console.error('Error listTransactions:', err.message || err);
  }

  await client.close();
  process.exit(0);
}

main().catch(console.error);
