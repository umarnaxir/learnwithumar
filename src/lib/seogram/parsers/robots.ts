export interface RobotsRule {
  type: 'allow' | 'disallow';
  path: string;
}

export interface RobotsGroup {
  userAgents: string[];
  rules: RobotsRule[];
  crawlDelay: string | null;
}

export interface ParsedRobots {
  exists: boolean;
  status: number | null;
  raw: string;
  groups: RobotsGroup[];
  sitemaps: string[];
  errors: string[];
  warnings: string[];
  unknownDirectives: string[];
}

export function parseRobotsTxt(raw: string): Omit<ParsedRobots, 'exists' | 'status'> {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const unknownDirectives = new Set<string>();
  let current: RobotsGroup | null = null;
  let lastWasUserAgent = false;

  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);

  for (const original of lines) {
    const line = original.replace(/#.*/, '').trim();
    if (!line) continue;

    const separator = line.indexOf(':');
    if (separator < 0) {
      warnings.push(`Ignored malformed line: “${original.trim().slice(0, 100)}”.`);
      continue;
    }
    const directive = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();

    if (directive === 'user-agent') {
      if (!value) {
        errors.push('A User-agent directive has no value.');
        continue;
      }
      if (!current || (!lastWasUserAgent && (current.rules.length > 0 || current.crawlDelay))) {
        current = { userAgents: [], rules: [], crawlDelay: null };
        groups.push(current);
      }
      current.userAgents.push(value);
      lastWasUserAgent = true;
      continue;
    }

    lastWasUserAgent = false;

    if (directive === 'sitemap') {
      if (!/^https?:\/\//i.test(value)) {
        errors.push(`Sitemap URL must be absolute: “${value}”.`);
      } else {
        sitemaps.push(value);
      }
      continue;
    }

    if (directive === 'allow' || directive === 'disallow') {
      if (!current) {
        errors.push(`A ${directive} rule appears before any User-agent group.`);
        continue;
      }
      if (!value) {
        if (directive === 'disallow') {
          warnings.push('An empty Disallow line means “allow everything” and was ignored.');
        }
        continue;
      }
      current.rules.push({ type: directive, path: value });
      continue;
    }

    if (directive === 'crawl-delay') {
      if (!current) {
        errors.push('Crawl-delay appears before any User-agent group.');
        continue;
      }
      if (!Number.isFinite(Number(value))) {
        errors.push(`Crawl-delay is not a number: “${value}”.`);
      }
      current.crawlDelay = value;
      continue;
    }

    if (directive === 'host') {
      warnings.push('The non-standard Host directive is not used by major search engines.');
      continue;
    }

    unknownDirectives.add(directive);
  }

  if (groups.length === 0) {
    warnings.push('No User-agent groups were found.');
  }

  return {
    raw,
    groups,
    sitemaps: [...new Set(sitemaps)],
    errors,
    warnings,
    unknownDirectives: [...unknownDirectives],
  };
}

export function robotsRuleMatches(rulePath: string, targetPath: string): boolean {
  if (!rulePath) return false;
  const anchored = rulePath.endsWith('$');
  const pattern = anchored ? rulePath.slice(0, -1) : rulePath;
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  const regex = new RegExp(`^${escaped}${anchored ? '$' : ''}`);
  return regex.test(targetPath);
}

export function isPathAllowed(
  robots: Pick<ParsedRobots, 'groups'>,
  path: string,
  userAgent = '*'
): { allowed: boolean; matchedRule: RobotsRule | null } {
  const targetPath = path || '/';
  const agent = userAgent.toLowerCase();
  const matchingGroups = robots.groups.filter((group) =>
    group.userAgents.some((value) => {
      const lower = value.toLowerCase();
      return lower === '*' || agent.includes(lower) || lower.includes(agent);
    })
  );

  if (matchingGroups.length === 0) {
    return { allowed: true, matchedRule: null };
  }

  let best: { rule: RobotsRule; length: number } | null = null;
  for (const group of matchingGroups) {
    for (const rule of group.rules) {
      if (!robotsRuleMatches(rule.path, targetPath)) continue;
      const length = rule.path.replace(/[*$]/g, '').length;
      if (
        !best ||
        length > best.length ||
        (length === best.length && rule.type === 'allow' && best.rule.type === 'disallow')
      ) {
        best = { rule, length };
      }
    }
  }

  if (!best) return { allowed: true, matchedRule: null };
  return { allowed: best.rule.type === 'allow', matchedRule: best.rule };
}

export function getRobotsForBot(robots: ParsedRobots, bot: string): RobotsGroup | null {
  const lower = bot.toLowerCase();
  return (
    robots.groups.find((group) =>
      group.userAgents.some((agent) => agent.toLowerCase().includes(lower))
    ) ??
    robots.groups.find((group) => group.userAgents.some((agent) => agent.trim() === '*')) ??
    null
  );
}

export function summarizeRobotsRules(robots: ParsedRobots, bot = '*') {
  const group = getRobotsForBot(robots, bot);
  if (!group) {
    return { allow: [], disallow: [], crawlDelay: null };
  }
  return {
    allow: group.rules.filter((rule) => rule.type === 'allow').map((rule) => rule.path),
    disallow: group.rules.filter((rule) => rule.type === 'disallow').map((rule) => rule.path),
    crawlDelay: group.crawlDelay,
  };
}
