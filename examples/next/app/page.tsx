import { GlassBackdrop, Glass, GlassGroup } from '@miroslavrov/liquid-glass/react';
import Demo from './Demo';
export default function Page() {
  return (
    <GlassBackdrop style={{ position: 'fixed', inset: 0, background: 'url(/pattern.png) 0 0/402px 874px' }}>
      <GlassGroup spacing={40}>
        <Glass variant="regular" radius={34} style={{ position: 'absolute', left: 24, top: 40, width: 200, height: 140 }} />
        <Glass variant="regular" radius="capsule" style={{ position: 'absolute', left: 250, top: 70, width: 80, height: 80 }} />
      </GlassGroup>
      <Demo />
    </GlassBackdrop>
  );
}
