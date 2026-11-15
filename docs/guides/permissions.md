# Permissions recipes

Authorization lives in the host. pagekit gives it two hooks:

1. **Server:** `createRequestHandler({ authorize(req, action, id) })` is called for every route except
   `GET /preview/:token` (that route's credential is the token itself).
   Actions are `read`, `write`, `publish`, `delete`, `upload`, `media`, `theme` and `preview` (editor actions), and `view` (public
   reads: `GET /published/:slug`, `GET /theme`, `GET /schema`). Return `false` → 401, throw `ForbiddenError` → 403, or return
   `{ userId }`, which is recorded as `updatedBy` / `by`. Without `authorize` the handler refuses to start unless you
   set `allowAnonymous: true`.
2. **Editor UI:** `<PageEditor permissions={{ publish, delete, drag, duplicate, insert, edit }}>` hides or
   disables UI. It is **not** a security boundary. Always enforce on the server.

```ts
// Role matrix: viewers read, editors write, publishers publish and edit the site theme.
const can = { viewer: ["read"], editor: ["read", "write", "upload", "preview"], publisher: ["read", "write", "upload", "preview", "publish", "theme", "delete"] };
createRequestHandler({
  storage,
  authorize: async (req, action, id) => {
    if (action === "view") return true;
    const user = await sessionUser(req); // your auth
    if (!user) return false;
    if (!can[user.role].includes(action)) throw new ForbiddenError(`${user.role} can't ${action}`);
    if (id && action !== "read" && !(await ownsPage(user, id))) throw new ForbiddenError();
    return { userId: user.id };
  },
});
// Mirror it in the UI:
<PageEditor permissions={{ publish: user.role === "publisher", delete: user.role === "publisher" }} … />
```

- **Per-page ownership:** check `id` in `authorize` (shown above).
- **Draft previews:** serve `GET /pages/:id` only to signed-in editors (`read`). Mint a share link with `POST /pages/:id/preview` (`preview`). `GET /preview/:token` does not call `authorize`; expired, invalid and unknown tokens are one 404 and never include the draft. Public pages use `view` and only ever see the published snapshot. See [Draft preview](preview.md).
- **CSRF:** with cookie auth, require a custom header (the reference transport can send `headers`) or a SameSite=strict cookie. Bearer tokens aren't sent automatically, so they aren't exposed to CSRF.
