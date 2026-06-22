import React from 'react'
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import type { ContractSection, LegalApprovalStatus } from '@prisma/client'

const styles = StyleSheet.create({
  page: { padding: 56, fontSize: 11, fontFamily: 'Helvetica', color: '#1a1a1a' },
  header: { marginBottom: 24 },
  title: { fontSize: 18, fontFamily: 'Helvetica-Bold', marginBottom: 6 },
  meta: { fontSize: 10, color: '#555', marginBottom: 4 },
  divider: { borderBottom: '1pt solid #ddd', marginVertical: 16 },
  sectionName: { fontSize: 11, fontFamily: 'Helvetica-Bold', marginBottom: 6, color: '#333' },
  sectionContent: { fontSize: 10, lineHeight: 1.6, color: '#444', marginBottom: 16 },
  footer: { position: 'absolute', bottom: 40, left: 56, right: 56, fontSize: 9, color: '#777', borderTop: '1pt solid #eee', paddingTop: 8 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  brand: { fontSize: 9, color: '#aaa' },
})

const FOOTER_LABELS: Record<LegalApprovalStatus, string> = {
  NOT_REQUIRED: 'Draft — Legal Review Not Required',
  PENDING: 'Draft — Pending Legal Review',
  APPROVED: '',
}

type Props = {
  title: string
  category: string
  counterpartyName: string
  createdAt: Date
  sections: Pick<ContractSection, 'order' | 'name' | 'content'>[]
  legalApprovalStatus: LegalApprovalStatus
  legalApprovedAt: Date | null
  approverName?: string
}

export function ContractPdf({
  title, category, counterpartyName, createdAt, sections, legalApprovalStatus, legalApprovedAt, approverName,
}: Props) {
  const footerText = legalApprovalStatus === 'APPROVED' && legalApprovedAt
    ? `Legally Approved on ${legalApprovedAt.toLocaleDateString('en-NG')}${approverName ? ` by ${approverName}` : ''}`
    : FOOTER_LABELS[legalApprovalStatus]

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.meta}>
            {category.replace(/_/g, ' ')} · {counterpartyName} · Generated {createdAt.toLocaleDateString('en-NG')}
          </Text>
        </View>

        <View style={styles.divider} />

        {sections.map((s) => (
          <View key={s.order}>
            <Text style={styles.sectionName}>{s.name}</Text>
            <Text style={styles.sectionContent}>{s.content}</Text>
          </View>
        ))}

        <View style={styles.divider} />

        <View style={styles.footer} fixed>
          <View style={styles.footerRow}>
            <Text>{footerText}</Text>
            <Text style={styles.brand}>Contractly</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
