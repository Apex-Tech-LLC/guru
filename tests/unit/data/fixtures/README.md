These records are entirely made up. `../fixtures-generator.cjs` loads the pinned public version 1 store from Git, transpiles it with the existing TypeScript dependency, and writes the small and large files through its original `setData` implementation. It then makes ten damaged variants, an interrupted file, and a future-version file. Run from the repository root with `node tests/unit/data/fixtures-generator.cjs` to regenerate them.

The large fixture has 300 people, 2,000 notes and 200 chat messages. Migration tests retain the original text byte for byte and never shorten chat.
