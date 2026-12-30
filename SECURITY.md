# pXs-Network Speedtest Dashboard — Security Policy

This policy covers dashboard assets, parsers, analytics, measurement exports and deployment.

## Private reporting

Report vulnerabilities through the repository security page if private reporting is available, or an authorized private maintainer channel. Keep exploitable details, credentials and sensitive measurements out of public issues and PR comments. Include affected revision, access prerequisites, impact, minimal isolated reproduction and proposed fix using sanitized fixtures.

## Browser and data security

- Treat CSV, JSONL, JSON, URL parameters, labels and sidecar references as untrusted. Trace inputs to DOM, SVG, links and downloads; prefer text rendering and context-appropriate encoding. Avoid unsafe HTML insertion and executable interpretation.
- Validate resource paths and run identifiers; restrict requests to intended data locations and reject unexpected schemes, traversal and unauthorized external destinations.
- Handle malformed, missing or oversized input safely; avoid misleading fallback metrics, unbounded parsing or rendering and uncontrolled resource consumption.
- Preserve access boundaries for diagnostic exports. Do not introduce external telemetry, third-party scripts or data transfers without authorization.
- Review dependencies and external assets before adoption; do not execute unverified downloads.

## Confidentiality and evidence

- Keep credentials, private endpoints, router configuration, identifying timestamps and unsanitized operational data out of new fixtures, comments and public artifacts.
- Review any previously committed runtime history before publication. Ignore rules do not remove historical Git content. Do not delete records, rewrite history or change visibility without explicit authorization.
- Preserve original measurement evidence and use separate sanitized derivatives for testing. Never fabricate missing metrics.

## Safe validation and deployment

- Use isolated fixtures and local-only development servers. Inspect tests before execution and obtain explicit authorization before running tests against live environments.
- Validate injection resistance, path handling, malformed inputs, browser behavior and compatibility. Distinguish suspected risks from reproduced vulnerabilities.
- Back up deployed assets outside the public document root, replace only reviewed static assets and preserve runtime history and access controls. Verify rollback and permissions.
- Do not deploy, change web-server bindings, expose exports, modify router services or run live tests without separate explicit authorization.
- Document evidence-backed findings and remediation clearly in pull requests for non-sensitive changes; report sensitive findings privately.

**Security principle:** Treat measurement data as untrusted and confidential while preserving its integrity and production availability.
