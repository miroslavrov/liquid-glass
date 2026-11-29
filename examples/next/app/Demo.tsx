'use client';
import { useState } from 'react';
import { GlassButton, GlassSlider, GlassToggle, GlassSegmented, GlassTabBar } from '@miroslavrov/liquid-glass/react';
export default function Demo() {
  const [v, setV] = useState(0.4);
  const [on, setOn] = useState(true);
  const [seg, setSeg] = useState(1);
  return (
    <div style={{ position: 'absolute', left: 24, top: 230, display: 'grid', gap: 22, width: 354 }}>
      <div style={{ display: 'flex', gap: 12 }}>
        <GlassButton style={{ padding: '0 20px', height: 50 }}>Glass</GlassButton>
        <GlassButton tint="#0088ff" style={{ padding: '0 20px', height: 50, color: '#fff' }}>Prominent</GlassButton>
      </div>
      <GlassSlider value={v} onChange={setV} style={{ width: 354 }} />
      <GlassToggle checked={on} onChange={setOn} />
      <GlassSegmented items={['Day', 'Week', 'Month']} index={seg} onChange={setSeg} style={{ width: 354 }} />
      <div id="state">v={v.toFixed(2)} on={String(on)} seg={seg}</div>
      <GlassTabBar items={['Home', 'Browse', 'Radio']} style={{ width: 354 }} />
    </div>
  );
}
