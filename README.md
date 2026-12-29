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

You need Node 22 and Docker.

```sh
npm install
npx supabase start          # prints the URL and the publishable key
cp .env.example .env.local  # paste them here
npm run dev
```

`npm test` checks the calculations. `npm run test:db` checks sign-up, sharing, live updates and access rules against the local database.

## How it is built

A React app (Vite) that talks directly to Supabase. There is no server of its own. Row-level security in `supabase/migrations` limits each person to their own household, so the publishable key can safely ship in the page. Every change sends the changed table's name on the household's private channel, and the other device reloads that table.

## Hosting

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` in the host's build settings. In Supabase, under Authentication, set the site URL to the app's address. Supabase's built-in email only reaches members of the Supabase organization, so either turn off "Confirm email" or connect an email provider. Password reset emails have the same limit.
