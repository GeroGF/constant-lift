<div align="center">

<img src="public/wordmark.png" alt="Constant Lift" width="480">

### Don't drop it.

Hevy remembers every workout.<br>
**Constant Lift notices when they stop, and helps people come back.**

[**Try the demo**](https://constant-lift-chi.vercel.app/demo) &nbsp;&nbsp;|&nbsp;&nbsp; [**Connect your Hevy**](https://constant-lift-chi.vercel.app) &nbsp;&nbsp;|&nbsp;&nbsp; [**Full guide**](docs/guide.md)

<br>

<img src="docs/phone.png" alt="Four phone screens: home with a 17-week streak, the next session, the calendar and the trophies" width="860">

</div>

<br>

## The idea

A workout log can't tell a planned rest from the start of quitting: both look like an empty week. Constant Lift learns each person's rhythm, asks when something looks off, and has an easy session ready for the day they go back.

There's no account to create and nothing extra to log. It works from the workouts that are already in Hevy.

## What it does

<table>
<tr>
<td width="50%" valign="top">
<h3>Notices when you stop</h3>
<img src="docs/break.png" alt="Six days off. Rupert the cat asks if it was rest or slipping">
<br><br>
It compares each break with your own normal rest, not with a fixed number of days. Holidays, injuries and exams never count against you.
</td>
<td width="50%" valign="top">
<h3>Brings you back gently</h3>
<img src="docs/way-back.png" alt="The way back after 24 days off, in three steps: 85%, 90% and 100%">
<br><br>
Your last workout with about half the sets and a bit less weight, adjusted to how you came back from other breaks. One tap saves it to Hevy.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<h3>Plans what's next</h3>
<img src="docs/session.png" alt="The next session, with a note: you haven't trained core in 6 weeks">
<br><br>
Built from your own exercises and the weights your gym has. It spots the muscles you leave behind, and you can swap or remove any exercise.
</td>
<td width="50%" valign="top">
<h3>Shows the whole picture</h3>
<img src="docs/calendar.png" alt="A cork board with the month in coloured plates, and the sets per week for each muscle">
<br><br>
Every workout is a coloured plate on the calendar. Below it, how many sets each muscle gets per week.
</td>
</tr>
</table>

**And a reason to keep going.** Headbands, trophies and a monthly nickname for showing up, never for lifting more. A letter you write to yourself for the day you don't feel like going. And an optional notification that stops with one tap.

## How it works with Hevy

| Hevy API | What it's used for |
| --- | --- |
| OAuth 2.0 | Signing in. It asks for `read-workout`, `read-exercise` and `modify-routine`, and nothing else |
| `GET /v1/workouts` | Your rhythm, your streak and the weights you lift |
| `GET /v1/exercise_templates` | Which muscles each exercise trains |
| `GET /v1/routines` | Finding its own two routines, and the rest times you already use |
| `POST` and `PUT /v1/routines` | Saving the easy session and the next session, always in the same two routines |
| `workout.created` webhook | The "Good job!" notification |

## Privacy and security

- **Your data stays yours.** It never changes a workout, and it only writes to the two routines it creates.
- **It stores as little as it can.** Without notifications, nothing is saved on the server. With them, the Hevy connection is encrypted, and it's all deleted the moment you turn them off.
- **The browser is never trusted.** Access tokens stay out of reach of the page's code, and every session is worked out again on the server before it's saved.
- **No ads, no analytics, no tracking.** The [privacy page](https://constant-lift-chi.vercel.app/privacy) lists everything in plain words.

## Built with care

- **Six languages:** English, Spanish, French, German, Italian and Portuguese.
- **Phone and computer,** in light and dark mode, and it installs like an app.
- **More than 180 automated tests,** some of them with thousands of made-up training histories.
- **Small:** Next.js, React and TypeScript, with Postgres only for notifications.
- **Careful with health:** its advice is cautious and based on published research about [training volume](https://pubmed.ncbi.nlm.nih.gov/34125411/), [stopping](https://pubmed.ncbi.nlm.nih.gov/23529287/) and [maintaining](https://pubmed.ncbi.nlm.nih.gov/33629972/). It isn't medical advice, and with an injury it doesn't suggest a session.

## Run it yourself

You need [Node.js](https://nodejs.org) 20.9 or newer, and an app from [developers.hevy.com/apps](https://developers.hevy.com/apps) with the three permissions above and this redirect URI: `http://localhost:3000/api/auth/hevy/callback`

```bash
git clone https://github.com/GeroGF/constant-lift.git
cd constant-lift
npm install
cp .env.example .env   # paste your client ID and secret here
npm run dev
```

Then open http://localhost:3000. `npm test` runs the tests.

<details>
<summary><b>Turn on notifications</b> (optional)</summary>

<br>

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | A Postgres database, such as [Neon](https://neon.com). The tables are created by themselves |
| `CRON_SECRET` | Any long random text. Vercel uses it to run the daily check in `vercel.json` |
| `BREVO_API_KEY`, `EMAIL_FROM` | Only if you also want email, with [Brevo](https://www.brevo.com) |

For the "Good job!" notification, add `https://your-site/api/hevy` as the webhook URL of your Hevy app. Hevy signs each message, and anything without that signature is turned away.

</details>

---

<div align="center">

<img src="public/rupert.webp" alt="Rupert, a grey and white cat with a white headband" width="120">

**Rupert is waiting for you.** Questions or ideas? [Write to me on Reddit](https://www.reddit.com/user/Lumpy-Box4436/).

<sub>An independent companion for Hevy. Not affiliated with or endorsed by Hevy. Artwork made with AI.</sub>

</div>
