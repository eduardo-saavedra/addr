# Deluge Magnet Link Automation

Automate copying magnet links from multiple browser tabs to the Deluge web interface.

## Overview

This tool connects to a running Chrome instance, extracts magnet links from copy buttons on multiple source tabs, and automatically adds them to Deluge web interface by navigating through the modal workflow.

## Features

- Connects to existing Chrome instance via Chrome DevTools Protocol
- Batch processing of multiple tabs
- Extracts magnet links from button `onclick` attributes
- Automated Deluge modal navigation (Add → URL → Paste → Submit)
- Configurable via JSON file
- Verbose logging with `--verbose` flag
- Dry run mode with `--dry-run` flag
- Colored console output
- Error handling with skip-and-continue

## Requirements

- Node.js 16+
- Google Chrome
- Deluge web interface running

## Installation

1. Clone or download this repository
2. Install dependencies:

```bash
npm install
```

3. Build the TypeScript code:

```bash
npm run build
```

## Configuration

Edit `config/config.json` to match your setup:

```json
{
  "browser": {
    "debuggingPort": 9222,
    "timeout": 10000
  },
  "sourceTabs": {
    "urlPatterns": [
      "https://example.com/torrents/*",
      "https://another-site.com/*"
    ],
    "copyButtonSelector": "button.copy-magnet",
    "description": "Tabs containing magnet link copy buttons"
  },
  "destinationTab": {
    "urlPattern": "*deluge*",
    "selectors": {
      "addButton": "#add-torrent-btn",
      "addModal": ".add-torrent-modal",
      "urlTabButton": "#url-tab",
      "urlInput": "input#torrent-url",
      "submitButton": "button.modal-submit"
    }
  },
  "options": {
    "continueOnError": true,
    "delayBetweenSteps": 500,
    "delayBetweenLinks": 1000
  }
}
```

### Configuration Options

#### `browser`
- `debuggingPort` - Chrome remote debugging port (default: 9222)
- `timeout` - Timeout for element selectors in ms (default: 10000)

#### `sourceTabs`
- `urlPatterns` - Array of URL patterns to match source tabs (supports wildcards `*`)
- `copyButtonSelector` - CSS selector for the copy button containing magnet link
- `description` - Optional description

#### `destinationTab`
- `urlPattern` - URL pattern to match Deluge tab
- `selectors` - CSS selectors for Deluge UI elements:
  - `addButton` - Button to open "Add Torrent" modal
  - `addModal` - Modal container selector
  - `urlTabButton` - Button to switch to URL tab in modal
  - `urlInput` - Input field for magnet URL
  - `submitButton` - Submit button in modal

#### `options`
- `continueOnError` - Continue processing if one link fails (default: true)
- `delayBetweenSteps` - Delay between modal steps in ms (default: 500)
- `delayBetweenLinks` - Delay between processing links in ms (default: 1000)

### Finding Deluge Selectors

To find the correct selectors for your Deluge web interface:

1. Open Deluge web UI in Chrome
2. Right-click → Inspect
3. Use the element picker to find selectors

Common Deluge selectors (may vary by version):
```json
"selectors": {
  "addButton": ".x-btn-text:contains('Add')",
  "addModal": ".x-window.add-window",
  "urlTabButton": ".x-tab-strip-text:contains('URL')",
  "urlInput": "input[name='url']",
  "submitButton": ".x-window-footer .x-btn-text:contains('Add')"
}
```

## Usage

### Step 1: Launch Chrome with Remote Debugging

**Easy way (macOS/Linux):**
```bash
./launch-chrome.sh
```

**Manual way:**

**macOS:**
```bash
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-debug
```

**Linux:**
```bash
google-chrome --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-debug
```

**Windows:**
```cmd
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir=C:\temp\chrome-debug
```

### Step 2: Open Browser Tabs

1. Open all source tabs containing magnet links
2. Open the Deluge web interface

### Step 3: Run the Automation

**Basic run:**
```bash
npm start
```

**With verbose logging:**
```bash
npm start -- --verbose
```

**Dry run (see what would happen):**
```bash
npm start -- --dry-run
```

**Custom config file:**
```bash
npm start -- --config ./my-config.json
```

**Custom Chrome port:**
```bash
npm start -- --port 9223
```

**All options:**
```bash
npm start -- --config ./my-config.json --verbose --dry-run --port 9222
```

## CLI Options

```
Options:
  -c, --config <path>   Path to config file (default: "./config/config.json")
  -v, --verbose         Enable verbose logging
  -d, --dry-run         Show what would be processed without executing
  -p, --port <number>   Chrome debugging port (overrides config)
  -h, --help            Display help
  -V, --version         Display version
```

## How It Works

1. **Connect to Chrome** - Uses Playwright to connect to running Chrome instance
2. **Find Source Tabs** - Matches tabs by URL patterns
3. **Find Deluge Tab** - Locates Deluge web interface tab
4. **For Each Source Tab:**
   - Extract magnet link from button's `onclick` attribute
   - Switch to Deluge tab
   - Click "Add" button to open modal
   - Click "URL" tab in modal
   - Paste magnet link
   - Click "Add" to submit
   - Wait for modal to close
5. **Display Summary** - Shows success/failure counts

## Output Example

**Normal Mode:**
```
Deluge Magnet Link Automation
================================

ℹ Connecting to Chrome on port 9222...
✓ Connected to Chrome
ℹ Finding source tabs...
✓ Found 5 source tabs
ℹ Finding Deluge tab...
✓ Found Deluge tab: http://localhost:8112

ℹ Processing magnet links...
──────────────────────────────────────────────────

[1/5] https://example.com/torrent1
✓   Extracted: magnet:?xt=urn:btih:abc123...
✓   Added to Deluge

[2/5] https://example.com/torrent2
✓   Extracted: magnet:?xt=urn:btih:def456...
✓   Added to Deluge

[3/5] https://example.com/torrent3
⚠   No magnet link found

──────────────────────────────────────────────────

Completed: 2 successful, 1 failed
```

**Verbose Mode:**
```
[1/5] https://example.com/torrent1
  Looking for button with selector: button.copy-magnet
  Found onclick: copy('magnet:?xt=...')
  Extracted magnet link: magnet:?xt=urn:btih:abc123...
  Clicking Add button...
  ✓ Add modal opened
  Clicking URL tab button...
  ✓ URL input visible
  Pasting magnet link...
  ✓ Magnet link pasted
  Clicking submit button...
  ✓ Submitted
✓   Added to Deluge
```

## Troubleshooting

### "Failed to connect to Chrome"
- Make sure Chrome is running with `--remote-debugging-port=9222`
- Check the port number matches your config
- Try closing and relaunching Chrome with debugging enabled

### "No source tabs found"
- Verify your URL patterns in config match your open tabs
- Check that source tabs are actually open in Chrome
- Try `--verbose` to see which tabs were checked

### "Deluge tab not found"
- Make sure Deluge web interface is open in a tab
- Check your `destinationTab.urlPattern` in config
- The pattern uses wildcards (`*`) - e.g., `*deluge*` matches any URL containing "deluge"

### "No magnet link found"
- Verify the `copyButtonSelector` matches your page's button
- Check the button has an `onclick` attribute with the magnet link
- Try inspecting the button to see its actual attributes

### "Failed to add magnet link to Deluge"
- Check all Deluge selectors in config are correct
- Deluge UI may have changed - inspect elements to find new selectors
- Increase `delayBetweenSteps` if elements are loading slowly

### "Timeout waiting for selector"
- Increase `browser.timeout` in config
- Increase `delayBetweenSteps` in config
- Check selector is correct using browser inspector

## Development

### Project Structure

```
deluge-magnet-automation/
├── src/
│   ├── index.ts              # CLI entry point
│   ├── automation.ts         # Main orchestration
│   ├── browser-connector.ts  # Chrome connection
│   ├── tab-finder.ts         # Find tabs by URL
│   ├── magnet-extractor.ts   # Extract magnet links
│   ├── deluge-handler.ts     # Deluge modal workflow
│   ├── config-loader.ts      # Config loading/validation
│   ├── logger.ts             # Console logging
│   └── types.ts              # TypeScript interfaces
├── config/
│   └── config.json           # Configuration file
├── dist/                     # Compiled JavaScript
├── package.json
├── tsconfig.json
└── README.md
```

### Build

```bash
npm run build
```

### Run in Development

```bash
npm run dev
```

## License

ISC

## Contributing

Feel free to submit issues and pull requests!
