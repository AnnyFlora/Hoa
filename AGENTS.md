<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Owner dashboard lives at /ceo; its writes go straight from the browser Supabase client and are guarded by RLS with has_role(auth.uid(),'admin'). Why: owner-only CRUD, RLS is the single source of truth.
- The first account ever created gets the admin role (trigger grant_first_admin). Why: lets the owner claim the CEO account without a coder.
- Product images are in the private `product-images` bucket (public buckets are blocked); image_url stores a 10-year signed URL. Why: visitors need a stable readable link.
- Editable website text lives in site_content (key/value); add new editable fields to CONTENT_FIELDS in src/lib/site.ts.
- Public storefront chrome lives in a shared root shell that excludes /ceo; owner controls keep their existing layout so storefront changes cannot disrupt owner workflows.
- Browser bag and wishlist state is hydrated after mount and saved locally; checkout must revalidate prices and stock on the server before creating an order.
- Catalogue categories use stable IDs and one parent/sub-category level; product category_id references the category while category retains its department for existing storefront filters. Why: renaming categories must not orphan products or change their membership.
- Site images live as real files in public/images and are referenced as /images/<name>; never use .asset.json pointers or /__l5e/ URLs. Why: the site is also deployed on Cloudflare Workers, where Lovable asset URLs don't exist.
