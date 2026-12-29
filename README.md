# Lore

Search explicitly saved links and notes by meaning with on-device embeddings.

![Desktop preview](preview.png)

Use Node 24 and run node server.mjs. Open http://127.0.0.1:7421. For semantic search install Ollama and run ollama pull all-minilm before saving. Keyword search works offline without a model. Re-save an unindexed entry to embed it.

Optionally load extension/ unpacked in Chrome. Click the toolbar action on an HTTP page to review its title and URL before saving. The extension requests activeTab only. Start Lore first and review links for private parameters.

Memories, notes and embeddings are in an unencrypted SQLite file. Use on a private machine. No background scraping or cloud sync. Retrieval scans the library and shows at most 60 results. The server sends titles, notes and queries only to the local embedding endpoint.

## Browser checks

With Node 24, Chrome and Playwright available, run node browser.cjs. The test uses an in-memory database and requires Ollama with all-minilm. Stop any running Lore server first.

Run npm ci and LORE_TEST_OFFLINE=1 npm test to check the keyword fallback without Ollama. LORE_OFFLINE=1 node server.mjs disables embedding requests completely. Four concurrent requests are allowed. A search keeps only the best 60 records in memory as it scans rows.

## Community

[Join the Discord](https://discord.gg/yzRuSd8bgT) for setup help, troubleshooting and ideas. Mention **Lore** in **#app-support**. Use GitHub Issues for reproducible bugs and report security concerns privately.
