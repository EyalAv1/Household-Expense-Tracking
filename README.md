# Kupa (קופה)

A shared household budget for two people, in Hebrew and English. Both partners sign in with their own account and see each other's changes right away.

- **Overview:** what is free to spend this month, the year's income and expenses, a projection to December, spending by category, and tips based on your own numbers.
- **History:** every income and expense, with category, who paid and the payment method. Exports to Excel (CSV).
- **Ahead:** future one-off expenses, recurring bills and income, and purchases in installments.
- **Goals:** savings for something specific, with the monthly amount needed to get there.
- **Settings:** the monthly savings target, category budgets, and the invite link for your partner.

## How the numbers work

- Free to spend = income (received and expected this month) − expenses − bills still to come − what is left of the monthly savings target.
- Money put into a goal counts as an expense, and money taken out counts as income. It still counts as saved, and it uses up the monthly savings target.
- An entry with a future date waits under Ahead. Once the date arrives, one of you confirms that it happened.
- Recurring items post themselves on their day.
- The projection adds everyday spending, which is the median of your last three full months without recurring bills.

## Run it locally

You need Node 22 and Java 25 (the Firebase emulators run on it).

```sh
npm install
cp .env.example .env.local  # points the app at the emulators
npm run emulators           # leave this running
npm run dev                 # in a second terminal
```

`npm test` checks the calculations. `npm run test:db` starts its own emulators, so stop yours first. It checks joining, live updates, conflicting edits, recurring items and the access rules.

## How it is built

A React app (Vite) that talks directly to Firebase: Authentication for the accounts and Firestore for the data. There is no server of its own. `firestore.rules` limits each person to their own household, so the web API key can safely ship in the page. Each household is one document with its records in collections under it, and both devices listen to them live.

- Every change runs as a Firestore transaction. It either reaches the server or shows an error, and an edit to an outdated version is refused.
- Recurring items get fixed ids and a counter, so two devices can't record the same payment twice.
- An invite code works once, within 7 days.

## Hosting

1. Create a Firebase project with Email/Password sign-in and a Firestore database (Standard edition, production mode).
2. Paste `firestore.rules` into Firestore Database > Rules and publish it. Repeat this whenever the file changes.
3. Set `VITE_FIREBASE_API_KEY` and `VITE_FIREBASE_PROJECT_ID` in the host's build settings. Leave `VITE_FIREBASE_EMULATOR` out.
