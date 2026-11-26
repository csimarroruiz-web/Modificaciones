import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_EMPLEADOS,
  INITIAL_SOLICITUDES,
  INITIAL_PROYECTOS,
  INITIAL_PRUEBAS,
  INITIAL_REGISTRO_HORAS,
  INITIAL_DOCUMENTOS,
  INITIAL_AUDITORIA,
} from './src/data/mockData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'db_store.json');

app.use(express.json({ limit: '50mb' }));

// Ensure data and uploads directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

interface DBState {
  proyectos: any[];
  solicitudes: any[];
  pruebas: any[];
  registrosHoras: any[];
  documentos: any[];
  empleados: any[];
  auditoria: any[];
  informesOcultos: number[];
  lastUpdated: number;
}

// Load or initialize DB state
function loadInitialState(): DBState {
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          proyectos: Array.isArray(parsed.proyectos) ? parsed.proyectos : INITIAL_PROYECTOS,
          solicitudes: Array.isArray(parsed.solicitudes) ? parsed.solicitudes : INITIAL_SOLICITUDES,
          pruebas: Array.isArray(parsed.pruebas) ? parsed.pruebas : INITIAL_PRUEBAS,
          registrosHoras: Array.isArray(parsed.registrosHoras) ? parsed.registrosHoras : INITIAL_REGISTRO_HORAS,
          documentos: Array.isArray(parsed.documentos) ? parsed.documentos : INITIAL_DOCUMENTOS,
          empleados: Array.isArray(parsed.empleados) ? parsed.empleados : INITIAL_EMPLEADOS,
          auditoria: Array.isArray(parsed.auditoria) ? parsed.auditoria : INITIAL_AUDITORIA,
          informesOcultos: Array.isArray(parsed.informesOcultos) ? parsed.informesOcultos : [],
          lastUpdated: parsed.lastUpdated || Date.now(),
        };
      }
    } catch (e) {
      console.warn('[Server] Error reading existing db_store.json, using defaults:', e);
    }
  }

  const initial: DBState = {
    proyectos: INITIAL_PROYECTOS,
    solicitudes: INITIAL_SOLICITUDES,
    pruebas: INITIAL_PRUEBAS,
    registrosHoras: INITIAL_REGISTRO_HORAS,
    documentos: INITIAL_DOCUMENTOS,
    empleados: INITIAL_EMPLEADOS,
    auditoria: INITIAL_AUDITORIA,
    informesOcultos: [],
    lastUpdated: Date.now(),
  };

  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Server] Could not write initial db_store.json:', err);
  }

  return initial;
}

let dbState: DBState = loadInitialState();

// Save state to disk asynchronously (debounced)
let saveTimeout: NodeJS.Timeout | null = null;
function persistState() {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), 'utf-8');
    } catch (err) {
      console.error('[Server] Error saving db_store.json:', err);
    }
  }, 300);
}

// Server-Sent Events (SSE) clients pool
const sseClients = new Set<Response>();

function broadcastSSE(event: { type: string; [key: string]: any }, excludeRes?: Response) {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of sseClients) {
    if (client !== excludeRes) {
      try {
        client.write(payload);
      } catch (err) {
        sseClients.delete(client);
      }
    }
  }
}

function broadcastClientCount() {
  broadcastSSE({
    type: 'CLIENTS_COUNT',
    count: sseClients.size,
    timestamp: Date.now(),
  });
}

// --------------------------------------------------------------------------
// API Endpoints for Simple Multi-PC Real-Time Synchronization
// --------------------------------------------------------------------------

// 1. Health check & status
app.get('/api/sync/status', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    connectedClients: sseClients.size,
    lastUpdated: dbState.lastUpdated,
    serverTime: Date.now(),
  });
});

// 2. Fetch full current data
app.get('/api/sync/data', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: dbState,
    connectedClients: sseClients.size,
  });
});

// 3. Update single entity (proyectos, solicitudes, etc.)
app.post('/api/sync/update', (req: Request, res: Response) => {
  const { entity, items, originClientId } = req.body;

  if (!entity || !Array.isArray(items)) {
    return res.status(400).json({ error: 'entity (string) and items (array) required' });
  }

  const validEntities = [
    'proyectos',
    'solicitudes',
    'pruebas',
    'registrosHoras',
    'documentos',
    'empleados',
    'auditoria',
    'informesOcultos',
  ];

  if (!validEntities.includes(entity)) {
    return res.status(400).json({ error: `Invalid entity name: ${entity}` });
  }

  // Update in-memory state
  (dbState as any)[entity] = items;
  dbState.lastUpdated = Date.now();
  persistState();

  // Broadcast to all other computers in the obrador/lab
  broadcastSSE({
    type: 'ENTITY_UPDATE',
    entity,
    items,
    originClientId,
    lastUpdated: dbState.lastUpdated,
  });

  return res.json({
    success: true,
    lastUpdated: dbState.lastUpdated,
    connectedClients: sseClients.size,
  });
});

// 4. Batch full update
app.post('/api/sync/batch', (req: Request, res: Response) => {
  const { fullState, originClientId } = req.body;

  if (!fullState || typeof fullState !== 'object') {
    return res.status(400).json({ error: 'fullState object required' });
  }

  const validEntities = [
    'proyectos',
    'solicitudes',
    'pruebas',
    'registrosHoras',
    'documentos',
    'empleados',
    'auditoria',
    'informesOcultos',
  ];

  for (const entity of validEntities) {
    if (Array.isArray(fullState[entity])) {
      (dbState as any)[entity] = fullState[entity];
    }
  }

  dbState.lastUpdated = Date.now();
  persistState();

  broadcastSSE({
    type: 'FULL_SYNC',
    data: dbState,
    originClientId,
    lastUpdated: dbState.lastUpdated,
  });

  return res.json({
    success: true,
    lastUpdated: dbState.lastUpdated,
    connectedClients: sseClients.size,
  });
});

// 5. SSE stream for real-time live push updates
app.get('/api/sync/events', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
  });

  res.write(': connected\n\n');
  sseClients.add(res);

  // Send current client count and snapshot
  res.write(`data: ${JSON.stringify({
    type: 'INIT',
    lastUpdated: dbState.lastUpdated,
    connectedClients: sseClients.size,
  })}\n\n`);

  broadcastClientCount();

  // Keep-alive ping every 15s to prevent cloud proxies from dropping idle connections
  const pingInterval = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      clearInterval(pingInterval);
      sseClients.delete(res);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(pingInterval);
    sseClients.delete(res);
    broadcastClientCount();
  });
});

// --------------------------------------------------------------------------
// API Endpoints for Real File Upload & Download (Trial Docs & Technical Files)
// --------------------------------------------------------------------------

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.csv': 'text/csv; charset=utf-8',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function formatFileSizeServer(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectFormatFromName(fileName: string, mimeType?: string): 'PDF' | 'Excel' | 'Word' | 'Imagen' | 'JSON' | 'Archivo' {
  const ext = path.extname(fileName).toLowerCase();
  const mime = (mimeType || '').toLowerCase();
  if (ext === '.pdf' || mime.includes('pdf')) return 'PDF';
  if (['.xls', '.xlsx', '.csv'].includes(ext) || mime.includes('spreadsheet') || mime.includes('excel') || mime.includes('csv')) return 'Excel';
  if (['.doc', '.docx', '.odt'].includes(ext) || mime.includes('word')) return 'Word';
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(ext) || mime.startsWith('image/')) return 'Imagen';
  if (ext === '.json' || mime.includes('json')) return 'JSON';
  return 'Archivo';
}

app.post('/api/files/upload', (req: Request, res: Response) => {
  try {
    const { fileName, mimeType, base64Data } = req.body || {};

    if (!fileName || typeof fileName !== 'string' || !base64Data || typeof base64Data !== 'string') {
      return res.status(400).json({ error: 'fileName and base64Data are required' });
    }

    const base64Clean = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(base64Clean, 'base64');

    const MAX_BYTES = 20 * 1024 * 1024; // 20 MB
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'El archivo está vacío.' });
    }
    if (buffer.length > MAX_BYTES) {
      return res.status(413).json({ error: 'El archivo supera el límite máximo de 20 MB.' });
    }

    const originalName = path.basename(fileName);
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const storedName = `${uniquePrefix}_${safeName}`;
    const destPath = path.resolve(UPLOADS_DIR, storedName);

    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid file path' });
    }

    fs.writeFileSync(destPath, buffer);

    return res.json({
      success: true,
      url: `/api/files/${encodeURIComponent(storedName)}`,
      storedName,
      originalName,
      sizeBytes: buffer.length,
      sizeLabel: formatFileSizeServer(buffer.length),
      formato: detectFormatFromName(originalName, mimeType),
    });
  } catch (err) {
    console.error('[Server] Error uploading file:', err);
    return res.status(500).json({ error: 'Error al guardar el archivo en el servidor.' });
  }
});

app.get('/api/files/:storedName', (req: Request, res: Response) => {
  try {
    const requestedName = path.basename(req.params.storedName || '');
    const filePath = path.resolve(UPLOADS_DIR, requestedName);

    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }

    const ext = path.extname(requestedName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
    const downloadFlag = req.query.download === '1';
    const displayName = typeof req.query.name === 'string' && req.query.name.trim()
      ? path.basename(req.query.name)
      : requestedName;

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${downloadFlag ? 'attachment' : 'inline'}; filename="${displayName.replace(/"/g, '')}"`
    );

    return res.sendFile(filePath);
  } catch (err) {
    console.error('[Server] Error serving file:', err);
    return res.status(500).json({ error: 'Error al leer el archivo' });
  }
});

// --------------------------------------------------------------------------
// Vite integration (dev & prod)
// --------------------------------------------------------------------------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Mount Vite middlewares in development
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: PORT,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    // Serve production static build
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Viena Capellanes I+D+i] Server running on http://0.0.0.0:${PORT}`);
    console.log(`[Viena Capellanes I+D+i] Multi-PC Sync Active: ready for connections.`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
