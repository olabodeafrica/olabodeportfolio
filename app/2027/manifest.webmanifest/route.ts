// Installable app for the signed-in dashboard. Scoped to /2027 so it never affects the portfolio's own manifest.
// (A route handler, because Next's manifest.ts convention only applies at the app root.)
export const dynamic = 'force-static';

export function GET() {
  const manifest = {
    id: '/2027',
    name: 'The 2027 Life Playbook',
    short_name: '2027 Playbook',
    description: 'Big 3 goals, habits and your weekly check-in.',
    start_url: '/2027/dashboard',
    scope: '/2027/',
    display: 'standalone',
    background_color: '#FBF6EE',
    theme_color: '#FBF6EE',
    icons: [
      { src: '/2027/icons/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/2027/icons/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/2027/icons/512?maskable=1', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/manifest+json' } });
}
