# usc-booth-booking

Booth selection portal for the NUS ECE Internship & Career Fair 2027 (Thursday 21 January 2027, EA Atrium and Foyer).

Companies sign in with the email on their registration form, pick a booth on the floor plan, and get a confirmation email. USC signs in with eceusc@nus.edu.sg to see who has which booth.

## Links

- **Live portal:** https://usc-booth-booking.vercel.app
- **Test site:** https://usc-booth-booking.vercel.app/demo. Same portal with sample companies. Nothing is saved or emailed, so share it freely. The strip at the top switches between a Standard company, a Silver sponsor, a Gold sponsor, the view before opening, and the USC page.
- **Setup check:** https://usc-booth-booking.vercel.app/api/health lists what is still missing.

## Going live

1. **Firebase.** Create a project at console.firebase.google.com. Open Firestore Database, create it in production mode, location `asia-southeast1` (Singapore). Then Project settings, Service accounts, Generate new private key. Keep that file private.
2. **Sending account.** On the USC Gmail, turn on 2-Step Verification, then create an app password for this portal.
3. **Vercel.** Import this repo. Framework preset: Other. Leave the build settings as they are. Add the environment variables from `.env.example`, then deploy. If you add or change a variable later, redeploy. Then open `/api/health` on your site: it should say `"ready":true`, or tell you what is missing.
4. **First sign-in.** Open the site, click **USC login** in the footer, and enter the code sent to eceusc@nus.edu.sg.
5. **Load the companies.** Click **Import registrations** and choose the CSV of the registration form responses. Importing again later only adds what is new. Check each tier.
6. **Check the opening time** at the top of the USC page. It starts as Wednesday 6 January 2027, 10AM Singapore time, with no closing time.
7. **Do one full test.** Click **Add company**, call it Test, and enter your own or a colleague's email, set the opening time to now, book a booth as them, check the email arrives, then release the booth, remove the test company and set the time back.
8. Send companies the link.

## Rules

- Gold sponsors can pick Gold, Silver or Standard booths. Silver can pick Silver or Standard. Standard picks Standard. R1 to R4 are registration counters and cannot be booked.
- One booth per company, first come, first served. Choosing a booth holds it for 3 minutes.
- Booked and held booths are grey for everyone else. Companies never see who took a booth.
- Only USC can move or release a confirmed booking.

## USC page

- **Bookings.** Click a company to change its tier, people or booth, resend its confirmation, or get a sign-in code to read out if the email never reached them. Click a free booth on the map to give it to someone.
- **Floor plan.** Drag, turn, add, rename or remove booths. A booked booth cannot be removed until its company is moved.
- **Download list.** A CSV of every booth, company and contact.

## Running it on a laptop

```
npm install
npm run dev     # http://localhost:3000, emails are printed in the terminal, bookings go to .data/
npm test
```

## Where things are

- `public/` the site. `layout.js` is the starting floor plan, `rules.js` holds every booking rule, `scene.js` and friends are the 3D hall.
- `api/` and `server/` the backend. All data is one Firestore document, `portal/main`, plus short-lived sign-in codes.
- `public/demo.js` is the pretend server behind the test site. `nav.js` and `crowd.js` move the people in the 3D hall.
- `public/credits.txt` lists the 3D models, textures and fonts used.

If a laptop struggles with 3D, add `?flat` to the address. Everything still works on the flat plan.
