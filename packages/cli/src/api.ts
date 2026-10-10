/** Programmatic API for host recipes (Vite plugin, next.config, Bun scripts). Node/Bun only. */
export { generate, validate, check, watch, ManifestError, formatProblem, type RunOptions, type GenerateResult, type Watcher, type WatchOptions } from "./generate";
export { loadConfig, defineConfig, DEFAULT_FIELD_TYPES, type PagekitConfig, type ResolvedConfig } from "./config";
export { discover, exportedNames, type Discovery, type DiscoveredBlock, type DiscoveredField, type Problem } from "./discover";
export { renderModules } from "./codegen";
export { newBlock, newField, type ManifestFormat } from "./scaffold";
export { migrateAll, importLegacy, describeReport, loadExport, type MigrateRunOptions, type ImportRunOptions, type PageMigration } from "./migrate";
