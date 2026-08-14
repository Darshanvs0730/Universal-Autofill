import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  
  await page.goto('https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite');
  await page.waitForTimeout(5000);
  
  try {
    console.log('Navigating to Workday...');
    await page.goto('https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    
    console.log('Clicking first job...');
    await page.getByRole('link', { name: /Engineer|Architect|Manager/i }).first().click();
    await page.waitForTimeout(3000);

    console.log('Clicking Apply...');
    const applyButton = page.locator('[data-automation-id="applyButton"], a:has-text("Apply")').first();
    await applyButton.click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    console.log('Clicking Apply Manually...');
    const applyManually = page.locator('[data-automation-id="applyManually"], a:has-text("Apply Manually")').first();
    if (await applyManually.count() > 0) {
      await applyManually.click();
      await page.waitForTimeout(3000);
    }
    
    console.log('Clicking Create Account...');
    const createAccount = page.locator('[data-automation-id="createAccountLink"]').first();
    if (await createAccount.count() > 0) {
      await createAccount.click();
      await page.waitForTimeout(3000);
    }

    console.log('Evaluating DOM for Shadow Roots and Inputs...');
    const domInfo = await page.evaluate(() => {
      let openRoots = 0;
      const walk = (node) => {
        if (node.shadowRoot) {
          openRoots++;
          walk(node.shadowRoot);
        }
        node.childNodes.forEach(walk);
      };
      walk(document);

      const standardInputs = document.querySelectorAll('input').length;
      const customElements = Array.from(document.querySelectorAll('*')).filter(e => e.tagName.includes('-'));
      
      return { 
        openRoots, 
        standardInputs,
        customElements: customElements.map(e => e.tagName).slice(0, 5),
        hasDataAutomationId: document.querySelectorAll('[data-automation-id]').length
      };
    });

    console.log('DOM Info:', domInfo);
    
    await page.screenshot({ path: 'workday-form.png', fullPage: true });
    console.log('Saved screenshot workday-form.png');

  } catch (err) {
    console.error('Error during Workday navigation:', err);
    await page.screenshot({ path: 'workday-error.png', fullPage: true });
  }

  await browser.close();
})();
