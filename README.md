# The Mudroom

The Mudroom is 4 Pottery's community space, at mudroom.4pottery.ca: a shared log of pottery projects (every glaze layer and firing, with photos) so potters can see what others made with the glazes and clay they already have.

The product spec lives in the "The Mudroom — V1 Product Spec" doc.

## Status

**Milestone 1: Foundation** (this branch)

- Installable web app (add to home screen on iPhone/Android)
- Sign up / sign in with email and password; Google and Apple sign-in ready to switch on
- Username picked at sign-up (or on a welcome step after Google/Apple sign-in)
- Password reset by email
- Settings: profile photo (location data stripped), username, display name, bio
- Home page: welcome, member count, recent members, gallery placeholder; Tutorial page with a guided tour (`components/tour.tsx`: steps through the real pages, highlighting `data-tour` targets) and the written guide
- 4 Pottery branding: logo, colours and fonts from 4pottery.ca; the logo in the header links to 4pottery.ca and "The Mudroom" to the home page
- Feedback and contact (/feedback, in the menu between Tutorial and Settings, for members and visitors): an idea or setting they'd like, something not working, a question, contact us, or something else. It records the page they came from and their phone or browser; visitors leave an email. Each message is a conversation (`feedback_messages`): members and admins reply back and forth; admin replies send a notification, and a member replying moves it back to To do. Admins answer under Admin → Feedback (reply, and separately mark done; or email them), with a count in the menu. The Terms, Privacy Policy and guidelines point here instead of an email address (`CONTACT_URL`)
- Terms of Service (/terms) and Privacy Policy (/privacy), written for 4 Pottery under Ontario law; the version lives in `src/lib/legal.ts` (`TERMS_VERSION`). Sign-up (and the Google/Apple welcome step) needs "I agree"; members who haven't agreed to the current version see a banner until they do (`member_consents`). Two optional yeses at sign-up, changeable in Settings → Photos and email: let 4 Pottery use their photos as examples in ads for the Mudroom (`profiles.photos_for_ads`) and marketing email (`member_consents.marketing_email`), each with the time it was given
- Deleting an account (Settings → Delete your account, `delete_my_account`): delete everything (projects, photos and their files, collections and studios they own, recipes nobody else used, ratings, saves, follows), or keep the posts as "Former member" (email, birthday, name, bio, profile photo, saves, follows and memberships deleted; the account can't be signed in to again)
- Ages and 18+ projects: members give their birthday when they join (13 and up; `member_ages`, private, can't be changed once saved; Google/Apple sign-ups give it on the welcome step, existing members in Settings). A project can be tagged "18+: not suitable for kids" (`projects.mature`): it's still shared, but only its owner, admins, the managers of the owner's studios and members 18+ who turn on "Show 18+ projects" in Settings can see it (enforced by row-level security, so it drops out of the catalogue, profiles, glaze pages and saves everywhere). Visitors who aren't signed in never see 18+ projects
- Reporting (`reports`): "Report" at the bottom of every project, profile, recipe and collection, with a reason (18+, harassment, spam, not theirs, other) and a note; private, one per person and thing, not your own. Two reports act at once: a project reported 18+ is tagged 18+ (the owner can't untag it), a project reported for anything else is hidden (the owner still sees it, with a notice), a profile's photo, display name and bio are held back (and can't be changed meanwhile); recipes and collections wait for an admin. The owner gets a notification. Admins settle them under Admin → Reports (tag 18+ and show, keep hidden, it's fine, delete project), with a count in the menu. Community guidelines at /guidelines, linked from sign-up and the footer
- Home-screen app (PWA): /app ("Get the app" in the menu) shows how to install on this device (a button on Android/Chrome, Share → Add to Home Screen on iPhone, a note for in-app browsers); a one-time banner on the home page for signed-in phone users. Inside the installed app the header gets a back button and "Get the app" is hidden (`standalone:` Tailwind variant). `public/sw.js` only caches built files, icons and /offline (saved signed out); pages and photos always come from the network. The manifest adds shortcuts (Projects, New project, Firing, Catalogue)
- Sharing on 4 Pottery's socials: admins see a "Sharing this piece?" box on others' projects with the Mudroom username to tag and whether the potter allows their photos in posts and ads (`profiles.photos_for_ads`)
- Share to socials: "Share to socials" on a project (signed-in members, when it has a photo) makes a 1080×1350 picture (`/projects/[id]/share-image`, `next/og`): the main photo, the glazes in layer order and how many layers, the 4 Pottery logo with The Mudroom, and the potter's @username. On phones "Share…" opens the share sheet (Instagram, Facebook, Messages...) with the picture, and copies a caption with the glazes, username and link; elsewhere "Save the picture" downloads it. Fonts and logo for it are in `assets/share` (fonts: SIL Open Font License)
- Kiln stats exclusions: on a fired kiln load, the owner and managers can set "Kiln stats" to leave it out, as "ended early" (left out of Kiln health's trend and chart, still counted as a firing for the elements) or "not a real firing" (left out of everything, e.g. a load fired on paper just to put a firing on a batch of pieces). Pieces keep the firing either way (`kiln_loads.stats_excluded`, `set_kiln_load_stats`)
- Historic firings: `supabase/imports/historic_kiln_firings.sql` is a one-off import (not a migration) of 4 Pottery's firing logs from May 2025 to Feb 2026 into the Evenheat and Paragon kilns, run by hand in the SQL Editor after the migrations; safe to run again
- One login for 4 Pottery's sites: The Garage (garage.4pottery.ca) signs people in through The Mudroom. It sends them to `/auth/handoff?app=garage&state=…`, which (once they're signed in here) makes a one-time code (`create_login_handoff`) and sends them back to The Garage, whose server swaps code + state for the user (`redeem_login_handoff`, secret key only). Each site keeps its own cookie; nothing is shared with the Shopify store. `GARAGE_URL` overrides The Garage's address (local: http://localhost:5000)
- Open firings on the home page: studio owners and managers see each kiln load not fired yet at the top of the home page, firing ones first ("Firing now", when it started and the last log entry, one tap to the firing log), then ones being loaded
- Admin → Socials (/admin/socials): pieces to post on 4 Pottery's social media, glaze fired first then newest. Only public pieces with a photo from members who allowed their photos in posts (`photos_for_ads`); never 18+ pieces, hidden ones, under-18 members or deleted accounts (`social_suggestions`, admins only). Each has "Share to socials", "Mark shared" and "Reject"; either takes it out of the suggestions (`social_picks`), and the Shared and Rejected tabs can undo. Admins also get "Mark shared" in the "Sharing this piece?" box on a project
- Wish list: "♡ Want to try" on a glaze page (catalogue glazes only, not personal recipes) adds it to the member's wish list (`glaze_wishes`), with how many others want it; a public "Wish list" tab on profiles (and in the menu). Admin → Most wanted (/admin/wishlist) ranks glazes by wishes and lists who wants each, for stock and giveaways (`most_wanted_glazes`). Cleared when an account is deleted
- Notifications (/notifications, the bell in the header with an unread count): your piece went into a kiln load or was fired (also when added to a load already fired), the studio reported a problem with it, someone followed you or saved your piece, or a suggestion came in for a collection you own or edit. Written only by database triggers (`notifications` table), never for your own actions; opening the page marks them read, and "Clear all" empties it
- Public profile pages at `/u/<username>`

**Milestone 2a: Catalog and private testing**

- Private testing mode: sign-up needs an invite code and search engines are asked to stay away; one button in Admin opens the site to the public
- Admin area at `/admin` (admins only; everyone else sees "not found")
- Glaze and clay body catalog: brand, line, code, name, type, cones, finish and colour tags
- Add one at a time, bulk paste from a spreadsheet, edit, mark discontinued, delete
- Starter catalog: about 2,400 glazes and underglazes and 200 clay bodies (Amaco, Mayco, Spectrum, Coyote, Laguna, Speedball, Kiwi, Tucker's, PSH, Plainsman and more), loaded with one button

**Milestone 2b: Glaze collections**

- Anyone signed in can start unlimited collections (a studio shelf, a personal kit) and becomes the owner
- Add glazes and clay bodies from the catalog by search, or a whole brand line at once
- The owner and the editors they invite (by username) add, remove and retire items; retired items stay on old projects but stop counting as "what I have"
- Only the owner renames, deletes or manages editors
- Anyone can join a collection in one tap, with no approval and no edit rights; leaving stops it counting toward their matches
- Collections are public and show on members' profile pages

**Milestone 3: Project log**

- Start a project for a piece: title, clay body, photos, notes; "My projects" lists in-progress and completed ones
- Add glaze layers (glaze, method, amount in coats or seconds, where, techniques) and firings (bisque or glaze, cone or temperature, atmosphere, kiln, schedule, spot in the kiln) in any order
- After a glaze firing: outcome tags (looks great, ran, crawled…)
- Glaze and clay pickers search the catalog as you type ("pc 20", "amaco blue rutile") and show your collections and recently used items first
- Photos are resized and stripped of location data in the browser; unfired glaze photos are labelled "before firing"
- Projects are public from the start, labelled "Work in progress" until the potter taps "Mark complete" on the project (it needs a photo; nothing else changes). A project's main photo is its last photo added, unless the potter picks another ("Make main photo" on any photo in the log, `projects.hero_photo_id`); projects show on the profile and home page
- "Can't find it?" in the glaze and clay pickers: members add a missing item (usable straight away, marked Unverified) or, for glazes, their own recipe. Admins approve, edit or merge new items under Admin → Review; merging moves projects and collections to the existing item
- Collection owners and editors also get "Can't find it?" on the collection's add page (glazes and clay bodies): the new item goes into the catalog as Unverified and straight onto the shelf
- Members suggest glazes or clay bodies for a collection they've joined (/collections/[id]/suggest), including ones they add with "Can't find it?"; owners and editors see Suggestions on the collection page (and a count on the header's Collections link) and add or dismiss them
- Custom recipes, for glazes and for clay (stained clay bodies, wild clay), live in the catalog under the "Custom recipe" brand (line "by @username"), with optional ingredients or notes; each has a page at /recipes/[id], and members manage theirs under My recipes
- Reglazes: each glaze firing is its own result, made of every glaze layer logged before it. Blue Rutile + Iron Lustre fired, then Sangria added and fired again, gives two results, and both count (the `firing_results` view)
- Studio firings: a collection's owner and editors save its standard firings (e.g. "Studio bisque, cone 04", "Glaze, cone 6"); members of the collection pick one when logging a firing and the cone, atmosphere, kiln and schedule fill in. In a studio, firings belong to a kiln (`collection_firings.kiln_id`, or none for "any kiln"): the collection's "Kilns" tab shows each kiln with its firings and "+ Add a firing for" it; starting a load groups firings by kiln and picks the firing's kiln; members see "Studio · Kiln" in their firing picker. Visitors and non-studio collections see a plain "Firings" list
- Studios: a collection's owner can make it a studio (Settings → Studio). Studios are joined only with an invite: a QR code (on the People page, and a printable poster at /collections/[id]/people/poster), the link, or the 8-letter code (/join/CODE, or "Have a code?" on Collections); the owner makes members managers (the collection's editors) and managers remove members (/collections/[id]/people). A studio can be members-only, hiding its page, shelf, firings and members from outsiders (projects stay public)
- Sharing a collection that isn't a studio: "Share" on its page (/collections/[id]/share) gives a link, a QR code and, once the owner or an editor makes one, an 8-letter share code. Anyone can see and pass on an open collection's code (they're kept in `studio_invites` too); /join/CODE and "Have a code?" work for both. Turning a collection into a studio makes a fresh, private code
- Studio kilns (/collections/[id]/kilns): name, type, how it is controlled (any of manual switches or dials, kiln sitter, backup timer, digital controller); a manual kiln says whether it has on/off switches or dials and how many, with optional names (blank ones become "Switch 2", "Dial 1"…) and, for dials, their settings (Low, Medium, High; 1 to 10; anything), which are what the firing log offers (`studio_kilns.switch_kind`, `dial_settings`; older kilns keep Off / Low / Medium / High plus a typed setting), when the elements were last replaced; shows firings logged in all and since new elements, and kiln health: each firing's heating rate charted over time with a warning when recent firings heat 15%+ slower than the first ones after new elements (`kilnHealth`). Each firing log charts temperature over time
- Problems when unloading: on a fired load, the owner and managers flag pieces whose glaze ran or spat/sprayed, that stuck to a kiln shelf or cookie, cracked or blew up, with a note and up to 6 photos (`set_kiln_load_problems`). The load and its firing log list them, the potter sees them on their project, and "glaze ran" also tags the piece's firing as ran (taken off again if unflagged, never touching a "ran" the potter set)
- Firing log (a kiln load's "Firing log" tab): which kiln, then timed entries (started, switch changes, temperature readings, vent/peephole, notes, shut off), entered at the kiln or afterwards ("Earlier…"), with elapsed time and degrees per hour between readings; witness cone results; photos. Members of the studio can read it; the owner and managers write it. Stored as plain rows (`kiln_load_events`, `kiln_load_cones`, `kiln_load_photos`) ready for analytics later
- Kiln loads (/collections/[id]/kiln): the owner and managers start a load from one of the studio's firings or a custom one (optionally saved as a studio firing), pick pieces from members' projects (ready ones first: greenware for bisque, freshly glazed for glaze), and keep its firing log; a load can also just record how full the kiln was, for pieces that aren't on the site. Logging the shut-off fires the load (even an empty one), and a shut-off can be logged with only its day when nobody saw the sitter drop: it adds a firing step, owned by the potter, to every piece's timeline (`fire_kiln_load`); potters can mark a piece "ready to fire" (`projects.ready_to_fire_at`, cleared by a trigger once it gets a firing step), which lists it first when loading; someone in more than one studio picks which studio (`ready_to_fire_studio`), and only that studio sees it first; pieces can also be added after a load was fired (`add_to_fired_kiln_load`: they get the firing dated that day); potters see "In the kiln" on their project, can take their piece out before firing, and are prompted to add photos and results afterwards. The owner and managers can delete a load; deleting a fired one ("Delete this firing", for tests or mistakes) also takes its firing off every piece's timeline, except steps the potter already added photos, notes or results to (`delete_kiln_load`)
- Firings are their own records; a catalog item used in a project can't be deleted, only discontinued

**Milestone 4: Catalogue and matching** (in progress)

- /catalogue: every glaze firing with a photo, newest first, plus pieces not glaze fired yet, with their main photo and no label (the `catalogue_items` view; each piece shows with its main photo, so pieces logged after the fact show too), with a shop-style filter bar ("+ Add filter"): glaze (several at once, "all of these on one piece" or "any of these"), glaze colour, finish, brand, glaze or underglaze, custom recipes, clay body, clay colour, clay type, cone, atmosphere, kiln, collection (members: chosen shelves or all they've joined), outcome, hide outcome, application, technique and potter (firing filters like cone or outcome only match fired pieces). Filters live in the address (shareable); the `catalogue(p jsonb)` database function does the matching. Each collection links to the pieces made with its glazes
- Glaze colour and finish come only from potters: when logging a glaze firing they tick the colours and finish it actually came out, never the colour on the jar
- Clay colour comes from the catalog: a colour word in a clay's name tags it automatically ("speck" adds speckled), for existing and new clays; otherwise the first potter to log a glaze firing on that clay is asked its colour (the first answer stands). Admins correct them under Admin → Clay colours. The "Clay colour" filter finds pieces on any clay body of that colour
- Favourites: the ♡ on any result saves it to "Try later", and members make their own folders (up to 50) under Saved (/saved). Folders are private
- Visitors see the photos everywhere, but a project's details (clay, layers, firings, notes) and recipe ingredients need an account. This is a sign-up nudge in the pages, not a privacy setting: public projects stay readable through the API

- Glaze pages (/glazes/[id]) and clay body pages (/clays/[id]): what it is, every piece made with it ("on its own" for glazes), what it's most often layered with (or the glazes used most on a clay), quick cone/atmosphere/clay colour filters, whether it's on your shelf (or a link to suggest it), and ratings. Glaze and clay names link here from timelines, projects and collections; custom recipes keep their recipe page
- Ratings: 1 to 5 stars and an optional note on a glaze, clay body or recipe, one per member, only from members who've logged a piece with it (enforced in the database). Merging a duplicate moves its ratings
- Profiles and following: a potter's profile has tabs for their projects, recipes and collections, with follower and following counts and lists. Members follow potters from a profile or any list of people; /following shows the newest pieces from the potters you follow, or from everyone in your studios (the collections you've joined), with suggested potters to follow. Home shows "From people you follow" to members

### Making someone an admin

In the Supabase SQL editor:

```sql
insert into public.admins (user_id)
select id from public.profiles where username = 'their_username';
```

## Tech

- [Next.js](https://nextjs.org) 16 (App Router) + TypeScript + Tailwind CSS
- [Supabase](https://supabase.com): Postgres database, sign-in, photo storage
- Hosting: [Vercel](https://vercel.com)

## Run it on your computer

Needs Node.js 20+ and Docker (for a local Supabase).

```bash
npm install
npx supabase start          # local database, auth and storage
cp .env.example .env.local  # then paste the URL and publishable key it printed
npm run dev
```

Open http://localhost:3000. Emails sent locally (confirmation, password reset) appear at http://127.0.0.1:54324.

## Put it online

### 1. Supabase (database and accounts)

1. Create a free project at [supabase.com](https://supabase.com).
2. Apply the database setup in `supabase/migrations/`: either run `npx supabase link` then `npx supabase db push`, or paste each file into the SQL editor in order.
3. **Authentication → URL Configuration**: set Site URL to your live address (e.g. `https://mudroom.4pottery.ca`) and add `https://<your address>/**` to Redirect URLs.
4. **Authentication → Emails → Templates**: paste `supabase/templates/confirmation.html` into "Confirm sign up", `recovery.html` into "Reset password" and `email_change.html` into "Change email address". Their links go to `/auth/confirm`, a page with one button that uses the one-time code: links work in any browser (not only the one the email was asked from, e.g. the home-screen app vs. Safari), and email scanners that open links can't use them up
5. **Project Settings → API**: copy the project URL and the publishable (or anon) key.

### 2. Vercel (hosting)

1. Import this GitHub repo at [vercel.com/new](https://vercel.com/new).
2. Add the environment variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (your live address)
   - `NEXT_PUBLIC_AUTH_PROVIDERS` (leave empty until Google/Apple are set up)
3. Deploy. Every push to `main` redeploys.

### 3. Google and Apple sign-in (optional)

- **Google**: create an OAuth client in Google Cloud, then enable Google under Supabase **Authentication → Providers**. Add `google` to `NEXT_PUBLIC_AUTH_PROVIDERS`.
- **Apple**: needs an Apple Developer account (about $99/year). Enable Apple in Supabase the same way, then add `apple`.

Buttons only appear for providers listed in `NEXT_PUBLIC_AUTH_PROVIDERS`.

## Project layout

```
src/app/                 pages and routes
  auth/actions.ts        sign-up, sign-in, profile and settings actions
  auth/callback/         return point for email links and Google/Apple
src/components/          shared UI
src/lib/supabase/        Supabase clients (browser, server, proxy)
src/lib/image.ts         resizes photos and strips location data before upload
src/app/admin/           admin area: catalog and private testing mode
src/data/                starter glaze and clay catalog
src/proxy.ts             keeps sessions fresh; guards signed-in-only pages
supabase/migrations/     database tables, security rules and storage
```
