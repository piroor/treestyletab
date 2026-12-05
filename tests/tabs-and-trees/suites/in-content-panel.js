// The panel rendered in web pages (or in the sidebar) can be destroyed at any
// time, even while it is still being shown. No error must be raised by that.
import assert from 'assert';

export async function testDestroyWhileShowing(t, params) {
  assert.deepStrictEqual(await t.command('destroyPanelWhileShowing', { params }), []);
}
testDestroyWhileShowing.params = {
  // the panel is completed after the preview image is loaded
  'loading the preview': { previewURL: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' },
  'waiting for showing': { delay: 500 },
};
