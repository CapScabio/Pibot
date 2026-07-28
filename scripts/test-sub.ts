import { SimplePool } from 'nostr-tools/pool';

const relays = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'];
const pool = new SimplePool();

console.log('Test subscription started. Listening to ANY kind 1 note on wss://relay.primal.net...');

const sub = pool.subscribeMany(relays, {
  kinds: [1],
  limit: 5
}, {
  onevent(event) {
    console.log(`[EVENT] De: ${event.pubkey} - Contenido: ${event.content.substring(0, 80)}`);
  },
  onclose() {
    console.log('Sub closed');
  }
});

// Wait 10 seconds and exit
setTimeout(() => {
  console.log('Test finished.');
  sub.close();
  pool.close(relays);
  process.exit(0);
}, 10000);
