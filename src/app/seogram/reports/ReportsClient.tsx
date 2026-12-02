'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import styled from 'styled-components';
import { ArrowRight, BarChart3, Download, FileText, Printer, Trash2 } from 'lucide-react';
import type { AuditResult, SavedAuditSummary } from '@/types/seogram';
import { clearSavedAudits, getSavedAudit, listSavedAudits, removeSavedAudit } from '@/lib/seogram/client/storage';
import { toCsv } from '@/lib/seogram/client/api';
import { formatNumber } from '@/lib/seogram/utils/text';
import { Container } from '@/components/ui/primitives';
import {
  CategoryScores,
  Chip,
  GhostButton,
  Grid,
  Hint,
  InfoBox,
  IssuesList,
  LearnPanel,
  Panel,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  ScoreRing,
  StatTile,
  StatusPill,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

const ReportsLayoutGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  align-items: start;

  @media (min-width: 960px) {
    grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  }
`;

function reportCsv(result: AuditResult): string {
  return toCsv([
    ['URL', 'Status', 'Title length', 'Description length', 'H1', 'Words', 'Images', 'Missing alt', 'Indexable', 'Score'],
    ...result.pages.map((page) => [
      page.url,
      page.status,
      page.titleLength,
      page.metaDescriptionLength,
      page.h1 ?? '',
      page.wordCount,
      page.images,
      page.missingAlt,
      page.indexable ? 'yes' : 'no',
      page.overallScore ?? '',
    ]),
  ]);
}

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function ReportsClient() {
  const [saved, setSaved] = useState<SavedAuditSummary[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<AuditResult | null>(null);
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    try {
      const items = listSavedAudits();
      // Hydrate from browser storage after mount so server and client markup match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSaved(items);
      if (items[0]) {
        setSelected(items[0].id);
        setReport(getSavedAudit(items[0].id));
      }
    } catch {
      setAvailable(false);
    }
  }, []);

  function select(id: string) {
    setSelected(id);
    setReport(getSavedAudit(id));
  }

  function remove(id: string) {
    removeSavedAudit(id);
    const items = listSavedAudits();
    setSaved(items);
    if (selected === id) {
      setSelected(items[0]?.id ?? null);
      setReport(items[0] ? getSavedAudit(items[0].id) : null);
    }
  }

  function clearAll() {
    clearSavedAudits();
    setSaved([]);
    setSelected(null);
    setReport(null);
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Saved reports"
          lead="Audits you run are saved in this browser, with no account and no server-side report database. Open, export, print, or delete them here."
          chips={['Browser-local', 'Up to 5 audits', 'JSON + CSV', 'Print / PDF']}
        />

        {!available ? (
          <InfoBox>
            This browser has storage disabled, so reports cannot be saved. The audit still works and every result can be exported immediately.
          </InfoBox>
        ) : null}

        {saved.length === 0 ? (
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>No saved reports yet</PanelTitle>
                <PanelDescription>Run a website audit and it will appear here automatically.</PanelDescription>
              </div>
            </PanelHeader>
            <InfoBox>
              <BarChart3 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                Reports are stored only in this browser’s localStorage. They are not uploaded, shared, or linked to an account.
                Clearing browser data removes them.
              </span>
            </InfoBox>
            <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link href="/seogram/audit" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 38, padding: '0 15px', borderRadius: 8, background: 'var(--seogram-primary)', color: 'var(--seogram-inverse)', fontSize: 12, fontWeight: 600 }}>
                Run a free audit <ArrowRight size={13} />
              </Link>
              <Link href="/seogram" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 38, padding: '0 15px', borderRadius: 8, border: '1px solid var(--seogram-border)', fontSize: 12, fontWeight: 600 }}>
                Browse all tools
              </Link>
            </div>
          </Panel>
        ) : (
          <ReportsLayoutGrid>
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>Audit history</PanelTitle>
                  <PanelDescription>{saved.length} saved report{saved.length === 1 ? '' : 's'} in this browser.</PanelDescription>
                </div>
                <GhostButton type="button" onClick={clearAll}><Trash2 size={13} /> Clear all</GhostButton>
              </PanelHeader>
              <div style={{ display: 'grid', gap: 8 }}>
                {saved.map((item) => {
                  const active = item.id === selected;
                  return (
                    <div key={item.id} style={{ border: `1px solid ${active ? 'var(--seogram-text)' : 'var(--seogram-border)'}`, background: active ? 'var(--seogram-surface-hover)' : 'var(--seogram-card)', borderRadius: 9, padding: '11px 12px' }}>
                      <button type="button" onClick={() => select(item.id)} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12.5, fontWeight: 650, overflowWrap: 'anywhere' }}>{item.domain}</div>
                            <div style={{ fontSize: 10.5, color: 'var(--seogram-secondary)', marginTop: 2 }}>{new Date(item.scannedAt).toLocaleString()}</div>
                          </div>
                          <StatusPill $status={item.overall === null ? 'info' : item.overall >= 80 ? 'pass' : item.overall >= 50 ? 'warn' : 'fail'}>{item.overall ?? '—'}</StatusPill>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                          <Chip>{item.pagesCrawled} page{item.pagesCrawled === 1 ? '' : 's'}</Chip>
                          <Chip>{item.issues} issues</Chip>
                          {item.critical > 0 ? <Chip $tone="warn">{item.critical} critical</Chip> : null}
                        </div>
                      </button>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 7 }}>
                        <button type="button" onClick={() => remove(item.id)} style={{ all: 'unset', cursor: 'pointer', fontSize: 10.5, color: 'var(--seogram-muted)', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                          <Trash2 size={11} /> Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <Hint style={{ display: 'block', marginTop: 12 }}>
                Only the five most recent audits are retained. Export anything you need to keep permanently.
              </Hint>
            </Panel>

            <div style={{ display: 'grid', gap: 14 }}>
              {report ? (
                <>
                  <Panel>
                    <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
                        <ScoreRing score={report.scores.overall} size={100} label="Overall" />
                        <div>
                          <div style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>{report.meta.domain}</div>
                          <div style={{ fontSize: 11, color: 'var(--seogram-secondary)', marginTop: 2 }}>{report.meta.finalUrl}</div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                            <Chip>{report.meta.crawl.pagesCrawled} page{report.meta.crawl.pagesCrawled === 1 ? '' : 's'}</Chip>
                            <Chip>{report.summary.totalIssues} issues</Chip>
                            <Chip>{new Date(report.meta.scannedAt).toLocaleString()}</Chip>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <GhostButton type="button" onClick={() => download(`seogram-report-${report.meta.domain}.json`, JSON.stringify(report, null, 2), 'application/json')}><Download size={13} /> JSON</GhostButton>
                        <GhostButton type="button" onClick={() => download(`seogram-report-${report.meta.domain}.csv`, reportCsv(report), 'text/csv')}><Download size={13} /> CSV</GhostButton>
                        <GhostButton type="button" onClick={() => window.print()}><Printer size={13} /> Print</GhostButton>
                      </div>
                    </div>
                    <div style={{ height: 14 }} />
                    <Grid $min="150px">
                      <StatTile><div className="label">Critical</div><div className="value">{report.summary.critical}</div><div className="hint">{report.summary.high} high severity</div></StatTile>
                      <StatTile><div className="label">Checks passed</div><div className="value">{report.summary.passedChecks}/{report.summary.totalChecks}</div><div className="hint">{report.summary.failedChecks} failed</div></StatTile>
                      <StatTile><div className="label">Indexable</div><div className="value">{report.meta.crawl.indexable}</div><div className="hint">{report.meta.crawl.nonIndexable} not indexable</div></StatTile>
                      <StatTile><div className="label">Broken links</div><div className="value">{report.links.brokenInternal + report.links.brokenExternal}</div><div className="hint">{formatNumber(report.links.checked)} checked</div></StatTile>
                    </Grid>
                  </Panel>

                  <Panel>
                    <PanelHeader><div><PanelTitle>Category scores</PanelTitle><PanelDescription>Snapshot from the saved audit.</PanelDescription></div></PanelHeader>
                    <CategoryScores categories={report.scores.categories} />
                  </Panel>

                  <Panel>
                    <PanelHeader><div><PanelTitle>Top issues</PanelTitle><PanelDescription>Exported reports include the full list.</PanelDescription></div></PanelHeader>
                    <IssuesList issues={report.issues} limit={10} />
                  </Panel>

                  <Panel>
                    <PanelHeader><div><PanelTitle>Pages in this report</PanelTitle><PanelDescription>{report.pages.length} crawled pages.</PanelDescription></div></PanelHeader>
                    <div style={{ display: 'grid', gap: 6 }}>
                      {report.pages.map((page) => (
                        <div key={page.url} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5 }}>
                          <span style={{ overflowWrap: 'anywhere' }}>{page.title ?? page.url}</span>
                          <span style={{ color: 'var(--seogram-secondary)', whiteSpace: 'nowrap' }}>{page.overallScore ?? '—'}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: 12 }}>
                      <Link href={`/seogram/audit`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 650 }}>
                        <FileText size={13} /> Run a fresh audit <ArrowRight size={12} />
                      </Link>
                    </div>
                  </Panel>
                </>
              ) : (
                <Panel>
                  <InfoBox>Select a saved report to view its summary and export options.</InfoBox>
                </Panel>
              )}
            </div>
          </ReportsLayoutGrid>
        )}

        <div style={{ height: 14 }} />
        <LearnPanel
          items={[
            {
              title: 'Why reports are browser-local',
              what: 'SEOGram currently has no user accounts or database. Saved reports live in localStorage on this device.',
              why: 'This avoids collecting personal data and keeps the tool free to operate.',
              how: 'The audit page writes the five most recent results to localStorage. This page reads and displays them.',
              interpret: 'Reports do not sync across devices or browsers. Private browsing may discard them when the window closes.',
              improve: 'Export JSON or CSV for anything you need to keep, or print to PDF for a shareable snapshot.',
              example: 'Example: Clearing site data or switching browsers removes the saved report; the JSON export does not.',
            },
            {
              title: 'Making a useful client report',
              what: 'A report should connect evidence to an action, not just list scores.',
              why: 'Clients and stakeholders need prioritisation, effort, and expected impact.',
              how: 'Use the critical and high issues, the affected pages, and the category scores as the skeleton of your recommendations.',
              interpret: 'Avoid dumping every warning into an executive summary. Lead with the few issues that affect discovery, UX, or revenue.',
              improve: 'Add ownership, effort estimates, and a re-test date before sending. Keep a before-and-after export for each fix cycle.',
              example: 'Example: A client report can list three critical fixes, the affected template, and a re-test date instead of 60 raw warnings.',
            },
          ]}
        />
      </Container>
    </ToolPage>
  );
}
