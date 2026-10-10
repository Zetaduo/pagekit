export interface ScaffoldOptions {
  /** package.json name (default: the directory name, normalised). */
  name?: string;
  /** Range for the `@pagekitjs/kit` dependency (default: ^<create-pagekit version>). */
  pagekitVersion?: string;
  /** Package manager shown in the README (default npm). */
  pm?: string;
}
/** Scaffold the Vite + React template into `dir` (must be empty or missing). Resolves to the files written. */
export function scaffold(dir: string, opts?: ScaffoldOptions): Promise<string[]>;
