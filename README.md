# Unit card editor

A web page for viewing and editing unit cards. The cards are in a separate private repo and load after signing in with a GitHub key. No card data is stored here.

- `config.js`: which repo, branch and folder hold the cards
- `cardfile.js`: reads and writes a card file
- `github.js`: loads and saves through the GitHub API
- `app.js`, `style.css`: the page
- `js-yaml.min.js`: js-yaml 4.1.0, MIT licence

Save to GitHub makes one commit with every changed card. If someone else changed the same card, the page asks which version to keep.

Saving updates the card files only. The printable images, card notes and `Unit Drafts.md` are updated separately.
