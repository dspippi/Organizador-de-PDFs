import { create } from 'zustand'
import type { Pdf } from '../types'

type View = 'library' | 'favorites' | 'collection' | 'tag' | 'missing'
type DisplayMode = 'grid' | 'details'
const DEFAULT_SIDEBAR_WIDTH = 256

interface UIState {
  // Navigation
  currentView: View
  currentViewId: number | null  // collectionId or tagId when relevant
  setView: (view: View, id?: number) => void
  displayMode: DisplayMode
  setDisplayMode: (mode: DisplayMode) => void

  // Selected PDF (shown in details panel)
  selectedPdf: Pdf | null
  setSelectedPdf: (pdf: Pdf | null) => void

  // Preview PDF (full-screen preview)
  previewPdf: Pdf | null
  setPreviewPdf: (pdf: Pdf | null) => void

  // Search query
  searchQuery: string
  setSearchQuery: (q: string) => void

  // Command palette
  commandPaletteOpen: boolean
  setCommandPaletteOpen: (open: boolean) => void

  // Sidebar
  sidebarCollapsed: boolean
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  sidebarWidth: number
  setSidebarWidth: (width: number) => void

  // Import state
  isImporting: boolean
  importProgress: string | null
  setImporting: (importing: boolean, progress?: string) => void
}

export const useUIStore = create<UIState>((set) => ({
  currentView: 'library',
  currentViewId: null,
  setView: (view, id) => set({ currentView: view, currentViewId: id ?? null, selectedPdf: null }),
  displayMode: 'grid',
  setDisplayMode: (mode) => set({ displayMode: mode, selectedPdf: mode === 'details' ? null : null }),

  selectedPdf: null,
  setSelectedPdf: (pdf) => set({ selectedPdf: pdf }),

  previewPdf: null,
  setPreviewPdf: (pdf) => set({ previewPdf: pdf }),

  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),

  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  sidebarWidth: DEFAULT_SIDEBAR_WIDTH,
  setSidebarWidth: (width) => set({ sidebarWidth: Math.max(220, Math.min(420, width)) }),

  isImporting: false,
  importProgress: null,
  setImporting: (importing, progress) =>
    set({ isImporting: importing, importProgress: progress ?? null }),
}))
