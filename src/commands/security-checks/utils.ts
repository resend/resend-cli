import type { SecurityCheck, SecurityCheckFinding } from 'resend';
import type { PickerConfig } from '../../lib/prompts';
import { renderTable } from '../../lib/table';

type SdkVersionFinding = Extract<
  SecurityCheckFinding,
  { object: 'sdk_version' }
>;

export const BETA_CONTEXT = `Security checks is in beta. Turn it on for your team in Settings > Labs
(https://resend.com/settings/labs). Teams without it get a not_found error.`;

export const securityCheckPickerConfig: PickerConfig<SecurityCheck> = {
  resource: 'security check',
  resourcePlural: 'security checks',
  fetchItems: (resend) => resend.securityChecks.list(),
  display: (check) => ({ label: check.name, hint: check.id }),
};

export function renderSecurityChecksTable(checks: SecurityCheck[]): string {
  const rows = checks.map((check) => [
    check.status,
    check.severity,
    check.name,
    check.id,
    String(check.finding_count),
    check.updated_at ?? 'not checked yet',
  ]);
  return renderTable(
    ['Status', 'Severity', 'Check', 'ID', 'Findings', 'Last checked'],
    rows,
    '(no security checks)',
  );
}

export function renderFindingsTable(findings: SecurityCheckFinding[]): string {
  const rows = findings.map((finding) => [
    finding.object,
    finding.name,
    finding.id,
    finding.object === 'sdk_version' ? sdkVersionDetail(finding) : '',
  ]);
  return renderTable(['Type', 'Name', 'ID', 'Detail'], rows, '(no findings)');
}

function sdkVersionDetail(finding: SdkVersionFinding): string {
  return [
    finding.latest_version ? `latest ${finding.latest_version}` : '',
    finding.api_key_names?.length
      ? `keys ${finding.api_key_names.join(', ')}`
      : '',
    finding.caller_count != null ? `callers ${finding.caller_count}` : '',
  ]
    .filter(Boolean)
    .join('; ');
}
