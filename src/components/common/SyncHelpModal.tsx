import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  Laptop,
  CheckCircle2,
  Download,
  Upload,
  RefreshCw,
  ShieldCheck,
  Radio,
  Zap,
} from 'lucide-react';

interface SyncHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SyncHelpModal: React.FC<SyncHelpModalProps> = ({ isOpen, onClose }) => {
  const {
    loginWithGoogle,
    syncError,
    currentUser,
    exportDatabase,
    importDatabase,
    isLiveHubConnected,
    activeConnectedDevices,
    triggerManualSync,
    isSyncing,
    lastLiveSyncTime,
  } = useApp();

  const [copiedDomain, setCopiedDomain] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : '';
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
  const firebaseProjectId = 'friendly-zucchini-6dpgw';
  const firebaseConsoleUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`;

  const handleCopy = async (text: string, isUrl = false) => {
    try {
      await navigator.clipboard.writeText(text);
      if (isUrl) {
        setCopiedShareUrl(true);
        setTimeout(() => setCopiedShareUrl(false), 2500);
      } else {
        setCopiedDomain(true);
        setTimeout(() => setCopiedDomain(false), 2500);
      }
    } catch {
      // Fallback
    }
  };

  const handleRetryLogin = async () => {
    setIsRetrying(true);
    try {
      await loginWithGoogle();
      if (!syncError) {
        onClose();
      }
    } finally {
      setIsRetrying(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const success = importDatabase(text);
        if (success) {
          setImportStatus('¡Datos importados con éxito! Los proyectos y registros ya están cargados.');
          setTimeout(() => {
            setImportStatus(null);
            onClose();
          }, 2000);
        } else {
          setImportStatus('Error: El archivo no tiene un formato válido.');
        }
      } catch (err: any) {
        setImportStatus(`Error al procesar archivo: ${err?.message || 'Error'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-900 to-amber-800 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-700/60 flex items-center justify-center border border-amber-600/50">
              <Laptop className="w-5 h-5 text-amber-200" />
            </div>
            <div>
              <h3 className="text-base font-bold">Sincronización Fácil entre Ordenadores</h3>
              <p className="text-xs text-amber-200">
                Hub Multi-PC en tiempo real para obradores y laboratorios de pastelería
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-amber-200 hover:text-white rounded-lg p-1.5 hover:bg-amber-700/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Opción 1: HUB MULTI-PC DIRECTO (La forma más sencilla, automática sin configurar nada) */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <Zap className="w-4 h-4 text-emerald-600" />
                <span>Forma más sencilla: Sincronización Automática en Directo (Activa)</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>{activeConnectedDevices} {activeConnectedDevices === 1 ? 'equipo conectado' : 'equipos conectados'}</span>
              </span>
            </div>

            <p className="text-xs text-emerald-950 leading-relaxed">
              <strong>¡Ya está activo!</strong> Cualquier ordenador (Ordenador A, Ordenador B, tablet o portátil) que abra el enlace de la aplicación se conecta automáticamente al mismo <strong>Hub central en tiempo real</strong>.
            </p>
            <ul className="text-xs text-emerald-900 space-y-1 list-disc pl-5">
              <li><strong>Sin cuentas de Google:</strong> No necesitas iniciar sesión ni recordar contraseñas.</li>
              <li><strong>Sin configurar dominios:</strong> No se requiere acceso a la consola de Firebase.</li>
              <li><strong>Instantáneo:</strong> Cuando creas o modificas un proyecto o ensayo en un PC, los demás lo reciben al instante en milisegundos.</li>
            </ul>

            <div className="bg-white/90 rounded-lg p-3 border border-emerald-200 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Enlace para abrir en los otros ordenadores:</span>
                <button
                  onClick={() => handleCopy(currentUrl, true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-100 hover:bg-emerald-200 px-2 py-1 rounded transition-colors cursor-pointer"
                >
                  {copiedShareUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>¡Enlace copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar enlace para el otro PC</span>
                    </>
                  )}
                </button>
              </div>
              <code className="block bg-slate-50 p-2 rounded border border-slate-200 text-slate-800 font-mono text-[11px] break-all select-all">
                {currentUrl}
              </code>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-emerald-800 font-medium">
                {lastLiveSyncTime
                  ? `Último intercambio de datos: ${lastLiveSyncTime.toLocaleTimeString()}`
                  : 'Listo para sincronizar'}
              </span>
              <button
                onClick={async () => {
                  await triggerManualSync();
                }}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-emerald-200/80 hover:bg-emerald-200 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Sincronizando...' : 'Comprobar actualización ahora'}</span>
              </button>
            </div>
          </div>

          {/* Opción 2: Copia de Seguridad Rápida por Archivo JSON */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Download className="w-4 h-4 text-amber-700" />
              <span>Respaldo y Transferencia Manual por Archivo (1 Clic)</span>
            </div>
            <p className="text-xs text-slate-600">
              Ideal para guardar copias de seguridad periódicas de todas las fórmulas, ensayos y proyectos o pasarlos por pendrive/email:
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={exportDatabase}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-700" />
                <span>Descargar copia de seguridad (.json)</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 text-amber-700" />
                <span>Restaurar copia (.json)</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            {importStatus && (
              <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 p-2 rounded-lg">
                {importStatus}
              </div>
            )}
          </div>

          {/* Opción 3: Vincular cuenta Google / Firebase (Avanzado / Opcional) */}
          <details className="border border-slate-200 rounded-xl p-3.5 bg-white text-xs text-slate-600">
            <summary className="font-semibold text-slate-700 cursor-pointer hover:text-amber-800 select-none flex items-center justify-between">
              <span>Configuración avanzada: Vincular cuenta de Google en Firebase (Opcional)</span>
              <span className="text-[11px] text-slate-400 font-normal">Ver detalles</span>
            </summary>
            <div className="mt-3 space-y-2 pt-2 border-t border-slate-100 text-slate-600">
              <p>
                Si deseas que la app esté vinculada adicionalmente a una cuenta de Google en la nube de Firebase, añade el dominio en la consola de Firebase:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-slate-100 px-2.5 py-1.5 rounded font-mono text-xs text-slate-800 border border-slate-200 break-all">
                  {currentDomain}
                </code>
                <button
                  onClick={() => handleCopy(currentDomain, false)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded transition-colors cursor-pointer shrink-0"
                >
                  {copiedDomain ? '¡Copiado!' : 'Copiar'}
                </button>
              </div>
              <div className="pt-1 flex items-center gap-3">
                <a
                  href={firebaseConsoleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-amber-800 hover:text-amber-950 font-semibold underline"
                >
                  <span>Abrir Firebase Console &gt; Dominios autorizados</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </details>
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Datos protegidos y sincronizados en local y en red</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
