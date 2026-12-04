'use client';

import React, { useEffect, useMemo, useState } from 'react';
import styled, { css, keyframes } from 'styled-components';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Info,
  Loader2,
  Printer,
  Share2,
  XCircle,
} from 'lucide-react';
import { downloadPdfReport, type PdfReportSection } from '@/lib/seogram/client/pdf';
import type {
  AuditCheckResult,
  AuditIssue,
  CategoryScore,
  PageSpeedMetric,
  SeoStatus,
  Severity,
  TechnicalIssue,
  TechnicalTable,
} from '@/types/seogram';

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

export const ToolPage = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  padding: 28px 0 80px;

  @media (min-width: 768px) {
    padding: 40px 0 100px;
  }
`;

export const Eyebrow = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgb(255, 107, 53);
  margin-bottom: 14px;
`;

export const PageTitle = styled.h1`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: clamp(36px, 5.5vw, 58px);
  line-height: 1.04;
  letter-spacing: -0.045em;
  font-weight: 500;
  margin: 0 0 16px;
  color: ${({ theme }) => theme.colors.text};
  max-width: 860px;
`;

export const PageLead = styled.p`
  font-size: 16.5px;
  line-height: 1.65;
  color: ${({ theme }) => theme.colors.textSecondary};
  max-width: 720px;
  margin: 0 0 26px;
`;

export const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 28px;
`;

export const Chip = styled.span<{ $tone?: 'success' | 'warn' | 'neutral' }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid
    ${({ theme, $tone }) =>
    $tone === 'success'
      ? 'rgba(22, 163, 74, 0.28)'
      : $tone === 'warn'
        ? 'rgba(234, 88, 12, 0.28)'
        : theme.mode === 'dark'
          ? 'rgba(255, 255, 255, 0.1)'
          : 'rgba(0, 0, 0, 0.08)'};
  background: ${({ theme, $tone }) =>
    $tone === 'success'
      ? 'rgba(22, 163, 74, 0.08)'
      : $tone === 'warn'
        ? 'rgba(234, 88, 12, 0.08)'
        : theme.mode === 'dark'
          ? 'rgba(22, 22, 22, 0.72)'
          : 'rgba(255, 255, 255, 0.78)'};
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: ${({ theme, $tone }) =>
    $tone === 'success'
      ? '#16A34A'
      : $tone === 'warn'
        ? '#EA580C'
        : theme.colors.textSecondary};
`;

export const Panel = styled.section<{ $flush?: boolean }>`
  border: 1px solid
    ${({ theme }) =>
    theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'};
  border-radius: 16px;
  background-color: ${({ theme }) =>
    theme.mode === 'dark' ? 'rgba(16, 16, 16, 0.82)' : 'rgba(255, 255, 255, 0.88)'};
  background-image:
    radial-gradient(
      ellipse 80% 75% at 50% 50%,
      ${({ theme }) =>
        theme.mode === 'dark' ? 'rgba(16, 16, 16, 0.82)' : 'rgba(255, 255, 255, 0.86)'} 0%,
      transparent 100%
    ),
    radial-gradient(circle at 15% 15%, rgba(255, 107, 53, 0.045) 0%, transparent 55%),
    radial-gradient(circle at 85% 85%, rgba(139, 92, 246, 0.045) 0%, transparent 55%),
    linear-gradient(to right, rgba(255, 107, 53, 0.055) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 107, 53, 0.055) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, 100% 100%, 24px 24px, 24px 24px;
  background-position: 0 0;
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  box-shadow: ${({ theme }) =>
    theme.mode === 'dark'
      ? '0 12px 36px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)'
      : '0 8px 32px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8)'};
  padding: ${({ $flush }) => ($flush ? '0' : '24px')};
  min-height: ${({ $flush }) => ($flush ? 'auto' : '160px')};
  overflow: hidden;
  transition:
    transform 0.22s cubic-bezier(0.16, 1, 0.3, 1),
    border-color 0.22s ease,
    box-shadow 0.22s ease;

  &:hover {
    transform: translateY(-2px);
    border-color: ${({ theme }) =>
    theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.18)' : 'rgba(0, 0, 0, 0.16)'};
  }

  @media (min-width: 768px) {
    padding: ${({ $flush }) => ($flush ? '0' : '28px')};
  }

  & & {
    background: ${({ theme }) => (theme.mode === 'dark' ? '#141414' : '#FFFFFF')};
  }
`;

export const PanelHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 16px;
`;

export const PanelTitle = styled.h2`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 18px;
  font-weight: 500;
  letter-spacing: -0.015em;
  color: ${({ theme }) => theme.colors.text};
  margin: 0;
`;

export const PanelDescription = styled.p`
  font-size: 15px;
  line-height: 1.65;
  color: ${({ theme }) => theme.colors.textMuted};
  margin: 6px 0 0;
  max-width: 740px;
`;

export const Grid = styled.div<{ $min?: string; $gap?: string }>`
  display: grid;
  grid-template-columns: 1fr;
  gap: ${({ $gap }) => $gap ?? '12px'};

  @media (min-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    & > div:has(> button[type='submit']),
    & > div:has(> button[type='button']) {
      justify-content: flex-start !important;
      align-self: start !important;
      padding-top: 22px;
    }

    & > div > button[type='submit'],
    & > div > button[type='button'] {
      height: 42px;
    }
  }

  @media (min-width: 900px) {
    grid-template-columns: repeat(auto-fit, minmax(${({ $min }) => $min ?? '180px'}, 1fr));
  }
`;

export const FormGrid = styled.div<{ $cols?: number }>`
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  align-items: start;

  @media (min-width: 640px) {
    grid-template-columns: ${({ $cols }) =>
    $cols === 2 ? 'repeat(2, minmax(0, 1fr))' : `repeat(${$cols ?? 1}, minmax(0, 1fr))`};

    & > button[type='submit'],
    & > button[type='button'] {
      margin-top: 22px;
      height: 42px;
    }

    & > div:has(> button[type='submit']),
    & > div:has(> button[type='button']) {
      align-self: start !important;
      padding-top: 22px;
    }

    & > div > button[type='submit'],
    & > div > button[type='button'] {
      height: 42px;
    }
  }
`;

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
`;

export const Label = styled.label`
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.textMuted};
`;

export const inputStyles = css`
  width: 100%;
  min-width: 0;
  height: 42px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => (theme.mode === 'dark' ? '#101010' : '#FFFFFF')};
  color: ${({ theme }) => theme.colors.text};
  font-family: inherit;
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &::placeholder {
    color: ${({ theme }) => theme.colors.textMuted};
  }

  &:focus {
    border-color: ${({ theme }) => theme.colors.primary};
    box-shadow: 0 0 0 3px ${({ theme }) => (theme.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)')};
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const Input = styled.input`
  ${inputStyles}
`;

export const Select = styled.select`
  ${inputStyles}
  appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%),
    linear-gradient(135deg, currentColor 50%, transparent 50%);
  background-position:
    calc(100% - 16px) calc(50% - 2px),
    calc(100% - 11px) calc(50% - 2px);
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
  padding-right: 32px;
`;

export const TextArea = styled.textarea`
  ${inputStyles}
  height: auto;
  min-height: 94px;
  padding: 10px 12px;
  resize: vertical;
  line-height: 1.6;
`;

export const Hint = styled.span`
  font-size: 11px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textMuted};
`;

export const SubmitButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 42px;
  padding: 0 18px;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.colors.primary};
  background: ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.textInverse};
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  white-space: nowrap;

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.text};
    transform: translateY(-1px);
    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.12);
  }

  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
`;

export const GhostButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 7px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: transparent;
  color: ${({ theme }) => theme.colors.textSecondary};
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary};
    color: ${({ theme }) => theme.colors.text};
  }
`;

export const ErrorBox = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 9px;
  border: 1px solid rgba(239, 68, 68, 0.3);
  background: ${({ theme }) => (theme.mode === 'dark' ? 'rgba(239,68,68,0.1)' : '#FEF2F2')};
  color: ${({ theme }) => (theme.mode === 'dark' ? '#FCA5A5' : 'var(--seogram-danger)')};
  font-size: 12.5px;
  line-height: 1.6;
  margin-bottom: 18px;

  strong {
    display: block;
    font-size: 12.5px;
    margin-bottom: 2px;
  }

  code {
    font-size: 11px;
    opacity: 0.8;
  }
`;

export const InfoBox = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 9px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.textSecondary};
  font-size: 12.5px;
  line-height: 1.65;
`;

export const LoadingBox = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 24px;
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: 12px;
  color: ${({ theme }) => theme.colors.textSecondary};
  font-size: 12.5px;

  svg {
    animation: ${spin} 1s linear infinite;
  }
`;

export const StatusPill = styled.span<{ $status: SeoStatus | 'fast' | 'average' | 'slow' | 'none' }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  background: ${({ theme, $status }) =>
    $status === 'pass' || $status === 'fast'
      ? theme.colors.successBg
      : $status === 'warn' || $status === 'average'
        ? theme.colors.warningBg
        : $status === 'fail' || $status === 'slow'
          ? theme.mode === 'dark'
            ? 'rgba(239,68,68,0.14)'
            : '#FEF2F2'
          : theme.colors.surface};
  color: ${({ theme, $status }) =>
    $status === 'pass' || $status === 'fast'
      ? theme.colors.success
      : $status === 'warn' || $status === 'average'
        ? theme.colors.warning
        : $status === 'fail' || $status === 'slow'
          ? theme.mode === 'dark'
            ? '#FCA5A5'
            : 'var(--seogram-danger)'
          : theme.colors.textMuted};
  border: 1px solid ${({ theme, $status }) =>
    $status === 'pass' || $status === 'fast'
      ? 'rgba(16,185,129,0.22)'
      : $status === 'warn' || $status === 'average'
        ? 'rgba(245,158,11,0.22)'
        : $status === 'fail' || $status === 'slow'
          ? 'rgba(239,68,68,0.22)'
          : theme.colors.border};
`;

export const statusIcon = (status: SeoStatus) => {
  if (status === 'pass') return <CheckCircle2 size={12} />;
  if (status === 'warn') return <AlertTriangle size={12} />;
  if (status === 'fail') return <XCircle size={12} />;
  return <Info size={12} />;
};

export const statusLabel = (status: SeoStatus): string =>
  status === 'pass' ? 'Pass' : status === 'warn' ? 'Warning' : status === 'fail' ? 'Fail' : 'Info';

export const ScoreRing = ({
  score,
  size = 112,
  label,
}: {
  score: number | null;
  size?: number;
  label?: string;
}) => {
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const normalized = score === null ? 0 : Math.max(0, Math.min(100, score));
  const color = score === null ? 'var(--seogram-muted)' : normalized >= 80 ? '#10B981' : normalized >= 50 ? '#F59E0B' : '#EF4444';
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label ?? 'Score'}: ${score ?? 'unavailable'}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--seogram-border)" strokeWidth="5" opacity="0.4" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (normalized / 100) * circumference}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16,1,0.3,1)' }}
        />
        <text
          x="50%"
          y="50%"
          dominantBaseline="central"
          textAnchor="middle"
          fontSize={size * 0.28}
          fontWeight="650"
          fill={color}
          fontFamily="inherit"
        >
          {score === null ? '—' : score}
        </text>
        <text
          x="50%"
          y="50%"
          dy={size * 0.2}
          textAnchor="middle"
          fontSize={size * 0.085}
          fill="var(--seogram-muted)"
          fontFamily="inherit"
        >
          {score === null ? 'unavailable' : 'out of 100'}
        </text>
      </svg>
      {label ? (
        <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.65 }}>
          {label}
        </span>
      ) : null}
    </div>
  );
};

export const StatTile = styled.div`
  padding: 13px 14px;
  border-radius: 9px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => (theme.mode === 'dark' ? '#0E0E0E' : 'var(--seogram-surface)')};
  min-width: 0;

  .label {
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.colors.textMuted};
    margin-bottom: 5px;
  }

  .value {
    font-family: ${({ theme }) => theme.fonts.numbers};
    font-size: 20px;
    line-height: 1.1;
    font-weight: 600;
    letter-spacing: -0.03em;
    color: ${({ theme }) => theme.colors.text};
    overflow-wrap: anywhere;
  }

  .hint {
    margin-top: 4px;
    font-size: 10.5px;
    line-height: 1.5;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

export const SeverityBadge = ({ severity }: { severity: Severity }) => {
  const tone =
    severity === 'critical' || severity === 'high'
      ? 'fail'
      : severity === 'medium'
        ? 'warn'
        : severity === 'low'
          ? 'info'
          : 'info';
  return <StatusPill $status={tone}>{severity}</StatusPill>;
};

const FilterRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
`;

const FilterButton = styled.button<{ $active: boolean }>`
  height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid ${({ theme, $active }) => ($active ? theme.colors.primary : theme.colors.border)};
  background: ${({ theme, $active }) => ($active ? theme.colors.primary : 'transparent')};
  color: ${({ theme, $active }) => ($active ? theme.colors.textInverse : theme.colors.textSecondary)};
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary};
  }
`;

export const CheckRow = styled.details`
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 9px;
  background: ${({ theme }) => theme.colors.cardBg};
  overflow: hidden;

  & + & {
    margin-top: 8px;
  }

  summary {
    list-style: none;
    cursor: pointer;
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 13px;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  .body {
    padding: 0 13px 14px 13px;
    display: grid;
    gap: 10px;
  }

  .explain {
    font-size: 11.5px;
    line-height: 1.65;
    color: ${({ theme }) => theme.colors.textSecondary};
  }

  .fix {
    font-size: 11.5px;
    line-height: 1.65;
    color: ${({ theme }) => theme.colors.textSecondary};
    padding: 9px 11px;
    border-radius: 7px;
    background: ${({ theme }) => theme.colors.surface};
    border-left: 2px solid ${({ theme }) => theme.colors.primary};
  }

  .example {
    font-family: ${({ theme }) => theme.fonts.mono};
    font-size: 10.5px;
    line-height: 1.6;
    word-break: break-word;
    padding: 9px 11px;
    border-radius: 7px;
    background: ${({ theme }) => theme.colors.codeBg};
    color: ${({ theme }) => theme.colors.codeText};
    overflow-x: auto;
  }
`;

const CheckMain = styled.div`
  flex: 1;
  min-width: 0;
`;

const CheckTitle = styled.div`
  font-size: 12.5px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
`;

const CheckValue = styled.div`
  font-size: 11.5px;
  line-height: 1.55;
  color: ${({ theme }) => theme.colors.textMuted};
  margin-top: 3px;
  overflow-wrap: anywhere;
`;

export function ChecksList({
  checks,
  showFilters = true,
  emptyLabel = 'No checks to display.',
}: {
  checks: AuditCheckResult[];
  showFilters?: boolean;
  emptyLabel?: string;
}) {
  const [filter, setFilter] = useState<'all' | SeoStatus>('all');
  const counts = useMemo(
    () => ({
      all: checks.length,
      fail: checks.filter((check) => check.status === 'fail').length,
      warn: checks.filter((check) => check.status === 'warn').length,
      pass: checks.filter((check) => check.status === 'pass').length,
      info: checks.filter((check) => check.status === 'info').length,
    }),
    [checks]
  );
  const visible = checks.filter((check) => filter === 'all' || check.status === filter);

  if (checks.length === 0) {
    return <InfoBox>{emptyLabel}</InfoBox>;
  }

  return (
    <div>
      {showFilters ? (
        <FilterRow>
          {(['all', 'fail', 'warn', 'pass', 'info'] as const).map((key) => (
            <FilterButton key={key} $active={filter === key} onClick={() => setFilter(key)} type="button">
              {key === 'all' ? 'All' : statusLabel(key)} {counts[key]}
            </FilterButton>
          ))}
        </FilterRow>
      ) : null}
      {visible.length === 0 ? <InfoBox>No checks in this category.</InfoBox> : null}
      {visible.map((check) => (
        <CheckRow key={check.id}>
          <summary>
            <StatusPill $status={check.status}>
              {statusIcon(check.status)}
              {statusLabel(check.status)}
            </StatusPill>
            <CheckMain>
              <CheckTitle>
                {check.label}
                <SeverityBadge severity={check.severity} />
                {!check.scored ? <StatusPill $status="info">Not scored</StatusPill> : null}
              </CheckTitle>
              <CheckValue>{check.value}</CheckValue>
            </CheckMain>
            <ChevronDown size={14} style={{ opacity: 0.45, flexShrink: 0, marginTop: 3 }} />
          </summary>
          <div className="body">
            <div className="explain">{check.description}</div>
            <div className="explain">
              <strong>Why it matters: </strong>
              {check.whyItMatters}
            </div>
            <div className="fix">
              <strong>How to improve: </strong>
              {check.howToFix}
            </div>
            {check.example ? <div className="example">{check.example}</div> : null}
            {check.detail ? (
              <div className="explain" style={{ opacity: 0.85 }}>
                <strong>Details: </strong>
                {check.detail}
              </div>
            ) : null}
            {check.affectedPages.length > 0 ? (
              <div className="explain" style={{ opacity: 0.8 }}>
                <strong>Affected pages: </strong>
                {check.affectedPages.slice(0, 5).join(', ')}
                {check.affectedPages.length > 5 ? ` and ${check.affectedPages.length - 5} more` : ''}
              </div>
            ) : null}
          </div>
        </CheckRow>
      ))}
    </div>
  );
}

export function IssuesList({
  issues,
  limit = 20,
}: {
  issues: AuditIssue[];
  limit?: number;
}) {
  if (issues.length === 0) {
    return <InfoBox>No scored issues were found. That does not guarantee rankings, but the measured checks passed.</InfoBox>;
  }
  return (
    <div>
      {issues.slice(0, limit).map((issue) => (
        <CheckRow key={issue.id} open={false}>
          <summary>
            <StatusPill $status={issue.status}>{statusIcon(issue.status)}{statusLabel(issue.status)}</StatusPill>
            <CheckMain>
              <CheckTitle>
                {issue.title}
                <SeverityBadge severity={issue.severity} />
              </CheckTitle>
              <CheckValue>{issue.value}</CheckValue>
            </CheckMain>
            <ChevronDown size={14} style={{ opacity: 0.45, flexShrink: 0, marginTop: 3 }} />
          </summary>
          <div className="body">
            <div className="explain">{issue.description}</div>
            <div className="explain">
              <strong>Why it matters: </strong>
              {issue.whyItMatters}
            </div>
            <div className="fix">
              <strong>Fix: </strong>
              {issue.howToFix}
            </div>
            {issue.affectedPages.length > 0 ? (
              <div className="explain" style={{ opacity: 0.8 }}>
                <strong>Affected pages: </strong>
                {issue.affectedPages.slice(0, 5).join(', ')}
              </div>
            ) : null}
          </div>
        </CheckRow>
      ))}
      {issues.length > limit ? (
        <Hint style={{ display: 'block', marginTop: 10 }}>
          Showing {limit} of {issues.length} issues. Export the report for the complete list.
        </Hint>
      ) : null}
    </div>
  );
}

export const CategoryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 9px;
`;

export const CategoryCard = styled.div`
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 9px;
  padding: 12px;
  background: ${({ theme }) => theme.colors.cardBg};

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }

  .name {
    font-size: 11px;
    font-weight: 650;
    color: ${({ theme }) => theme.colors.text};
  }

  .score {
    font-family: ${({ theme }) => theme.fonts.numbers};
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.03em;
  }

  .bar {
    height: 4px;
    border-radius: 99px;
    background: ${({ theme }) => theme.colors.border};
    overflow: hidden;
  }

  .bar span {
    display: block;
    height: 100%;
    border-radius: 99px;
    transition: width 0.8s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .meta {
    margin-top: 6px;
    font-size: 9.5px;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

export function CategoryScores({ categories }: { categories: CategoryScore[] }) {
  return (
    <CategoryGrid>
      {categories.map((category) => {
        const color =
          category.score === null ? 'var(--seogram-muted)' : category.score >= 80 ? '#10B981' : category.score >= 50 ? '#F59E0B' : '#EF4444';
        return (
          <CategoryCard key={category.id}>
            <div className="top">
              <span className="name">{category.label}</span>
              <span className="score" style={{ color }}>
                {category.score === null ? '—' : category.score}
              </span>
            </div>
            <div className="bar">
              <span style={{ width: `${category.score ?? 0}%`, background: color }} />
            </div>
            <div className="meta">
              {category.passed} pass · {category.warnings} warning · {category.failed} fail
            </div>
          </CategoryCard>
        );
      })}
    </CategoryGrid>
  );
}

export const TabsBar = styled.div`
  display: flex;
  gap: 4px;
  overflow-x: auto;
  padding-bottom: 2px;
  margin-bottom: 16px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

export const TabButton = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 33px;
  padding: 0 11px;
  border-radius: 7px;
  border: 1px solid ${({ theme, $active }) => ($active ? theme.colors.primary : theme.colors.border)};
  background: ${({ theme, $active }) =>
    $active ? theme.colors.primary : theme.mode === 'dark' ? '#101010' : '#FFFFFF'};
  color: ${({ theme, $active }) => ($active ? theme.colors.textInverse : theme.colors.textSecondary)};
  font-family: inherit;
  font-size: 11px;
  font-weight: 550;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary};
    color: ${({ theme, $active }) => ($active ? theme.colors.textInverse : theme.colors.text)};
  }
`;

export function Tabs<T extends string>({
  items,
  active,
  onChange,
}: {
  items: { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <TabsBar role="tablist">
      {items.map((item) => (
        <TabButton
          key={item.id}
          type="button"
          role="tab"
          aria-selected={active === item.id}
          $active={active === item.id}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </TabButton>
      ))}
    </TabsBar>
  );
}

export const LearningDetails = styled.details`
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 10px;
  background: ${({ theme }) => (theme.mode === 'dark' ? '#0E0E0E' : 'var(--seogram-surface)')};
  overflow: hidden;

  & + & {
    margin-top: 8px;
  }

  summary {
    list-style: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 12px 14px;
    font-size: 12px;
    font-weight: 600;
    color: ${({ theme }) => theme.colors.text};
  }

  summary::-webkit-details-marker {
    display: none;
  }

  .learn-body {
    padding: 0 14px 14px;
    display: grid;
    gap: 9px;
    font-size: 11.5px;
    line-height: 1.65;
    color: ${({ theme }) => theme.colors.textSecondary};
  }

  .learn-body strong {
    color: ${({ theme }) => theme.colors.text};
  }
`;

export type LearnItem = {
  title: string;
  what: string;
  why: string;
  how: string;
  interpret: string;
  improve: string;
  example?: string;
};

export function LearnPanel({ items, title = 'Learn while you audit' }: { items: LearnItem[]; title?: string }) {
  return (
    <Panel>
      <PanelHeader>
        <div>
          <PanelTitle>{title}</PanelTitle>
          <PanelDescription>
            Every SEOGram tool explains the concept, the measurement, and what to do next. No mystery scores.
          </PanelDescription>
        </div>
      </PanelHeader>
      {items.map((item) => (
        <LearningDetails key={item.title}>
          <summary>
            <ChevronDown size={14} style={{ opacity: 0.5 }} />
            {item.title}
          </summary>
          <div className="learn-body">
            <div>
              <strong>What it is: </strong>
              {item.what}
            </div>
            <div>
              <strong>Why it matters: </strong>
              {item.why}
            </div>
            <div>
              <strong>How SEOGram measures it: </strong>
              {item.how}
            </div>
            <div>
              <strong>How to read it: </strong>
              {item.interpret}
            </div>
            <div>
              <strong>How to improve: </strong>
              {item.improve}
            </div>
            {item.example ? (
              <div className="example" style={{ fontFamily: 'monospace', fontSize: 10.5, opacity: 0.9 }}>
                {item.example}
              </div>
            ) : null}
          </div>
        </LearningDetails>
      ))}
    </Panel>
  );
}

export function DataUnavailable({ message, detail }: { message: string; detail?: string }) {
  return (
    <InfoBox style={{ display: 'block' }}>
      <strong style={{ display: 'block', marginBottom: 4 }}>{message}</strong>
      {detail ? <span style={{ opacity: 0.85 }}>{detail}</span> : null}
    </InfoBox>
  );
}

export function ResultTable({ table }: { table: TechnicalTable }) {
  return (
    <Panel>
      <PanelHeader>
        <div>
          <PanelTitle>{table.title}</PanelTitle>
          {table.description ? <PanelDescription>{table.description}</PanelDescription> : null}
        </div>
        <Chip>{table.rows.length} rows</Chip>
      </PanelHeader>
      <div style={{ overflowX: 'auto', margin: '0 -18px', padding: '0 18px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, minWidth: 560 }}>
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th
                  key={column}
                  style={{
                    textAlign: 'left',
                    padding: '8px 9px',
                    borderBottom: '1px solid var(--seogram-border)',
                    color: 'var(--seogram-muted)',
                    fontSize: 9.5,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.length === 0 ? (
              <tr>
                <td colSpan={table.columns.length} style={{ padding: 14, color: 'var(--seogram-muted)' }}>
                  No rows.
                </td>
              </tr>
            ) : (
              table.rows.map((row, index) => (
                <tr key={index} style={{ verticalAlign: 'top' }}>
                  {row.cells.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      style={{
                        padding: '9px',
                        borderBottom: '1px solid var(--seogram-border-light)',
                        lineHeight: 1.5,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {cell === null || cell === '' ? '—' : String(cell)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function TechnicalIssues({ issues }: { issues: TechnicalIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <Panel>
      <PanelHeader>
        <div>
          <PanelTitle>Issues found</PanelTitle>
          <PanelDescription>Each issue includes the measured evidence and a practical fix.</PanelDescription>
        </div>
      </PanelHeader>
      <div style={{ display: 'grid', gap: 8 }}>
        {issues.map((issue, index) => (
          <div
            key={index}
            style={{
              border: '1px solid var(--seogram-border)',
              borderRadius: 9,
              padding: '12px 13px',
              fontSize: 11.5,
              lineHeight: 1.65,
            }}
          >
            <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
              <StatusPill $status={issue.severity === 'critical' || issue.severity === 'high' ? 'fail' : issue.severity === 'medium' ? 'warn' : 'info'}>
                {issue.severity}
              </StatusPill>
              <strong>{issue.title}</strong>
            </div>
            <div style={{ color: 'var(--seogram-secondary)' }}>{issue.description}</div>
            <div style={{ marginTop: 6, padding: '8px 10px', background: 'var(--seogram-surface)', borderRadius: 6 }}>
              <strong>Fix: </strong>
              {issue.fix}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function NotesList({ notes, title = 'Notes and limits' }: { notes: string[]; title?: string }) {
  if (notes.length === 0) return null;
  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>{title}</PanelTitle>
      </PanelHeader>
      <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 7 }}>
        {notes.map((note, index) => (
          <li key={index} style={{ fontSize: 11.5, lineHeight: 1.65, color: 'inherit' }}>
            {note}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const ActionRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
`;

export function ReportActions({
  content,
  filename,
  mimeType = 'application/json',
  json,
  csv,
  onPrint,
}: {
  content: string;
  filename: string;
  mimeType?: string;
  json?: unknown;
  csv?: string;
  onPrint?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (!shared) return;
    const timer = setTimeout(() => setShared(false), 1800);
    return () => clearTimeout(timer);
  }, [shared]);

  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shareTitle = typeof document !== 'undefined' ? document.title : 'SEOGram Report';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard copy if user cancels or share fails
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShared(true);
    } catch {
      setShared(false);
    }
  };
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPdf = () => {
    const baseName = filename.replace(/\.[^.]+$/, '');
    const sections: PdfReportSection[] = [
      {
        heading: 'Report Summary',
        lines: json
          ? Object.entries(json as Record<string, unknown>).map(([k, v]) => {
            const val = typeof v === 'object' && v !== null ? JSON.stringify(v).slice(0, 140) : String(v);
            return `${k}: ${val}`;
          })
          : content.split('\n').slice(0, 40),
      },
    ];
    downloadPdfReport(`${baseName}.pdf`, `SEOGram Report: ${baseName}`, typeof window !== 'undefined' ? window.location.href : '', sections);
  };

  return (
    <ActionRow>
      <GhostButton type="button" onClick={handleCopy}>
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? 'Copied' : 'Copy JSON'}
      </GhostButton>
      <GhostButton type="button" onClick={() => downloadLocal(filename, json ? JSON.stringify(json, null, 2) : content, mimeType)}>
        <Download size={13} /> JSON
      </GhostButton>
      {csv ? (
        <GhostButton type="button" onClick={() => downloadLocal(filename.replace(/\.[^.]+$/, '.csv'), csv, 'text/csv')}>
          <Download size={13} /> CSV
        </GhostButton>
      ) : null}
      <GhostButton type="button" onClick={() => (onPrint ? onPrint() : window.print())}>
        <Share2 size={13} />
        Share
      </GhostButton>
    </ActionRow>
  );
}

function downloadLocal(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const ToolLinkCard = styled(Link)`
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 10px;
  padding: 24px;
  border: 1px solid
    ${({ theme }) =>
      theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'};
  border-radius: 16px;
  background-color: ${({ theme }) =>
    theme.mode === 'dark' ? 'rgba(16, 16, 16, 0.82)' : 'rgba(255, 255, 255, 0.88)'};
  background-image:
    radial-gradient(
      ellipse 80% 75% at 50% 55%,
      ${({ theme }) =>
        theme.mode === 'dark' ? 'rgba(16, 16, 16, 0.82)' : 'rgba(255, 255, 255, 0.86)'} 0%,
      transparent 100%
    ),
    radial-gradient(circle at 15% 15%, rgba(255, 107, 53, 0.045) 0%, transparent 55%),
    radial-gradient(circle at 85% 85%, rgba(139, 92, 246, 0.045) 0%, transparent 55%),
    linear-gradient(to right, rgba(255, 107, 53, 0.055) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 107, 53, 0.055) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, 100% 100%, 24px 24px, 24px 24px;
  background-position: 0 0;
  box-shadow: ${({ theme }) =>
    theme.mode === 'dark'
      ? '0 10px 28px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)'
      : '0 8px 24px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8)'};
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  text-decoration: none;
  transition:
    transform 0.22s cubic-bezier(0.16, 1, 0.3, 1),
    border-color 0.22s ease,
    background-color 0.22s ease;
  min-height: 220px;

  .icon {
    width: 36px;
    height: 36px;
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: ${({ theme }) => theme.colors.surface};
    border: 1px solid ${({ theme }) => theme.colors.border};
    color: ${({ theme }) => theme.colors.text};
    margin-bottom: auto;
    transition: all 0.2s ease;
  }

  .title {
    font-family: ${({ theme }) => theme.fonts.sans};
    font-size: 16.5px;
    font-weight: 500;
    letter-spacing: -0.015em;
    color: ${({ theme }) => theme.colors.text};
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &:hover .icon {
    border-color: rgba(255, 107, 53, 0.45);
    color: rgb(255, 107, 53);
    background: rgba(255, 107, 53, 0.08);
  }

  .desc {
    font-size: 14px;
    line-height: 1.6;
    color: ${({ theme }) => theme.colors.textMuted};
  }

  &:hover {
    border-color: rgba(234, 88, 12, 0.45);
    transform: translateY(-2px);
  }

  &:hover .icon {
    border-color: rgba(22, 163, 74, 0.4);
    color: #16A34A;
  }
`;

export function InlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3, fontWeight: 600 }}
    >
      {children}
    </Link>
  );
}

export const ArrowLink = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 650;
  color: ${({ theme }) => theme.colors.text};
`;

export function MetricMini({ metric }: { metric: PageSpeedMetric }) {
  return (
    <div
      style={{
        border: '1px solid var(--seogram-border)',
        borderRadius: 9,
        padding: 12,
        display: 'grid',
        gap: 5,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
        <strong style={{ fontSize: 11.5 }}>{metric.acronym}</strong>
        <StatusPill $status={metric.status}>{metric.status}</StatusPill>
      </div>
      <div style={{ fontFamily: 'inherit', fontSize: 18, fontWeight: 600, letterSpacing: '-0.03em' }}>
        {metric.displayValue}
      </div>
      <div style={{ fontSize: 10.5, lineHeight: 1.55, color: 'var(--seogram-secondary)' }}>{metric.label}</div>
    </div>
  );
}

export function SpinnerText({ children }: { children: React.ReactNode }) {
  return (
    <LoadingBox>
      <Loader2 size={16} />
      <span>{children}</span>
    </LoadingBox>
  );
}

export function ToolHero({
  eyebrow = 'SEOGram · Free SEO toolkit',
  title,
  lead,
  chips,
}: {
  eyebrow?: string;
  title: string;
  lead: string;
  chips?: string[];
}) {
  return (
    <div>
      <Eyebrow>{eyebrow}</Eyebrow>
      <PageTitle>{title}</PageTitle>
      <PageLead>{lead}</PageLead>
      <ChipRow>
        {(chips ?? ['Free, no account', 'Real measured data', 'Learning built in']).map((chip) => (
          <Chip key={chip} $tone={chip.toLowerCase().includes('free') ? 'success' : 'neutral'}>
            {chip}
          </Chip>
        ))}
      </ChipRow>
    </div>
  );
}

export { ArrowRight };
