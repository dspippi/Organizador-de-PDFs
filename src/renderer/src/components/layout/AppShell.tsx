import { useEffect, useRef, useState } from 'react'
import { Sidebar } from './Sidebar'
import { SearchBar } from './SearchBar'
import { PdfGrid } from '../catalog/PdfGrid'
import { MetadataPanel } from '../metadata/MetadataPanel'
import { useUIStore } from '../../store/ui.store'

const SIDEBAR_MIN_WIDTH = 220
const SIDEBAR_MAX_WIDTH = 420
const SIDEBAR_HIDE_THRESHOLD = 170

export function AppShell() {
  const {
    selectedPdf,
    displayMode,
    setDisplayMode,
    sidebarCollapsed,
    setSidebarCollapsed,
    setSidebarWidth,
  } = useUIStore()
  const shellRef = useRef<HTMLDivElement>(null)
  const [isResizing, setIsResizing] = useState(false)

  useEffect(() => {
    if (!isResizing) return

    function handlePointerMove(event: PointerEvent) {
      const shellLeft = shellRef.current?.getBoundingClientRect().left ?? 0
      const nextWidth = event.clientX - shellLeft

      if (nextWidth < SIDEBAR_HIDE_THRESHOLD) {
        setSidebarCollapsed(true)
        return
      }

      setSidebarCollapsed(false)
      setSidebarWidth(Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, nextWidth)))
    }

    function handlePointerUp() {
      setIsResizing(false)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)

    return () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [isResizing, setSidebarCollapsed, setSidebarWidth])

  return (
    <div ref={shellRef} className="flex h-screen bg-base text-primary overflow-hidden">
      {!sidebarCollapsed && <Sidebar />}

      <SidebarResizeHandle
        collapsed={sidebarCollapsed}
        onPointerDown={() => setIsResizing(true)}
        onExpand={() => setSidebarCollapsed(false)}
      />

      <main className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center gap-3 px-4 py-2.5 border-b border-border shrink-0 bg-surface">
          <SearchBar />
          <div className="flex items-center rounded-md border border-border bg-raised p-0.5">
            <button
              type="button"
              onClick={() => setDisplayMode('grid')}
              className={`px-2.5 py-1 text-xs rounded ${displayMode === 'grid' ? 'bg-surface text-primary' : 'text-muted hover:text-primary'}`}
            >
              Grade
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('details')}
              className={`px-2.5 py-1 text-xs rounded ${displayMode === 'details' ? 'bg-surface text-primary' : 'text-muted hover:text-primary'}`}
            >
              Detalhes
            </button>
          </div>
        </header>

        <PdfGrid />
      </main>

      {displayMode === 'grid' && selectedPdf && <MetadataPanel />}
    </div>
  )
}

function SidebarResizeHandle({
  collapsed,
  onPointerDown,
  onExpand,
}: {
  collapsed: boolean
  onPointerDown: () => void
  onExpand: () => void
}) {
  if (collapsed) {
    return (
      <div className="relative w-3 shrink-0 border-r border-border bg-surface/70">
        <button
          type="button"
          onClick={onExpand}
          className="absolute left-0 top-1/2 -translate-y-1/2 flex h-16 w-3 items-center justify-center text-[10px] text-muted hover:text-primary"
          title="Mostrar barra lateral"
          aria-label="Mostrar barra lateral"
        >
          ▸
        </button>
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={onPointerDown}
          className="absolute inset-y-0 right-0 w-3 cursor-col-resize"
        />
      </div>
    )
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      onPointerDown={onPointerDown}
      className="relative w-2 shrink-0 cursor-col-resize bg-surface"
    >
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border" />
      <div className="absolute left-1/2 top-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-raised" />
    </div>
  )
}
