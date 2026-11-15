/**
 * Schema entry. Importing this still evaluates the reference render modules: fields and renders are
 * co-located until a later phase splits them. A public site that must not ship those renders should
 * load `GET /schema` (`fetchSchema`) instead of this module.
 */
export { basicBlockSchemas, basicBlockRenders } from "./index";
