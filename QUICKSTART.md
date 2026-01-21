# Quick Start Guide

## Setup Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Build the project**
   ```bash
   npm run build
   ```

3. **Configure your selectors**
   
   Edit `config/config.json`:
   
   - Update `sourceTabs.urlPatterns` to match your source pages
   - Update `sourceTabs.copyButtonSelector` to match your copy button
   - Update `destinationTab.selectors` with your Deluge UI selectors

## Finding Selectors

### Finding the Copy Button Selector

1. Open a source page in Chrome
2. Right-click the copy button → Inspect
3. Look for a unique selector (class, id, or attribute)
4. Test in DevTools console: `document.querySelector('your-selector')`

### Finding Deluge Selectors

1. Open Deluge web UI
2. Open DevTools (F12)
3. Try to manually add a torrent while watching the elements
4. Find selectors for each button/input

**Example process:**
- Click "Add" button → Inspect it → Get selector
- When modal opens → Inspect modal container → Get selector
- Click "URL" tab → Inspect it → Get selector
- Find the URL input field → Inspect it → Get selector
- Find the submit button → Inspect it → Get selector

## Usage

### 1. Launch Chrome with debugging

**macOS:**
```bash
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-debug
```

**Linux:**
```bash
google-chrome --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-debug
```

**Windows:**
```cmd
"C:\Program Files\Google\Chrome\Application\chrome.exe" ^
  --remote-debugging-port=9222 ^
  --user-data-dir=C:\temp\chrome-debug
```

### 2. Open your tabs

- Open all source pages with magnet links
- Open Deluge web interface
- Log in to Deluge if needed

### 3. Run the automation

**Test first with dry-run:**
```bash
npm start -- --dry-run
```

**Run with verbose output:**
```bash
npm start -- --verbose
```

**Full run:**
```bash
npm start
```

## Troubleshooting

### "Config file not found"
- Make sure `config/config.json` exists
- Or specify custom path: `npm start -- --config ./my-config.json`

### "Failed to connect to Chrome"
- Chrome must be launched with `--remote-debugging-port=9222`
- Check the port number matches your config
- Make sure no firewall is blocking port 9222

### "No source tabs found"
- Check your URL patterns match the actual tab URLs
- Use wildcards: `https://example.com/*` matches anything under example.com
- Try `--verbose` to see which tabs were checked

### "No magnet link found"
- Verify the button selector is correct
- Check the button has an `onclick` attribute
- Try inspecting the button in DevTools
- Test the selector: `document.querySelector('your-selector').getAttribute('onclick')`

### "Deluge tab not found"
- Make sure Deluge web UI is open in a tab
- Check the URL pattern matches
- Pattern `*deluge*` matches any URL containing "deluge"

### Selectors don't work
- Deluge UI might have different selectors in different versions
- Use Chrome DevTools to find the correct selectors
- Try broader selectors or use multiple comma-separated selectors

## Tips

- **Start with dry-run** to verify tabs are found correctly
- **Use verbose mode** when debugging selector issues
- **Test with one tab first** before batch processing
- **Increase delays** if Deluge UI is slow to respond
- **Check the console** for detailed error messages

## Example Workflow

```bash
# 1. Build
npm run build

# 2. Launch Chrome with debugging
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-debug

# 3. In Chrome:
#    - Open your source tabs
#    - Open Deluge web UI

# 4. Test with dry-run
npm start -- --dry-run --verbose

# 5. If dry-run looks good, run it
npm start -- --verbose

# 6. Check the output for success/failure counts
```

## Configuration Tips

### URL Patterns

- `https://example.com/*` - Matches anything under example.com
- `*deluge*` - Matches any URL containing "deluge"
- `https://example.com/torrents/*` - Specific path matching
- Can use multiple patterns in the array

### Delays

If things are happening too fast or elements aren't loading:

```json
"options": {
  "delayBetweenSteps": 1000,    // Increase to 1 second
  "delayBetweenLinks": 2000     // Increase to 2 seconds
}
```

### Timeouts

If selectors are timing out:

```json
"browser": {
  "timeout": 20000  // Increase to 20 seconds
}
```
