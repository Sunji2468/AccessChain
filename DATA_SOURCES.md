# Data sources

AccessChain shows only what a source says, with the source and the time it was read. Missing data stays unknown. A saved snapshot is never presented as live.

| Source | Used for | How it is read | Notes |
| --- | --- | --- | --- |
| MTA station list (data.ny.gov dataset `39hk-dx4f`) | Whether a subway station is marked ADA accessible (`ada`) | Captured into `public/data/fixtures/` by `apps/web/scripts/capture-fixtures.mjs` | Station-level flag only. It says nothing about a particular entrance. |
| MTA elevator and escalator inventory and outage feed (`nyct_ene.json`) | Which equipment exists and which is out of service now | Inventory is captured. The outage feed can be read live from the browser with "Recheck equipment status now" | The feed lists outages only. A piece of equipment missing from it is not proof that it works. |
| MTA subway GTFS | Scheduled ride times | Captured and reduced to scheduled minutes | The feed has no `wheelchair_boarding` or `wheelchair_accessible` fields and no `pathways.txt`, so boarding and vehicle access are shown as unavailable, never assumed. |
| Venue pages and maps (AMNH, Brooklyn Botanic Garden, Queens Museum) | Entrance names, hours and statements about entrances | Read by hand and recorded as entrance records with excerpts, read times and the source URL | Some sites block automated fetches. Where a PDF could only be read as a search-result excerpt, the record says so. |
| OpenStreetMap | Entrance node coordinates and tags | Captured into the fixtures | ODbL. Attribution is shown on every map. OSM nodes with no name are shown as "accessibility not documented". |
| OpenFreeMap tiles | Map background | Requested by the browser | Terms of service apply. Attribution is shown. |
| U.S. Bureau of Transportation Statistics | The 18.6 million figure on the landing page (2022 National Household Travel Survey) | Cited with a link | Self-reported. AccessChain has not been tested with travelers. |
| Wikimedia Commons | Photographs | Resized copies in `public/photos/` | Authors and licenses are in `PHOTO_CREDITS.md` and beside each photo. Photos are illustrative and do not show assessed places. |

AccessChain is not affiliated with the MTA or any venue and does not imply an MTA license or endorsement.

To refresh the fixtures: `node apps/web/scripts/capture-fixtures.mjs` (or `--offline` to rebuild from `scripts/raw/`).
