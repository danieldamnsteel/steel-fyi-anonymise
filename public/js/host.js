// Send the other spelling (anonymize.steel.fyi) and the pages.dev address to the main address.
if (/^(anonymize\.steel\.fyi|.*\.pages\.dev)$/.test(location.hostname)) {
  location.replace('https://anonymise.steel.fyi' + location.pathname + location.hash);
}
