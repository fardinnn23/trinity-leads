# Trinity Leads

Trinity Leads is configured as a static GitHub Pages demo at
`https://fardinnn23.github.io/trinity-leads/`.

## Publish on GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Push changes to `main`, or run **Deploy static site to GitHub Pages** from the **Actions** tab.
4. Open the Pages URL after the workflow finishes successfully.

The workflow builds the Next.js app as static files and publishes the `out/`
directory. The app is configured for the `/trinity-leads` project-site path.

## Enable live Google Places search

1. In Google Cloud Console, enable **Maps JavaScript API** and **Places API** for the project that owns your Maps key, and ensure billing is enabled.
2. Restrict the key to those APIs and to the website referrer `https://fardinnn23.github.io/*`. The browser must receive this key for Google Maps search to work; referrer and API restrictions limit its use.
3. In the repository, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `GOOGLE_MAPS_API_KEY` and paste the key.
4. Run **Deploy static site to GitHub Pages** from the **Actions** tab, or push a change to `main`.

The key is injected into the built browser JavaScript, so it is publicly visible to site visitors. Use only a browser key with the restrictions above—never a server or service-role key. A missing key leaves search disabled with an explanation.

## Demo limitations

GitHub Pages only hosts static files; it cannot run server APIs. Live Google
Places search uses the browser API key described above. Leads, the
do-not-contact list, templates, and outreach counts are stored in the current
browser's local storage. They are not encrypted, shared between devices, or
backed up. The static site has no account login or cloud database.

Do not use the former server-side Places key or any Supabase service-role key
in the browser. Only use a restricted browser key.

## Local development

Install Node.js 20 or newer, then run:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). A production static build
can be generated with `npm run build`; its files are written to `out/`.
