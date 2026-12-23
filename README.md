<p align="center">
  <img src="public/wordmark.png" alt="Constant Lift" width="480"><br>
  <img src="public/logo.png" alt="A grey cat lifting a dumbbell" width="200">
</p>

# Constant Lift

**Don't drop it.**

Tells you if you're keeping up with your Hevy routines, and checks in when you start missing sessions.
An independent companion for [Hevy](https://www.hevyapp.com). Not affiliated with or endorsed by Hevy.

## Run it locally

You need Node.js 20.9 or newer and a Hevy OAuth app with the redirect URI
`http://localhost:3000/api/auth/hevy/callback` and the scopes
`read-workout`, `modify-routine` and `read-exercise`.

```bash
npm install
cp .env.example .env   # then fill in the client ID and secret
npm run dev
```

Open http://localhost:3000 and press **Connect with Hevy**.

Run the tests with `npm test`.

## Status

- [x] Connect a Hevy account and read workouts
- [x] Learn each person's normal pace, overall and per muscle
- [x] Compare each week and each routine with what you usually do
- [x] "What if I stop training today?"
- [x] Easy return session saved to Hevy
- [ ] Email alerts
