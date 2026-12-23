# Comeback

Notices when you drift away from training, and makes coming back easy.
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

## Status

- [x] Connect a Hevy account and read workouts
- [ ] Learn each person's normal pace
- [ ] "What if I stop training today?"
- [ ] Comeback session saved to Hevy
- [ ] Email alerts
