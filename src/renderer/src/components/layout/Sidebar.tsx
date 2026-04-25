import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { clsx } from 'clsx'
import { useQueryClient } from '@tanstack/react-query'
import { useUIStore } from '../../store/ui.store'
import type { Collection, Tag, WatchedFolder } from '../../types'

const NAV_ITEMS = [
  { view: 'library' as const, label: 'Biblioteca', icon: '◉' },
  { view: 'favorites' as const, label: 'Favoritos', icon: '★' },
  { view: 'missing' as const, label: 'Arquivos ausentes', icon: '⚠' },
]

export function Sidebar() {
  const {
    currentView,
    currentViewId,
    setView,
    isImporting,
    setSelectedPdf,
    sidebarWidth,
  } = useUIStore()
  const queryClient = useQueryClient()

  const { data: tags = [] } = useQuery<Tag[]>({
    queryKey: ['tags'],
    queryFn: () => window.api.listTags(),
  })

  const { data: collections = [] } = useQuery<Collection[]>({
    queryKey: ['collections'],
    queryFn: () => window.api.listCollections(),
  })

  const { data: folders = [] } = useQuery<WatchedFolder[]>({
    queryKey: ['folders'],
    queryFn: () => window.api.listFolders(),
  })

  const folderTree = useMemo(() => buildFolderTree(folders), [folders])
  const [expandedNodeIds, setExpandedNodeIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    const allIds = collectNodeIds(folderTree)
    setExpandedNodeIds((prev) => {
      const next = new Set(prev)
      for (const id of allIds) next.add(id)
      return next
    })
  }, [folderTree])

  function toggleNode(nodeId: string) {
    setExpandedNodeIds((prev) => {
      const next = new Set(prev)
      if (next.has(nodeId)) next.delete(nodeId)
      else next.add(nodeId)
      return next
    })
  }

  async function handleUnsyncFolder(folderPath: string) {
    const accepted = window.confirm(
      `Dessincronizar esta pasta?\n\n${folderPath}\n\nOs PDFs importados desse caminho serão removidos do catálogo.`
    )
    if (!accepted) return

    try {
      const result = await window.api.unsyncFolder(folderPath)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['folders'] }),
        queryClient.invalidateQueries({ queryKey: ['pdfs'] }),
      ])
      await queryClient.refetchQueries({ queryKey: ['pdfs'], type: 'active' })
      setSelectedPdf(null)
      if (result && typeof result.removedPdfs === 'number') {
        window.alert(
          `Pasta dessincronizada.\n\nPastas removidas: ${result.removedFolders}\nPDFs removidos: ${result.removedPdfs}`
        )
      }
    } catch (error) {
      console.error('Falha ao dessincronizar pasta:', error)
      window.alert('Não foi possível dessincronizar esta pasta.')
    }
  }

  return (
    <aside
      className="flex flex-col shrink-0 bg-surface border-r border-border h-full overflow-hidden"
      style={{ width: `${sidebarWidth}px` }}
    >
      {/* App title */}
      <div className="px-4 py-4 border-b border-border">
        <h1 className="text-sm font-semibold text-primary tracking-wide">PDF Cataloger</h1>
        {isImporting && (
          <p className="text-xs text-accent mt-0.5 animate-pulse">Importando...</p>
        )}
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <nav className="px-2 py-3 overflow-y-auto">
          {/* Main navigation */}
          <Section label="Biblioteca">
            {NAV_ITEMS.map((item) => (
              <NavItem
                key={item.view}
                icon={item.icon}
                label={item.label}
                active={currentView === item.view}
                onClick={() => setView(item.view)}
              />
            ))}
          </Section>

          {/* Collections */}
          {collections.length > 0 && (
            <Section label="Coleções">
              {collections.map((c) => (
                <NavItem
                  key={c.id}
                  icon={c.icon || '📁'}
                  label={c.name}
                  active={currentView === 'collection' && currentViewId === c.id}
                  onClick={() => setView('collection', c.id)}
                />
              ))}
            </Section>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <Section label="Tags">
              {tags.map((t) => (
                <NavItem
                  key={t.id}
                  icon="●"
                  iconColor={t.color}
                  label={t.name}
                  active={currentView === 'tag' && currentViewId === t.id}
                  onClick={() => setView('tag', t.id)}
                />
              ))}
            </Section>
          )}
        </nav>

        {/* Imported folders tree */}
        <div className="px-2 pb-3 min-h-0 flex-1 flex flex-col">
          <Section label="Pastas importadas" className="mb-0 min-h-0 flex-1 flex flex-col">
            {folderTree.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted">Nenhuma pasta importada ainda.</p>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border/80 bg-base/40 py-1">
                <FolderTree
                  nodes={folderTree}
                  expandedNodeIds={expandedNodeIds}
                  onToggleNode={toggleNode}
                  onUnsyncFolder={handleUnsyncFolder}
                />
              </div>
            )}
          </Section>
        </div>
      </div>

      {/* Import button */}
      <div className="px-3 py-3 border-t border-border">
        <ImportButton
          onImported={async () => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['pdfs'] }),
              queryClient.invalidateQueries({ queryKey: ['folders'] }),
            ])
          }}
        />
      </div>
    </aside>
  )
}

function Section({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={clsx('mb-3', className)}>
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted px-2 mb-1">
        {label}
      </p>
      {children}
    </div>
  )
}

function NavItem({
  icon,
  iconColor,
  label,
  active,
  onClick,
}: {
  icon: string
  iconColor?: string
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm transition-colors text-left',
        active
          ? 'bg-accent/15 text-accent font-medium'
          : 'text-secondary hover:bg-raised hover:text-primary'
      )}
    >
      <span style={iconColor ? { color: iconColor } : undefined} className="text-xs shrink-0">
        {icon}
      </span>
      <span className="truncate">{label}</span>
    </button>
  )
}

function ImportButton({ onImported }: { onImported: () => Promise<void> }) {
  const { setImporting } = useUIStore()

  async function handleImport() {
    setImporting(true, 'Selecionando pasta...')
    try {
      const result = await window.api.importFolder()
      if (result) {
        await onImported()
        setImporting(false)
        console.log(`Importação concluída: ${result.added} adicionados, ${result.errors} erros`)
      }
    } finally {
      setImporting(false)
    }
  }

  return (
    <button
      onClick={handleImport}
      className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors"
    >
      <span>+</span> Importar pasta
    </button>
  )
}

interface FolderNode {
  id: string
  name: string
  relativePath: string
  imported: boolean
  folderPath: string | null
  children: FolderNode[]
}

interface MutableFolderNode {
  id: string
  name: string
  relativePath: string
  imported: boolean
  folderPath: string | null
  children: Map<string, MutableFolderNode>
}

function FolderTree({
  nodes,
  expandedNodeIds,
  onToggleNode,
  onUnsyncFolder,
  depth = 0,
}: {
  nodes: FolderNode[]
  expandedNodeIds: Set<string>
  onToggleNode: (nodeId: string) => void
  onUnsyncFolder: (folderPath: string) => Promise<void>
  depth?: number
}) {
  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <div key={node.id}>
          {(() => {
            const hasChildren = node.children.length > 0
            const expanded = expandedNodeIds.has(node.id)
            const folderPath = node.folderPath
            return (
              <>
                <div
                  className={clsx(
                    'w-full flex items-center gap-1 rounded-md pr-1.5',
                    node.imported ? 'text-primary bg-raised/50' : 'text-secondary hover:bg-raised/30'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => hasChildren && onToggleNode(node.id)}
                    className={clsx(
                      'flex-1 min-w-0 flex items-center gap-1.5 py-1 text-xs text-left rounded-md',
                      !hasChildren && 'cursor-default'
                    )}
                    style={{ paddingLeft: `${8 + depth * 12}px` }}
                    title={node.relativePath}
                  >
                    <span className="w-3 shrink-0 text-[10px] text-muted">
                      {hasChildren ? (expanded ? '▼' : '▶') : '•'}
                    </span>
                    <span className="shrink-0 text-[11px]">{depth === 0 ? '🖴' : '📁'}</span>
                    <span className="truncate">{node.name}</span>
                  </button>

                  {node.imported && folderPath && (
                    <button
                      type="button"
                      onClick={() => void onUnsyncFolder(folderPath)}
                      className="shrink-0 text-[10px] text-muted hover:text-danger transition-colors px-1 py-0.5 rounded hover:bg-danger/10"
                      title={`Dessincronizar ${folderPath}`}
                      aria-label={`Dessincronizar ${folderPath}`}
                    >
                      ✕
                    </button>
                  )}
                </div>

                {hasChildren && expanded && (
                  <FolderTree
                    nodes={node.children}
                    expandedNodeIds={expandedNodeIds}
                    onToggleNode={onToggleNode}
                    onUnsyncFolder={onUnsyncFolder}
                    depth={depth + 1}
                  />
                )}
              </>
            )
          })()}
        </div>
      ))}
    </div>
  )
}

function collectNodeIds(nodes: FolderNode[]): string[] {
  const ids: string[] = []
  for (const node of nodes) {
    ids.push(node.id)
    ids.push(...collectNodeIds(node.children))
  }
  return ids
}

function buildFolderTree(folders: WatchedFolder[]): FolderNode[] {
  const rootMap = new Map<string, MutableFolderNode>()

  for (const folder of folders) {
    const parts = splitPathRelativeToRoot(folder.folder_path)
    if (!parts.root) continue

    let currentRoot = rootMap.get(parts.root)
    if (!currentRoot) {
      currentRoot = {
        id: parts.root,
        name: parts.root,
        relativePath: parts.root,
        imported: false,
        folderPath: null,
        children: new Map(),
      }
      rootMap.set(parts.root, currentRoot)
    }

    let cursor = currentRoot
    let currentPath = parts.root

    for (const segment of parts.segments) {
      currentPath = currentPath.endsWith(parts.separator)
        ? `${currentPath}${segment}`
        : `${currentPath}${parts.separator}${segment}`
      let child = cursor.children.get(segment)
      if (!child) {
        child = {
          id: currentPath,
          name: segment,
          relativePath: currentPath,
          imported: false,
          folderPath: null,
          children: new Map(),
        }
        cursor.children.set(segment, child)
      }
      cursor = child
    }

    cursor.imported = true
    cursor.folderPath = folder.folder_path
  }

  return toImmutableNodes(rootMap)
}

function toImmutableNodes(nodeMap: Map<string, MutableFolderNode>): FolderNode[] {
  return Array.from(nodeMap.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((node) => ({
      id: node.id,
      name: node.name,
      relativePath: node.relativePath,
      imported: node.imported,
      folderPath: node.folderPath,
      children: toImmutableNodes(node.children),
    }))
}

function splitPathRelativeToRoot(
  inputPath: string
): { root: string; segments: string[]; separator: string } {
  const normalized = inputPath.trim()
  const windowsDriveMatch = normalized.match(/^([A-Za-z]:)[\\/](.*)$/)
  if (windowsDriveMatch) {
    const root = windowsDriveMatch[1]
    const remainder = windowsDriveMatch[2]
    const segments = remainder.split(/[\\/]+/).filter(Boolean)
    return { root, segments, separator: '\\' }
  }

  if (normalized.startsWith('\\\\')) {
    const uncParts = normalized.split(/[\\/]+/).filter(Boolean)
    const server = uncParts[0]
    const share = uncParts[1]
    if (!server || !share) {
      return { root: '\\\\', segments: [], separator: '\\' }
    }
    return {
      root: `\\\\${server}\\${share}`,
      segments: uncParts.slice(2),
      separator: '\\',
    }
  }

  if (normalized.startsWith('/')) {
    return { root: '/', segments: normalized.split('/').filter(Boolean), separator: '/' }
  }

  return { root: '.', segments: normalized.split(/[\\/]+/).filter(Boolean), separator: '/' }
}
