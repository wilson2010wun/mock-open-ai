process.env.BROWSER_HEADLESS='1';
const { browser } = await import('./backend/providers/browser.js');
for (const url of ['https://example.com','https://www.amazon.com/s?k=chips']) {
  try {
    const r = await browser.navigate('u1', url);
    console.log(`\n${url}\n  -> landed: ${r.url}\n  title: ${r.title}\n  clickable elements found: ${r.elements.length}\n  text preview: ${JSON.stringify((r.text||'').slice(0,120))}`);
  } catch(e){ console.log(`\n${url}\n  ERROR: ${e.message.slice(0,160)}`); }
}
await browser.close('u1');
