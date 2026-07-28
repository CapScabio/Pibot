import { SimplePool } from 'nostr-tools/pool';

const relays = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'];
const botPubkey = 'c853ddaf55d15027b1f6b780ec53fe21bdad10e49c516cc0582dc06c11463606';
const pool = new SimplePool();

console.log('Testing daemon filter without since constraint...');

const filter = {
  kinds: [1],
  '#p': [botPubkey]
};

const sub = pool.subscribeMany(relays, filter, {
  onevent(event) {
    console.log(`[FOUND EVENT] ID: ${event.id} - Contenido: "${event.content}"`);
  },
  onclose() {
    console.log('Sub closed');
  }
});

setTimeout(() => {
  console.log('Test finished.');
  sub.close();
  pool.close(relays);
  process.exit(0);
}, 6000);
