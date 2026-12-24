/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import {
  configs
} from '/common/common.js';
import * as Color from './color.js';
import * as Constants from './constants.js';

// Values returned by browser.theme.getCurrent() are raw values from the
// theme's manifest.json, so they can be not only CSS strings but also:
//  * colors: RGB(A) arrays like [245, 236, 255] or [0, 0, 0, 0.16]
//  * images: gradient objects like { "linear-gradient": "135deg, ..." }
//    (Firefox 153 and later, used by the "Firefox themes" like "Dusk")
// This converts them to CSS values we can handle.
// https://searchfox.org/mozilla-central/source/toolkit/components/extensions/schemas/theme.json
function normalizeThemeColor(color) {
  if (!Array.isArray(color))
    return color;
  const [red, green, blue, alpha] = color;
  if (typeof alpha == 'number')
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  return `rgb(${red}, ${green}, ${blue})`;
}

function normalizeThemeImage(image) {
  if (!image ||
      typeof image != 'object' ||
      Array.isArray(image))
    return image;
  // https://searchfox.org/firefox-main/rev/f35f2f1f3ae810c36ac678d269129d54040d6994/toolkit/modules/LightweightThemeConsumer.sys.mjs#652-661
  const [gradient, args] = Object.entries(image)[0] || [];
  if (!gradient)
    return null;
  return `${gradient}(${args})`;
}

function isCSSGradient(image) {
  return typeof image == 'string' && /^[a-z-]*gradient\(/i.test(image);
}

function toCSSImage(image) {
  if (isCSSGradient(image))
    return image;
  return `url(${JSON.stringify(image)})`;
}

function normalizeTheme(theme) {
  if (!theme)
    return theme;

  const normalized = { ...theme };

  if (theme.colors) {
    normalized.colors = {};
    for (const [key, value] of Object.entries(theme.colors)) {
      normalized.colors[key] = normalizeThemeColor(value);
    }
  }

  if (theme.images) {
    normalized.images = {};
    for (const [key, value] of Object.entries(theme.images)) {
      normalized.images[key] = Array.isArray(value) ?
        value.map(normalizeThemeImage).filter(image => !!image) :
        normalizeThemeImage(value);
    }
  }

  return normalized;
}

// A theme can have both "theme" and "dark_theme" definitions (Firefox 153
// and later, e.g. "Dusk" and other "Firefox themes", and "Alpenglow"), and
// Firefox applies the "dark_theme" variant when the system color scheme is
// dark. However browser.theme.getCurrent() and browser.theme.onUpdated
// always return only the "theme" (light) variant, so the dark colors
// themselves are unavailable for us.
// See also: https://bugzilla.mozilla.org/show_bug.cgi?id=1542044
//
// Instead we detect whether the dark variant is applied, and ignore the
// browser theme in that case, to use our own colors for the dark color
// scheme. The dark variant is applied only when:
//  * the window is dark (`prefers-color-scheme` of the sidebar and the
//    background page follows the actual color scheme of the browser window),
//  * the theme gives colors (otherwise it is not a theme with variants),
//  * `properties.color_scheme` is neither "dark" nor "system", because
//    `prefers-color-scheme` can be dark with them (on ESR 140) even if the
//    light "theme" part is applied, so it is no evidence of the variant, and
//  * the "theme" part is light in both of the frame and the toolbar. Which of
//    them decides the color scheme of the window depends on the version of
//    Firefox (the frame in Firefox 162, the toolbar in ESR 140), so a theme
//    with only one of them light is deliberately not detected, to avoid
//    misdetection. The lightness is calculated in the same way as
//    LightweightThemeConsumer.
// A theme whose "theme" part is dark and "dark_theme" part is light (reversed)
// is not detected either, and colors we cannot parse make us give up
// detecting. In such a case the option to ignore the browser theme is still
// available for the user.
const FIREFOX_LUMINANCE_THRESHOLD = 127;
const isLightColorForFirefox = color => Color.isBrightColor(color, FIREFOX_LUMINANCE_THRESHOLD);

export function isDarkVariantApplied(theme, isDarkPreferred = window.matchMedia('(prefers-color-scheme: dark)').matches) {
  if (!isDarkPreferred ||
      !theme?.colors ||
      ['dark', 'system'].includes(theme.properties?.color_scheme))
    return false;

  const colors = theme.colors;
  const frameColor        = colors.frame || colors.accentcolor /* old name */;
  const toolbarColor      = colors.toolbar;
  const toolbarTextColor  = colors.toolbar_text || colors.bookmark_text;
  const inactiveTextColor = colors.tab_background_text || colors.textcolor /* old name */;
  const hasHeaderImage    = !!(theme.images?.theme_frame || theme.images?.headerURL /* old name */);

  if ([frameColor, toolbarColor, toolbarTextColor, inactiveTextColor].some(color => color && !Color.isParsable(color)))
    return false;

  const frameAlpha = frameColor ? Color.parseCSSColor(frameColor).alpha : 0;
  const isFrameLight = hasHeaderImage ?
    // Firefox looks at the text color if the frame has an image.
    !isLightColorForFirefox(inactiveTextColor || 'rgb(0, 0, 0)') :
    // Firefox ignores the alpha of the frame color, but fully transparent one is treated as white.
    frameAlpha == 0 || isLightColorForFirefox(frameColor);

  const isToolbarLight =
    toolbarColor && Color.parseCSSColor(toolbarColor).alpha == 1 ? // translucent toolbars like Alpenglow's are not used for the decision
      isLightColorForFirefox(toolbarColor) :
      toolbarTextColor ?
        !isLightColorForFirefox(toolbarTextColor) :
        isFrameLight;

  return isFrameLight && isToolbarLight;
}

export function getApplicableTheme(theme) {
  theme = normalizeTheme(theme);
  if (theme &&
      (!configs.applyBrowserThemeColors ||
       isDarkVariantApplied(theme)))
    return { ...theme, colors: null, images: null };
  return theme;
}

export function generateThemeRules(theme) {
  theme = normalizeTheme(theme);
  const rules = [];
  const generateCustomRule = (theme, prefix = '') => {
    for (const key of Object.keys(theme)) {
      if (!theme[key])
        continue;
      const propertyKey = prefix ? `${prefix}-${key}` : key;
      let value = theme[key];
      switch (typeof theme[key]) {
        case 'object':
          generateCustomRule(value, propertyKey);
          break;
        case 'string':
          if (/^[^:]+:\/\//.test(value))
            value = `url(${JSON.stringify(value)})`;
          rules.push(`--theme-${propertyKey}: ${value};`);
          if (!Color.isParsable(value))
            break;
          for (let alpha = 10; alpha < 100; alpha += 10) {
            rules.push(`--theme-${propertyKey}-${alpha}: ${Color.overrideCSSAlpha(value, alpha / 100)};`);
          }
          break;
      }
    }
  };
  generateCustomRule(theme);
  return rules.join('\n');
}

const BG_POSITION_TOP_OFFSET   = 'calc(0px - var(--browser-sidebar-y-offset))';
const BG_POSITION_LEFT_OFFSET  = 'var(--browser-sidebar-x-offset)';
const BG_POSITION_RIGHT_OFFSET = 'calc(var(--browser-sidebar-width) - var(--browser-window-width) + var(--browser-sidebar-x-offset))';

// "isAutoPositionInverted" is whether the sidebar is actually at the inverted
// side, which only the sidebar knows with the "auto" position.
export async function generateThemeDeclarations(theme, { isAutoPositionInverted } = {}) {
  theme = getApplicableTheme(theme);
  if (!theme ||
      !theme.colors) {
    return `
      :root {
        /* https://searchfox.org/mozilla-central/rev/0c7c41109902cb8967ec3ef2c0ddb326701cfbee/browser/themes/windows/browser.css#15 */
        /* https://searchfox.org/mozilla-central/rev/0c7c41109902cb8967ec3ef2c0ddb326701cfbee/browser/themes/linux/browser.css#20 */
        --non-lwt-selected-tab-background-color-proton: rgba(255, 255, 255, 0.15);
    }`;
  }

  const extraColors = [];
  const themeFrameColor   = theme.colors.frame || theme.colors.accentcolor /* old name */;
  const inactiveTextColor = theme.colors.tab_background_text || theme.colors.textcolor /* old name */;
  const activeTextColor   = theme.colors.tab_text || theme.colors.bookmark_text || theme.colors.toolbar_text /* old name */ || inactiveTextColor;
  let bgAlpha = 1;
  let hasImage = false;
  if (theme.images) {
    // The "inverted" position is at the left side in right-to-left languages.
    const isInverted = configs.sidebarPosition == Constants.kTABBAR_POSITION_AUTO ?
      !!isAutoPositionInverted :
      configs.sidebarPosition == Constants.kTABBAR_POSITION_INVERTED;
    const isRightside = isInverted != configs.rtl;
    const images    = [];
    const frameImage = theme.images.theme_frame || theme.images.headerURL /* old name */;
    if (frameImage) {
      hasImage = true;
      // https://searchfox.org/mozilla-central/rev/532e4b94b9e807d157ba8e55034aef05c1196dc9/browser/themes/shared/tabs.inc.css#537
      extraColors.push('--browser-bg-hover-for-header-image: rgba(0, 0, 0, 0.1);');
      // https://searchfox.org/mozilla-central/rev/532e4b94b9e807d157ba8e55034aef05c1196dc9/browser/base/content/browser.css#20
      extraColors.push('--browser-bg-active-for-header-image: rgba(255, 255, 255, 0.4)');
      // https://searchfox.org/mozilla-central/rev/532e4b94b9e807d157ba8e55034aef05c1196dc9/toolkit/themes/windows/global/global.css#138
      if (Color.isBrightColor(inactiveTextColor)) {
        // for bright text
        extraColors.push('--browser-textshadow-for-header-image: 1px 1px 1.5px black');
      }
      else {
        // for dark text
        extraColors.push('--browser-textshadow-for-header-image: 0 0 1.5px white');
      }
      images.push({
        url:      frameImage,
        position: `top ${BG_POSITION_TOP_OFFSET} right ${BG_POSITION_RIGHT_OFFSET}`,
        repeat:   'no-repeat',
        size:     'auto',
      });
    }

    const positions = theme.properties?.additional_backgrounds_alignment || [];
    const repeats = theme.properties?.additional_backgrounds_tiling || [];
    const sizes = theme.properties?.additional_backgrounds_size || [];
    if (Array.isArray(theme.images.additional_backgrounds) &&
        theme.images.additional_backgrounds.length > 0) {
      const leftImageCount = positions.filter(position => position.includes('left')).length;
      const rightImageCount = positions.filter(position => position.includes('right')).length;
      const repeatableImageCount = repeats.filter(repeat => repeat != 'no-repeat').length;
      for (let i = 0, maxi = theme.images.additional_backgrounds.length; i < maxi; i++) {
        const image = theme.images.additional_backgrounds[i];
        const position = positions.length > 0 && positions[Math.min(i, positions.length - 1)] || 'default';
        const repeat = repeats.length > 0 && repeats[Math.min(i, repeats.length - 1)] || 'default';
        const size = sizes.length > 0 && sizes[Math.min(i, sizes.length - 1)] || 'auto';
        if (repeatableImageCount > 0 &&
            repeat.includes('no-repeat'))
          continue;
        if (position &&
            position.includes('right') != isRightside &&
            repeat == 'no-repeat' &&
            leftImageCount > 0 &&
            rightImageCount > 0)
          continue;
        images.push({
          url:      image,
          position: position.replace(/\b(top|right|bottom|left)\b\s*(.*?)(?=\s*\b(?:top|right|bottom|left)\b|$)/g, (match, position, offset) => {
            switch (position.toLowerCase()) {
              case 'left':
                return `left calc(${BG_POSITION_LEFT_OFFSET}${offset ? ' + ' + offset : ''}) `;
              case 'right':
                return `right calc(${BG_POSITION_RIGHT_OFFSET}${offset ? ' + ' + offset : ''}) `;
              case 'top':
                return `top calc(${BG_POSITION_TOP_OFFSET}${offset ? ' + ' + offset : ''}) `;
              default:
                return match;
            }
          }),
          repeat,
          size,
        });
      }
      bgAlpha = 0.75;
      hasImage = true;
    }

    /*
    await Promise.all(images.map(async image => {
      if (image.size)
        return;

      const loader = new Image();
      try {
        const shouldRepeat = (
          theme.properties &&
          Array.isArray(theme.properties.additional_backgrounds_tiling) &&
          theme.properties.additional_backgrounds_tiling.some(value => value == 'repeat' || value == 'repeat-y')
        );
        const shouldNoRepeat = (
          !theme.properties ||
          !Array.isArray(theme.properties.additional_backgrounds_tiling) ||
          theme.properties.additional_backgrounds_tiling.some(value => value == 'no-repeat')
        );
        let maybeRepeatable = false;
        if (!shouldRepeat && !shouldNoRepeat) {
          await new Promise((resolve, reject) => {
            loader.addEventListener('load', resolve);
            loader.addEventListener('error', reject);
            loader.src = image;
          });
          maybeRepeatable = (loader.width / Math.max(1, loader.height)) <= configs.unrepeatableBGImageAspectRatio;
        }
        if (shouldNoRepeat)
          image.size = 'cover';
        else if (shouldRepeat || maybeRepeatable)
          image.size = 'auto';
      }
      catch(error) {
        console.error(error);
      }
    }));
    */

    if (hasImage) {
      extraColors.push('--browser-bg-images: ' + images.map(image => toCSSImage(image.url)).join(','));
      extraColors.push('--browser-bg-position: ' + images.map(image => image.position).join(','));
      extraColors.push('--browser-bg-repeat: ' + images.map(image => image.repeat).join(','));
      extraColors.push('--browser-bg-size: ' + images.map(image => image.size).join(','));
    }
  }
  const themeBaseColor    = Color.overrideCSSAlpha(themeFrameColor, bgAlpha);
  let toolbarColor = Color.mixCSSColors(themeBaseColor, 'rgba(255, 255, 255, 0.4)', bgAlpha);
  if (theme.colors.toolbar) {
    if (hasImage) {
      extraColors.push(`--browser-bg-for-header-image: ${theme.colors.toolbar};`);
      toolbarColor = theme.colors.toolbar;
    }
    else {
      toolbarColor = Color.mixCSSColors(themeBaseColor, theme.colors.toolbar);
    }
    extraColors.push(`--browser-toolbar: ${theme.colors.toolbar}`);
    if (Color.isParsable(theme.colors.toolbar) &&
        Color.isParsable(theme.colors.toolbar_text)) {
      const halfTransparentTextColor = Color.mixCSSColors(theme.colors.toolbar_text, theme.colors.toolbar_text, 0.5);
      extraColors.push(`--browser-toolbar_text-darker: ${Color.mixCSSColors(theme.colors.toolbar, halfTransparentTextColor)}`);
    }
  }
  else if (hasImage) {
    extraColors.push('--browser-bg-for-header-image: rgba(255, 255, 255, 0.25);');
  }
  if (theme.colors.accentcolor || theme.colors.frame)
    extraColors.push(`--lwt-accent-color: ${theme.colors.accentcolor || theme.colors.frame}`);
  if (theme.colors.textcolor || theme.colors.tab_background_text)
    extraColors.push(`--lwt-text-color: ${theme.colors.tab_background_text || theme.colors.textcolor}`);
  if (theme.colors.toolbar_text || theme.colors.bookmark_text)
    extraColors.push(`--browser-toolbar-text-color: ${theme.colors.toolbar_text || theme.colors.bookmark_text}`);
  if (theme.colors.toolbar)
    extraColors.push(`--browser-toolbar-background-color: ${theme.colors.toolbar}`);
  if (theme.colors.tab_line) {
    extraColors.push(`--browser-tab-highlighter: ${theme.colors.tab_line}`);
    extraColors.push(`--lwt-tab-line-color: ${theme.colors.tab_line}`);
  }
  if (theme.colors.tab_loading) {
    extraColors.push(`--browser-loading-indicator: ${theme.colors.tab_loading}`);
    extraColors.push(`--tab-loading-fill: ${theme.colors.tab_loading}`);
  }
  if (theme.colors.tab_selected) {
    extraColors.push(`--browser-selected-tab-bg: ${theme.colors.tab_selected}`);
    extraColors.push(`--tab-background-color-selected: ${theme.colors.tab_selected}`);
  }
  if (theme.colors.tab_text) {
    extraColors.push(`--browser-selected-tab-text: ${theme.colors.tab_text}`);
    extraColors.push(`--tab-selected-textcolor: ${theme.colors.tab_text}`);
  }
  extraColors.push(generateThemeRules(theme));
  return `
    :root {
      --browser-background:      ${themeFrameColor};
      --browser-bg-base:         ${toolbarColor};
      --browser-bg-less-lighter: ${Color.mixCSSColors(toolbarColor, 'rgba(255, 255, 255, 0.05)', bgAlpha)};
      --browser-bg-lighter:      ${Color.mixCSSColors(toolbarColor, 'rgba(255, 255, 255, 0.1)', bgAlpha)};
      --browser-bg-more-lighter: ${Color.mixCSSColors(toolbarColor, 'rgba(255, 255, 255, 0.25)', bgAlpha)};
      --browser-bg-lightest:     ${Color.mixCSSColors(toolbarColor, 'rgba(255, 255, 255, 0.4)', bgAlpha)};
      --browser-bg-less-darker:  ${Color.mixCSSColors(toolbarColor, 'rgba(0, 0, 0, 0.1)', bgAlpha)};
      --browser-bg-darker:       ${Color.mixCSSColors(toolbarColor, 'rgba(0, 0, 0, 0.25)', bgAlpha)};
      --browser-bg-more-darker:  ${Color.mixCSSColors(toolbarColor, 'rgba(0, 0, 0, 0.5)', bgAlpha)};
      --browser-fg:              ${inactiveTextColor};
      --browser-fg-active:       ${activeTextColor};
      --browser-border:          ${Color.overrideCSSAlpha(inactiveTextColor, 0.4)};
      ${extraColors.join(';\n')}
    }
  `;
}
