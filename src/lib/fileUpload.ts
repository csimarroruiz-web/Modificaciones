import { Documento } from '../types';

export interface UploadedFileResponse {
  url: string;
  originalName: string;
  sizeBytes: number;
  sizeLabel: string;
  formato: 'PDF' | 'Excel' | 'Word' | 'Imagen' | 'JSON' | 'Archivo';
}

export function mapToDocumentFormat(
  formato: UploadedFileResponse['formato']
): Documento['formato'] {
  if (formato === 'Archivo') return 'PDF';
  return formato;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadFileToServer(file: File): Promise<UploadedFileResponse> {
  const MAX_BYTES = 20 * 1024 * 1024;
  if (file.size === 0) {
    throw new Error(`El archivo "${file.name}" está vacío.`);
  }
  if (file.size > MAX_BYTES) {
    throw new Error(`El archivo "${file.name}" supera el límite de 20 MB.`);
  }

  const dataUrl = await readFileAsDataUrl(file);
  const res = await fetch('/api/files/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type,
      base64Data: dataUrl,
    }),
  });

  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || 'Error al subir el archivo al servidor.');
  }

  return {
    url: json.url,
    originalName: json.originalName,
    sizeBytes: json.sizeBytes,
    sizeLabel: json.sizeLabel,
    formato: json.formato,
  };
}

export function triggerFileDownload(url: string, fileName: string) {
  const separator = url.includes('?') ? '&' : '?';
  const downloadUrl = `${url}${separator}download=1&name=${encodeURIComponent(fileName)}`;
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
