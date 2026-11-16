"use client";
import { createUiStore, UiStateProvider, type UiStateOptions } from "./ui-state";
import { Puck, type Data, type Plugin } from "@puckeditor/core";
import { mergeAdapters, migratePage, PAGEKIT_SCOPE_CLASS, pagesLinkProvider, resolvePreviewTarget, type FieldTransport, type LinkProvider, type MediaAdapter, type Pagekit, type PagekitAdapters, type PageEnvelope, type PageMeta, type PlaceholderImageSetting, type Theme } from "@pagekitjs/core";
import { mediaFromTransport, type Transport } from "@pagekitjs/persistence";
import { useEffect, useMemo, useRef, type ComponentType, type ReactNode } from "react";
import { withMissingComponents, type MissingComponentProps } from "./missing";
import { AdaptersProvider, EditorProvider, FieldTransportProvider, PlaceholderImageProvider, type EditorPermissions, type EditorSlots, type EditorViewport } from "./context";
import { createChromePlugin } from "./chrome";
import { withErrorBoundaries } from "./boundary";
import { createMotionPreviewPlugin } from "./motion-preview";
import { createCanvasStylesPlugin, type CanvasStylesOptions } from "./canvas-styles";
import { createFieldTypesPlugin } from "./field-types";
import { withSections } from "./sections";
import { useControllerState, usePersistenceController } from "./persistence/hooks";
import { PagekitPortalProvider } from "./portal";
import { EditorLayout } from "./shell/EditorLayout";
import type { ContextMenuBuilder } from "./context-menu/CanvasContextMenu";
import { resolveStrings } from "./strings";
import { BreakpointsProvider, MediaSourcesProvider, type MediaSource } from "@pagekitjs/fields";
import { SiteThemeProvider, useSiteThemeState } from "./theme/state";

export const DEFAULT_VIEWPORTS: EditorViewport[] = [
  { width: 390, height: "auto", icon: "Smartphone", label: "Mobile" },
  { width: 834, height: "auto", icon: "Tablet", label: "Tablet" },
  { width: "100%", height: "auto", icon: "Monitor", label: "Desktop" },
];

export interface PageEditorProps {
  kit: Pagekit;
  /** With `pageId`: loads the page, autosaves drafts and publishes through this Transport. */
  transport?: Transport;
  pageId?: string;
  /** Without a transport: the initial (unsaved) data, e.g. for demos and tests. */
  initialData?: Data;
  theme?: "light" | "dark";
  viewports?: EditorViewport[];
  permissions?: EditorPermissions;
  slots?: EditorSlots;
  /** Host navigation (router.push, window.location, …): the editor never imports a router. */
  onExit?: () => void;
  /** Puck Dictionary + pagekit strings (`pagekit.*` keys). */
  dictionary?: Record<string, string>;
  autosave?: { debounceMs?: number; enabled?: boolean };
  /** "pagekit" (default shell) or "puck" (Puck's default UI, same kit, still scoped). */
  layout?: "pagekit" | "puck";
  /**
   * Initial site theme when the transport has no `getTheme`/`saveTheme` (the Theme tab then edits locally and
   * exports). With a theme-capable transport the saved theme is loaded and autosaved.
   */
  siteTheme?: Theme;
  /** Called on every theme edit (live), e.g. to persist it yourself. */
  onThemeChange?: (theme: Theme) => void;
  /** Render metadata (e.g. host components injected into blocks; `placeholderImage` also drives image field previews). */
  metadata?: Record<string, unknown>;
  /** Called with Puck data on every change (in addition to autosave). */
  onChange?: (data: Data) => void;
  plugins?: Plugin[];
  /** "pagekit" (default): our UI for every field type + chrome overrides. "puck": Puck's default field UIs. */
  fieldUI?: "pagekit" | "puck";
  /** Migrate loaded pages to the kit's component versions (default true). */
  migrate?: boolean;
  /** Placeholder for blocks whose component no longer exists (default: a dashed "Missing block" note). */
  missingComponent?: ComponentType<MissingComponentProps>;
  /** Called when a block throws while rendering in the canvas (it shows an inline error instead). */
  onBlockError?: (type: string, error: unknown) => void;
  /** Which styles reach the canvas iframe (`syncHostStyles: false` keeps host global CSS out). */
  canvasStyles?: CanvasStylesOptions;
  /** Render the canvas in an iframe (default true: real viewport widths, isolated page CSS). */
  iframe?: boolean;
  /**
   * Render the canvas as the host's own page (another origin) and push the live draft with `postMessage`.
   * `src` must be an absolute http(s) URL. `origin` defaults to the origin of `src` and must match it.
   * Omit this to keep the in-editor preview. The blocks panel and inspector still edit; canvas drag-and-drop
   * is the in-editor preview. Requires `layout="pagekit"` (the default).
   */
  preview?: EditorPreview;
  className?: string;
  /** Media library for image fields (defaults to `transport.media`, then `adapters.media`). Opens the media modal instead of a bare upload. */
  media?: MediaAdapter;
  /**
   * Host adapters for this editor. Merged over `kit.adapters` (link, theme, media, data, action).
   * Render-time link resolution (`link`) is separate from `linkProviders`, which fill the link field picker.
   */
  adapters?: Partial<PagekitAdapters>;
  /**
   * Link providers for the link field picker (#36): categorised sources (posts, products…) with async search.
   * A "pages" provider over `transport.listPages` is added first unless you pass one with id "pages".
   */
  linkProviders?: LinkProvider[];
  /** Extra media modal tabs (stock photos, a DAM…). */
  mediaSources?: MediaSource[];
  /**
   * Persisted UI state (open panels, tabs, collapsed categories). Stored per `uiState.id` (default "default")
   * under `pagekit:ui:<id>` in localStorage; pass `storage` to swap the backend or `storage: null` to disable.
   */
  uiState?: UiStateOptions;
  /**
   * Canvas context menu (right-click, Shift+F10, Menu key on blocks and empty drop areas). Pass a function to
   * add, remove or reorder entries (it receives the defaults), or `false` to turn the menu off.
   */
  contextMenu?: ContextMenuBuilder | false;
}

const EMPTY: Data = { root: { props: {} }, content: [] };

/** Host-rendered canvas. See `subscribePreview` in `@pagekitjs/core` for the page that receives updates. */
export interface EditorPreview {
  /** Absolute http(s) URL of the host preview page. May include a draft preview token. */
  src: string;
  /** Origin allowed to receive page data. Defaults to the origin of `src` and must equal it. `*` is rejected. */
  origin?: string;
}

function Status({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-60 items-center justify-center bg-ui-canvas text-ui-body text-ui-secondary" role="status">{children}</div>;
}

/**
 * The pagekit editor (roadmap §14). DOM: `.pagekit__root.pagekit__editor` (scoped chrome CSS) > <Puck> in
 * composition mode > EditorLayout; overlays portal into `.pagekit__portal-root`; the canvas iframe renders
 * the root preset's `.pagekit__root` wrapper.
 */
export function PageEditor(props: PageEditorProps) {
  const { kit, transport, pageId, theme = "light", className } = props;
  const strings = useMemo(() => resolveStrings(props.dictionary), [props.dictionary]);
  const uiOpts = props.uiState;
  // Re-created only when the namespace or backend changes (initial/onChange are read once, at creation).
  const uiStore = useMemo(() => createUiStore(uiOpts ?? {}), [uiOpts?.id, uiOpts?.storage]);
  useEffect(() => () => uiStore.destroy(), [uiStore]);
  const site = useSiteThemeState({ transport, initial: props.siteTheme, onChange: props.onThemeChange });
  // Site breakpoints drive the editor viewports (tablet previews exactly at the md breakpoint).
  const md = site.theme.breakpoints.md;
  const viewports = useMemo(
    () => props.viewports ?? DEFAULT_VIEWPORTS.map((v) => (v.label === "Tablet" ? { ...v, width: md } : v)),
    [props.viewports, md],
  );
  const adapters = useMemo(() => mergeAdapters(kit.adapters, props.adapters), [kit, props.adapters]);
  const metadata = useMemo(
    () => ({ ...props.metadata, pagekitTheme: site.theme, pagekitPreviewMode: site.previewMode, pagekitAdapters: adapters, pagekitMode: "draft" as const }),
    [props.metadata, site.theme, site.previewMode, adapters],
  );
  const controller = usePersistenceController(
    transport && pageId
      ? {
          transport, pageId, autosave: props.autosave?.enabled !== false,
          ...(props.autosave?.debounceMs !== undefined ? { debounceMs: props.autosave.debounceMs } : {}),
          // Migrate on read (roadmap §12): the editor always edits current-version data; saves record kit.versions.
          ...(props.migrate !== false ? { prepare: (p: PageEnvelope) => migratePage(p, kit), components: kit.versions } : {}),
        }
      : null,
  );
  const state = useControllerState(controller);
  // Native custom field types need editor-only React context, so the editor (not core) adds this plugin.
  const fieldUI = props.fieldUI ?? "pagekit";
  const plugins = useMemo(
    () => [
      createFieldTypesPlugin(kit.fields, { builtins: fieldUI === "pagekit", config: kit.editorConfig }),
      ...(fieldUI === "pagekit" && props.layout !== "puck" ? [createChromePlugin()] : []),
      createMotionPreviewPlugin(),
      ...(props.canvasStyles ? [createCanvasStylesPlugin(props.canvasStyles)] : []),
      ...kit.plugins,
      ...(props.plugins ?? []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kit, props.plugins, fieldUI, props.layout, props.canvasStyles?.syncHostStyles, props.canvasStyles?.stylesheets?.join("\n")],
  );
  const fieldTransport = useMemo<FieldTransport | undefined>(() => {
    const extra = props.linkProviders ?? [];
    // #23: image fields always use the media modal. An uploadAsset-only transport is wrapped into a
    // session library (uploads + From link) so hosts on the deprecated API keep working unchanged.
    const media = props.media ?? transport?.media ?? adapters.media ?? (transport?.uploadAsset ? mediaFromTransport(transport) : undefined);
    if (!transport && !media && !extra.length) return undefined;
    const t: FieldTransport = {};
    const pages = transport?.listPages && !extra.some((p) => p.id === "pages") ? [pagesLinkProvider(transport.listPages.bind(transport))] : [];
    if (pages.length || extra.length) t.links = [...pages, ...extra];
    if (transport?.listPages) t.listPages = transport.listPages.bind(transport);
    if (transport?.uploadAsset) t.uploadAsset = transport.uploadAsset.bind(transport);
    if (media) t.media = media;
    return t;
  }, [transport, props.media, props.linkProviders, adapters]);
  const onChangeRef = useRef(props.onChange);
  onChangeRef.current = props.onChange;

  const first = viewports.find((v) => v.width === "100%") ?? viewports[viewports.length - 1]!;
  const ui = useMemo(
    () => ({
      viewports: {
        current: { width: first.width, height: first.height ?? "auto" },
        controlsVisible: false,
        options: viewports.map((v) => ({ width: v.width, height: v.height ?? "auto", label: v.label, ...(typeof v.icon === "string" ? { icon: v.icon } : {}) })),
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewports],
  );

  const perms = props.permissions ?? {};
  const previewSrc = props.preview?.src;
  const previewOrigin = props.preview?.origin;
  const hostPreview = useMemo(
    () => (previewSrc === undefined ? undefined : (resolvePreviewTarget(previewSrc, previewOrigin) ?? "invalid")),
    [previewSrc, previewOrigin],
  );
  const puckPermissions = Object.fromEntries(Object.entries(perms).filter(([k]) => k !== "publish"));

  // Placeholders for unknown block types in the data Puck mounts with (recomputed when the data is replaced).
  const mountData = controller ? state.data : (props.initialData ?? EMPTY);
  const config = useMemo(
    () => withSections(withErrorBoundaries(mountData ? withMissingComponents(kit.editorConfig, mountData, props.missingComponent) : kit.editorConfig, props.onBlockError)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kit, state.dataVersion, props.initialData, props.missingComponent, mountData === null],
  );

  let body: ReactNode;
  if (controller && state.phase === "loading") body = <Status>{strings["pagekit.load.loading"]}</Status>;
  else if (controller && state.phase === "error") body = <Status>{strings["pagekit.load.error"]}{state.error ? `: ${state.error}` : ""}</Status>;
  else {
    const data = controller ? state.data! : (props.initialData ?? EMPTY);
    body = (
      <Puck
        key={state.dataVersion}
        config={config}
        data={data}
        plugins={plugins}
        ui={ui as never}
        iframe={{ enabled: props.iframe !== false }}
        dnd={{ behavior: "auto" } as never}
        permissions={puckPermissions}
        {...(props.dictionary ? { dictionary: props.dictionary } : {})}
        metadata={metadata}
        onChange={(d: Data) => {
          controller?.setData(d);
          onChangeRef.current?.(d);
        }}
      >
        {props.layout === "puck" ? undefined : <EditorLayout />}
      </Puck>
    );
  }

  return (
    <div className={[PAGEKIT_SCOPE_CLASS, "pagekit__editor", className].filter(Boolean).join(" ")} data-theme={theme} style={{ height: "100%" }}>
      <PagekitPortalProvider theme={theme}>
        <UiStateProvider store={uiStore}>
        <EditorProvider value={{ kit, controller, transport, strings, viewports, permissions: perms, slots: props.slots ?? {}, onExit: props.onExit, theme, fieldUI, contextMenu: props.contextMenu, ...(hostPreview ? { hostPreview } : {}) }}>
          <SiteThemeProvider value={site}>
            <BreakpointsProvider value={site.theme.breakpoints}>
              <FieldTransportProvider value={fieldTransport}>
                <AdaptersProvider value={adapters}>
                <PlaceholderImageProvider value={props.metadata?.placeholderImage as PlaceholderImageSetting | undefined}>
                <MediaSourcesProvider sources={props.mediaSources}>
                  <div className="flex h-full min-h-0 flex-col bg-ui-canvas font-ui-sans text-ui-body text-ui-text">{body}</div>
                </MediaSourcesProvider>
                </PlaceholderImageProvider>
                </AdaptersProvider>
              </FieldTransportProvider>
            </BreakpointsProvider>
          </SiteThemeProvider>
        </EditorProvider>
        </UiStateProvider>
      </PagekitPortalProvider>
    </div>
  );
}

export type { PageMeta };
