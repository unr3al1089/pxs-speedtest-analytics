<p align="center">
  <img src="docs/pxs-speedtest-infographic.png" alt="pXs-Speedtest Analytics displays throughput, latency, bufferbloat, Autorate and performance from local v3 exports" width="100%">
</p>

<h1 align="center">pXs-Speedtest Analytics</h1>

<p align="center">
  <strong>Silence the Spike. Own the Edge.</strong><br>
  Engineered for low latency. Validated by data.
</p>

<p align="center">
  <code>OpenWrt</code> · <code>pXs-Speedtest v3</code> · <code>HTML / CSS / JavaScript</code> · <code>CSV / JSONL / JSON</code>
</p>

<p align="center">
  <a href="https://github.com/unr3al1089/pxs-speedtest-analytics/actions/workflows/ci.yml"><img src="https://github.com/unr3al1089/pxs-speedtest-analytics/actions/workflows/ci.yml/badge.svg?branch=main" alt="Analytics CI"></a>
</p>

<p align="center">
  <a href="https://github.com/unr3al1089/pxs-speedtest-v3">pXs-Speedtest v3 CLI</a> ·
  <a href="#analytics">Analytics</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#data-contracts">Data contracts</a> ·
  <a href="#deployment">Deployment</a> ·
  <a href="#validation">Validation</a> ·
  <a href="#development-direction">Development</a>
</p>

---

## Getting started

The dashboard reads exports from [pXs-Speedtest v3](https://github.com/unr3al1089/pxs-speedtest-v3). Use it to see how latency changes during a download or upload, inspect an individual run, and compare recorded QoS and Autorate settings. It runs in the browser without a build step. Run the benchmark separately.

1. Serve the static files in `www/speed-results/` over HTTP or HTTPS on a trusted network.
2. Configure the measurement tool to export CSV or JSONL history into the adjacent `data/` directory. On OpenWrt the usual path is `/www/speed-results/data/`. Enable performance exports for per-core CPU and ping traces.
3. Open `/speed-results/`. Select a measurement for details or choose **Bufferbloat** to compare runs. Bookmark `?source=bufferbloat` to open that view directly.

### Acknowledgments

I originally built [pXs-Speedtest v3](https://github.com/unr3al1089/pxs-speedtest-v3) to tune [QoSmate](https://github.com/hudra0/qosmate) on OpenWrt x86_64 routers. Analytics grew out of a question I kept asking after each change. How did that rule or rate limit affect throughput and latency under load?

Thank you to **hudra0** and the QoSmate contributors for inspiring this work. Analytics runs independently of QoSmate. When the measurement engine records QoS and Autorate settings, you can compare them across runs. Missing state appears as **Unknown**.

## Analytics

| Area | Existing dashboard capabilities |
| --- | --- |
| Connection performance | Throughput history, loaded latency history, latest measurement and sortable measurement log. |
| QoS and Autorate | Recorded state filtering and ON/OFF comparison of loaded-phase means. |
| Measurement Details | Recorded test information, phase-specific RTT summaries, per-target measurements and same-run comparisons. |
| Bufferbloat | Interactive pre-test versus loaded latency comparison using paired phases. |
| CPU | Exported per-core utilization, test-process and shell overhead, CPU ticks and frequency where recorded. |
| Ping traces | Interactive phase-selectable samples when supplemental data exists. |
| Autorate runtime | Recorded configuration, distribution statistics and elapsed-time charts for rates, utilization and latency. |

We distinguish RTT variation between consecutive replies from one-way jitter. We retain signed loaded-minus-baseline RTT differences rather than clamping negative values. A pre-test baseline is not proof that the network was idle, and our display thresholds are not standardized bufferbloat grades.

Autorate ON/OFF historical comparisons are observational: server selection, traffic, time of day and test settings can affect results. We use controlled comparisons when making causal performance claims.

## Architecture

The history view uses a local measurement reader. The browser loads Bufferbloat on selection. Measurement Details can also show comparisons for one run. The dashboard reads exports without changing traffic shaping or router settings.

### Repository layout

| Path | Responsibility |
| --- | --- |
| [www/speed-results/index.html](www/speed-results/index.html) | Standard history dashboard |
| [www/speed-results/pxs-speedtest-analytics.webp](www/speed-results/pxs-speedtest-analytics.webp) | Full-width 6:1 banner for the standalone dashboard and Measurement Details |
| [www/speed-results/detail.html](www/speed-results/detail.html) | Individual run and phase analysis |
| [www/speed-results/results-data.js](www/speed-results/results-data.js) | Shared history loading and parsing |
| [www/speed-results/autorate-detail.js](www/speed-results/autorate-detail.js) | Supplemental Autorate rendering |
| [www/speed-results/bufferbloat.html](www/speed-results/bufferbloat.html) | Historical bufferbloat analytics |
| [www/speed-results/bufferbloat-data.js](www/speed-results/bufferbloat-data.js) | Pure phase pairing and signed delta calculations |
| [www/speed-results/bufferbloat-ui.js](www/speed-results/bufferbloat-ui.js) | Filters, charts and comparison rendering |
| `www/speed-results/data/` | Local runtime exports only. Excluded from release archives. |

We use browser-native HTML, CSS, JavaScript and SVG for the existing dashboard. We have not established a separate build pipeline or installer in this repository.

## Data contracts

| Source | Purpose |
| --- | --- |
| `data/history.csv` | Aggregate measurement history |
| `data/history.jsonl` | Line-delimited measurement records |
| `data/performance/<run>-<phase>.json` | Optional phase-specific CPU, ping and Autorate telemetry |

We use the upstream [pXs-Speedtest v3 documentation](https://github.com/unr3al1089/pxs-speedtest-v3) as the measurement and export contract.

- We preserve run identity, phase and epoch when reconciling CSV and JSONL history.
- We pair idle and loaded phases from the same run for latency deltas; standalone or unpaired measurements remain readable.
- We retain recorded Autorate state as ON, OFF or Unknown. Configuration state does not prove that runtime telemetry was available.
- We treat absent sidecars, missing replies and unavailable metrics as missing evidence, not zero.
- We distinguish recorded configuration from current router settings.
- We preserve source units and percentile definitions; different backends may use different percentile methods.
- We do not reconstruct unrecorded CPU or ping samples from aggregate history.

## Deployment

Our primary deployment target is the existing OpenWrt web-results directory, `/www/speed-results/`. We validate the dashboard against compatible exports before replacing production assets.

### Local inspection

From a clean release snapshot, place sanitized sample history under `www/speed-results/data/` and start a loopback server with Python 3. At least one readable history file is required. For a minimal JSONL example, save these two lines as `history.jsonl` and select a date range that includes January 2026.

```jsonl
{"run_id":"example","epoch":1767355200,"phase":"idle","status":"ok","server":"iperf3:example.test","primary_host":"example.test","primary":{"samples":16,"avg_ms":10}}
{"run_id":"example","epoch":1767355260,"phase":"concurrent","status":"ok","server":"iperf3:example.test","primary_host":"example.test","download_mbps":100,"upload_mbps":20,"primary":{"samples":61,"avg_ms":13}}
```

The expected mean RTT delta is **+3 ms** (13 ms loaded − 10 ms idle). Missing metrics stay unavailable.

From the repository root, start the local server with Python 3.

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory www
```

Open [http://127.0.0.1:8080/speed-results/](http://127.0.0.1:8080/speed-results/) in a browser. Use this loopback server for local development only. Use sanitized fixtures and expect limited detail views when optional reports are missing.

### OpenWrt deployment workflow

1. Confirm the checkout revision, deployment path and compatible pXs-Speedtest version.
2. Back up the deployed web assets outside the public document root.
3. Stage and inspect the three HTML files, four JavaScript files and WebP banner listed above. Set static files to `0644` and static directories to `0755`. Leave runtime data permissions unchanged. During initial router testing, the server returned a custom HTML error page for a shared JavaScript file staged with mode `0600`.
4. Replace only the reviewed assets. Preserve the existing `data/` directory, its permissions and the web server configuration.
5. Verify the history view, measurement detail links, Bufferbloat and downloads. After backing up retired static pages, move them outside the web root.
6. If validation fails, restore the previous assets from the backup and repeat the checks.

Avoid copying the entire repository into the live web directory. Never overwrite production history with repository samples. Replacing static dashboard assets requires no router reboot, network reload or QoS configuration change.

## Security and data privacy

Measurement exports can reveal network endpoints, timestamps, configuration and performance characteristics. Treat them as sensitive operational data.

- Restrict web access to authorized clients and keep diagnostic exports private.
- Keep credentials, private router configuration, logs and unsanitized production data out of source control.
- Treat imported data as untrusted. Review file paths and check for browser-side injection risks.
- Preserve live data during deployment and store backups outside publicly served directories.
- Review sample data for sensitive information before publishing or sharing it.

## Validation

GitHub Actions runs on pull requests to `main`, pushes to `main` and manual runs. The release check uses Node.js 24, Git and `unzip` to check JavaScript syntax, required assets and the contents of both `HEAD` and its ZIP archive. Only the header-only CSV and empty performance placeholder belong in the tracked data directory. Check your staged files before pushing because CI runs after upload.

Bufferbloat pairs each successful loaded phase with a unique preceding idle phase from the same run and a matching target in the same slot. Ambiguous baselines are excluded. The date filter uses the local date of the loaded phase. Comparisons average the available signed deltas and show the number of observations.

| Validation area | Expected checks |
| --- | --- |
| Data ingestion | CSV-only, JSONL-only and combined history, duplicate records and malformed input |
| Historical compatibility | Older schemas, unknown Autorate state, unpaired phases and absent sidecars |
| Metric accuracy | Independent comparison with recorded RTT, throughput, loss, CPU and Autorate values |
| Browser behavior | Filters, sorting, pagination, phase selection, charts and downloads |
| Presentation | Responsive layouts and readable contrast in the standard dashboard view |
| Security | Untrusted text rendering, safe resource paths and sanitized fixtures |
| Deployment | Asset-only replacement, history preservation and rollback |

## Development direction

Coordinate export changes with the [pXs-Speedtest v3 measurement engine](https://github.com/unr3al1089/pxs-speedtest-v3). Keep new test fixtures synthetic and preserve compatibility with older exports.

### Release checklist

- [ ] Run all three checks from the repository root after committing locally.

  ```bash
  node tests/bufferbloat.test.js
  node tests/navigation.test.js
  node tests/release.test.js
  ```

- [ ] Check the dashboard in a browser using the [sample history](#local-inspection). Confirm that the dashboard handles missing optional reports.
- [ ] Create a clean snapshot from the repository root.

  ```bash
  git archive --format=zip --output=dashboard.zip HEAD
  ```

- [ ] Inspect the archive before distribution. The `.gitattributes` export rules exclude runtime data. If the release includes a starter `history.csv`, verify that it contains only the header.
- [ ] Publish only reviewed files in a fresh repository without private history. Ignore and archive rules cannot redact earlier commits.
- [ ] Confirm the license and rights to bundled artwork before publication.
- [ ] Review the [security guidance](#security-and-data-privacy) and verify access controls before serving measurements. Merging changes does not deploy them.

---

<p align="center">
  <strong>pXs-Network</strong><br>
  Policy. Performance. Precision.
</p>
