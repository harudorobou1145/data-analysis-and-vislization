import type { CSSProperties } from 'react';
import brand from './brand/brand.json';
import './brand/brand.css';

const brandVariables = {
  '--brand-primary': brand.colors.primary,
  '--brand-ink': brand.colors.ink,
  '--brand-surface': brand.colors.surface,
  '--brand-font': `"${brand.typography.family}"`,
  '--brand-weight': brand.typography.weight,
  '--brand-tracking': brand.typography.tracking,
} as CSSProperties;

export function Brand({ compact = false }: { compact?: boolean }) {
  return <a className={`brand${compact ? ' brand--compact' : ''}`} style={brandVariables}
    href="#mode=depth&dataset=overview" aria-label={`${brand.name} 首页`} title={compact ? brand.name : undefined}>
    <img className="brand__mark" src={`${import.meta.env.BASE_URL}${brand.assets.mark}`} width="36" height="36" alt="" />
    <span className="brand__name">{brand.name}</span>
  </a>;
}

export function BrandName() {
  return <span className="brand-name" style={brandVariables}>{brand.name}</span>;
}
