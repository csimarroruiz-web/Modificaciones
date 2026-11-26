import React, { useState } from 'react';
import { useApp, AppModule } from '../../context/AppContext';
import { Plus, Clock, Cloud, CheckCircle2, RefreshCw, LogIn, LogOut, Laptop } from 'lucide-react';

interface HeaderProps {
  onOpenQuickAction: (action: 'request' | 'project' | 'time') => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenQuickAction }) => {
  const {
    activeModule,
    setActiveModule,
    proyectos,
    currentUser,
    isCloudConnected,
    isSyncing,
    loginWithGoogle,
    logout,
    syncError,
    setIsSyncHelpOpen,
    isLiveHubConnected,
    activeConnectedDevices,
    triggerManualSync,
  } = useApp();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const hoverTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const menuContainerRef = React.useRef<HTMLDivElement>(null);

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsUserMenuOpen(true);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsUserMenuOpen(false);
    }, 280);
  };

  const handleToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsUserMenuOpen((prev) => !prev);
  };

  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const overdueCount = proyectos.filter(
    (p) => p.estado !== 'Finalizado' && p.estado !== 'Cancelado' && new Date(p.fechaFinalPrevista) < new Date()
  ).length;

  const navItems: { id: AppModule; label: string }[] = [
    { id: 'dashboard', label: 'Panel General' },
    { id: 'solicitudes', label: 'Solicitudes' },
    { id: 'proyectos', label: 'Proyectos' },
    { id: 'pruebas', label: 'Pruebas y Ensayos' },
    { id: 'horas', label: 'Control Horario' },
    { id: 'documentos', label: 'Documentación' },
    { id: 'equipo', label: 'Equipo' },
    { id: 'informes', label: 'Informes' },
  ];

  const handleLogin = async () => {
    try {
      setIsLoggingIn(true);
      await loginWithGoogle();
    } catch {
      // Handled in loginWithGoogle
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 lg:gap-8 h-16">
          {/* Zone 1: Single text wordmark */}
          <button
            onClick={() => setActiveModule('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 hover:text-amber-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <span className="w-8 h-8 rounded-lg bg-amber-700 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              D
            </span>
            <span>DESARROLLOS I+D+i</span>
          </button>

          {/* Zone 2: Navigation links */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 overflow-x-auto py-1">
            {navItems.map((item) => {
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveModule(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-amber-50 text-amber-900 border border-amber-200/80 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                  }`}
                >
                  {item.label}
                  {item.id === 'proyectos' && overdueCount > 0 && (
                    <span className="ml-1.5 text-[10px] text-rose-600 font-bold tabular-nums">
                      ({overdueCount}!)
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Multi-device sync badge + Primary actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Multi-computer Hub Sync status */}
            <div
              ref={menuContainerRef}
              className="relative"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            >
              <button
                onClick={handleToggleClick}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors shadow-2xs cursor-pointer ${
                  isLiveHubConnected || isCloudConnected
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100'
                    : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                }`}
                title="Pasa por encima o haz clic para ver la sincronización Multi-PC"
              >
                {isSyncing ? (
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                ) : isLiveHubConnected || isCloudConnected ? (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-amber-700" />
                )}
                <span className="hidden sm:inline font-semibold">
                  {isLiveHubConnected
                    ? `Multi-PC Activo (${activeConnectedDevices} ${activeConnectedDevices === 1 ? 'equipo' : 'equipos'})`
                    : 'Modo Local'}
                </span>
                <Laptop className="w-3.5 h-3.5 text-emerald-700 ml-0.5" />
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-3.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm">
                      <Laptop className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-xs font-bold text-slate-800">
                        Hub Multi-PC de Obrador
                      </p>
                      <p className="text-[11px] text-emerald-700 font-medium">
                        🟢 Conectado en directo ({activeConnectedDevices} {activeConnectedDevices === 1 ? 'equipo activo' : 'equipos activos'})
                      </p>
                    </div>
                  </div>

                  <div className="py-2.5 text-xs text-slate-600 space-y-2">
                    <div className="flex items-start gap-1.5 text-slate-700 leading-relaxed text-[11px]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>
                        Sincronización automática activa: cualquier proyecto, receta o registro de horas se replica en todos los ordenadores al instante.
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={async () => {
                          await triggerManualSync();
                        }}
                        disabled={isSyncing}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>{isSyncing ? 'Sincronizando...' : 'Actualizar ahora'}</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          setIsSyncHelpOpen(true);
                        }}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                        title="Opciones de copia de seguridad y exportación JSON"
                      >
                        <span>Opciones / Copia</span>
                      </button>
                    </div>

                    {currentUser && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 truncate max-w-[170px]">{currentUser.email}</span>
                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            logout();
                          }}
                          className="text-rose-600 hover:text-rose-800 font-medium flex items-center gap-1"
                        >
                          <LogOut className="w-3 h-3" />
                          <span>Salir</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => onOpenQuickAction('time')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              title="Registrar horas de trabajo rápido"
            >
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>Imputar Horas</span>
            </button>
            <button
              onClick={() => onOpenQuickAction('request')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-800 hover:bg-amber-900 rounded-lg shadow-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Nueva Solicitud</span>
            </button>
          </div>
        </div>

        {/* Sync notification banner if disconnected */}
        {!isCloudConnected && !isLiveHubConnected && (
          <div
            className={`border-t px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs ${
              syncError
                ? 'bg-rose-50/90 border-rose-200 text-rose-950'
                : 'bg-amber-50/90 border-amber-200/60 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 flex-1 min-w-[280px]">
              <Laptop className={`w-4 h-4 shrink-0 ${syncError ? 'text-rose-700' : 'text-amber-700'}`} />
              <div className="leading-snug">
                <span>
                  <strong>Modo Multidispositivo:</strong> Para sincronizar automáticamente datos entre el Ordenador A, Ordenador B y otros equipos, pulsa en Iniciar sesión.
                </span>
                {syncError && (
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    <span className="text-rose-700 font-semibold">{syncError}</span>
                    <button
                      type="button"
                      onClick={() => setIsSyncHelpOpen(true)}
                      className="underline font-bold text-amber-900 hover:text-amber-950 bg-amber-100/90 px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                    >
                      ¿Cómo autorizar este dominio o transferir datos?
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsSyncHelpOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
                title="Configuración de conexión entre ordenadores y transferencia por archivo"
              >
                <span>Ayuda Multi-PC</span>
              </button>
              <button
                onClick={handleLogin}
                disabled={isLoggingIn}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-amber-900 bg-amber-200/80 hover:bg-amber-200 rounded-md transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isLoggingIn ? 'Abriendo...' : 'Iniciar sesión'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile Navigation Bar */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto py-2 border-t border-slate-100 scrollbar-none">
          {navItems.map((item) => {
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveModule(item.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-amber-800 text-white font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
