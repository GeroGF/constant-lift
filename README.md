<div align="center">

<img src="public/wordmark.png" alt="Constant Lift" width="520">

### Don't drop it.

**Hevy remembers your workouts. Constant Lift notices when you stop going, helps you get back, and tells you what's next.**

### [Try the demo](https://constant-lift-chi.vercel.app/demo) &nbsp;|&nbsp; [Connect your Hevy](https://constant-lift-chi.vercel.app)

No account needed for the demo. Works on your phone and your computer.

<img src="docs/break.png" alt="Rupert the cat crying after six days off, asking if it was rest or slipping, with a sealed letter from yourself and your streak still going" width="860">

</div>

## What is it?

A companion for [Hevy](https://www.hevyapp.com). Connect your account and Rupert, a very strong cat, answers four questions:

1. **Am I showing up?**
2. **Am I keeping up with my own goal?**
3. **I've been away. How do I go back?**
4. **What should I train next?**

Four tabs, each with its own view (on your phone, swipe between them and they follow your finger): his gym at home, today's workout, a cork board for the calendar, and the trophy corner.

<img src="docs/phone.png" alt="Four phone screens. Home: Rupert lifting a barbell in his gym, with a button that says what to train today and a 17-week streak. Workout: the next session, one line for each exercise with its sets, reps and weight. Calendar: a cork board with coloured plates. Trophies: the headbands and a wooden showcase" width="860">

## Try it without an account

Open the [demo](https://constant-lift-chi.vercel.app/demo). The workouts are made up, but the maths is the same one real accounts get. Slide from "in rhythm" to 24 days off and watch what Rupert does, and how the whole page changes colour with him. Go all the way to **Back again** to see him celebrate.

## New to Hevy?

You don't need a history to start. With no workouts yet, Rupert tells you what to do first. After your first one he asks **how many days a week you want to train**, and that's your goal from day one: the calendar, the headband and the notifications already work. About four weeks later he knows your real rhythm and goes by that instead.

<img src="docs/new.png" alt="Three phone screens. Rupert says hello and explains three steps to start. Then he asks how many days a week you want to train, from 1 to 6. Then the home tab says Week 1 of 4, I'm learning your rhythm" width="720">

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

<img src="docs/way-back.png" alt="Your way back, 24 days off: three steps, 85%, 90% and 100% of the weight you used before, with today's easier session ready to save to Hevy" width="860">

| Time off | Suggested weight |
| --- | --- |
| Up to 9 days | 5% less |
| Up to 3 weeks | 15% less |
| Longer | 20% less |

**It learns from your own breaks.** If you've stopped for about as long before, it looks at how strong you came back and how many days it took to feel normal, tells you, and adjusts the start: up to 5 points heavier if it went well, up to 10 lighter if it was hard.

**A good reason doesn't skip the ramp.** Back from ten days or more of holiday, injury or planned rest, nobody scolds you, but you get the same gentle way back, with Rupert still in his deckchair or his sling until your first workout.

These are cautious starting points, not science, so you can change them. If something hurts, it won't suggest a session at all.

**And then, back to your real weights.** The easy session isn't your new level. The **Workout** tab shows the whole plan: today, what comes after, and the day you're back to your usual weight. Each step only comes if the last one went well.

**Just curious?** In the **Workout** tab, open **What if I stop training?** and drag the kettlebell to see what would happen if you stopped today, or if you stay away a bit longer. It shrinks as the days go by, and the number on it is how much of your usual weight to go back with.

<img src="docs/kettlebell.png" alt="The same slider at 0, 6, 12 and 24 days off: the kettlebell goes from a big blue 100% to a small green 85%, and the cat gets sadder" width="860">

## A letter from you to you

When you're doing well, Rupert asks what you'd write to yourself for a day you don't feel like going. You write it on a sheet of paper, it folds into an envelope, and it disappears so you can forget about it. **The day you start to slip, the envelope is waiting next to him.** Pull the flap up with your finger, and the letter comes out:

<img src="docs/letter.png" alt="On the left, the envelope with its paw seal and the flap half open. On the right, the handwritten letter: Don't quit now. This summer you're doing that first weighted pull-up" width="860">

When you're back in the gym, he asks for a new one for the next time it gets hard. The ones you've opened stay under the trophy showcase, so you can read them again or delete them.

The notification only says there's a letter. You read it on the page, never on your lock screen.

No app knows why you started. You do.

## A nudge on your phone, and an easy way out

Press **Notify me** and two things happen. When you save a workout in Hevy, you get a **Good job!** with how your week is going. And Rupert checks once a day. He sends a notification when a break gets longer than **your** normal rest, once more if it doubles, and then he stops. He stays quiet while you're on holiday, injured, or busy with exams.

- **One tap to stop.** Every notification has a **Stop notifying me** button. It works without opening anything, and deletes everything that was stored.
- **It was planned.** One tap, and Rupert goes back to sleep.
- **Need a break from the breaks?** Pause notifications for a month.

## Take him on your phone

Press **Install app**, at the bottom of the front page or next to the notifications, and Constant Lift gets its own icon, with no store. On Android it's one tap. On iPhone, Rupert shows you the two steps. On a computer you get a code to point your phone's camera at, and Chrome and Edge can install it there too.

Notifications work on Android and computers straight away. On iPhone (iOS 16.4 or newer), add the page to your Home Screen first; the notification opens the page, where the stop button is waiting.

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
| 🫧 **Soft colour** | What you'd probably train in the next seven days, from the days you usually go. It's a hint: skip one and it works it out again |
| ⭕ **Dashed circle** | Your break got longer than your normal rest |
| 🏋️ **The bar beside each week** | One plate per workout. `4/4` means you did your usual four |

The blue note shows the three muscles that have waited longest, and if you want to see more, push, pull and legs open up one by one.

A workout gets a single colour when at least three quarters of its sets go there. Tap any day and the yellow note shows what you did, or go back through the months to your very first one.

**Going on holiday?** Press **I'm going away** on the home tab (under **Why did I miss?** if you're already on a break) and choose how many days. They fill in on the calendar by themselves, and none of them count as a break.

## Keep the flame, earn the headband

Every week with at least one workout keeps your **streak** going, counted the same way Hevy does. The flame lights up with the week's first workout.

<div align="center">

<img src="docs/headbands.png" alt="The cat with each headband: white, yellow, orange, green, blue, black, gold and sunrise" width="860">

</div>

The **headband** works like karate belts: white, yellow, orange, green, blue, black and, above them all, gold. It goes by **your own goal**: if you usually train four times a week, a week's pile has four plates. **Every day you train adds one**, the newest in red, and the dashed ones are what you still need. The first four headbands take one pile each and the last three take two: meet your goal every week and gold takes 8 weeks, whether your goal is two days or six.

Go one day over your goal and you get an extra plate, just one a week and only with a goal of three days or more, because rest counts too.

Two weeks after that, **Rupert himself changes colour** and you start again from white: grey, orange, brown, cream, black and, for the few who get there, gold. A cat colour is yours for good. Every new headband and every new colour gets its own confetti:

<div align="center">

<img src="docs/level.png" alt="Two phone screens. On the left, a new blue headband with confetti. On the right, a new cat: Orange Rupert, yours for good" width="480">

</div>

Been lifting for a while? Your Hevy history counts, so you start with the headband and the colour you've already earned.

<div align="center">

<img src="docs/coats.png" alt="Six Ruperts lifting two dumbbells: grey, orange, brown, cream, black and gold" width="860">

</div>

- Fall short of your goal and you keep the plates you earned. The next week carries on from there.
- Miss a whole week and you drop just one headband. You never lose your cat colour.
- **Come back after losing a streak and Rupert wears the sunrise that week**, because coming back is the hard part. Your own headband is back the week after.
- **Holidays, sickness, injuries and exams never take anything away.** An injury lasts until you say you're better. If you train before that, Rupert asks.

<div align="center">

<img src="docs/back.png" alt="You're back. That was the hard part. The cat lifts a barbell wearing the sunrise headband" width="860">

</div>

Proud of it? **Share my streak** makes a story-sized picture: Rupert on his own trophy, surrounded by fire, with your weeks, your nickname and your Hevy username. It's drawn on your device and isn't uploaded anywhere.

<div align="center">

<img src="docs/share.png" alt="Two pictures to share: 17 weeks in a row with the black headband, and 1 week in a row with the sunrise headband, both surrounded by fire" width="480">

</div>

## A new nickname every month

Every month Rupert gets a new nickname, and an orange dot on its tag until you tap it. It's made of three parts:

| Part | Where it comes from | For example |
| --- | --- | --- |
| **Rank** | How many weeks you met your goal | Intern, Grafter, Beast, Big Boss, Legend |
| **Body** | What you trained most, with three names each that take turns | Chicken Breast, Silverback, Oak Legs |
| **Habit** | When or how you usually train | the Early Bird, the Nap Skipper, the Record Breaker |

That's 900 nicknames, from *Beast Chicken Breast* to *Intern Burrito Body the Nap Skipper*. The harder one is to get, the rarer it is: **common** (grey), **uncommon** (green), **rare** (blue), **epic** (purple) and **legendary** (gold), and the last two shine. The odds are our own estimate, and a slow month can still give you a legendary one. **You never get the same one twice** while there's another that fits your month. Tap it and you get a diploma in its colour, signed by Rupert and dated, and under it, where the name comes from.

<div align="center">

<img src="docs/diploma.png" alt="A purple diploma with the nickname, its rarity, the date and his signature. Under it, how many weeks you met your goal, what you trained most and when" width="520">

</div>

There are also **12 secret ones** that take over the whole name. Five are for training on a special day, such as Halloween or Valentine's. The other seven are poker hands, where every workout is a card and its suit is what you trained: do the same thing four times in a week and you get *Four of a Kind*. The rest are for you to find.

On a break, the one on the home tab turns grey and ends in *the No-Show* until you're back. Your diploma keeps the real one.

The nickname is also on your showcase and on the picture you share. And every month you finish hangs on the wall of the Trophies tab, **rarest first**, with the streak you had back then:

<div align="center">

<img src="docs/nicknames.png" alt="Three small diplomas on the wall, one purple and two blue, one of them a secret for Halloween, each with a nickname, its month and the streak at the time" width="700">

</div>

They're worked out from your Hevy history, so your old months are there from the first day. Months with fewer than four workouts are left out.

## Trophies for showing up

A wooden showcase with twenty-five trophies on glass shelves and three framed medals, and none of them for lifting more. They're for showing up: your first workout, your hundredth, a full month, a session before the sun, or a short one that still counts. They come from your real Hevy history, so if you tap one it tells you **the day you first won it** and **how many times** you've won it since, even if that was before you connected. The rest stay in the dark until you discover them. Win one, or win it again, and it drops onto its stand with confetti the next time you open the page. A new one keeps an orange dot until you tap it.

<div align="center">

<img src="docs/trophies.png" alt="The trophy corner. At the top, the black headband with some of its plates stacked and the next one still a surprise. Below, a wooden showcase with trophies on glass shelves and framed medals, some won and some still in the dark" width="860">

</div>

## Know what to train next

Life changes, and your goal should too. The home tab tells you what's next, and one tap takes you to the **Workout** tab. Each exercise is one line, with its sets, reps and weight. Tap it to see why. At the top is what you want right now. Press **Change**, and your next session changes with it:

| You tap | What changes |
| --- | --- |
| **Lift more** | You go up as soon as you manage it. Keep your days, or add some |
| **Keep my rhythm** | The days you're used to, going up little by little: only after doing the same twice |
| **I'm short on time** | Your three main exercises with fewer sets, fewer days a week or none, and a date to go back to normal. Exams don't count against you |

A new goal counts from the next Monday, so changing your mind never touches the weeks you've already earned.

It's built from your own workouts:

<div align="center">

<img src="docs/next.png" alt="Two notes. On the left, the next session: what you want now with a Change button, push, pull and legs to choose from with Your turn on push, and one line for each exercise. On the right, the same note after pressing Change, with the three goals to tap and a red arrow to the session that changes" width="760">

</div>

- **It knows whose turn it is.** If you always go push, pull, legs, it follows your order. If not, or if you did that one yesterday, it picks what has rested longest. You can choose another one.
- **It repeats your own workout.** If you alternate two leg days, you get the one you didn't do last time.
- **It goes up step by step.** First one more rep. Once you're a few reps above where you started, a bit more weight, and back to the first number.
- **It only suggests weights your gym has.** It learns the steps from what you've lifted: if your dumbbells go 18, 20, 22, the next one is 24. Until it knows, it uses the usual steps for barbells, dumbbells and machines.
- **It only goes down for a reason.** A red arrow means it was hard twice in a row, or you haven't done it in two weeks. One bad day changes nothing, and neither does testing your max or typing 800 instead of 80.
- **It notices when you're stuck.** If an exercise hasn't improved in four weeks, it offers an easier week, with less weight and more reps, so you can go up again. You decide whether to use it.
- **It spots what you leave behind.** If one muscle of that group gets far fewer sets than the rest, it recommends an exercise for it, one you've done before. If you've never trained that muscle, it picks a well-known one from Hevy's library, with no weight, so you start light. You decide whether to add it.
- **Save to Hevy** puts it in your routines. It always updates the same one, so they don't pile up.

If you're injured, it doesn't suggest anything.

## In your language

English, Spanish, French, German, Italian and Portuguese. It opens in English, and the flag at the top changes it. Exercise and routine names come from Hevy, so they stay the way you see them there.

## Good to know

- **It never claims to measure your muscle.** It talks about general risk, based on research about [stopping](https://pubmed.ncbi.nlm.nih.gov/23529287/) and [maintaining](https://pubmed.ncbi.nlm.nih.gov/33629972/) training. It isn't medical advice.
- **It asks for three permissions:** read your workouts, read your exercises, and manage routines. It only ever changes the two routines it makes: your way back and your next session.
- **It keeps up with you.** Finish a workout in Hevy, come back to the page and it's already there, with nothing to reload. And if you change something with no connection, it isn't lost.
- **It stores as little as it can.** Without notifications, nothing is saved on the server: the days you explain, the goals you choose, your letters and your trophies stay in your browser. With them on, it keeps the address of your browser's notification service, your Hevy connection (encrypted), your Hevy user number, the goals you choose, whether you're injured, the days you explained, the letter that's waiting for you and the date of your last workout. Turn them off or disconnect, and it's all deleted. The [privacy page](https://constant-lift-chi.vercel.app/privacy) lists everything.
- **It takes about four weeks to know your rhythm.** Until then it goes by the days you said you wanted to train.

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

For the **Good job!** notification, add `https://your-site/api/hevy` as the webhook URL of your [Hevy OAuth app](https://developers.hevy.com/apps). Hevy signs each message with your client secret, and anything without that signature is turned away. People who connected before you added it need to disconnect and connect once.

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
| `lib/phase.ts` | What you want right now, and your goal for the week |
| `app/level.tsx` | The moment you earn a headband or a cat colour |
| `app/next.tsx` | The next session, in the Workout tab |
| `app/dose.tsx` | One line per exercise, and its sets, reps and weight when you open it |
| `app/start.tsx` | How many days you want to train, while your rhythm is still unknown |
| `lib/next.ts` | What to train next, and with how much weight |
| `lib/gym.ts` | The weights your gym has, learned from the ones you've used |
| `lib/fresh.ts` | Well-known exercises to suggest for a muscle you've never trained |
| `lib/band.ts` | The weekly streak, and the headband you earn by meeting your goal |
| `lib/pose.ts` | What the cat is lifting, from your last workout |
| `lib/comeback.ts` | Builds the easier session |
| `lib/lesson.ts` | What your past breaks say about how to come back |
| `lib/forecast.ts` | The soft colours of the next seven days in the calendar |
| `lib/alerts/` | Who gets a notification, when, and what it says |
| `app/calendar.tsx` | The cork board: the month, the day and your goal |
| `app/tour.tsx` | Rupert's guided tour |
| `app/install.tsx` | The install button, and the steps for each phone |
| `app/share.ts` | Draws the picture of your streak, on your device |
| `app/api/hevy/` | Where Hevy tells us that someone saved a workout |
| `app/pages.tsx`, `app/swipe.ts` | The four tabs, and moving between them with a finger |
| `public/sw.js` | Shows the notifications and answers their buttons |
| `lib/i18n/` | All the texts, one file per language |
| `lib/demo.ts` | The made-up lifter behind the demo |
| `lib/hevy.ts` | Everything that talks to the Hevy API |

**How the limit is set:** it takes your rests from the last 12 weeks, finds the length that 90% of them stay under, and adds half again as margin. It's never less than 4 days.

</details>

## What's next

Sync between devices. Your workouts, streak and headband come from Hevy, so they're the same everywhere, but the holidays, injuries, goals and letters you add stay in the browser where you wrote them.

Found something odd, or have an idea? [Tell me on Reddit](https://www.reddit.com/user/Lumpy-Box4436/).

---

<div align="center">
<sub>An independent companion for Hevy. Not affiliated with or endorsed by Hevy.<br>Artwork made with AI.</sub>
</div>
