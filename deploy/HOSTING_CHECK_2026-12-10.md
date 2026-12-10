# Free hosting check: 10 Dec 2026 (notes only, nothing signed up or changed)

What we need: one container (`Dockerfile`: backend + private ML API, about 256 MB), a database (Neon, already free),
and the website on Vercel (free). Rule: zero cost, no card.

## Result
| Host | Card? | Free amount | Fits our container? | Verdict |
|---|---|---|---|---|
| **Railway** (Free plan) | no | $5 of use every month (new on 4 Dec 2026, was $1); each service up to 0.5 GB RAM, 1 vCPU; free `*.up.railway.app` address | yes: builds from the `Dockerfile`, gives `PORT` | **try first** |
| SnapDeploy | no | 4 containers, 512 MB, 0.25 vCPU, 100 running hours a month (sleeping time not counted) | yes, but builds for ARM64 | **backup** |
| Zeabur | no | sleeps when idle; size limits not on its free-plan page | unclear if containers are allowed on free | skip for now |
| PythonAnywhere | no | 1 Python web app | no (cannot run Laravel or Docker) | no |
| Render | yes (a $1 hold) | 512 MB | yes (`render.yaml` ready) | still blocked by the card |

Database: stay on **Neon** (already set up). Turso was suggested, but Laravel cannot talk to it without extra work.

## Railway: what to watch
- $5 a month covers about 500 MB of memory all month, so our 256 MB container fits, and it sleeps when nobody uses it
  (after 5 to 10 minutes; the next visit wakes it).
- **Account check:** Railway checks the GitHub account's age and activity. A new or quiet account gets a
  "Limited Trial" with blocked outgoing traffic. That would stop the backend reaching Neon and the Gmail script.
  If that happens, Railway does not answer requests to verify; move to SnapDeploy.
- No custom domain on Free (not needed: the free address is fine).
- `deploy/start.sh` only fills `APP_URL` by itself on Render. On Railway, set `APP_URL` by hand (step 4 of README).
- The deploy steps in `deploy/README.md` stay the same: step 4 is done on Railway instead.

## SnapDeploy: what to watch
- Small company; all numbers come from its own pages (no outside check).
- Sleeps after 15 minutes; waking takes 60 to 90 seconds, and its page says **scripts and bots do not wake it**.
  Our website calls the backend from the visitor's browser, so a sleeping backend may not wake. Test this first.
- Builds for ARM64: our base images have ARM64 versions, so it should build, but test.

## Other free choice that always works
PC + ngrok (or a Cloudflare quick tunnel): free, no card, but only while the PC is on. A Cloudflare quick tunnel's
address changes every restart; ngrok's one free address stays the same.

## Sources
- Railway: https://railway.com/changelog/2026-12-04-free-plan-5-dollars.md , https://docs.railway.com/pricing/free-plan
- SnapDeploy: https://snapdeploy.dev/free-container-hosting (page says last checked 28 Sep 2026)
- Zeabur: https://zeabur.com/docs/en-US/pricing/free-plan
- Cloudflare quick tunnels: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
