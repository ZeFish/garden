/**
 * Standard Framework - Astro Component Auditor
 * Enforces Law #3: `.astro holds no logic`.
 */

export function auditAstroFile(content, filename = "Component.astro") {
  const issues = [];

  // Extract frontmatter
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatterMatch) {
    return issues; // Pure template with no frontmatter is compliant
  }

  const frontmatter = frontmatterMatch[1];
  const lines = frontmatter.split("\n");

  lines.forEach((line, index) => {
    const lineNum = index + 2; // +1 for opening ---, +1 for 1-based index

    // Check for direct database interactions
    if (/\b(d1|db|database|kysely|prisma|drizzle)\.(prepare|selectFrom|select|insertInto|insert|update|delete|raw|execute)\b/i.test(line)) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "law_3_astro_no_logic",
        severity: "error",
        message: "Found direct database query in .astro frontmatter. Law #3: .astro files must hold no business logic. Move queries to domain models (modules/core/models/) or actions (actions.ts)."
      });
    }

    // Check for direct SQL statements
    if (/\bsql`[\s\S]*`|\bexecuteSql\b|\bSELECT\s+.*\s+FROM\b/i.test(line)) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "law_3_astro_no_logic",
        severity: "error",
        message: "Found SQL statement in .astro frontmatter. Move data queries into models or actions."
      });
    }

    // Check for direct database client imports
    if (/from\s+["'](kysely|drizzle-orm|better-auth\/db|@better-auth\/kysely-adapter)["']/i.test(line)) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "law_3_astro_no_logic",
        severity: "warning",
        message: "Direct database client imported in .astro frontmatter. Encapsulate database access in domain models under modules/core/models/."
      });
    }

    // Check for complex business calculations
    if (/\bstripe\.(checkout|subscriptions|customers)\b/i.test(line)) {
      issues.push({
        file: filename,
        line: lineNum,
        rule: "law_3_astro_no_logic",
        severity: "error",
        message: "Found Stripe API call directly in .astro file. Business mutations belong in actions.ts."
      });
    }
  });

  return issues;
}
