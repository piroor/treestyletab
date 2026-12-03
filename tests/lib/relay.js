// Test only page. A message sent by the background page cannot be received by
// itself, so this page sends messages on behalf of tests, like the sidebar or
// other addons do.
browser.runtime.onMessage.addListener(message => {
  if (message?.type == 'test:relay')
    return browser.runtime.sendMessage(message.message);
});
document.title = 'test relay ready';
