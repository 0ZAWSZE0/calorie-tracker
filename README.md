# Daily Calorie Tracker

A beginner-friendly web app for tracking your daily calorie intake, built with plain HTML, CSS, and JavaScript.

## Project Structure

- `index.html` — Page structure and form controls
- `styles.css` — Layout, colors, and responsive styling
- `app.js` — Calorie calculations, meal logging, and browser `localStorage` persistence
- `.gitignore` — Files and folders that Git should not track

## How to Run Locally

Because this project has no build step or dependencies, you can run it in either of two ways:

1. **Double-click `index.html`** to open it directly in your browser.
2. Or run a quick local web server from this directory:

   ```powershell
   python -m http.server 8000
   ```

   Then visit `http://localhost:8000`.

## Beginner Git Workflow

After making changes to your files, you can save and upload them to GitHub with:

```powershell
git status                 # See which files changed
git add .                  # Stage your changes for a commit
git commit -m "Describe your change"
git push                   # Upload commits to GitHub
```
