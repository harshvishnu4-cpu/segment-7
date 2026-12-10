# Dev menu (testing only)

A hamburger button in the bottom left corner (DESIGN.md places the jump menu there). It lists every page of the module, marks the page
you are on, and jumps to any page. It closes when you choose a page, click anywhere outside
it, press Esc, or click the button again. Alt + ← and Alt + → move one page at a time.

Everything for it is in this folder:

- `dev-menu.js`  the menu
- `dev-menu.css` its styles (loaded by `dev-menu.js`)

## Removing it

1. Delete this `dev-menu` folder.
2. Delete this line from `index.html`:

   ```html
   <script type="module" src="dev-menu/dev-menu.js"></script>
   ```

Nothing else in the app depends on it.

## Page names

The names in the list ("Stop 1", "Teaching card" …) are in `PAGES` at the top of
`dev-menu.js`. If a stage gets more or fewer screens, edit them there.
