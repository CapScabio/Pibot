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

import * as nip04 from 'nostr-tools/nip04';
import { getSecretKeyFromEnv } from '../lib/nostr';

async function main() {
  const sk = getSecretKeyFromEnv();
  const senderPubkey = 'c816b6fde516c9ad5ff55b372b7fbbe9000e98c93fccbd4f5556350985e8b646';
  const encryptedContent = '26R5aUd3ZOou1J0YvSlN6bjTct1AY3+2+o+zhxkL87ItCYp1DFCwaJo4wk80votH+vFW+tUt05F5N/JNUqQcc9k2f9FQwIkdQrQw00MXWV+R5ZmHoJlFT4DxEMwUdIGlNgkrKw6vbxe06TMXYsTlZRhpaV29kX2KmhtKUPDZkf39z2/XK3cgHDlwBJwZY0YQQU/EZWLea3fO2Wz2fsIPcoiVMqkx/JGsth8iZNofjLrZcHIMLpQx/A417WtBJLR8yMkbwxtnmpVDWD6Vb93dhO7bS/JkPgm4Sh0GnjYe+C2LszatX8Qgipy0tbs9ABPbVkBwyoWqf4Mjnnprof+gXS2+ffvb/dNul1nZ7Kp9AnOK0gc+GOgdl7TwQodPVG8UY1lBElbNJ0D4722V9ZoL5NWCb3gdxNCUGmBb16PDIdUqqdLNJNr5tIEtr/jA+TN0RvWxGbRezSUGH3Zp1sYF7ZVmqaeHoGB767R+Dy1x2YSAcnn8wN01otsyh5u3qVJCBOKHLZeHP3nfiMtS6zMY/JcRMChKdKUhG2NriJhv9RCEqeThvg2TnamUKPKn7Trt8RAs8Hzl/ZCXHeCdwX8AMzmq/RrWA1UpibqTIewYTAWuFs32Si3VAYBjFYiUHF0AKIabrfnccCpoFh0+D3epL5MCPmybyPiBTLb0MEJyh1AH5k4MJuknL71aHVX9HLmjLd0EHa5rmBNjY/7LtZUkqPpA18PPhw34DUcro+nrk+BGoswrbs+Hzhok6ZcFviWhfFHaApqGcHE9Xim7Dkno+La+VW0Q9T4TINCyTEnXCpwpYpSHDAYAjJedjkgVcz3g?iv=SwE0taeAXPDfaKIXV6Ztdw==';

  try {
    const decrypted = await nip04.decrypt(sk, senderPubkey, encryptedContent);
    console.log('DECRYPTED DM CONTENT:', decrypted);
  } catch (err: any) {
    console.error('DECRYPT ERROR:', err);
  }
}

main().catch(console.error);
