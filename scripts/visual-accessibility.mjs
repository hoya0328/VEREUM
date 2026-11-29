// Runs inside the isolated QA page. Solid-color text and custom control checks;
// image-backed text, screen readers and OS keyboards still need human/device QA.
export function inspectVisualAccessibility() {
  const root = document.querySelector('dialog[open]') ?? document.querySelector('#app');
  const visible = (element) => {
    for (let parent = element.parentElement; parent; parent = parent.parentElement)
      if (
        parent.matches('details:not([open])') &&
        !parent.querySelector(':scope > summary')?.contains(element)
      )
        return false;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== 'hidden' &&
      style.display !== 'none' &&
      !element.closest('[hidden],[inert]')
    );
  };
  const describe = (element) => ({
    tag: element.tagName.toLowerCase(),
    class: element.className,
    text: element.textContent.trim().replace(/\s+/gu, ' ').slice(0, 70),
  });
  const color = (value) => {
    const match = value.match(/^rgba?\(([^)]+)\)$/);
    if (!match) return null;
    const parts = match[1]
      .split(/[,\s/]+/u)
      .filter(Boolean)
      .map(Number);
    return [...parts.slice(0, 3), parts[3] ?? 1];
  };
  const blend = (front, back) =>
    front.slice(0, 3).map((channel, index) => channel * front[3] + back[index] * (1 - front[3]));
  const light = (rgb) =>
    rgb
      .map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      })
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = [],
    targets = [],
    skipped = [];
  for (const element of root.querySelectorAll('*')) {
    if (!visible(element) || element.closest(':disabled')) continue;
    if (
      element.matches(
        'button,summary,select,textarea,input:not([type=checkbox]):not([type=hidden])',
      )
    ) {
      const rect = element.getBoundingClientRect();
      if (rect.width < 43.5 || rect.height < 43.5)
        targets.push({
          ...describe(element),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
    }
    if (
      !Array.from(element.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
      )
    )
      continue;
    const style = getComputedStyle(element),
      foreground = color(style.color);
    const ancestors = [];
    let image = false,
      translucent = false;
    for (let current = element; current; current = current.parentElement) {
      const parentStyle = getComputedStyle(current);
      if (parentStyle.backgroundImage !== 'none') image = true;
      if (Number(parentStyle.opacity) < 1) translucent = true;
      const background = color(parentStyle.backgroundColor);
      if (background) ancestors.unshift(background);
    }
    if (!foreground || image || translucent) {
      skipped.push(describe(element));
      continue;
    }
    const background = ancestors.reduce((back, front) => blend(front, back), [255, 255, 255]);
    const l1 = light(blend(foreground, background)),
      l2 = light(background);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const large =
      parseFloat(style.fontSize) >= 24 ||
      (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5))
      contrast.push({
        ...describe(element),
        ratio: Number(ratio.toFixed(2)),
        font: style.fontSize,
        large,
      });
  }
  return { targets, contrast, skippedImageOrOpacityText: skipped.length };
}
