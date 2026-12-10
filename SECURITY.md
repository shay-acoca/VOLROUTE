# Security policy

## Supported version

Only the `main` branch and the live deployment at https://voltroute-ai-qnvj.onrender.com are maintained. Older branches and tags do not receive fixes.

## Reporting a vulnerability

Please do not open a public issue. Email **shayacoca20@gmail.com** with `Security: VOLTROUTE AI` in the subject, the affected page, route or file, the steps to reproduce and the impact you expect. I reply within 7 days, and a confirmed issue is fixed before anything is made public. This is a portfolio project: there is no bug bounty.

## Scope

The web application and the scripts in this repository. Third-party services it reads from (OpenStreetMap, OpenFreeMap tiles, OSRM routing) are out of scope.

## Measures in place

- Static site: no server code, no accounts, no database, no secrets in the bundle.
- Your car, battery level and settings stay in your browser (`localStorage`); nothing is sent to a server of mine.
- External links open with `rel="noreferrer"`.
- Dependencies are checked with `npm audit`; lint, type checks and the test suites run in CI on every push.
