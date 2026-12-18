/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Detection of the dark variant of the browser theme applied in a dark window.
// The rule is based on observations of Firefox 162 and ESR 140, see the comment in browser-theme.js.
import assert from 'assert';
import '../lib/environment.js';

const { isDarkVariantApplied, getApplicableTheme } = await import('../../../webextensions/common/browser-theme.js');

const LIGHT = '#f0f0f4';
const DARK  = '#1c1b22';

const lightTheme = (colors = {}, extra = {}) => ({
  colors: {
    frame:        LIGHT,
    toolbar:      '#ffffff',
    toolbar_text: '#15141a',
    ...colors,
  },
  ...extra,
});

export function testDetection({ theme, isDarkPreferred, expected }) {
  assert.strictEqual(isDarkVariantApplied(theme, isDarkPreferred), expected);
}
testDetection.parameters = {
  'light theme in a dark window': {
    theme: lightTheme(), isDarkPreferred: true, expected: true,
  },
  'light theme in a light window': {
    theme: lightTheme(), isDarkPreferred: false, expected: false,
  },
  'no colors': {
    theme: { colors: null }, isDarkPreferred: true, expected: false,
  },
  'empty theme': {
    theme: {}, isDarkPreferred: true, expected: false,
  },
  'no theme': {
    theme: null, isDarkPreferred: true, expected: false,
  },
  'old names of properties': {
    theme: { colors: { accentcolor: LIGHT, textcolor: '#000000' } }, isDarkPreferred: true, expected: true,
  },
  'frame only': {
    theme: { colors: { frame: LIGHT } }, isDarkPreferred: true, expected: true,
  },
  'RGB arrays (normalized)': {
    theme: { colors: { frame: 'rgb(240, 240, 244)', toolbar: 'rgb(255, 255, 255)', toolbar_text: 'rgb(21, 20, 26)' } }, isDarkPreferred: true, expected: true,
  },
  'translucent toolbar (like Alpenglow)': {
    theme: lightTheme({ toolbar: 'rgba(255, 255, 255, 0.5)', toolbar_text: '#15141a' }), isDarkPreferred: true, expected: true,
  },
  'translucent dark toolbar with a light text': {
    theme: lightTheme({ toolbar: 'rgba(0, 0, 0, 0.5)', toolbar_text: '#ffffff' }), isDarkPreferred: true, expected: false,
  },
  'translucent toolbar without text, light frame': {
    theme: lightTheme({ toolbar: 'rgba(0, 0, 0, 0.5)', toolbar_text: undefined }), isDarkPreferred: true, expected: true,
  },
  'translucent toolbar without text, dark frame': {
    theme: lightTheme({ frame: DARK, toolbar: 'rgba(0, 0, 0, 0.5)', toolbar_text: undefined }), isDarkPreferred: true, expected: false,
  },
  'light frame, dark toolbar': {
    theme: lightTheme({ toolbar: DARK, toolbar_text: '#fbfbfe' }), isDarkPreferred: true, expected: false,
  },
  'dark frame, light toolbar': {
    theme: lightTheme({ frame: DARK }), isDarkPreferred: true, expected: false,
  },
  'dark frame and toolbar': {
    theme: lightTheme({ frame: DARK, toolbar: DARK, toolbar_text: '#fbfbfe' }), isDarkPreferred: true, expected: false,
  },
  'frame with alpha (the alpha is ignored)': {
    theme: lightTheme({ frame: 'rgba(240, 240, 244, 0.2)' }), isDarkPreferred: true, expected: true,
  },
  'dark frame with alpha (the alpha is ignored)': {
    theme: lightTheme({ frame: 'rgba(28, 27, 34, 0.2)' }), isDarkPreferred: true, expected: false,
  },
  'fully transparent frame (treated as white)': {
    theme: lightTheme({ frame: 'rgba(0, 0, 0, 0)' }), isDarkPreferred: true, expected: true,
  },
  'header image with a dark text': {
    theme: lightTheme({ frame: DARK, tab_background_text: '#000000' }, { images: { theme_frame: 'header.png' } }), isDarkPreferred: true, expected: true,
  },
  'header image with a light text': {
    theme: lightTheme({ tab_background_text: '#ffffff' }, { images: { theme_frame: 'header.png' } }), isDarkPreferred: true, expected: false,
  },
  'header image without text (black)': {
    theme: lightTheme({ frame: DARK }, { images: { theme_frame: 'header.png' } }), isDarkPreferred: true, expected: true,
  },
  'header image with the old name': {
    theme: lightTheme({ tab_background_text: '#ffffff' }, { images: { headerURL: 'header.png' } }), isDarkPreferred: true, expected: false,
  },
  'color_scheme: dark': {
    theme: lightTheme({}, { properties: { color_scheme: 'dark' } }), isDarkPreferred: true, expected: false,
  },
  'color_scheme: system': {
    theme: lightTheme({}, { properties: { color_scheme: 'system' } }), isDarkPreferred: true, expected: false,
  },
  'color_scheme: light': {
    theme: lightTheme({}, { properties: { color_scheme: 'light' } }), isDarkPreferred: true, expected: true,
  },
  'color_scheme: auto': {
    theme: lightTheme({}, { properties: { color_scheme: 'auto' } }), isDarkPreferred: true, expected: true,
  },
  'luminance just above the threshold': {
    // 128 * (0.2125 + 0.7154 + 0.0721) = 128 > 127
    theme: { colors: { frame: 'rgb(128, 128, 128)' } }, isDarkPreferred: true, expected: true,
  },
  'luminance just below the threshold': {
    theme: { colors: { frame: 'rgb(126, 126, 126)' } }, isDarkPreferred: true, expected: false,
  },
  'luminance at the threshold': {
    theme: { colors: { frame: 'rgb(127, 127, 127)' } }, isDarkPreferred: true, expected: false,
  },
  'toolbar text just below the threshold': {
    theme: lightTheme({ toolbar: 'rgba(255, 255, 255, 0.9)', toolbar_text: 'rgb(127, 127, 127)' }), isDarkPreferred: true, expected: true,
  },
  'toolbar text just above the threshold': {
    theme: lightTheme({ toolbar: 'rgba(255, 255, 255, 0.9)', toolbar_text: 'rgb(128, 128, 128)' }), isDarkPreferred: true, expected: false,
  },
  'unparsable frame': {
    theme: lightTheme({ frame: 'var(--unknown)' }), isDarkPreferred: true, expected: false,
  },
  'unparsable toolbar': {
    theme: lightTheme({ toolbar: 'color-mix(in srgb, white, red)' }), isDarkPreferred: true, expected: false,
  },
};

// The sidebar passes the result of getApplicableTheme() to generateThemeDeclarations(),
// which applies it again.
export function testApplicableThemeIsIdempotent({ theme, isDark }) {
  const original = globalThis.window.matchMedia;
  globalThis.window.matchMedia = () => ({ matches: isDark });
  try {
    const once = getApplicableTheme(theme);
    assert.deepStrictEqual(getApplicableTheme(once), once);
  }
  finally {
    globalThis.window.matchMedia = original;
  }
}
testApplicableThemeIsIdempotent.parameters = {
  'RGB arrays and gradients, light window': {
    theme: {
      colors: { frame: [240, 240, 244], toolbar: [255, 255, 255, 0.5] },
      images: { additional_backgrounds: [{ 'linear-gradient': '135deg, #fff 0%, #000 100%' }], theme_frame: 'header.png' },
    },
    isDark: false,
  },
  'RGB arrays and gradients, dark window (ignored)': {
    theme: {
      colors: { frame: [240, 240, 244], toolbar: [255, 255, 255, 0.5] },
      images: { additional_backgrounds: [{ 'linear-gradient': '135deg, #fff 0%, #000 100%' }] },
    },
    isDark: true,
  },
  'no colors': {
    theme:  { colors: null, images: null },
    isDark: true,
  },
};
