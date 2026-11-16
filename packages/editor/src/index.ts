/**
 * `@pagekitjs/editor` public API.
 * @packageDocumentation
 * @module @pagekitjs/editor
 */
export { PageEditor, DEFAULT_VIEWPORTS, type PageEditorProps, type EditorPreview } from "./PageEditor";
export { PagekitPortalProvider, usePortalContainer } from "./portal";
export { createFieldTypesPlugin } from "./field-types";
export { useEditor, type EditorViewport, type EditorPermissions, type EditorSlots } from "./context";
export {
  createPersistenceController,
  type PersistenceController,
  type PersistenceControllerOptions,
  type ControllerState,
  type SaveStatus,
  type PublishStatus,
} from "./persistence/controller";
export { usePersistenceController, useControllerState } from "./persistence/hooks";
export { defaultStrings, resolveStrings, statusLabel, type EditorStrings, type EditorStringKey } from "./strings";
export { EditorLayout } from "./shell/EditorLayout";
export { InsertPanel, matchComponent } from "./shell/InsertPanel";
export { Inspector } from "./shell/Inspector";
export { PageSettings } from "./shell/PageSettings";
export { Canvas } from "./shell/Canvas";
export { Header, SaveStatusText } from "./shell/Header";
export { ComponentIcon } from "./shell/ComponentIcon";

import { createUsePuck, type PuckApi } from "@puckeditor/core";
/** Typed Puck store hook for custom panels (`usePagekit((s) => s.appState.data)`). */
export const usePagekit: <T>(selector: (state: PuckApi) => T) => T = createUsePuck();

export { MissingComponent, withMissingComponents, MISSING_CATEGORY, type MissingComponentProps } from "./missing";
export { RevisionHistory } from "./shell/RevisionHistory";
export { ThemePanel } from "./theme/ThemePanel";
export { useSiteTheme, type SiteThemeState, type ThemeSaveStatus } from "./theme/state";
export { createCanvasStylesPlugin, isEditorStylesheet, type CanvasStylesOptions } from "./canvas-styles";
export { BlockErrorBoundary, withErrorBoundaries } from "./boundary";
export {
  createUiStore,
  UiStateProvider,
  useUiState,
  useUiStore,
  uiStorageKey,
  UI_STATE_VERSION,
  type UiStore,
  type UiStorage,
  type UiStateOptions,
} from "./ui-state";
export { withSections, inferSection, sectionOf, SECTION_ORDER, type FieldSectionInfo } from "./sections";
export { CanvasContextMenu, BLOCK_MENU_EVENT, type ContextMenuBuilder, type ContextMenuContext } from "./context-menu/CanvasContextMenu";
export { ContextMenu, pointAnchor, type ContextMenuItem, type ContextMenuEntry } from "./context-menu/ContextMenu";
