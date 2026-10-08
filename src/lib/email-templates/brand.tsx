import { Text } from '@react-email/components'

// Email-safe equivalents of the app's rose and wine design tokens.
export const colors = { paper: '#ffffff', wine: '#7c3043', rose: '#f5dce2', ink: '#493039', muted: '#765c66' }
export const main = { backgroundColor: colors.paper, fontFamily: 'Arial, sans-serif' }
export const container = { maxWidth: '520px', padding: '32px 24px' }
export const h1 = { fontFamily: 'Georgia, serif', fontSize: '24px', fontWeight: 'bold' as const, color: colors.wine, margin: '24px 0 20px' }
export const text = { fontSize: '15px', color: colors.ink, lineHeight: '1.6', margin: '0 0 24px' }
export const link = { color: colors.wine, textDecoration: 'underline' }
export const button = { backgroundColor: colors.wine, color: colors.paper, fontSize: '15px', border: `1px solid ${colors.wine}`, borderRadius: '6px', padding: '14px 24px', textDecoration: 'none' }
export const footer = { fontSize: '12px', color: colors.muted, lineHeight: '1.6', margin: '30px 0 0' }
export const codeStyle = { fontFamily: 'Courier, monospace', fontSize: '28px', fontWeight: 'bold' as const, color: colors.wine, backgroundColor: colors.rose, padding: '16px', margin: '0 0 30px' }
export function EmailBrand() {
  return <>
    <Text style={{ fontFamily: 'Georgia, serif', fontSize: '26px', color: colors.wine, margin: '0', textAlign: 'center' }}>SPAÇO<strong>MULHER</strong></Text>
    <Text style={{ fontSize: '10px', backgroundColor: colors.wine, color: colors.paper, padding: '8px', margin: '8px 0 28px', textAlign: 'center' }}>ESTÉTICA CORPORAL E FACIAL</Text>
  </>
}
