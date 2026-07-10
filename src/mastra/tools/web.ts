import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const searchWebTool = createTool({
  id: 'web-search',
  description: 'Buscar información en la web usando DuckDuckGo. Devuelve títulos, URLs y resúmenes.',
  inputSchema: z.object({
    query: z.string().describe('Término de búsqueda'),
  }),
  outputSchema: z.object({
    results: z.array(
      z.object({
        title: z.string(),
        url: z.string(),
        snippet: z.string(),
      })
    ),
  }),
  execute: async ({ query }) => {
    try {
      const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        }
      });
      if (!response.ok) {
        throw new Error(`DuckDuckGo returned status ${response.status}`);
      }
      const html = await response.text();
      const results = [];
      const blocks = html.split('web-result ');
      for (let i = 1; i < blocks.length && i <= 8; i++) {
        const block = blocks[i];
        const urlMatch = block.match(/href="([^"]+)"/);
        const titleMatch = block.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/);
        const snippetMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
        
        if (urlMatch && titleMatch) {
          let url = urlMatch[1];
          if (url.includes('uddg=')) {
            if (url.startsWith('//')) {
              url = 'https:' + url;
            }
            try {
              const u = new URL(url);
              const uddg = u.searchParams.get('uddg');
              if (uddg) {
                url = decodeURIComponent(uddg);
              }
            } catch (e) {}
          }
          const title = titleMatch[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim();
          const snippet = snippetMatch ? snippetMatch[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim() : '';
          results.push({ title, url, snippet });
        }
      }
      return { results };
    } catch (error: any) {
      console.error("Error in web search:", error);
      return { results: [] };
    }
  },
});

export const scrapeWebsiteTool = createTool({
  id: 'web-scrape',
  description: 'Obtener y limpiar el contenido de texto de una URL para que la IA lo procese.',
  inputSchema: z.object({
    url: z.string().url().describe('La URL de la página web a scrapear'),
  }),
  outputSchema: z.object({
    content: z.string(),
    title: z.string().optional(),
  }),
  execute: async ({ url }) => {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(10000), // 10s timeout
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const html = await response.text();
      
      // Extract title
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';
      
      // Clean HTML
      let cleanText = html
        .replace(/<script[\s\S]*?<\/script>/gi, '') // remove scripts
        .replace(/<style[\s\S]*?<\/style>/gi, '')   // remove styles
        .replace(/<[^>]+>/g, ' ')                   // remove other tags
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&#39;/gi, "'")
        .replace(/&quot;/gi, '"')
        .replace(/&#x27;/gi, "'")
        .replace(/\s+/g, ' ')                       // collapse whitespace
        .trim();
      
      // Limit size to avoid context overflow (first 8000 characters)
      if (cleanText.length > 8000) {
        cleanText = cleanText.substring(0, 8000) + '... [Contenido truncado]';
      }
      
      return { content: cleanText, title };
    } catch (error: any) {
      console.error("Error scraping website:", error);
      return { content: `Error al acceder al sitio web: ${error.message}` };
    }
  },
});
