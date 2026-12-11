# Permit Studio

A private web editor for PDFs and event permits. Open a PDF or choose **New event permit** for an editable event form. Publish an edited copy, then share its link or save its QR image.

## Run locally

1. Install Node.js 24, then run `npm ci`.
2. Create `.env.local` with `PERMIT_ADMIN_PASSWORD=<your own random passphrase>`. Use 16–256 characters.
3. Run `npm run dev`, then open the localhost URL shown in the terminal.

Local links open on the computer running the app. Published test copies live in the ignored `.local-storage` directory.

## Deploy to Vercel

1. Import this GitHub repo in Vercel and select the **Vite** framework preset. Keep the repo root as the project root.
2. In **Settings → Environment Variables**, set the server-side `PERMIT_ADMIN_PASSWORD` variable for **Production**. Use a long random passphrase and keep it private.
3. Create and connect a **private Vercel Blob** store to the project in **Storage**. Use the default project authentication with `BLOB_STORE_ID` and Vercel OIDC.
4. Deploy or redeploy. Use the production project URL to publish links guests can open without a Vercel account.

[Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Private Vercel Blob](https://vercel.com/docs/vercel-blob/private-storage)

## Edit and share

- In the event template, click a text field and type on the page. Enter an event name before publishing. Press **Enter** to apply a field or **Esc** to cancel. For an uploaded PDF, choose **Replace text** or **Replace QR code**, then drag a box around the region. Apply each replacement before publishing.
- To annotate an uploaded PDF, choose **Add note**, then click the page or drag a box. Apply the note to save it onto the PDF. Select a placed note to edit or remove it.
- Publishing the event template sends a direct PDF link. Its printed QR opens that exact PDF, which includes the same QR. Browsers can display the PDF in their own viewer.
- **Publish link** creates a snapshot with its own viewing URL. If you selected a QR region, the app can insert the viewing URL into the PDF’s QR code as part of publishing.
- Copy the link or choose **Save QR** to share the code as an image. The guest page opens directly to the published PDF, with page navigation for multipage files.
- **Download PDF** saves an edited copy. Publishing a later edit creates a new link. To remove a published copy in Vercel Blob, use `event-permits/<id>.pdf` for a direct link or `permits/<id>.pdf` for an uploaded PDF.

Editing leaves the input PDF intact. For uploaded PDFs, text and QR replacements cover the existing content visually, so the original information can remain recoverable in the exported or published PDF. Use an already redacted source when you need that information removed. The editor accepts unlocked PDFs up to 32 MB. Published uploads are limited to 4 MB. Guests with the link can access the PDF bytes. Save a local PDF before leaving if you want to continue working on a draft.
