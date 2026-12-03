// Test only module, injected into a copy of webextensions/options/options.html.
// It runs tests in the same way as users do: follows the link in the options
// page to open webextensions/tests/runner.html.

(async () => {
  const { testRunnerParameters } = await browser.storage.local.get('testRunnerParameters');
  if (testRunnerParameters === undefined)
    return;

  const link = document.getElementById('link-runTests');
  while (link.getAttribute('href') != '#') { // wait until the page is initialized
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  await new Promise(resolve => setTimeout(resolve, 500));

  await browser.storage.local.remove('testRunnerParameters');
  document.getElementById('runTestsParameters').value = testRunnerParameters;
  link.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  link.click();
})();
