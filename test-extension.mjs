import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pathToExtension = path.join(__dirname, 'dist');

async function run() {
  console.log('Starting local server...');
  const server = http.createServer((req, res) => {
    if (req.url === '/mock-greenhouse.html') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(fs.readFileSync(path.join(__dirname, 'mock-greenhouse.html')));
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  await new Promise(resolve => server.listen(8081, resolve));
  const port = 8081;
  console.log(`Server listening on http://localhost:${port}`);

  console.log('Launching browser with extension...');
  const browserContext = await chromium.launchPersistentContext('', {
    headless: false,
    args: [
      `--disable-extensions-except=${pathToExtension}`,
      `--load-extension=${pathToExtension}`,
      '--window-size=1280,1024',
    ],
  });

  let [background] = browserContext.serviceWorkers();
  if (!background) {
    background = await browserContext.waitForEvent('serviceworker');
  }
  const extensionId = background.url().split('/')[2];
  console.log(`Extension ID: ${extensionId}`);

  console.log('Initializing profile...');
  const popupPage = await browserContext.newPage();
  await popupPage.goto(`chrome-extension://${extensionId}/index.html`);
  await popupPage.waitForTimeout(500);

  // Send message to background to save profile
  await popupPage.evaluate(() => {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        type: 'SAVE_PROFILE',
        profile: {
          id: 'test-profile',
          fullName: 'Jane Doe',
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane@example.com',
          phone: '5551234567',
          country: 'United States',
          currentLocation: 'San Francisco, CA',
          workAuthorization: 'Yes',
          visaStatus: 'No',
          ethnicity: 'Asian',
          experienceLevel: 'Entry',
          customAnswers: { default: 'Test' }
        }
      }, (res) => {
        if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
        else resolve(res);
      });
    });
  });

  // Reload popup page so it picks up the profile
  await popupPage.reload();
  await popupPage.waitForTimeout(500);

  // Create a page for the form
  const formPage = await browserContext.newPage();
  
  // Greenhouse test
  console.log('Navigating to Greenhouse mock...');
  await formPage.goto(`http://localhost:${port}/mock-greenhouse.html`);
  await formPage.waitForTimeout(1000);

  await popupPage.bringToFront();
  await popupPage.waitForTimeout(500);

  console.log('Completing Onboarding...');
  const understandBtn = await popupPage.$('button:has-text("I Understand")');
  if (understandBtn) await understandBtn.click();
  await popupPage.waitForTimeout(500);

  console.log('Clicking Scan Form...');
  // We must ensure the formPage is active for chrome.tabs.query({active: true}) to find it
  await formPage.bringToFront();
  await popupPage.bringToFront();
  
  await popupPage.click('button:has-text("Scan Form")');
  await popupPage.waitForTimeout(1000);

  console.log('Applying Auto Fields...');
  // Dump the popup HTML to see what state it's in
  const popupHtml = await popupPage.content();
  import('fs').then(fs => fs.writeFileSync('debug-popup.html', popupHtml));
  console.log('Saved debug-popup.html');

  try {
    await popupPage.click('button:has-text("Apply Auto Fields")', { timeout: 5000 });
    await popupPage.waitForTimeout(1000);
  } catch (err) {
    console.error('Failed to click Apply Auto Fields:', err.message);
  }

  console.log('Taking screenshot of filled form...');
  await formPage.bringToFront();
  await formPage.screenshot({ path: 'greenhouse-autofill-fixed.png', fullPage: true });

  console.log('Undoing the fill...');
  await popupPage.bringToFront();
  await popupPage.click('button:has-text("Undo")');
  await popupPage.waitForTimeout(500);

  console.log('Taking screenshot of undone form...');
  await formPage.bringToFront();
  await formPage.screenshot({ path: 'greenhouse-undo.png', fullPage: true });

  await browserContext.close();
  server.close();
}

run().catch(console.error);
