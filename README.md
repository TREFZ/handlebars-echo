# handlebars-echo

Echo is a debugging tool. A Handlebars helper to output a navigable, visual representation of data.

![Example echo output](/example.png?raw=true "Example echo output")

## Installation
```bash
npm i --save handlebars-echo
```

## Register echo as a helper
```javascript
const echo = require('handlebars-echo');

Handlebars.registerHelper('echo', echo);
```

## Usage
```handlebars
<!-- View the root context -->
{{{ echo @root }}}

<!-- View the currently scoped context -->
{{{ echo this }}}

<!-- View anything! -->
{{{ echo path.to.my.nested.value }}}
```

## Releasing
1. Update the version with `npm version <patch|minor|major> --no-git-tag-version` and merge the change into `master`.
2. Publish a GitHub release with the tag `v<version>`. GitHub Actions runs the tests and stages the version on npm.
3. Approve it under **Staged Packages** on npmjs.com, with your two-factor code.

## License
MIT
