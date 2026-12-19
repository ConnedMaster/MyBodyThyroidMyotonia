---
status: accepted
---

# Local-only PWA with client-side storage

This project is an open-source, strictly personal health tracker where medical records must stay under the user's sole control without operating a server, database, or account system. We will build it as a 100% client-side Progressive Web App storing all records locally in IndexedDB, deployable to any static HTTPS host (GitHub Pages initially), with zero backend calls and zero telemetry.

## Considered Options

- **Hosted backend with accounts/sync** — adds auth, privacy liability, hosting costs, and deployment friction for anyone self-hosting an open-source medical tool.
- **Native iOS app (Swift)** — best iOS persistence and Shortcuts integration, but locks out non-Apple users and requires Xcode/App Store provisioning to keep installed.
- **Local-only static PWA (chosen)** — zero infrastructure, works offline on iOS via Add to Home Screen, and lets anyone fork or host privately with full data ownership.

## Consequences

- Mobile Safari can evict unvisited site storage; the app must request persistent storage (`navigator.storage.persist()`), guide Home Screen installation, and provide effortless user-initiated **Backup** export/import with a backup-age reminder.
- Cross-device sync is explicitly out of scope for v1; moving data between devices uses manual **Backup** export/import.
