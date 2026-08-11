# Pushing VitalTrack to GitHub

Step-by-step guide to create a GitHub repository and publish this project.

## Before you start

1. Create a [GitHub](https://github.com/) account.
2. Install Git and authenticate (HTTPS with credential helper, or SSH keys).
3. Install [GitHub CLI](https://cli.github.com/) (optional but recommended):

```bash
brew install gh   # macOS
gh auth login
```

---

## 1. Check git status

From the project root:

```bash
cd "/path/to/Health APP"
git status
```

This repo already has an initial commit from Expo. You will add the app + docs and commit, then push.

### Clean up before the first real commit

Delete junk files if present (do not commit them):

```bash
rm -f tsconfig.json.*
```

Confirm `.gitignore` includes at least:

- `node_modules/`
- `.expo/`
- `.env*.local`
- `/ios` and `/android` (generated native folders)
- secrets: `*.jks`, `*.p8`, `*.p12`, `*.key`, `*.mobileprovision`

**Never commit:**

- OpenAI API keys
- `.env` with secrets
- `node_modules/`

---

## 2. Stage and commit your app

```bash
git status
git add README.md docs app src assets app.json package.json package-lock.json babel.config.js tsconfig.json .gitignore LICENSE
# Avoid adding accidental junk paths

git status   # review the list carefully

git commit -m "$(cat <<'EOF'
Add VitalTrack Expo app with docs for install, architecture, and debug.

EOF
)"
```

If `git commit` opens an editor, save and close after writing a short message.

---

## 3. Create the GitHub repository

### Option A — GitHub website

1. Open [https://github.com/new](https://github.com/new).
2. Repository name: e.g. `vitaltrack` or `health-app`.
3. Description: `Cross-platform calorie & health tracker (Expo)`.
4. Public or Private — your choice.
5. **Do not** add a README / .gitignore / license on GitHub (you already have them).
6. Create repository.

### Option B — GitHub CLI

```bash
gh repo create vitaltrack --private --source=. --remote=origin --description "VitalTrack — Expo health & calorie tracker"
```

Omit `--private` for a public repo. If `origin` already exists, skip `--remote=origin` and set the remote manually (next section).

---

## 4. Add remote and push

If you used the website flow:

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
# or SSH:
# git remote add origin git@github.com:<your-username>/<your-repo>.git

git branch -M main
git push -u origin main
```

If `origin` already exists and points somewhere else:

```bash
git remote -v
git remote set-url origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 5. Verify on GitHub

Open:

`https://github.com/<your-username>/<your-repo>`

You should see `README.md`, `docs/`, `app/`, `src/`, and `package.json`.

Clone test (optional):

```bash
cd /tmp
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install --legacy-peer-deps
npx expo start
```

---

## 6. Day-to-day workflow

```bash
git checkout -b feature/my-change
# ... edit files ...
git add -p
git commit -m "Describe why this change exists."
git push -u origin HEAD
gh pr create   # optional pull request
```

Keep `main` deployable. Use PRs if you work with others.

---

## 7. Recommended GitHub repo settings

After the first push:

1. **About** → add description + topics: `expo`, `react-native`, `health`, `nutrition`.
2. Pin the repo if it’s your showcase project.
3. Settings → Collaborators (if needed).
4. Optional: enable **Issues** for bug tracking.
5. Optional: add a simple GitHub Action later for `tsc --noEmit` on PRs.

Example minimal workflow (optional file `.github/workflows/typecheck.yml`):

```yaml
name: Typecheck
on:
  push:
    branches: [main]
  pull_request:
jobs:
  tsc:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
      - run: npm install --legacy-peer-deps
      - run: npx tsc --noEmit
```

---

## 8. Common push problems

| Error | Fix |
|-------|-----|
| `remote origin already exists` | `git remote set-url origin <url>` |
| `failed to push … non-fast-forward` | `git pull --rebase origin main` then push (don’t force unless you know why) |
| Auth failed (HTTPS) | `gh auth login` or use a [Personal Access Token](https://github.com/settings/tokens) |
| Auth failed (SSH) | Add SSH key to GitHub; use `git@github.com:...` URL |
| Accidentally staged `node_modules` | `git reset HEAD node_modules` and ensure `.gitignore` |

**Do not** use `git push --force` on `main` unless you intentionally rewrite history and understand the risk.

---

## 9. What to put in the GitHub README blurb

Your root [README.md](../README.md) already links to docs. On the GitHub repo page you can also paste:

> VitalTrack is an Expo (React Native) calorie and wellness app for iOS & Android — AI meal photos, barcode lookup, fasting, sleep, mood, and charts. See `docs/INSTALLATION.md` to run locally.

---

## Related docs

- [INSTALLATION.md](./INSTALLATION.md) — run after clone  
- [ARCHITECTURE.md](./ARCHITECTURE.md) — how the code is organized  
- [DEBUGGING.md](./DEBUGGING.md) — when something breaks after clone
