# PDF Cataloger

Aplicativo desktop para catalogar, organizar e pesquisar coleções locais de arquivos PDF — sem nuvem, sem assinatura, sem dependências externas.

---

## Sumário

- [Visão Geral](#visão-geral)
- [Stack Tecnológica](#stack-tecnológica)
- [Arquitetura](#arquitetura)
- [Estrutura de Pastas](#estrutura-de-pastas)
- [Banco de Dados](#banco-de-dados)
- [Canais IPC](#canais-ipc)
- [Funcionalidades](#funcionalidades)
- [Componentes de UI](#componentes-de-ui)
- [Gerenciamento de Estado](#gerenciamento-de-estado)
- [Serviços do Processo Principal](#serviços-do-processo-principal)
- [Instalação e Desenvolvimento](#instalação-e-desenvolvimento)
- [Build e Distribuição](#build-e-distribuição)
- [Roadmap](#roadmap)

---

## Visão Geral

PDF Cataloger é um aplicativo de desktop construído com **Electron + React + TypeScript** que permite gerenciar grandes coleções de arquivos PDF localmente. O foco é velocidade, privacidade e organização rica — metadados editáveis, tags com cores, coleções hierárquicas e pesquisa de texto completo, tudo armazenado em um banco SQLite embutido.

**Características principais:**

- Importação de pastas inteiras de PDFs com extração automática de metadados
- Pesquisa full-text (FTS5) sobre título, autor, assunto, palavras-chave e notas
- Edição de metadados que salva diretamente no arquivo PDF (não apenas no banco)
- Sistema de tags com cores e coleções com ícones e hierarquia
- Visualização em grade (thumbnails) e modo tabela com edição inline
- Rastreamento de favoritos e arquivos faltantes
- Cache de thumbnails com renderização lazy e limite de concorrência
- 100% local — sem conta, sem internet, sem telemetria

**Versão:** 0.1.0 — Beta inicial  
**Plataforma:** Windows (macOS e Linux possíveis com ajustes de build)

---

## Stack Tecnológica

| Camada | Tecnologia | Versão | Papel |
|---|---|---|---|
| Desktop framework | Electron | 31.6 | Shell nativo, janelas, menus |
| UI | React | 18.3 | Interface reativa |
| Linguagem | TypeScript | 5.x | Tipagem em todo o projeto |
| Estilização | Tailwind CSS | 3.x | Utilitários, tema dark customizado |
| Estado global | Zustand | — | UI state (view ativa, PDF selecionado) |
| Async / cache | TanStack React Query | — | Cache de queries IPC com invalidação |
| Banco de dados | better-sqlite3 | — | SQLite síncrono no processo main |
| Bundler | electron-vite | — | Vite para main, preload e renderer |
| Extração PDF | pdf-lib | — | Leitura e escrita de metadados |
| Renderização PDF | pdfjs-dist | — | Thumbnails da primeira página |
| File watching | chokidar | — | Monitoramento de pastas (integração pendente) |

---

## Arquitetura

O aplicativo segue a arquitetura padrão do Electron com três processos isolados:

```
┌─────────────────────────────────────────────────────────────────┐
│  Renderer Process (Chromium)                                    │
│  React 18 + Tailwind + Zustand + React Query                   │
│  PdfGrid · Sidebar · MetadataPanel · SearchBar                 │
└────────────────────────┬────────────────────────────────────────┘
                         │  contextBridge (IPC)
┌────────────────────────▼────────────────────────────────────────┐
│  Preload Script (isolated world)                                │
│  Expõe window.api com todos os canais IPC tipados              │
└────────────────────────┬────────────────────────────────────────┘
                         │  ipcMain.handle / ipcRenderer.invoke
┌────────────────────────▼────────────────────────────────────────┐
│  Main Process (Node.js)                                         │
│  IPC Handlers · Scanner · MetadataService · ThumbnailCache     │
│  better-sqlite3 (SQLite WAL) · pdf-lib · pdfjs-dist            │
└─────────────────────────────────────────────────────────────────┘
```

**Princípios de design:**

- O renderer **nunca** acessa o sistema de arquivos ou banco diretamente — tudo via IPC
- O preload define contratos tipados (TypeScript) para todos os canais
- A camada de banco de dados é separada em repositórios por domínio
- Os serviços encapsulam lógica de negócio complexa (scanner, metadata, thumbnails)

---

## Estrutura de Pastas

```
pdf-cataloger/
├── src/
│   ├── main/                           # Processo principal (Node.js)
│   │   ├── index.ts                    # Entrada: cria janela, registra IPC
│   │   ├── database/
│   │   │   ├── index.ts                # Inicialização do DB, pragmas SQLite
│   │   │   ├── migrations.ts           # Schema v1 — todas as tabelas e triggers
│   │   │   ├── pdfs.repo.ts            # CRUD de PDFs
│   │   │   ├── tags.repo.ts            # CRUD de tags
│   │   │   ├── collections.repo.ts     # CRUD de coleções
│   │   │   ├── search.repo.ts          # Pesquisa FTS5
│   │   │   └── watched.repo.ts         # Pastas monitoradas
│   │   ├── ipc/
│   │   │   ├── pdf.handlers.ts         # Handlers: pdf:*, tags:*, folders:*
│   │   │   ├── collection.handlers.ts  # Handlers: collections:*
│   │   │   └── search.handlers.ts      # Handlers: search:*
│   │   └── services/
│   │       ├── scanner.service.ts      # Varredura de pastas, extração de metadados
│   │       ├── metadata.service.ts     # Salva metadados no arquivo PDF + DB
│   │       └── thumbnail-cache.service.ts  # Cache de thumbnails no disco
│   │
│   ├── preload/
│   │   └── index.ts                    # Ponte IPC (contextBridge)
│   │
│   └── renderer/
│       └── src/
│           ├── components/
│           │   ├── layout/
│           │   │   ├── AppShell.tsx    # Container principal, sidebar redimensionável
│           │   │   ├── Sidebar.tsx     # Navegação, coleções, tags, pastas importadas
│           │   │   └── SearchBar.tsx   # Input de pesquisa (Ctrl+F)
│           │   ├── catalog/
│           │   │   ├── PdfGrid.tsx     # Modo grade / modo tabela
│           │   │   ├── PdfCard.tsx     # Card com thumbnail
│           │   │   └── PdfThumbnail.tsx  # Renderização lazy + cache
│           │   ├── metadata/
│           │   │   ├── MetadataPanel.tsx  # Painel direito de detalhes
│           │   │   └── metadataFields.ts  # Definições de campos do formulário
│           │   └── ui/
│           │       ├── Button.tsx
│           │       ├── Badge.tsx
│           │       └── Spinner.tsx
│           ├── store/
│           │   └── ui.store.ts         # Zustand: estado de navegação e UI
│           ├── types/
│           │   └── index.ts            # Tipos: Pdf, Tag, Collection, WatchedFolder…
│           ├── styles/
│           │   └── index.css           # Tailwind + scrollbar customizado
│           ├── main.tsx                # Entrada React, QueryClient
│           └── index.html
│
├── electron.vite.config.ts             # Config Vite para os 3 targets
├── tailwind.config.ts                  # Paleta de cores dark customizada
├── tsconfig.json                       # Raiz (references node + web)
├── tsconfig.node.json                  # Para main e preload
├── tsconfig.web.json                   # Para renderer
├── package.json
└── postcss.config.js
```

---

## Banco de Dados

O banco SQLite é criado no diretório de dados do usuário (`app.getPath('userData')`) e inicializado com as seguintes configurações de performance:

```sql
PRAGMA journal_mode = WAL;       -- Write-Ahead Logging para concorrência
PRAGMA synchronous = NORMAL;     -- Balanço entre segurança e velocidade
PRAGMA foreign_keys = ON;        -- Integridade referencial
PRAGMA cache_size = -32000;      -- 32 MB de cache
```

### Tabelas

#### `pdfs` — Registro central de arquivos PDF

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | INTEGER PK | ID interno |
| `file_path` | TEXT UNIQUE | Caminho absoluto no disco |
| `file_name` | TEXT | Nome do arquivo |
| `file_size_bytes` | INTEGER | Tamanho em bytes |
| `file_hash` | TEXT | Hash para detecção de duplicatas |
| `meta_title` | TEXT | Título do documento |
| `meta_author` | TEXT | Autor |
| `meta_subject` | TEXT | Assunto |
| `meta_keywords` | TEXT | Palavras-chave |
| `meta_creator` | TEXT | Software criador |
| `meta_producer` | TEXT | Software produtor |
| `meta_created_at` | TEXT | Data de criação do documento |
| `meta_modified_at` | TEXT | Data de modificação do documento |
| `page_count` | INTEGER | Número de páginas |
| `is_favorite` | INTEGER | 0 ou 1 |
| `is_missing` | INTEGER | 1 se o arquivo foi deletado do disco |
| `user_notes` | TEXT | Notas livres do usuário |
| `added_at` | TEXT | Data de importação |
| `last_opened_at` | TEXT | Última abertura |
| `last_scanned_at` | TEXT | Última varredura de metadados |

**Índices:** `is_favorite`, `is_missing`, `added_at`, `file_name NOCASE`, `meta_author`

#### `pdfs_fts` — Pesquisa Full-Text (FTS5)

Tabela virtual que indexa `title`, `author`, `subject`, `keywords` e `notes`. Sincronizada automaticamente com `pdfs` via triggers INSERT/UPDATE/DELETE.

#### `tags` — Tags de categorização

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | INTEGER PK | — |
| `name` | TEXT UNIQUE NOCASE | Nome da tag |
| `color` | TEXT | Cor hex (default: `#6366f1`) |
| `created_at` | TEXT | — |

#### `pdf_tags` — Vínculo PDF ↔ Tag

Tabela de junção com `(pdf_id, tag_id)` como PK. CASCADE delete em ambas as FKs.

#### `collections` — Coleções com hierarquia

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | INTEGER PK | — |
| `name` | TEXT | Nome da coleção |
| `description` | TEXT | Descrição opcional |
| `icon` | TEXT | Emoji/ícone (default: `📁`) |
| `parent_id` | INTEGER FK | Auto-referência para sub-coleções |
| `sort_order` | INTEGER | Ordem de exibição |
| `created_at` | TEXT | — |

#### `pdf_collections` — Vínculo PDF ↔ Coleção

Tabela de junção com `(pdf_id, collection_id)` como PK. CASCADE delete.

#### `smart_collections` — Coleções inteligentes (schema pronto, UI pendente)

Armazena `query_json` com critérios de filtro dinâmico para exibir PDFs que atendam condições automaticamente.

#### `watched_folders` — Pastas monitoradas

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | INTEGER PK | — |
| `folder_path` | TEXT UNIQUE | Caminho absoluto |
| `is_recursive` | INTEGER | 1 = incluir subpastas |
| `last_scanned_at` | TEXT | Última varredura |
| `added_at` | TEXT | — |

#### `metadata_history` — Histórico de edições

Registra cada alteração de metadados: `pdf_id`, `field_name`, `old_value`, `new_value`, `changed_at`. Trilha de auditoria completa.

#### `settings` — Configurações do app

Tabela chave-valor com defaults pré-populados:

| Chave | Valor padrão |
|---|---|
| `theme` | `dark` |
| `grid_columns` | `4` |
| `default_sort` | `added_at_desc` |
| `open_pdf_in` | `internal` |

#### `schema_version` — Controle de migração

Registra a versão do schema aplicada para permitir migrações incrementais.

---

## Canais IPC

Todos os canais são invocados de forma assíncrona via `window.api.<canal>(payload)` exposto pelo preload.

### `pdf:*` — Operações de PDF

| Canal | Payload | Retorno | Descrição |
|---|---|---|---|
| `pdf:import-folder` | `{ folderPath, recursive }` | `ImportResult` | Varre pasta, extrai metadados, registra como watched |
| `pdf:list` | `{ filter, sortBy, sortDir }` | `Pdf[]` | Lista PDFs com filtros e ordenação |
| `pdf:count` | — | `number` | Contagem total |
| `pdf:get` | `id` | `Pdf` | Busca um PDF pelo ID |
| `pdf:get-tags` | `pdfId` | `Tag[]` | Tags de um PDF |
| `pdf:get-bytes` | `pdfId` | `Uint8Array` | Bytes do arquivo para renderização |
| `pdf:save-metadata` | `{ pdfId, data }` | `void` | Salva metadados no arquivo + DB |
| `pdf:toggle-favorite` | `pdfId` | `void` | Alterna favorito |
| `pdf:open-in-system` | `pdfId` | `void` | Abre no app padrão do SO |
| `pdf:mark-opened` | `pdfId` | `void` | Atualiza `last_opened_at` |
| `pdf:show-in-explorer` | `pdfId` | `void` | Revela no explorador de arquivos |
| `pdf:delete` | `pdfId` | `void` | Remove do catálogo (arquivo preservado) |
| `pdf:get-thumbnail-cache` | `pdfId` | `string \| null` | Data URL do thumbnail em cache |
| `pdf:set-thumbnail-cache` | `{ pdfId, dataUrl }` | `void` | Armazena thumbnail renderizado |

### `tags:*` — Operações de Tags

| Canal | Payload | Descrição |
|---|---|---|
| `tags:list` | — | Todas as tags |
| `tags:create` | `{ name, color }` | Cria nova tag |
| `tags:update` | `{ id, name, color }` | Renomeia ou muda cor |
| `tags:delete` | `id` | Remove tag (cascade em pdf_tags) |
| `tags:add-to-pdf` | `{ pdfId, tagId }` | Vincula tag a PDF |
| `tags:remove-from-pdf` | `{ pdfId, tagId }` | Remove vínculo |
| `tags:count-by-tag` | — | Contagem de PDFs por tag |

### `collections:*` — Operações de Coleções

| Canal | Payload | Descrição |
|---|---|---|
| `collections:list` | — | Todas as coleções ordenadas |
| `collections:create` | `{ name, icon, parentId? }` | Nova coleção |
| `collections:update` | `{ id, name, icon }` | Renomeia ou muda ícone |
| `collections:delete` | `id` | Remove coleção (cascade) |
| `collections:add-pdf` | `{ pdfId, collectionId }` | Adiciona PDF à coleção |
| `collections:remove-pdf` | `{ pdfId, collectionId }` | Remove PDF da coleção |
| `collections:for-pdf` | `pdfId` | Coleções que contêm o PDF |
| `collections:count-by-collection` | — | Contagem de PDFs por coleção |

### `search:*` — Pesquisa

| Canal | Payload | Descrição |
|---|---|---|
| `search:pdfs` | `{ query, filter }` | Full-text search com filtros opcionais por tag, coleção, favoritos, faltantes |

### `folders:*` — Pastas monitoradas

| Canal | Payload | Descrição |
|---|---|---|
| `folders:list` | — | Todas as pastas com hierarquia |
| `folders:unsync` | `folderId` | Remove watch e deleta PDFs associados |

---

## Funcionalidades

### Importação de Pastas

Selecione uma pasta pelo botão na sidebar. O `ScannerService` percorre o diretório recursivamente, extrai metadados de cada `.pdf` via `pdf-lib` e registra a pasta como "watched". Metadados extraídos: página total, título, autor, assunto, palavras-chave, software criador/produtor e datas de criação/modificação. PDFs corrompidos ou criptografados são registrados com erro sem interromper a importação.

### Pesquisa Full-Text

A pesquisa usa a extensão FTS5 do SQLite, disparada pelo canal `search:pdfs`. Busca sobre os campos `title`, `author`, `subject`, `keywords` e `notes` com ranqueamento por relevância. Ativada via Ctrl+F na interface.

### Edição de Metadados

O `MetadataService` salva metadados **tanto no arquivo PDF** (via `pdf-lib`) quanto no banco. Cada alteração é registrada na tabela `metadata_history` com valor anterior e novo — trilha de auditoria completa.

### Sistema de Tags

Tags têm nome e cor hexadecimal. Um PDF pode ter múltiplas tags; uma tag pode estar em múltiplos PDFs. A sidebar exibe todas as tags com a contagem de PDFs de cada uma. Clicar em uma tag filtra a grade para exibir apenas os PDFs marcados.

### Coleções

Coleções são agrupamentos manuais com nome, ícone (emoji) e suporte a hierarquia (sub-coleções via `parent_id`). Um PDF pode estar em múltiplas coleções. A sidebar exibe a árvore de coleções com contagem de PDFs.

### Thumbnails

`PdfThumbnail` usa `pdfjs-dist` para renderizar a primeira página como WebP (qualidade 0.9). A renderização é lazy (Intersection Observer com margem de 300px) e limitada a **2 renders simultâneos** para evitar travamento. O resultado é armazenado em cache via IPC e recuperado nas visitas seguintes sem re-renderização.

### Modo Tabela com Edição Inline

O modo `details` exibe todos os PDFs em uma tabela com 10 colunas redimensionáveis. Cada célula é editável inline. Há suporte a **fill-drag** (arrastar valor para preencher múltiplas linhas). Alterações pendentes são acumuladas e enviadas em lote com o botão "Salvar tudo".

---

## Componentes de UI

### AppShell

Container raiz. Gerencia o layout de três colunas: sidebar (redimensionável, min 220px, max 420px), área principal e painel de metadados. A sidebar pode ser colapsada.

### Sidebar

- **Seção de navegação**: Biblioteca (todos), Favoritos, Arquivos ausentes
- **Seção de coleções**: Lista hierárquica com ícones e contagens
- **Seção de tags**: Badges coloridos com contagens
- **Pastas importadas**: Árvore expansível de watched folders com opção de "dessincronizar" via menu de contexto
- **Botão importar**: Abre seletor de diretório nativo

### PdfGrid

Componente dual-mode:
- **Modo grade**: Cards com thumbnail + título + autor + páginas + tamanho. Colunas responsivas (2-6 conforme tela). Overlay de favorito (estrela) e arquivo faltante.
- **Modo tabela**: Tabela com colunas redimensionáveis, edição inline, fill-drag, ordenação por clique no cabeçalho, botões de salvar/descartar bulk.

### MetadataPanel

Painel direito que aparece ao selecionar um PDF. Exibe informações do arquivo (caminho, tamanho, páginas, data de importação) e campos de metadados editáveis (título, autor, assunto, palavras-chave, criador, produtor, datas, notas). Modos leitura e edição. Botões de ação: abrir preview, abrir no sistema, mostrar no explorador.

### SearchBar

Input com debounce, botão de limpar e shortcut Ctrl+F para foco. Dispara `search:pdfs` via React Query ao digitar.

---

## Gerenciamento de Estado

### Zustand Store (`ui.store.ts`)

Estado de UI síncrono e de curta duração:

```typescript
interface UIState {
  currentView: 'library' | 'favorites' | 'collection' | 'tag' | 'missing'
  currentViewId: number | null     // ID da coleção ou tag ativa
  displayMode: 'grid' | 'details'
  selectedPdf: Pdf | null          // PDF selecionado → MetadataPanel
  previewPdf: Pdf | null           // PDF para viewer (a implementar)
  searchQuery: string
  sidebarCollapsed: boolean
  sidebarWidth: number             // 220–420 px
  isImporting: boolean
  importProgress: string
}
```

### React Query

Gerencia o ciclo de vida de dados assíncronos do IPC:

- `staleTime: 5000ms` — evita re-fetches desnecessários
- Invalidação automática após mutações (importar, salvar, deletar)
- Chaves de query por view ativa e search query

---

## Serviços do Processo Principal

### ScannerService

```
scanFolder(folderPath, recursive) → { added, updated, errors, total }
```

1. Percorre o diretório com `fs.readdir` (recursivo opcional)
2. Para cada `.pdf`, chama `extractPdfData()` via `pdf-lib`
3. Calcula hash do arquivo para detecção de duplicatas
4. Upsert na tabela `pdfs`
5. Registra pasta em `watched_folders`
6. PDFs corrompidos/criptografados são registrados com `is_missing = 0` mas sem metadados

### MetadataService

```
savePdfMetadata(pdfId, data) → void
```

1. Carrega bytes do arquivo do disco
2. Usa `pdf-lib` para abrir e modificar o documento
3. Atualiza campos no objeto `PDFDocument`
4. Serializa e sobrescreve o arquivo em disco
5. Atualiza registro no banco
6. Registra cada campo alterado em `metadata_history`

### ThumbnailCacheService

```
getThumbnailCache(pdfId) → string | null
setThumbnailCache(pdfId, dataUrl) → void
```

Cache persistido em disco no diretório de dados do usuário. Imagens armazenadas como WebP (data URL). O renderer verifica o cache antes de renderizar via `pdfjs-dist`.

---

## Instalação e Desenvolvimento

### Pré-requisitos

- Node.js 18+
- npm 9+
- Python 3.x e Visual Studio Build Tools (para `better-sqlite3` nativo)

### Setup

```bash
# Clone o repositório
git clone <repo-url>
cd pdf-cataloger

# Instale dependências (ignore scripts para não buildar nativo agora)
npm install --ignore-scripts

# Rebuilda módulos nativos para o Electron
npx @electron/rebuild
```

> **Nota sobre paths:** O diretório do projeto **não pode ter acentos** no caminho (`ç`, `ã`, etc.) — o `node-gyp` falha ao compilar `better-sqlite3`. Se necessário, renomeie a pasta pai antes do `npm install`.

### Desenvolvimento

```bash
npm run dev          # Dev server com HMR (hot module replacement)
npm run typecheck    # Verificação TypeScript sem build
npm run test         # Testes unitários com Vitest
```

### Problemas conhecidos no setup

Se o `npx @electron/rebuild` falhar, verifique:
1. `node-gyp` instalado globalmente (`npm install -g node-gyp`)
2. Visual Studio Build Tools com workload "C++ build tools"
3. Python no PATH do sistema

---

## Build e Distribuição

```bash
npm run build        # Compila TypeScript + Vite → /out
npm run dist:win     # Empacota para Windows → /dist (NSIS installer + portable)
npm run preview      # Preview da build de produção
```

**Saídas:**

- `/out` — JavaScript compilado (main, preload, renderer)
- `/dist` — App Electron empacotado

**App ID:** `com.calegari.pdfcataloger`

---

## Roadmap

Funcionalidades com **infraestrutura já pronta** no banco e IPC, aguardando apenas implementação de UI:

| Feature | Status da infra | O que falta |
|---|---|---|
| **Gerenciamento de Tags** — criar, editar, deletar, atribuir a PDFs | Schema + handlers prontos | UI de CRUD e atribuição |
| **Gerenciamento de Coleções** — criar, editar, deletar, mover PDFs | Schema + handlers prontos | UI de CRUD |
| **Visualizador de PDF embutido** | `pdfjs-dist` instalado, estado `previewPdf` no store | Componente viewer |
| **Watched folders com auto-sync** | `chokidar` instalado, tabela ready | Inicialização do watcher, UI de gerenciamento |
| **Coleções inteligentes** | Schema e tipo ready | Handlers IPC + UI de criação de filtros |
| **Histórico de metadados** | Tabela `metadata_history` populada | UI de visualização do histórico |
| **Configurações** | Tabela `settings` com defaults | Settings UI (tema, colunas, app padrão de abertura) |

Funcionalidades futuras sem infra ainda:

- Drag-and-drop para importar pastas
- Seleção e operações em múltiplos PDFs (bulk tag, bulk delete, bulk export)
- Export/backup do catálogo (SQLite → JSON ou CSV)
- Busca por similaridade semântica (embeddings locais)
- Integração com Zotero ou Calibre (import/export de metadados)
