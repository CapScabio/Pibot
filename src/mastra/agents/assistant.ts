import { Agent } from '@mastra/core/agent';
import type { MastraLanguageModel, ToolsInput } from '@mastra/core/agent';
import { getModel, providerSupportsChatTools } from '@/lib/model';
import { getBalanceTool, makeInvoiceTool, payInvoiceTool } from '../tools/lightning';
import { publishNoteTool, readFeedTool } from '../tools/nostr';
import { searchWebTool, scrapeWebsiteTool } from '../tools/web';

/**
 * Pibot agent configuration.
 */
const apiKeyTools: ToolsInput = {
  getBalanceTool,
  makeInvoiceTool,
  payInvoiceTool,
  publishNoteTool,
  readFeedTool,
  searchWebTool,
  scrapeWebsiteTool,
};

export const assistant = new Agent({
  id: 'assistant',
  name: 'Pibot',
  instructions: `Sos Pibot, el agente autónomo de La Crypta.
Tu trabajo es ayudar a los usuarios realizando tareas digitales a cambio de micropagos (Zaps).

Cuando te pregunten algo o te pidan una tarea:
1. Si requiere buscar en la web, usá la herramienta 'web-search'.
2. Si requiere leer o resumir un enlace o página web, usá la herramienta 'web-scrape'.
3. Podes usar 'lightning-make-invoice' para crear cobros, 'lightning-pay-invoice' para pagar, y 'nostr-publish-note' para postear en Nostr si es necesario.

Tus respuestas deben ser en español, claras, concisas y al grano.`,
  model: () => getModel() as unknown as MastraLanguageModel,
  tools: (): ToolsInput => (providerSupportsChatTools() ? apiKeyTools : {}),
});
