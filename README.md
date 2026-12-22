# Trinity Leads

Trinity Leads is a static GitHub Pages site at
`https://fardinnn23.github.io/trinity-leads/`.

## Deploy

The GitHub Actions workflow builds and publishes the static site on pushes to
`main`. To deploy manually, use **Actions → Deploy static site to GitHub Pages
→ Run workflow**.

Add your Geoapify key as the repository Actions secret `GEOAPIFY_API_KEY`
under **Settings → Secrets and variables → Actions → Repository secrets**.
The deployment checks that this secret exists before building.

The key is included in browser JavaScript so the public site can call Geoapify.
Restrict the key to the site's referrer/domain in Geoapify. Never use a
server-side or privileged key in this public static site.

## Search data

Search uses Geoapify's Places API with business categories backed by
OpenStreetMap, biased toward the selected Malaysian state. Results can include names and addresses, and sometimes phone
numbers and websites; coverage depends on the OpenStreetMap data. The optional
keyword filters returned business names and addresses locally. Geoapify does
not provide Google's ratings or review counts, so the app marks those as
unavailable.

Leads, templates, the do-not-contact list, and outreach counts are saved in
the current browser's local storage. They are not encrypted, synced, or
backed up. GitHub Pages does not run server APIs, so this site has no account
login or cloud database.

## Local development

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_GEOAPIFY_API_KEY`,
then run:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). A production static build
is generated in `out/` by `npm run build`.
