<div align="center">

<img src="public/wordmark.png" alt="Constant Lift" width="520">

### Don't drop it.

**Hevy remembers the workouts you do. Constant Lift notices the ones you stop doing, and helps you go back.**

### [Try the demo](https://constant-lift-chi.vercel.app/demo) &nbsp;|&nbsp; [Connect your Hevy](https://constant-lift-chi.vercel.app)

No account needed for the demo. Works on your phone and your computer.

<img src="docs/break.png" alt="Rupert the cat crying after six days off, asking if it was rest or slipping, with a sealed letter from yourself and a 16-week streak" width="860">

</div>

## What is it?

A companion for [Hevy](https://www.hevyapp.com). Connect your account and Rupert, a very strong cat, answers three questions:

1. **Am I showing up?**
2. **Am I keeping up with my own goal?**
3. **I've been away. How do I go back?**

Four tabs, each with its own view (on your phone, swipe between them): his gym at home, a cork board for the calendar, the trophy corner, and the gym at sunset.

<img src="docs/phone.png" alt="Four phone screens. Home: Rupert lifting two dumbbells in his gym, with a 16-week streak. Calendar: a cork board with coloured plates. Trophies: the headbands and a wooden showcase. What if: a kettlebell slider in the gym at sunset" width="860">

## Try it without an account

Open the [demo](https://constant-lift-chi.vercel.app/demo). The workouts are made up, but the maths is the same one real accounts get. Slide from "in rhythm" to 24 days off and watch what Rupert does, and how the whole page changes colour with him. Go all the way to **Back again** to see him celebrate.

## Rest or slipping?

Hevy stores the workouts you do, not the reasons you skip one. A planned rest and a missed day look the same. So Constant Lift doesn't guess. **It learns your rhythm, and asks when something looks off.**

```mermaid
flowchart LR
    A[Days since your<br>last workout] --> B{Longer than<br>your normal rest?}
    B -- No --> C[Keep lifting]
    B -- Yes --> D{Rupert asks:<br>rest or slipping?}
    D -- It was planned --> E[Noted.<br>It doesn't count]
    D -- I'm injured --> F[Heal first]
    D -- Slipping --> G[Easy session<br>to go back]
```

Your normal rest is personal. Someone who trains four times a week might get asked after 5 days, and someone who trains once a week after 11.

## The way back

Your last workout, made easier: **about half the sets and a bit less weight**. One tap saves it to Hevy as a routine.

<img src="docs/way-back.png" alt="Six days off, with an easier version of the last workout ready to save to Hevy" width="860">

| Time off | Suggested weight |
| --- | --- |
| Up to 9 days | 5% less |
| Up to 3 weeks | 15% less |
| Longer | 20% less |

These are cautious starting points, not science, so you can change them. If something hurts, it won't suggest a session at all.

**Just curious?** Open **What if** and drag the kettlebell to see what would happen if you stopped today. It shrinks as the days go by, and the number on it is how much of your usual weight to go back with. Below it, the three muscles that have waited longest, and a bar for every one of them if you want to see more.

<img src="docs/kettlebell.png" alt="The same slider at 0, 6, 12 and 24 days off: the kettlebell goes from a big blue 100% to a small pink 80%, and the cat gets sadder" width="860">

## A letter from you to you

When you're doing well, Rupert asks what you'd write to yourself for a day you don't feel like going. You write it on a sheet of paper, it folds into an envelope, and it disappears so you can forget about it. **The day you start to slip, the envelope is waiting next to him.** Pull the flap up with your finger, and the letter comes out:

<img src="docs/letter.png" alt="On the left, the envelope with its paw seal and the flap half open. On the right, the handwritten letter: Don't quit now. This summer you're doing that first weighted pull-up" width="860">

When you're back in the gym, he asks for a new one for the next time it gets hard. The ones you've opened stay under the trophy showcase, so you can read them again or delete them.

The notification only says there's a letter. You read it on the page, never on your lock screen.

No app knows why you started. You do.

## A nudge on your phone, and an easy way out

Press **Notify me** and Rupert checks once a day. He sends a notification when a break gets longer than **your** normal rest, once more if it doubles, and then he stops. He stays quiet while you're on holiday, injured, or busy with exams.

- **One tap to stop.** Every notification has a **Stop notifying me** button. It works without opening anything, and deletes everything that was stored.
- **It was planned.** One tap, and Rupert goes back to sleep.
- **Need a break from the breaks?** Pause notifications for a month.

Works on Android and computers straight away. On iPhone (iOS 16.4 or newer), add the page to your Home Screen first; the notification opens the page, where the stop button is waiting.

## Meet Rupert

<img src="public/rupert.webp" alt="Rupert, a grey and white cat with a white headband, talking" width="200" align="right">

Rupert is the cat. The first time you open the page he shows you around in seven steps, lighting up each part while he explains it. You can skip it, and the **?** button at the top brings him back.

You can tell how you're doing by looking at him, and by the colour of the whole page: blue when you're in rhythm, purple when you start to slip, grey and rainy on a long break, orange the day you come back.

| <img src="public/mascot.webp" alt="Cat lifting a dumbbell" width="170"> | <img src="public/mascot-sad.webp" alt="Sad cat sitting down" width="170"> | <img src="public/mascot-injured.webp" alt="Cat with his arm in a sling" width="170"> | <img src="public/mascot-away.webp" alt="Cat in sunglasses on a deck chair" width="170"> |
| :---: | :---: | :---: | :---: |
| **In rhythm** | **Away longer than usual** | **Injured** | **On holiday** |
| Keep lifting. | He asks if it was rest, and has an easy session ready. | Heal first. The bar can wait. | Enjoy it. It doesn't count as a break. |

When you're in rhythm, he copies your last workout:

| <img src="public/mascot.webp" alt="Cat pressing a dumbbell overhead" width="170"> | <img src="public/mascot-curl.webp" alt="Cat curling a dumbbell" width="170"> | <img src="public/mascot-deadlift.webp" alt="Cat lifting a barbell off the floor" width="170"> | <img src="public/mascot-double.webp" alt="Cat holding up two huge dumbbells" width="170"> |
| :---: | :---: | :---: | :---: |
| **Push**, and anything else | **Pull** | **Legs** | **Full body** |

Meet your goal for the week and he holds up both dumbbells until Monday, whatever you trained.

The longer you're away, the worse he takes it. It depends on **your** rhythm, not on a fixed number of days:

| <img src="public/mascot-sad.webp" alt="Sad cat sitting down" width="170"> | <img src="public/mascot-very-sad.webp" alt="Cat curled up and crying" width="170"> | <img src="public/mascot-broken.webp" alt="Cat lying in a puddle of tears" width="170"> |
| :---: | :---: | :---: |
| **Past your limit** | **Twice your limit** | **Four times your limit** |
| For example, 5 days | 10 days | 20 days |

Tap him. He likes it.

## How to read the calendar

<img src="docs/calendar.png" alt="A cork board with the month pinned to it, every workout a coloured weight plate, and a yellow note with the details of the last one" width="860">

| You see | It means |
| --- | --- |
| 🔵 **Blue plate** | Push day: chest, shoulders, triceps |
| 🟣 **Purple plate** | Pull day: back, biceps, forearms |
| 🟢 **Green plate** | Leg day: quads, hamstrings, glutes, calves, inner and outer thighs |
| 🩷 **Pink plate** | Upper body: push and pull together, such as an arm day |
| 🟠 **Orange plate** | Full body: legs with anything else |
| 🟡 **Yellow plate** | Only abs or cardio, or a workout you did but didn't log |
| 🌙 **Moon** | Rest you planned |
| ☀️ **Yellow band** | Holiday |
| ⭕ **Dashed circle** | Your break got longer than your normal rest |
| 🏋️ **The bar beside each week** | One plate per workout. `4/4` means you did your usual four |

A workout gets a single colour when at least three quarters of its sets go there. Tap any day to see the full workout, or go back through the months to your very first one.

**Going on holiday?** Press **I'm going away** on the home tab (under **Why did I miss?** if you're already on a break) and choose how many days. They fill in on the calendar by themselves, and none of them count as a break.

## Keep the flame, earn the headband

Every week with at least one workout keeps your **streak** going, counted the same way Hevy does. The flame lights up with the week's first workout.

<div align="center">

<img src="docs/headbands.png" alt="The cat with each headband: white, yellow, orange, green, blue, brown, black, gold and sunrise" width="860">

</div>

The **headband** works like karate belts: white, yellow, orange, green, blue, brown, black and, above them all, gold. It goes by **your own goal**: if you usually train four times a week, a week with four counts. Gold takes 16 of those weeks, whether your goal is two workouts or six.

- Train less than usual and you stay where you are.
- Miss a whole week and you drop one colour, never all the way to white.
- **Come back after losing a streak and Rupert wears the sunrise that week**, because coming back is the hard part. Your own colour is back the week after.
- **Holidays, sickness, injuries and exams never take anything away.**

<div align="center">

<img src="docs/back.png" alt="You're back. That was the hard part. The cat lifts a barbell wearing the sunrise headband" width="860">

</div>

Proud of it? **Share my streak** makes a story-sized picture: Rupert on his own trophy, surrounded by fire, with your weeks, your nickname and your Hevy username. It's drawn on your device and isn't uploaded anywhere.

<div align="center">

<img src="docs/share.png" alt="Two pictures to share: 16 weeks in a row with the black headband, and 1 week in a row with the sunrise headband, both surrounded by fire" width="480">

</div>

## A new nickname every month

On the first visit of each month Rupert gets a nickname, made of three parts:

| Part | Where it comes from | For example |
| --- | --- | --- |
| **Rank** | How many weeks you met your goal | Intern, Grafter, Beast, Big Boss, Legend |
| **Body** | What you trained most | Chicken Breast, Wardrobe Back, Ham Legs |
| **Habit** | When or how you usually train | the Early Bird, the Nap Skipper, the Endless |

That's 175 nicknames, from *Beast Chicken Breast* to *Intern Burrito Body the Nap Skipper*. The harder one is to get, the rarer it is: **common** (grey), **uncommon** (green), **rare** (blue), **epic** (purple) and **legendary** (gold), and the last two shine. The odds are our own estimate, and a slow month can still give you a legendary one. Tap it and you get a diploma in its colour, signed by Rupert and dated, and under it, where the name comes from.

<div align="center">

<img src="docs/diploma.png" alt="A green diploma with the nickname, its rarity, the date and his signature. Under it, how many weeks you met your goal, what you trained most and when" width="520">

</div>

The nickname is also on your showcase and on the picture you share. And every month you finish hangs on the wall of the Trophies tab, **rarest first**, with the streak you had back then:

<div align="center">

<img src="docs/nicknames.png" alt="Three small diplomas on the wall, one green and two grey, each with a nickname, its month and the streak at the time" width="700">

</div>

They're worked out from your Hevy history, so your old months are there from the first day. Months with fewer than four workouts are left out.

## Trophies for showing up

A wooden showcase with twenty-five trophies on glass shelves and three framed medals, and none of them for lifting more. They're for showing up: your first workout, your hundredth, a full month, a session before the sun, or a short one that still counts. They come from your real Hevy history, so if you tap one it tells you **the day you first won it** and **how many times** you've won it since, even if that was before you connected. The rest stay in the dark until you discover them. Win one, or win it again, and it drops onto its stand with confetti the next time you open the page.

<div align="center">

<img src="docs/trophies.png" alt="A wooden showcase with trophies on glass shelves and framed medals, some won and some still in the dark" width="860">

</div>

## Pick your phase

Life changes, and your goal should too. Go to **Calendar**, press **Change** next to your goal and tell Rupert:

| Phase | What changes |
| --- | --- |
| **I want to lift more** | You choose more days a week, and it lists the lifts you've held for two sessions and could take up |
| **Keep my rhythm** | It follows what you usually do |
| **I'm busy for a while** | You choose fewer days, or none, and a date to go back to normal. Exams don't count against you |

## In your language

English, Spanish, French, German, Italian and Portuguese. It opens in English, and the flag at the top changes it. Exercise and routine names come from Hevy, so they stay the way you see them there.

## Good to know

- **It never claims to measure your muscle.** It talks about general risk, based on research about [stopping](https://pubmed.ncbi.nlm.nih.gov/23529287/) and [maintaining](https://pubmed.ncbi.nlm.nih.gov/33629972/) training. It isn't medical advice.
- **It asks for three permissions:** read your workouts, read your exercises, and manage routines. It only ever changes the one routine it made.
- **It stores as little as it can.** Without notifications, nothing is saved on the server: the days you explain, your phase, your letters and your trophies stay in your browser. With them on, it keeps the address of your browser's notification service, your Hevy connection (encrypted), your phase, the days you explained, the letter that's waiting for you and the date of your last workout. Turn them off or disconnect, and it's all deleted. The [privacy page](https://constant-lift-chi.vercel.app/privacy) lists everything.
- **It needs about four weeks of workouts** before it can tell a rest from a break.

## Run it yourself

You need [Node.js](https://nodejs.org) 20.9 or newer.

**1. Create an app** at [developers.hevy.com/apps](https://developers.hevy.com/apps) with this redirect URI:

```
http://localhost:3000/api/auth/hevy/callback
```

and these scopes: `read-workout`, `modify-routine`, `read-exercise`.

**2. Download and set up:**

```bash
git clone https://github.com/GeroGF/constant-lift.git
cd constant-lift
npm install
cp .env.example .env
```

**3. Paste your client ID and secret** into `.env`, then start it:

```bash
npm run dev
```

**4. Open** http://localhost:3000 and press **Connect with Hevy**.

**Notifications are optional.** Without the first two variables, everything else works the same. The last two add email as an alternative:

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | A Postgres database, such as [Neon](https://neon.com). The tables are created by themselves |
| `CRON_SECRET` | Any long random text. Vercel uses it to run the daily check in `vercel.json` |
| `BREVO_API_KEY` | Optional. An API key from [Brevo](https://www.brevo.com) |
| `EMAIL_FROM` | Optional. The sender address you verified in Brevo |

<details>
<summary><b>For developers</b></summary>

<br>

Built with Next.js, React and TypeScript. Run the tests with `npm test`.

| File | What's inside |
| --- | --- |
| `lib/rhythm.ts` | Learns your normal rest and finds longer breaks |
| `lib/muscles.ts` | Decides what each workout was: push, pull, legs, upper or full body |
| `lib/trophies.ts` | Finds the trophies in your history, with the day you earned each one |
| `lib/nickname.ts` | Works out the nickname of the month |
| `app/letter.tsx` | The envelope that opens and the letter inside |
| `lib/note.ts` | The letter you write to yourself |
| `lib/marks.ts` | The days you explain: rest, holiday, sick, not logged |
| `lib/phase.ts` | Your goal for now, and the lifts ready to go up |
| `lib/band.ts` | The weekly streak, and the headband you earn by meeting your goal |
| `lib/pose.ts` | What the cat is lifting, from your last workout |
| `lib/comeback.ts` | Builds the easier session |
| `lib/alerts/` | Who gets a notification, when, and what it says |
| `app/calendar.tsx` | The cork board: the month, the day and your goal |
| `app/tour.tsx` | Rupert's guided tour |
| `app/share.ts` | Draws the picture of your streak, on your device |
| `public/sw.js` | Shows the notifications and answers their buttons |
| `lib/i18n/` | All the texts, one file per language |
| `lib/demo.ts` | The made-up lifter behind the demo |
| `lib/hevy.ts` | Everything that talks to the Hevy API |

**How the limit is set:** it takes your rests from the last 12 weeks, finds the length that 90% of them stay under, and adds half again as margin. It's never less than 4 days.

</details>

## What's next

Sync between devices. Your workouts, streak and headband come from Hevy, so they're the same everywhere, but the holidays, injuries, phase and letters you add stay in the browser where you wrote them.

Found something odd, or have an idea? [Open an issue](https://github.com/GeroGF/constant-lift/issues).

---

<div align="center">
<sub>An independent companion for Hevy. Not affiliated with or endorsed by Hevy.<br>Artwork made with AI.</sub>
</div>
