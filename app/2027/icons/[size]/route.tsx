import { ImageResponse } from 'next/og';

const SIZES = new Set([180, 192, 512]);

// PWA / home-screen icon: "27" on ink with the five Playbook colours as a stripe.
export async function GET(request: Request, { params }: { params: Promise<{ size: string }> }) {
  const px = Number((await params).size);
  if (!SIZES.has(px)) return new Response('Not found', { status: 404 });
  const maskable = new URL(request.url).searchParams.has('maskable');
  const inner = maskable ? 0.56 : 0.72; // maskable icons need a larger safe zone
  const colors = ['#C4532F', '#C98A12', '#2F7A55', '#2D4F8C', '#7A3B69'];

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1E2A3A', borderRadius: maskable ? 0 : px * 0.22 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: px * inner }}>
          <div style={{ display: 'flex', fontSize: px * inner * 0.62, color: '#FBF6EE', fontWeight: 900, letterSpacing: -px * 0.01, lineHeight: 1 }}>27</div>
          <div style={{ display: 'flex', width: '100%', height: px * 0.035, marginTop: px * 0.04, borderRadius: 99, overflow: 'hidden' }}>
            {colors.map(c => <div key={c} style={{ flex: 1, background: c }} />)}
          </div>
        </div>
      </div>
    ),
    { width: px, height: px, headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
  );
}
