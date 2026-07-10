# Pibot 🤖⚡ (El Mandadero de La Crypta)

> **Pibot** es un agente de Inteligencia Artificial 100% autónomo que vive en **Nostr** y ejecuta tareas digitales (búsquedas web, resúmenes de enlaces, traducciones, etc.) a cambio de **Zaps** (micropagos en satoshis a través de la Lightning Network).

Desarrollado para el hackathon **AI AGENTS** de [La Crypta](https://lacrypta.dev) (track *Bots & Automation*), Pibot demuestra cómo combinar Modelos de Lenguaje (LLMs) con la economía de micropagos de Bitcoin y la red descentralizada Nostr sin fricción.

---

## 🚀 ¿Cómo funciona?

1. **Mención**: Un usuario menciona a Pibot en Nostr pidiéndole una tarea (ej. *"@pibot busca las cotizaciones del dólar MEP hoy en Argentina"*).
2. **Factura**: Pibot calcula el costo de la tarea (ej. 100 sats), genera una factura BOLT11 usando **NWC (Nostr Wallet Connect)** y le responde al usuario con la factura en un comentario.
3. **Zap / Pago**: El usuario paga la factura (zapa el post) desde cualquier wallet compatible con Lightning.
4. **Ejecución**: Pibot detecta el pago del zap instantáneamente, activa su workflow de **Mastra**, ejecuta la tarea utilizando sus herramientas (búsqueda web, raspado de páginas, etc.) y responde en el hilo con el resultado final.

---

## 🛠️ Stack Tecnológico

| Capa | Componente |
| --- | --- |
| **Framework** | Next.js (App Router) + React 19 + Tailwind 4 |
| **Agente & Workflows** | [Mastra](https://mastra.ai) (`@mastra/core`) |
| **Integración IA** | [Vercel AI SDK v6](https://ai-sdk.dev) |
| **Bitcoin / Lightning** | [`@getalby/sdk`](https://github.com/getAlby/js-sdk) (Nostr Wallet Connect / NIP-47) |
| **Red Social** | [`nostr-tools`](https://github.com/nbd-wtf/nostr-tools) (NIP-01, NIP-19) |

---

## 📦 Herramientas del Agente (Mastra Tools)

Pibot está equipado con herramientas para navegar e interactuar con el entorno digital:
*   **`web-search`**: Realiza búsquedas de información actualizada utilizando un scraper regex-based sobre DuckDuckGo HTML (libre de API keys y súper liviano).
*   **`web-scrape`**: Ingresa a cualquier enlace (URL), limpia el HTML eliminando scripts y estilos, extrae el texto puro y lo procesa con el LLM.
*   **`lightning-make-invoice`** & **`lightning-pay-invoice`**: Permite al agente emitir y pagar facturas Lightning autónomamente.
*   **`nostr-publish-note`**: Publica actualizaciones y respuestas directamente en Nostr.

---

## ⚙️ Configuración y Guía de Inicio

### Requisitos Previos
*   **Node.js 22.13+** (requerido por Mastra).
*   **pnpm** (para la gestión de paquetes).

### Paso 1: Clonar y Preparar el Entorno
```bash
git clone https://github.com/CapScabio/Pibot.git
cd Pibot
pnpm install
```

### Paso 2: Crear el archivo `.env`
Copia `.env.example` a `.env` y completa las siguientes variables de entorno:
```bash
# Proveedor de IA (ej: anthropic, openai o gateway)
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=tu_api_key_de_anthropic

# Conexión Lightning (NWC) de la Wallet del Bot (ej: Alby Hub, Coinos)
NWC_URL=nostr+walletconnect://<pubkey>?relay=wss://...&secret=<hex>

# Clave privada Nostr del bot (nsec)
NOSTR_NSEC=nsec1...

# Relays de Nostr a usar (separados por coma)
NOSTR_RELAYS=wss://relay.damus.io,wss://nos.lol,wss://relay.primal.net
```

### Paso 3: Generar claves para el Bot (Opcional)
Si querés crear una cuenta de Nostr nueva exclusiva para el bot, podés correr:
```bash
pnpm gen:keys
```
Copia el `NOSTR_NSEC` resultante y pegalo en tu archivo `.env`.

### Paso 4: Levantar el Daemon de Pibot
Para iniciar la escucha activa de menciones en Nostr y procesamiento de zaps, corre:
```bash
pnpm pibot
```
¡Listo! El bot estará conectado a los relays escuchando menciones y respondiendo facturas en tiempo real.

---

## 🏆 Hackathon Submission Notes
Este proyecto ha sido estructurado de forma modular:
- El daemon de consola (`scripts/pibot-daemon.ts`) maneja la suscripción en Nostr y el polling de Lightning.
- Las herramientas de búsqueda y lectura web se encuentran en `src/mastra/tools/web.ts`.
- La configuración del agente e instrucciones de comportamiento están en `src/mastra/agents/assistant.ts`.
