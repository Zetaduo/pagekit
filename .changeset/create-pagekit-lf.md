---
"create-pagekit": patch
---

The bin's shebang line is LF again (0.1.0 shipped `#!/usr/bin/env node\r\n`, which `env` rejects on macOS/Linux when the file is run directly).
