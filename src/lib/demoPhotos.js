// Lightweight SVG clinical-illustration thumbnails for demo mode so the ANM
// Photo Review Queue works out-of-the-box without a camera.
const svg = (bg, fg, icon, title, subtitle) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">` +
      `<rect width="320" height="200" rx="16" fill="${bg}"/>` +
      `<text x="160" y="84" text-anchor="middle" font-size="52">${icon}</text>` +
      `<text x="160" y="132" text-anchor="middle" font-family="system-ui,sans-serif" font-size="18" font-weight="700" fill="${fg}">${title}</text>` +
      `<text x="160" y="158" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" fill="${fg}" opacity="0.8">${subtitle}</text>` +
      `</svg>`,
  )

export const DEMO_AVATARS = {
  geetaChild: svg('#e0f2fe', '#075985', '👧🏽', 'Geeta (4 yrs)', 'Biswan, UP · Child'),
  geetaAdult: svg('#fce7f3', '#9d174d', '🤰🏽', 'Geeta (26 yrs)', 'Biswan, UP · Pregnant'),
  sunita: svg('#fef3f2', '#912018', '👩🏽', 'Sunita Devi (28 yrs)', 'Biswan, UP'),
  ramesh: svg('#fffaeb', '#7a2e0e', '👨🏽', 'Ramesh Kumar (45 yrs)', 'Mahmudabad, UP'),
  meena: svg('#ecfdf3', '#067647', '👩🏽', 'Meena Devi (35 yrs)', 'Sidhauli, UP'),
}

export const DEMO_PHOTOS = {
  pallor: {
    dataUrl: svg('#fef3f2', '#912018', '🖐️', 'Pale Palm (Demo Sample)', 'Check for anaemia / pallor'),
    label: 'Pallor / pale palm',
    status: 'pending',
    note: '',
  },
  rash: {
    dataUrl: svg('#fffaeb', '#7a2e0e', '🔴', 'Skin Rash (Demo Sample)', 'Check for measles / skin rash'),
    label: 'Skin rash',
    status: 'pending',
    note: '',
  },
}
