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

## Demo limitations

GitHub Pages only hosts static files; it cannot run this app's server APIs.
This Pages version therefore opens Google Maps for searches and lets you add
leads manually. Leads, the do-not-contact list, templates, and outreach counts
are stored in the current browser's local storage. They are not encrypted,
shared between devices, or backed up. The static demo has no login, cloud
database, or live Google Places API integration. Do not enter confidential
customer data.

API keys and passcodes must never be embedded in a static site: visitors can
read any values shipped to the browser. The Maps key in a local `.env.local`
file is not used or published by this Pages deployment.

## Local development

Install Node.js 20 or newer, then run:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). A production static build
can be generated with `npm run build`; its files are written to `out/`.
