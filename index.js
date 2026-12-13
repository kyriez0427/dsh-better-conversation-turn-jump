/**
 * Host half of dsh-better-jump-to-prompt.
 * The plugin is entirely a Client feature: rendering and navigation live in
 * `client.js`, which the `dsh.client` manifest section loads into the page.
 * This entry exists so the bundle has a mountable Host row.
 */
export function apply() {}
